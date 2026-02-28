'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { callAIAgent } from '@/lib/aiAgent'
import { getDocuments, uploadAndTrainDocument, deleteDocuments } from '@/lib/ragKnowledgeBase'
import { HiOutlineEnvelope, HiOutlineDocumentText, HiOutlineCloudArrowUp, HiOutlineTrash, HiOutlineClock, HiOutlineCheckCircle, HiOutlineBookOpen } from 'react-icons/hi2'
import { FiLoader, FiCheck, FiX, FiSend, FiEdit } from 'react-icons/fi'

const PREBOARDING_ID = '69a3044c9584b911c2613425'
const PREREAD_ID = '69a3044cac20172aace006a1'
const RAG_ID = '69a30398f572c99c0ffbf88f'

interface PreboardingSectionProps {
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  showSample: boolean
}

interface TouchpointData {
  day: number
  touchpoint: string
  status: string
  sent_at: string
}

interface PreboardingResult {
  candidate_name: string
  role: string
  start_date: string
  current_day: number
  touchpoint_type: string
  email_subject: string
  email_body: string
  status: string
  sequence_progress: TouchpointData[]
  next_touchpoint: string
  message: string
}

interface PrereadDoc {
  title: string
  category: string
  relevance_score: number
  context_note: string
  reading_time_minutes: number
}

interface PrereadResult {
  role: string
  department: string
  seniority_level: string
  curated_documents: PrereadDoc[]
  total_reading_time: number
  summary: string
}

interface KBDoc {
  id?: string
  fileName: string
  fileType: string
  status?: string
  uploadedAt?: string
}

