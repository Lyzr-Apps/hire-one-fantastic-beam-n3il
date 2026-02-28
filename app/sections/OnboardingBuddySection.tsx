'use client'

import React, { useState, useRef, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import { HiOutlineChatBubbleLeftRight, HiOutlineMicrophone, HiOutlineStopCircle, HiOutlinePaperAirplane, HiOutlineUserCircle, HiOutlineCpuChip } from 'react-icons/hi2'
import { FiLoader, FiPhoneCall, FiPhoneOff } from 'react-icons/fi'

const BUDDY_ID = '69a304723dad68d04a05e740'

interface OnboardingBuddySectionProps {
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  showSample: boolean
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export default function OnboardingBuddySection({ activeAgentId, setActiveAgentId, showSample }: OnboardingBuddySectionProps) {
  const [employeeName, setEmployeeName] = useState('')
  const [startDateStr, setStartDateStr] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatLoading, setChatLoading] = useState(false)

  // Voice states
  const [voiceActive, setVoiceActive] = useState(false)
  const [voiceTranscript, setVoiceTranscript] = useState<string[]>([])
  const [voiceError, setVoiceError] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const nextPlayTimeRef = useRef(0)
  const isMutedRef = useRef(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const sampleMessages: ChatMessage[] = [
    { role: 'user', content: 'Where can I find the company handbook?' },
    { role: 'assistant', content: 'The company handbook is available in the People & Culture section of our internal wiki. You can access it at wiki.company.com/handbook. It covers everything from PTO policies to our code of conduct. Would you like me to highlight any specific section?' },
    { role: 'user', content: 'What is the dress code policy?' },
    { role: 'assistant', content: 'Our dress code is business casual. Here are the key points:\n\n- **Monday-Thursday**: Business casual (collared shirts, slacks, blouses)\n- **Friday**: Casual Friday (jeans and t-shirts are fine)\n- **Client meetings**: Business professional\n\nThe full policy is in Section 4.2 of the Employee Handbook.' },
  ]

  const displayMessages = showSample && chatMessages.length === 0 ? sampleMessages : chatMessages

  const handleSendChat = async () => {
    if (!chatInput.trim()) return
    const userMsg = chatInput.trim()
    setChatInput('')
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }])
    setChatLoading(true)
    setActiveAgentId(BUDDY_ID)
    try {
      const context = employeeName ? `Employee: ${employeeName}. ` : ''
      const result = await callAIAgent(`${context}${userMsg}`, BUDDY_ID)
      const text = result?.response?.result?.text ?? result?.response?.message ?? result?.response?.result ?? 'I could not find an answer. Please try rephrasing your question.'
      const content = typeof text === 'string' ? text : JSON.stringify(text)
      setChatMessages(prev => [...prev, { role: 'assistant', content }])
    } catch {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, an error occurred. Please try again.' }])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }

  const startVoice = useCallback(async () => {
    setVoiceError('')
    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: BUDDY_ID }),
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
            setVoiceTranscript(prev => [...prev, msg.text])
          }
        } catch { /* ignore */ }
      }

      ws.onclose = () => setVoiceActive(false)
      ws.onerror = () => { setVoiceError('Voice connection error.'); setVoiceActive(false) }
    } catch {
      setVoiceError('Failed to start voice session.')
    }
  }, [])

  const stopVoice = useCallback(() => {
    processorRef.current?.disconnect()
    streamRef.current?.getTracks().forEach(t => t.stop())
    wsRef.current?.close()
    audioCtxRef.current?.close()
    nextPlayTimeRef.current = 0
    setVoiceActive(false)
  }, [])

  function renderMarkdown(text: string) {
    if (!text) return null
    const parts = text.split(/\*\*(.*?)\*\*/g)
    const formatted = parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
    return <span>{formatted}</span>
  }

  return (
    <ScrollArea className="h-[calc(100vh-6rem)]">
      <div className="space-y-6 pr-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Onboarding Buddy</h2>
          <p className="text-sm text-muted-foreground mt-1">Your AI assistant for the first 90 days. Ask questions via text or voice.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label>Employee Name</Label>
            <Input placeholder="Enter employee name" value={employeeName} onChange={e => setEmployeeName(e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label>Start Date</Label>
            <Input type="date" value={startDateStr} onChange={e => setStartDateStr(e.target.value)} className="mt-1" />
          </div>
          <div className="flex items-end">
            <Button onClick={() => voiceActive ? stopVoice() : startVoice()} variant={voiceActive ? 'destructive' : 'outline'} className="gap-2 w-full">
              {voiceActive ? <><FiPhoneOff className="h-4 w-4" /> End Voice</> : <><FiPhoneCall className="h-4 w-4" /> Talk to Buddy</>}
            </Button>
          </div>
        </div>

        {voiceError && <p className="text-sm text-destructive">{voiceError}</p>}

        {voiceActive && (
          <Card className="border-emerald-200 bg-emerald-50/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-sm text-emerald-600 mb-3">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                Voice session active - speak to your buddy
              </div>
              {voiceTranscript.length > 0 && (
                <div className="bg-white rounded-lg p-3 max-h-40 overflow-y-auto space-y-1">
                  {voiceTranscript.map((t, i) => <p key={i} className="text-sm">{t}</p>)}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Chat Area */}
        <Card className="flex flex-col" style={{ height: voiceActive ? '40vh' : '55vh' }}>
          <CardHeader className="pb-3 flex-shrink-0">
            <CardTitle className="text-base flex items-center gap-2"><HiOutlineChatBubbleLeftRight className="h-5 w-5" /> Chat with Buddy</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col overflow-hidden p-0 px-6 pb-6">
            <div className="flex-1 overflow-y-auto space-y-4 mb-4">
              {displayMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <HiOutlineCpuChip className="h-10 w-10 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">Ask any question about company policies, processes, or your role.</p>
                </div>
              ) : (
                displayMessages.map((m, i) => (
                  <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {m.role === 'assistant' && <HiOutlineCpuChip className="h-6 w-6 text-primary mt-1 flex-shrink-0" />}
                    <div className={`max-w-[75%] rounded-xl px-4 py-3 text-sm ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                      {m.content.split('\n').map((line, li) => (
                        <p key={li} className={li > 0 ? 'mt-1' : ''}>{renderMarkdown(line)}</p>
                      ))}
                    </div>
                    {m.role === 'user' && <HiOutlineUserCircle className="h-6 w-6 text-muted-foreground mt-1 flex-shrink-0" />}
                  </div>
                ))
              )}
              {chatLoading && (
                <div className="flex gap-3 justify-start">
                  <HiOutlineCpuChip className="h-6 w-6 text-primary mt-1" />
                  <div className="bg-muted rounded-xl px-4 py-3"><FiLoader className="h-4 w-4 animate-spin" /></div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Input placeholder="Ask your onboarding buddy..." value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendChat() } }} disabled={chatLoading} />
              <Button onClick={handleSendChat} disabled={chatLoading || !chatInput.trim()} size="icon"><HiOutlinePaperAirplane className="h-4 w-4" /></Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  )
}
