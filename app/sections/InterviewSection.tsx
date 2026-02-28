'use client'

import React, { useState, useRef, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { callAIAgent } from '@/lib/aiAgent'
import { HiOutlineMicrophone, HiOutlineStopCircle, HiOutlineCalendarDays, HiOutlineChatBubbleLeftRight } from 'react-icons/hi2'
import { FiLoader, FiCheck, FiPhoneCall, FiPhoneOff } from 'react-icons/fi'

const SCHEDULER_ID = '69a3041a7dae55a11f83a1cd'
const BRIEF_ID = '69a3041aac20172aace0069f'
const DEBRIEF_ID = '69a3041a7d10af8965e14ad8'

interface InterviewSectionProps {
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  showSample: boolean
}

interface SchedulingResult {
  scheduling_status: string
  candidate_name: string
  candidate_email: string
  interviewer_email: string
  proposed_slots: Array<{ date: string; time: string; timezone: string }>
  confirmed_slot: string
  calendar_event_id: string
  email_sent: boolean
  reminders_set: boolean
  message: string
}

export default function InterviewSection({ activeAgentId, setActiveAgentId, showSample }: InterviewSectionProps) {
  const [schedForm, setSchedForm] = useState({ candidate_name: '', candidate_email: '', interviewer_email: '', role: '', preferred_dates: '' })
  const [schedLoading, setSchedLoading] = useState(false)
  const [schedResult, setSchedResult] = useState<SchedulingResult | null>(null)
  const [schedError, setSchedError] = useState('')

  // Voice states
  const [briefActive, setBriefActive] = useState(false)
  const [briefTranscript, setBriefTranscript] = useState<string[]>([])
  const [debriefActive, setDebriefActive] = useState(false)
  const [debriefTranscript, setDebriefTranscript] = useState<string[]>([])
  const [voiceError, setVoiceError] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const nextPlayTimeRef = useRef(0)
  const isMutedRef = useRef(false)

  const handleSchedule = async () => {
    if (!schedForm.candidate_email || !schedForm.interviewer_email || !schedForm.candidate_name) {
      setSchedError('Please fill in all required fields.')
      return
    }
    setSchedLoading(true)
    setSchedError('')
    setActiveAgentId(SCHEDULER_ID)
    try {
      const msg = `Schedule an interview for candidate ${schedForm.candidate_name} (${schedForm.candidate_email}) with interviewer ${schedForm.interviewer_email} for the ${schedForm.role} role. Preferred dates: ${schedForm.preferred_dates || 'any available'}.`
      const result = await callAIAgent(msg, SCHEDULER_ID)
      if (result?.success) {
        const d = result?.response?.result
        setSchedResult({
          scheduling_status: d?.scheduling_status ?? '',
          candidate_name: d?.candidate_name ?? schedForm.candidate_name,
          candidate_email: d?.candidate_email ?? schedForm.candidate_email,
          interviewer_email: d?.interviewer_email ?? schedForm.interviewer_email,
          proposed_slots: Array.isArray(d?.proposed_slots) ? d.proposed_slots : [],
          confirmed_slot: d?.confirmed_slot ?? '',
          calendar_event_id: d?.calendar_event_id ?? '',
          email_sent: d?.email_sent ?? false,
          reminders_set: d?.reminders_set ?? false,
          message: d?.message ?? '',
        })
      } else {
        setSchedError('Failed to schedule interview.')
      }
    } catch {
      setSchedError('An error occurred.')
    } finally {
      setSchedLoading(false)
      setActiveAgentId(null)
    }
  }

  const startVoice = useCallback(async (agentId: string, setActive: (v: boolean) => void, setTranscript: React.Dispatch<React.SetStateAction<string[]>>) => {
    setVoiceError('')
    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      })
      const data = await res.json()
      if (!data?.wsUrl) { setVoiceError('Failed to start voice session.'); return }
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000

      const ws = new WebSocket(data.wsUrl)
      wsRef.current = ws

      const audioCtx = new AudioContext({ sampleRate })
      audioCtxRef.current = audioCtx

      ws.onopen = async () => {
        setActive(true)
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
        } catch { /* ignore parse errors */ }
      }

      ws.onclose = () => { setActive(false) }
      ws.onerror = () => { setVoiceError('Voice connection error.'); setActive(false) }
    } catch {
      setVoiceError('Failed to start voice session.')
    }
  }, [])

  const stopVoice = useCallback((setActive: (v: boolean) => void) => {
    processorRef.current?.disconnect()
    streamRef.current?.getTracks().forEach(t => t.stop())
    wsRef.current?.close()
    audioCtxRef.current?.close()
    nextPlayTimeRef.current = 0
    setActive(false)
  }, [])

  const sampleSchedule: SchedulingResult = {
    scheduling_status: 'slots_proposed',
    candidate_name: 'Sarah Chen',
    candidate_email: 'sarah.chen@email.com',
    interviewer_email: 'manager@company.com',
    proposed_slots: [
      { date: '2026-03-03', time: '10:00 AM', timezone: 'PST' },
      { date: '2026-03-04', time: '2:00 PM', timezone: 'PST' },
      { date: '2026-03-05', time: '11:00 AM', timezone: 'PST' },
    ],
    confirmed_slot: '',
    calendar_event_id: '',
    email_sent: true,
    reminders_set: true,
    message: 'Interview scheduling email sent to candidate with 3 proposed time slots.',
  }

  const displayResult = showSample && !schedResult ? sampleSchedule : schedResult

  return (
    <ScrollArea className="h-[calc(100vh-6rem)]">
      <div className="space-y-6 pr-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Interviews</h2>
          <p className="text-sm text-muted-foreground mt-1">Schedule interviews, get AI briefs, and capture debriefs</p>
        </div>

        <Tabs defaultValue="schedule" className="space-y-4">
          <TabsList><TabsTrigger value="schedule">Schedule</TabsTrigger><TabsTrigger value="brief">Interview Brief</TabsTrigger><TabsTrigger value="debrief">Debrief</TabsTrigger></TabsList>

          <TabsContent value="schedule" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineCalendarDays className="h-5 w-5" /> Schedule Interview</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div><Label>Candidate Name *</Label><Input placeholder="Sarah Chen" value={schedForm.candidate_name} onChange={e => setSchedForm(p => ({ ...p, candidate_name: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Candidate Email *</Label><Input type="email" placeholder="sarah@email.com" value={schedForm.candidate_email} onChange={e => setSchedForm(p => ({ ...p, candidate_email: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Interviewer Email *</Label><Input type="email" placeholder="interviewer@company.com" value={schedForm.interviewer_email} onChange={e => setSchedForm(p => ({ ...p, interviewer_email: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Role</Label><Input placeholder="Senior Engineer" value={schedForm.role} onChange={e => setSchedForm(p => ({ ...p, role: e.target.value }))} className="mt-1" /></div>
                </div>
                <div><Label>Preferred Dates</Label><Input placeholder="Next week, mornings preferred" value={schedForm.preferred_dates} onChange={e => setSchedForm(p => ({ ...p, preferred_dates: e.target.value }))} className="mt-1" /></div>
                {schedError && <p className="text-sm text-destructive">{schedError}</p>}
                <Button onClick={handleSchedule} disabled={schedLoading} className="gap-2">
                  {schedLoading ? <><FiLoader className="h-4 w-4 animate-spin" /> Scheduling...</> : <><HiOutlineCalendarDays className="h-4 w-4" /> Schedule Interview</>}
                </Button>
              </CardContent>
            </Card>

            {displayResult && (
              <Card>
                <CardHeader><CardTitle className="text-base">Scheduling Result</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">{displayResult.scheduling_status}</Badge>
                    {displayResult.email_sent && <Badge className="bg-emerald-100 text-emerald-700"><FiCheck className="h-3 w-3 mr-1" /> Email Sent</Badge>}
                    {displayResult.reminders_set && <Badge className="bg-blue-100 text-blue-700"><FiCheck className="h-3 w-3 mr-1" /> Reminders Set</Badge>}
                  </div>
                  <p className="text-sm">{displayResult.message}</p>
                  {Array.isArray(displayResult.proposed_slots) && displayResult.proposed_slots.length > 0 && (
                    <div>
                      <h4 className="font-medium text-sm mb-2">Proposed Slots</h4>
                      <div className="space-y-2">
                        {displayResult.proposed_slots.map((s, i) => (
                          <div key={i} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg text-sm">
                            <HiOutlineCalendarDays className="h-4 w-4 text-muted-foreground" />
                            <span>{s.date} at {s.time}</span>
                            <Badge variant="secondary" className="text-xs">{s.timezone}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {displayResult.confirmed_slot && (
                    <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                      <p className="text-sm font-medium text-emerald-700">Confirmed: {displayResult.confirmed_slot}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="brief" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineChatBubbleLeftRight className="h-5 w-5" /> Interview Brief (Voice)</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Start a voice session to receive an AI-generated interview brief with tailored questions and candidate insights.</p>
                {voiceError && <p className="text-sm text-destructive">{voiceError}</p>}
                <Button onClick={() => briefActive ? stopVoice(setBriefActive) : startVoice(BRIEF_ID, setBriefActive, setBriefTranscript)} variant={briefActive ? 'destructive' : 'default'} className="gap-2">
                  {briefActive ? <><FiPhoneOff className="h-4 w-4" /> End Brief Session</> : <><FiPhoneCall className="h-4 w-4" /> Listen to Brief</>}
                </Button>
                {briefActive && (
                  <div className="flex items-center gap-2 text-sm text-emerald-600">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    Voice session active - listening...
                  </div>
                )}
                {briefTranscript.length > 0 && (
                  <div className="space-y-2 mt-4">
                    <h4 className="font-medium text-sm">Transcript</h4>
                    <div className="bg-muted/50 rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
                      {briefTranscript.map((t, i) => <p key={i} className="text-sm">{t}</p>)}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="debrief" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineMicrophone className="h-5 w-5" /> Interview Debrief (Voice)</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Start a voice session to share your interview impressions. The AI will capture and structure your feedback into a debrief report.</p>
                {voiceError && <p className="text-sm text-destructive">{voiceError}</p>}
                <Button onClick={() => debriefActive ? stopVoice(setDebriefActive) : startVoice(DEBRIEF_ID, setDebriefActive, setDebriefTranscript)} variant={debriefActive ? 'destructive' : 'default'} className="gap-2">
                  {debriefActive ? <><HiOutlineStopCircle className="h-4 w-4" /> End Debrief</> : <><HiOutlineMicrophone className="h-4 w-4" /> Start Debrief</>}
                </Button>
                {debriefActive && (
                  <div className="flex items-center gap-2 text-sm text-emerald-600">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                    Recording debrief - speak your impressions...
                  </div>
                )}
                {debriefTranscript.length > 0 && (
                  <div className="space-y-2 mt-4">
                    <h4 className="font-medium text-sm">Debrief Transcript</h4>
                    <div className="bg-muted/50 rounded-lg p-4 max-h-64 overflow-y-auto space-y-2">
                      {debriefTranscript.map((t, i) => <p key={i} className="text-sm">{t}</p>)}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </ScrollArea>
  )
}