export default function PreboardingSection({ activeAgentId, setActiveAgentId, showSample }: PreboardingSectionProps) {
  const [form, setForm] = useState({ candidate_name: '', candidate_email: '', role: '', start_date: '', manager_name: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PreboardingResult | null>(null)

  const [prereadLoading, setPrereadLoading] = useState(false)
  const [prereadResult, setPrereadResult] = useState<PrereadResult | null>(null)

  const [kbDocs, setKbDocs] = useState<KBDoc[]>([])
  const [kbLoading, setKbLoading] = useState(false)
  const [uploadingFile, setUploadingFile] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => { loadKBDocs() }, [])

  const loadKBDocs = async () => {
    setKbLoading(true)
    try {
      const res = await getDocuments(RAG_ID)
      if (res?.success && Array.isArray(res?.documents)) {
        setKbDocs(res.documents)
      }
    } catch { /* ignore */ }
    setKbLoading(false)
  }

  const handleUploadDoc = async (file: File) => {
    setUploadingFile(true)
    try {
      await uploadAndTrainDocument(RAG_ID, file)
      await loadKBDocs()
    } catch { /* ignore */ }
    setUploadingFile(false)
  }

  const handleDeleteDoc = async (docId: string) => {
    try {
      await deleteDocuments(RAG_ID, [docId])
      await loadKBDocs()
    } catch { /* ignore */ }
  }

  const handleGenerate = async () => {
    if (!form.candidate_name || !form.role || !form.start_date) {
      setError('Please fill in candidate name, role, and start date.')
      return
    }
    setLoading(true)
    setError('')
    setActiveAgentId(PREBOARDING_ID)
    try {
      const msg = `Generate the pre-boarding email sequence for ${form.candidate_name} (${form.candidate_email}), starting as ${form.role} on ${form.start_date}. Manager: ${form.manager_name || 'TBD'}.`
      const res = await callAIAgent(msg, PREBOARDING_ID)
      if (res?.success) {
        const d = res?.response?.result
        setResult({
          candidate_name: d?.candidate_name ?? form.candidate_name,
          role: d?.role ?? form.role,
          start_date: d?.start_date ?? form.start_date,
          current_day: d?.current_day ?? 0,
          touchpoint_type: d?.touchpoint_type ?? '',
          email_subject: d?.email_subject ?? '',
          email_body: d?.email_body ?? '',
          status: d?.status ?? '',
          sequence_progress: Array.isArray(d?.sequence_progress) ? d.sequence_progress : [],
          next_touchpoint: d?.next_touchpoint ?? '',
          message: d?.message ?? '',
        })
      } else {
        setError('Failed to generate sequence.')
      }
    } catch {
      setError('An error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const handlePreread = async () => {
    setPrereadLoading(true)
    setActiveAgentId(PREREAD_ID)
    try {
      const msg = `Generate a pre-read package for the ${form.role || 'new hire'} role.`
      const res = await callAIAgent(msg, PREREAD_ID)
      if (res?.success) {
        const d = res?.response?.result
        setPrereadResult({
          role: d?.role ?? form.role,
          department: d?.department ?? '',
          seniority_level: d?.seniority_level ?? '',
          curated_documents: Array.isArray(d?.curated_documents) ? d.curated_documents : [],
          total_reading_time: d?.total_reading_time ?? 0,
          summary: d?.summary ?? '',
        })
      }
    } catch { /* ignore */ }
    setPrereadLoading(false)
    setActiveAgentId(null)
  }

  const TOUCHPOINT_DAYS = [0, 2, 5, 8, 12, 13]
  const TOUCHPOINT_LABELS: Record<number, string> = { 0: 'Welcome & Logistics', 2: 'Team Introduction', 5: 'Role Preview', 8: 'Pre-read Package', 12: 'First Week Preview', 13: 'Final Checklist' }

  const sampleResult: PreboardingResult = {
    candidate_name: 'Sarah Chen', role: 'Senior Engineer', start_date: '2026-03-15', current_day: 0,
    touchpoint_type: 'Welcome & Logistics', email_subject: 'Welcome to the team, Sarah!',
    email_body: 'Hi Sarah,\n\nWe are thrilled to welcome you to the Engineering team! Your start date is March 15, 2026.\n\nHere are a few things to prepare:\n- Complete your onboarding paperwork\n- Set up your equipment (a laptop will be shipped to you)\n- Review the team handbook\n\nLooking forward to having you on board!\n\nBest,\nHiring Team',
    status: 'draft', sequence_progress: [
      { day: 0, touchpoint: 'Welcome & Logistics', status: 'draft', sent_at: '' },
      { day: 2, touchpoint: 'Team Introduction', status: 'pending', sent_at: '' },
      { day: 5, touchpoint: 'Role Preview', status: 'pending', sent_at: '' },
      { day: 8, touchpoint: 'Pre-read Package', status: 'pending', sent_at: '' },
      { day: 12, touchpoint: 'First Week Preview', status: 'pending', sent_at: '' },
      { day: 13, touchpoint: 'Final Checklist', status: 'pending', sent_at: '' },
    ], next_touchpoint: 'Team Introduction on Day 2', message: 'Pre-boarding sequence generated. Day 0 email is ready for review.'
  }

  const samplePreread: PrereadResult = {
    role: 'Senior Engineer', department: 'Engineering', seniority_level: 'Senior',
    curated_documents: [
      { title: 'Engineering Handbook', category: 'Team Docs', relevance_score: 95, context_note: 'Core reference for coding standards, review process, and deployment workflows.', reading_time_minutes: 15 },
      { title: 'Architecture Overview', category: 'Technical', relevance_score: 90, context_note: 'High-level system architecture and service dependencies.', reading_time_minutes: 20 },
      { title: 'Company Values & Culture', category: 'Culture', relevance_score: 85, context_note: 'Our mission, values, and how we work together as a team.', reading_time_minutes: 10 },
    ], total_reading_time: 45, summary: 'Curated 3 essential documents for the Senior Engineer role in Engineering.'
  }

  const displayResult = showSample && !result ? sampleResult : result
  const displayPreread = showSample && !prereadResult ? samplePreread : prereadResult

  return (
    <ScrollArea className="h-[calc(100vh-6rem)]">
      <div className="space-y-6 pr-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Pre-boarding</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage the 14-day email sequence, pre-read packages, and knowledge base</p>
        </div>

        <Tabs defaultValue="sequence" className="space-y-4">
          <TabsList><TabsTrigger value="sequence">Email Sequence</TabsTrigger><TabsTrigger value="preread">Pre-read Package</TabsTrigger><TabsTrigger value="kb">Knowledge Base</TabsTrigger></TabsList>

          <TabsContent value="sequence" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Generate Pre-boarding Sequence</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div><Label>Candidate Name *</Label><Input value={form.candidate_name} onChange={e => setForm(p => ({ ...p, candidate_name: e.target.value }))} placeholder="Sarah Chen" className="mt-1" /></div>
                  <div><Label>Candidate Email</Label><Input type="email" value={form.candidate_email} onChange={e => setForm(p => ({ ...p, candidate_email: e.target.value }))} placeholder="sarah@email.com" className="mt-1" /></div>
                  <div><Label>Role *</Label><Input value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))} placeholder="Senior Engineer" className="mt-1" /></div>
                  <div><Label>Start Date *</Label><Input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} className="mt-1" /></div>
                  <div><Label>Manager Name</Label><Input value={form.manager_name} onChange={e => setForm(p => ({ ...p, manager_name: e.target.value }))} placeholder="Alex Johnson" className="mt-1" /></div>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button onClick={handleGenerate} disabled={loading} className="gap-2">
                  {loading ? <><FiLoader className="h-4 w-4 animate-spin" /> Generating...</> : <><HiOutlineEnvelope className="h-4 w-4" /> Generate Sequence</>}
                </Button>
              </CardContent>
            </Card>

            {displayResult && (
              <>
                <Card>
                  <CardHeader><CardTitle className="text-base">Sequence Timeline</CardTitle></CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {Array.isArray(displayResult.sequence_progress) && displayResult.sequence_progress.map((tp, i) => (
                        <div key={i} className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg">
                          <div className="w-12 h-12 rounded-full flex items-center justify-center bg-card border-2 border-border text-sm font-semibold">D{tp.day}</div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">{tp.touchpoint}</p>
                            {tp.sent_at && <p className="text-xs text-muted-foreground">Sent: {tp.sent_at}</p>}
                          </div>
                          <Badge variant={tp.status === 'sent' ? 'default' : tp.status === 'draft' ? 'secondary' : 'outline'} className="text-xs">
                            {tp.status === 'sent' && <FiCheck className="h-3 w-3 mr-1" />}{tp.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                    {displayResult.next_touchpoint && <p className="text-sm text-muted-foreground mt-3">Next: {displayResult.next_touchpoint}</p>}
                  </CardContent>
                </Card>

                {displayResult.email_subject && (
                  <Card>
                    <CardHeader><CardTitle className="text-base">Email Preview - Day {displayResult.current_day}</CardTitle></CardHeader>
                    <CardContent className="space-y-3">
                      <div className="bg-muted/50 rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">Subject:</p>
                        <p className="font-medium text-sm mb-3">{displayResult.email_subject}</p>
                        <Separator className="mb-3" />
                        <div className="text-sm whitespace-pre-wrap">{displayResult.email_body}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="gap-1"><FiSend className="h-3 w-3" /> Approve & Send</Button>
                        <Button size="sm" variant="outline" className="gap-1"><FiEdit className="h-3 w-3" /> Edit</Button>
                        <Button size="sm" variant="ghost" className="gap-1"><FiX className="h-3 w-3" /> Skip</Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="preread" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineBookOpen className="h-5 w-5" /> Pre-read Package</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">Generate a curated reading package from the company knowledge base for the new hire.</p>
                <Button onClick={handlePreread} disabled={prereadLoading} className="gap-2">
                  {prereadLoading ? <><FiLoader className="h-4 w-4 animate-spin" /> Generating...</> : <><HiOutlineDocumentText className="h-4 w-4" /> Generate Pre-read</>}
                </Button>
              </CardContent>
            </Card>

            {displayPreread && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Curated Documents</CardTitle>
                    <Badge variant="secondary">{displayPreread.total_reading_time} min total</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {displayPreread.summary && <p className="text-sm text-muted-foreground">{displayPreread.summary}</p>}
                  <div className="space-y-3">
                    {Array.isArray(displayPreread.curated_documents) && displayPreread.curated_documents.map((doc, i) => (
                      <div key={i} className="p-4 bg-muted/30 rounded-lg border">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h4 className="font-medium text-sm">{doc.title}</h4>
                            <Badge variant="outline" className="text-xs mt-1">{doc.category}</Badge>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-semibold">{doc.relevance_score}%</div>
                            <p className="text-xs text-muted-foreground">{doc.reading_time_minutes} min</p>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground">{doc.context_note}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="kb" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2"><HiOutlineCloudArrowUp className="h-5 w-5" /> Knowledge Base</CardTitle>
                  <Button variant="outline" size="sm" onClick={loadKBDocs} className="gap-1"><FiLoader className={`h-3 w-3 ${kbLoading ? 'animate-spin' : ''}`} /> Refresh</Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleUploadDoc(f) }} />
                  <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploadingFile} className="gap-2 w-full border-dashed">
                    {uploadingFile ? <><FiLoader className="h-4 w-4 animate-spin" /> Uploading...</> : <><HiOutlineCloudArrowUp className="h-4 w-4" /> Upload Document (PDF, DOCX, TXT)</>}
                  </Button>
                </div>
                <Separator />
                {kbDocs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No documents in knowledge base yet.</p>
                ) : (
                  <div className="space-y-2">
                    {kbDocs.map((doc, i) => (
                      <div key={doc.id ?? i} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                        <div className="flex items-center gap-3">
                          <HiOutlineDocumentText className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium">{doc.fileName}</p>
                            <p className="text-xs text-muted-foreground">{doc.fileType} {doc.status ? `| ${doc.status}` : ''}</p>
                          </div>
                        </div>
                        {doc.id && (
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteDoc(doc.id as string)} className="text-destructive hover:text-destructive">
                            <HiOutlineTrash className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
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
