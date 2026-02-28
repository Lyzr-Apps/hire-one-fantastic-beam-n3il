'use client'

import React, { useState, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { HiOutlineUserPlus, HiOutlineDocumentArrowUp, HiOutlineFunnel, HiOutlineArrowPath } from 'react-icons/hi2'
import { FiLoader, FiCheck, FiX, FiChevronRight } from 'react-icons/fi'

export interface CandidateData {
  id: string
  candidate_name: string
  email: string
  phone: string
  location: string
  summary: string
  work_experience: Array<{ company: string; title: string; start_date: string; end_date: string; description: string }>
  education: Array<{ institution: string; degree: string; field: string; start_date: string; end_date: string }>
  skills: string[]
  certifications: string[]
  overall_score: number
  skills_match: number
  experience_relevance: number
  seniority_fit: number
  achievement_quality: number
  fit_summary: string
  standout_signals: string[]
  red_flags: string[]
  recommendation: string
  current_stage: string
  next_action: string
  rejection_email_draft: string
  created_at: string
}

interface HiringPipelineSectionProps {
  candidates: CandidateData[]
  setCandidates: React.Dispatch<React.SetStateAction<CandidateData[]>>
  onSelectCandidate: (c: CandidateData) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  showSample: boolean
}

const ORCHESTRATOR_ID = '69a3041989a7585c804438fa'

const SAMPLE_CANDIDATES: CandidateData[] = [
  { id: '1', candidate_name: 'Sarah Chen', email: 'sarah.chen@email.com', phone: '+1-555-0101', location: 'San Francisco, CA', summary: 'Senior full-stack engineer with 8 years of experience in React, Node.js, and cloud infrastructure.', work_experience: [{ company: 'TechCorp', title: 'Senior Engineer', start_date: '2020', end_date: 'Present', description: 'Led development of microservices platform' }], education: [{ institution: 'Stanford University', degree: 'M.S.', field: 'Computer Science', start_date: '2014', end_date: '2016' }], skills: ['React', 'Node.js', 'AWS', 'TypeScript', 'PostgreSQL'], certifications: ['AWS Solutions Architect'], overall_score: 88, skills_match: 92, experience_relevance: 85, seniority_fit: 90, achievement_quality: 84, fit_summary: 'Strong technical background with leadership experience. Excellent culture fit.', standout_signals: ['Led team of 12 engineers', 'Open source contributor'], red_flags: [], recommendation: 'shortlist', current_stage: 'screening', next_action: 'Schedule interview', rejection_email_draft: '', created_at: '2026-02-27' },
  { id: '2', candidate_name: 'James Rodriguez', email: 'james.r@email.com', phone: '+1-555-0202', location: 'Austin, TX', summary: 'Mid-level backend developer with Python and data engineering background.', work_experience: [{ company: 'DataFlow Inc', title: 'Backend Developer', start_date: '2022', end_date: 'Present', description: 'Built ETL pipelines' }], education: [{ institution: 'UT Austin', degree: 'B.S.', field: 'Computer Science', start_date: '2018', end_date: '2022' }], skills: ['Python', 'SQL', 'Apache Spark'], certifications: [], overall_score: 65, skills_match: 60, experience_relevance: 70, seniority_fit: 55, achievement_quality: 72, fit_summary: 'Solid technical skills but limited experience for senior role.', standout_signals: ['Strong data engineering skills'], red_flags: ['May be too junior for the role'], recommendation: 'consider', current_stage: 'screening', next_action: 'Review with hiring manager', rejection_email_draft: '', created_at: '2026-02-26' },
  { id: '3', candidate_name: 'Priya Patel', email: 'priya.p@email.com', phone: '+1-555-0303', location: 'New York, NY', summary: 'Engineering manager with 10+ years building high-performance teams.', work_experience: [{ company: 'MegaTech', title: 'Engineering Manager', start_date: '2019', end_date: 'Present', description: 'Managed 3 teams across 2 time zones' }], education: [{ institution: 'MIT', degree: 'M.S.', field: 'Software Engineering', start_date: '2012', end_date: '2014' }], skills: ['Leadership', 'System Design', 'Java', 'Kubernetes', 'Agile'], certifications: ['PMP', 'Scrum Master'], overall_score: 91, skills_match: 88, experience_relevance: 95, seniority_fit: 92, achievement_quality: 90, fit_summary: 'Exceptional leadership and technical depth. Top candidate.', standout_signals: ['Built team from 5 to 25', '99.99% uptime achievement', 'Conference speaker'], red_flags: [], recommendation: 'shortlist', current_stage: 'interview', next_action: 'Prepare interview brief', rejection_email_draft: '', created_at: '2026-02-25' },
]

const STAGES = ['screening', 'interview', 'preboarding', 'onboarding']
const STAGE_LABELS: Record<string, string> = { screening: 'Screening', interview: 'Interview', preboarding: 'Pre-boarding', onboarding: 'Onboarding' }

export default function HiringPipelineSection({ candidates, setCandidates, onSelectCandidate, activeAgentId, setActiveAgentId, showSample }: HiringPipelineSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [jobDesc, setJobDesc] = useState('')
  const [resumeText, setResumeText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [filterStage, setFilterStage] = useState('all')
  const [sortBy, setSortBy] = useState('score')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const displayCandidates = showSample && candidates.length === 0 ? SAMPLE_CANDIDATES : candidates

  const handleScreenCandidate = async () => {
    if (!jobDesc.trim()) { setError('Job description is required'); return }
    if (!resumeText.trim() && !selectedFile) { setError('Provide resume text or upload a file'); return }
    setLoading(true)
    setError('')
    setActiveAgentId(ORCHESTRATOR_ID)
    try {
      let message = `Screen this candidate.\n\nJob Description:\n${jobDesc}\n\nResume:\n${resumeText}`
      let options: Record<string, any> = {}
      if (selectedFile) {
        const uploadResult = await uploadFiles(selectedFile)
        if (uploadResult?.asset_ids) {
          options = { assets: uploadResult.asset_ids }
        }
      }
      const result = await callAIAgent(message, ORCHESTRATOR_ID)
      if (result?.success) {
        const d = result?.response?.result
        const newCandidate: CandidateData = {
          id: Date.now().toString(),
          candidate_name: d?.candidate_name ?? 'Unknown',
          email: d?.email ?? '',
          phone: d?.phone ?? '',
          location: d?.location ?? '',
          summary: d?.summary ?? '',
          work_experience: Array.isArray(d?.work_experience) ? d.work_experience : [],
          education: Array.isArray(d?.education) ? d.education : [],
          skills: Array.isArray(d?.skills) ? d.skills : [],
          certifications: Array.isArray(d?.certifications) ? d.certifications : [],
          overall_score: d?.overall_score ?? 0,
          skills_match: d?.skills_match ?? 0,
          experience_relevance: d?.experience_relevance ?? 0,
          seniority_fit: d?.seniority_fit ?? 0,
          achievement_quality: d?.achievement_quality ?? 0,
          fit_summary: d?.fit_summary ?? '',
          standout_signals: Array.isArray(d?.standout_signals) ? d.standout_signals : [],
          red_flags: Array.isArray(d?.red_flags) ? d.red_flags : [],
          recommendation: d?.recommendation ?? 'consider',
          current_stage: d?.current_stage ?? 'screening',
          next_action: d?.next_action ?? '',
          rejection_email_draft: d?.rejection_email_draft ?? '',
          created_at: new Date().toISOString().split('T')[0],
        }
        setCandidates(prev => [newCandidate, ...prev])
        setDialogOpen(false)
        setJobDesc('')
        setResumeText('')
        setSelectedFile(null)
      } else {
        setError('Failed to process candidate. Please try again.')
      }
    } catch {
      setError('An error occurred during screening.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const recBadge = (rec: string) => {
    const r = rec?.toLowerCase() ?? ''
    if (r.includes('shortlist')) return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Shortlist</Badge>
    if (r.includes('reject')) return <Badge className="bg-red-100 text-red-700 border-red-200">Reject</Badge>
    return <Badge className="bg-amber-100 text-amber-700 border-amber-200">Consider</Badge>
  }

  const filtered = displayCandidates.filter(c => filterStage === 'all' || c.current_stage === filterStage)
  const sorted = [...filtered].sort((a, b) => sortBy === 'score' ? (b.overall_score - a.overall_score) : (b.created_at > a.created_at ? 1 : -1))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Hiring Pipeline</h2>
          <p className="text-sm text-muted-foreground mt-1">{displayCandidates.length} candidate{displayCandidates.length !== 1 ? 's' : ''} in pipeline</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><HiOutlineUserPlus className="h-4 w-4" /> Screen Candidate</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>Screen New Candidate</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <Label>Job Description *</Label>
                <Textarea placeholder="Paste the full job description..." value={jobDesc} onChange={e => setJobDesc(e.target.value)} rows={4} className="mt-1" />
              </div>
              <div>
                <Label>Resume Text</Label>
                <Textarea placeholder="Paste resume content here..." value={resumeText} onChange={e => setResumeText(e.target.value)} rows={4} className="mt-1" />
              </div>
              <div>
                <Label>Or Upload Resume</Label>
                <div className="flex items-center gap-2 mt-1">
                  <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={e => setSelectedFile(e.target.files?.[0] ?? null)} />
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="gap-1"><HiOutlineDocumentArrowUp className="h-4 w-4" /> Choose File</Button>
                  {selectedFile && <span className="text-sm text-muted-foreground">{selectedFile.name}</span>}
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button onClick={handleScreenCandidate} disabled={loading} className="w-full gap-2">
                {loading ? <><FiLoader className="h-4 w-4 animate-spin" /> Processing...</> : 'Screen Candidate'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <HiOutlineFunnel className="h-4 w-4 text-muted-foreground" />
          <Select value={filterStage} onValueChange={setFilterStage}>
            <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stages</SelectItem>
              {STAGES.map(s => <SelectItem key={s} value={s}>{STAGE_LABELS[s]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-32 h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="score">By Score</SelectItem>
            <SelectItem value="date">By Date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {sorted.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <HiOutlineUserPlus className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="font-medium text-lg mb-1">No candidates yet</h3>
            <p className="text-sm text-muted-foreground max-w-sm">Click "Screen Candidate" to upload a resume and job description. The AI will parse, score, and recommend candidates automatically.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sorted.map(c => (
            <Card key={c.id} className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:border-primary/30" onClick={() => onSelectCandidate(c)}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-base">{c.candidate_name}</h3>
                    <p className="text-xs text-muted-foreground">{c.location || c.email}</p>
                  </div>
                  {recBadge(c.recommendation)}
                </div>
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{c.summary}</p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Overall Score</span>
                    <span className="font-semibold">{c.overall_score}/100</span>
                  </div>
                  <Progress value={c.overall_score} className="h-2" />
                </div>
                <Separator className="my-3" />
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-xs">{STAGE_LABELS[c.current_stage] ?? c.current_stage}</Badge>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <span>View details</span>
                    <FiChevronRight className="h-3 w-3" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 mt-3">
                  {Array.isArray(c.skills) && c.skills.slice(0, 4).map((s, i) => (
                    <Badge key={i} variant="secondary" className="text-xs font-normal">{s}</Badge>
                  ))}
                  {Array.isArray(c.skills) && c.skills.length > 4 && <Badge variant="secondary" className="text-xs font-normal">+{c.skills.length - 4}</Badge>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeAgentId === ORCHESTRATOR_ID && (
        <div className="fixed bottom-4 right-4 bg-primary text-primary-foreground px-4 py-2 rounded-xl shadow-lg flex items-center gap-2 text-sm">
          <FiLoader className="h-4 w-4 animate-spin" /> Screening candidate...
        </div>
      )}
    </div>
  )
}
