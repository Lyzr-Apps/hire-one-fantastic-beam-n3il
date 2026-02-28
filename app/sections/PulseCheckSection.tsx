'use client'

import React, { useState, useRef, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { HiOutlineMicrophone, HiOutlineStopCircle, HiOutlineChartBar, HiOutlineFlag, HiOutlineLightBulb } from 'react-icons/hi2'
import { FiPhoneCall, FiPhoneOff } from 'react-icons/fi'

const PULSE_ID = '69a3044c89a7585c804438fe'

interface PulseCheckSectionProps {
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  showSample: boolean
}

interface PulseResult {
  engagement_score: number
  sentiment: string
  responses: Array<{ question: string; answer: string; sentiment: string }>
  flags: string[]
  recommended_actions: string[]
}

export default function PulseCheckSection({ activeAgentId, setActiveAgentId, showSample }: PulseCheckSectionProps) {
  const [employeeName, setEmployeeName] = useState('')
  const [milestone, setMilestone] = useState('day7')
  const [voiceActive, setVoiceActive] = useState(false)
  const [transcript, setTranscript] = useState<string[]>([])
  const [voiceError, setVoiceError] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const nextPlayTimeRef = useRef(0)
  const isMutedRef = useRef(false)

  const sampleResult: PulseResult = {
    engagement_score: 8.2,
    sentiment: 'positive',
    responses: [
      { question: 'How are you settling into your new role?', answer: 'Really well! The team has been incredibly welcoming and helpful.', sentiment: 'positive' },
      { question: 'Do you have everything you need to do your job effectively?', answer: 'Mostly yes, still waiting on VPN access for the staging environment.', sentiment: 'neutral' },
      { question: 'How would you rate your onboarding experience so far?', answer: 'I would say 8 out of 10. The documentation could be a bit more organized.', sentiment: 'positive' },
    ],
    flags: ['VPN access pending - may block work by Day 10'],
    recommended_actions: ['Follow up on VPN/staging access request', 'Connect new hire with documentation team lead', 'Schedule 1:1 with manager for end of Week 2'],
  }

  const startVoice = useCallback(async () => {
    setVoiceError('')
    setTranscript([])
    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: PULSE_ID }),
      })
      const data = await res.json()
      if (!data?.wsUrl) { setVoiceError('Failed to start voice session.'); return }
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000

      const ws = new WebSocket(data.wsUrl)
      wsRef.current = ws

      const audioCtx = new AudioContext({ sampleRate })
      audioCtxRef.current = audioCtx

      ws.onopen = async () => {
        setVoiceActive(true)
        setActiveAgentId(PULSE_ID)
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate, channelCount: 1 } })
          streamRef.current = stream
          const source = audioCtx.createMediaStreamSource(stream)
          const processor = audioCtx.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor
          const silentGain = audioCtx.createGain()
          silentGain.gain.value = 0
          silentGain.connect(audioCtx.destination)
          source.connect(processor)
          processor.connect(silentGain)
          processor.onaudioprocess = (e) => {
            if (isMutedRef.current || ws.readyState !== WebSocket.OPEN) return
            const f32 = e.inputBuffer.getChannelData(0)
            const i16 = new Int16Array(f32.length)
            for (let i = 0; i < f32.length; i++) i16[i] = Math.max(-32768, Math.min(32767, Math.floor(f32[i] * 32768)))
            const b64 = btoa(String.fromCharCode(...new Uint8Array(i16.buffer)))
            ws.send(JSON.stringify({ type: 'audio', audio: b64, sampleRate }))
          }
        } catch { setVoiceError('Microphone access denied.') }
      }

      nextPlayTimeRef.current = 0
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'audio' && msg.audio) {
            const bytes = Uint8Array.from(atob(msg.audio), c => c.charCodeAt(0))
            const i16 = new Int16Array(bytes.buffer)
            const f32 = new Float32Array(i16.length)
            for (let j = 0; j < i16.length; j++) f32[j] = i16[j] / 32768
            const buf = audioCtx.createBuffer(1, f32.length, sampleRate)
            buf.copyToChannel(f32, 0)
            const src = audioCtx.createBufferSource()
            src.buffer = buf
            src.connect(audioCtx.destination)
            const now = audioCtx.currentTime
            const st = Math.max(now, nextPlayTimeRef.current)
            src.start(st)
            nextPlayTimeRef.current = st + buf.duration
          } else if (msg.type === 'transcript' && msg.text) {
            setTranscript(prev => [...prev, msg.text])
          }
        } catch { /* ignore */ }
      }

      ws.onclose = () => { setVoiceActive(false); setActiveAgentId(null) }
      ws.onerror = () => { setVoiceError('Voice connection error.'); setVoiceActive(false); setActiveAgentId(null) }
    } catch {
      setVoiceError('Failed to start voice session.')
    }
  }, [setActiveAgentId])

  const stopVoice = useCallback(() => {
    processorRef.current?.disconnect()
    streamRef.current?.getTracks().forEach(t => t.stop())
    wsRef.current?.close()
    audioCtxRef.current?.close()
    nextPlayTimeRef.current = 0
    setVoiceActive(false)
    setActiveAgentId(null)
  }, [setActiveAgentId])

  const milestoneLabel: Record<string, string> = { day7: 'Day 7 - First Week', day28: 'Day 28 - First Month', day90: 'Day 90 - Probation End' }

  const sentimentColor = (s: string) => {
    const sl = s?.toLowerCase() ?? ''
    if (sl.includes('positive')) return 'bg-emerald-100 text-emerald-700'
    if (sl.includes('negative') || sl.includes('concerning')) return 'bg-red-100 text-red-700'
    return 'bg-amber-100 text-amber-700'
  }

  return (
    <ScrollArea className="h-[calc(100vh-6rem)]">
      <div className="space-y-6 pr-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Pulse Check</h2>
          <p className="text-sm text-muted-foreground mt-1">Conduct structured voice check-ins at key milestones</p>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Start Check-in</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Employee Name</Label>
                <Input value={employeeName} onChange={e => setEmployeeName(e.target.value)} placeholder="Enter name" className="mt-1" />
              </div>
              <div>
                <Label>Milestone</Label>
                <Select value={milestone} onValueChange={setMilestone}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day7">Day 7 - First Week</SelectItem>
                    <SelectItem value="day28">Day 28 - First Month</SelectItem>
                    <SelectItem value="day90">Day 90 - Probation End</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={() => voiceActive ? stopVoice() : startVoice()} variant={voiceActive ? 'destructive' : 'default'} className="gap-2 w-full">
                  {voiceActive ? <><FiPhoneOff className="h-4 w-4" /> End Check-in</> : <><FiPhoneCall className="h-4 w-4" /> Start Check-in</>}
                </Button>
              </div>
            </div>
            {voiceError && <p className="text-sm text-destructive">{voiceError}</p>}
          </CardContent>
        </Card>

        {voiceActive && (
          <Card className="border-emerald-200 bg-emerald-50/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-sm text-emerald-600 mb-3">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                Pulse check in progress - {milestoneLabel[milestone]}
              </div>
              {transcript.length > 0 && (
                <div className="bg-white rounded-lg p-3 max-h-48 overflow-y-auto space-y-1">
                  {transcript.map((t, i) => <p key={i} className="text-sm">{t}</p>)}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Sample Results Display */}
        {showSample && !voiceActive && (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2"><HiOutlineChartBar className="h-5 w-5" /> Check-in Results</CardTitle>
                  <Badge className={sentimentColor(sampleResult.sentiment)}>{sampleResult.sentiment}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Engagement Score</span>
                    <span className="text-2xl font-bold">{sampleResult.engagement_score}<span className="text-sm text-muted-foreground font-normal">/10</span></span>
                  </div>
                  <Progress value={sampleResult.engagement_score * 10} className="h-3" />
                </div>

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-medium text-sm">Responses</h4>
                  {sampleResult.responses.map((r, i) => (
                    <div key={i} className="p-3 bg-muted/30 rounded-lg space-y-2">
                      <p className="text-sm font-medium">{r.question}</p>
                      <p className="text-sm text-muted-foreground">{r.answer}</p>
                      <Badge variant="secondary" className={`text-xs ${sentimentColor(r.sentiment)}`}>{r.sentiment}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineFlag className="h-4 w-4 text-amber-500" /> Flags</CardTitle></CardHeader>
                <CardContent>
                  {sampleResult.flags.length > 0 ? (
                    <ul className="space-y-2">
                      {sampleResult.flags.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm"><HiOutlineFlag className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />{f}</li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted-foreground">No flags raised</p>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineLightBulb className="h-4 w-4 text-blue-500" /> Recommended Actions</CardTitle></CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {sampleResult.recommended_actions.map((a, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm"><HiOutlineLightBulb className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />{a}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </ScrollArea>
  )
}
