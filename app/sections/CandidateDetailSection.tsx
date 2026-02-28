'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { HiOutlineArrowLeft, HiOutlineEnvelope, HiOutlinePhone, HiOutlineMapPin, HiOutlineBriefcase, HiOutlineAcademicCap, HiOutlineCheckBadge, HiOutlineExclamationTriangle, HiOutlineSparkles } from 'react-icons/hi2'
import { FiCalendar, FiMessageSquare, FiSend, FiClipboard } from 'react-icons/fi'

import type { CandidateData } from './HiringPipelineSection'

interface CandidateDetailSectionProps {
  candidate: CandidateData
  onBack: () => void
  onNavigateTo: (view: string) => void
}

const STAGE_LABELS: Record<string, string> = { screening: 'Screening', interview: 'Interview', preboarding: 'Pre-boarding', onboarding: 'Onboarding' }
const STAGES = ['screening', 'interview', 'preboarding', 'onboarding']

function ScoreBar({ label, value }: { label: string; value: number }) {
  const color = value >= 80 ? 'bg-emerald-500' : value >= 60 ? 'bg-amber-500' : 'bg-red-500'
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{value}/100</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{line.slice(2)}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{line}</p>
      })}
    </div>
  )
}

export default function CandidateDetailSection({ candidate, onBack, onNavigateTo }: CandidateDetailSectionProps) {
  const c = candidate
  const stageIdx = STAGES.indexOf(c.current_stage?.toLowerCase() ?? '')

  const recColor = () => {
    const r = c.recommendation?.toLowerCase() ?? ''
    if (r.includes('shortlist')) return 'bg-emerald-100 text-emerald-700 border-emerald-200'
    if (r.includes('reject')) return 'bg-red-100 text-red-700 border-red-200'
    return 'bg-amber-100 text-amber-700 border-amber-200'
  }

  return (
    <ScrollArea className="h-[calc(100vh-6rem)]">
      <div className="space-y-6 pr-4">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1 -ml-2">
          <HiOutlineArrowLeft className="h-4 w-4" /> Back to Pipeline
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Profile */}
          <div className="lg:col-span-2 space-y-6">
            {/* Header Card */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h2 className="text-2xl font-semibold">{c.candidate_name}</h2>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-muted-foreground">
                      {c.email && <span className="flex items-center gap-1"><HiOutlineEnvelope className="h-4 w-4" />{c.email}</span>}
                      {c.phone && <span className="flex items-center gap-1"><HiOutlinePhone className="h-4 w-4" />{c.phone}</span>}
                      {c.location && <span className="flex items-center gap-1"><HiOutlineMapPin className="h-4 w-4" />{c.location}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="text-3xl font-bold">{c.overall_score}<span className="text-lg text-muted-foreground font-normal">/100</span></div>
                    <Badge className={recColor()}>{c.recommendation}</Badge>
                  </div>
                </div>
                {c.summary && <p className="text-sm text-muted-foreground leading-relaxed">{c.summary}</p>}
              </CardContent>
            </Card>

            {/* Scoring Dimensions */}
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Scoring Breakdown</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <ScoreBar label="Skills Match" value={c.skills_match} />
                <ScoreBar label="Experience Relevance" value={c.experience_relevance} />
                <ScoreBar label="Seniority Fit" value={c.seniority_fit} />
                <ScoreBar label="Achievement Quality" value={c.achievement_quality} />
              </CardContent>
            </Card>

            {/* Fit Summary */}
            {c.fit_summary && (
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base">Fit Summary</CardTitle></CardHeader>
                <CardContent>{renderMarkdown(c.fit_summary)}</CardContent>
              </Card>
            )}

            {/* Signals */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><HiOutlineSparkles className="h-4 w-4 text-emerald-500" /> Standout Signals</CardTitle></CardHeader>
                <CardContent>
                  {Array.isArray(c.standout_signals) && c.standout_signals.length > 0 ? (
                    <ul className="space-y-2">
                      {c.standout_signals.map((s, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm"><HiOutlineCheckBadge className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />{s}</li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted-foreground">No standout signals identified</p>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><HiOutlineExclamationTriangle className="h-4 w-4 text-red-500" /> Red Flags</CardTitle></CardHeader>
                <CardContent>
                  {Array.isArray(c.red_flags) && c.red_flags.length > 0 ? (
                    <ul className="space-y-2">
                      {c.red_flags.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm"><HiOutlineExclamationTriangle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />{f}</li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted-foreground">No red flags identified</p>}
                </CardContent>
              </Card>
            </div>

            {/* Experience & Education */}
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><HiOutlineBriefcase className="h-4 w-4" /> Work Experience</CardTitle></CardHeader>
              <CardContent>
                {Array.isArray(c.work_experience) && c.work_experience.length > 0 ? (
                  <div className="space-y-4">
                    {c.work_experience.map((w, i) => (
                      <div key={i} className="border-l-2 border-primary/20 pl-4">
                        <h4 className="font-medium text-sm">{w.title}</h4>
                        <p className="text-sm text-muted-foreground">{w.company} | {w.start_date} - {w.end_date}</p>
                        {w.description && <p className="text-sm mt-1">{w.description}</p>}
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No work experience data</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><HiOutlineAcademicCap className="h-4 w-4" /> Education</CardTitle></CardHeader>
              <CardContent>
                {Array.isArray(c.education) && c.education.length > 0 ? (
                  <div className="space-y-3">
                    {c.education.map((e, i) => (
                      <div key={i} className="border-l-2 border-primary/20 pl-4">
                        <h4 className="font-medium text-sm">{e.degree} in {e.field}</h4>
                        <p className="text-sm text-muted-foreground">{e.institution} | {e.start_date} - {e.end_date}</p>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No education data</p>}
              </CardContent>
            </Card>

            {/* Skills & Certs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base">Skills</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(c.skills) && c.skills.map((s, i) => <Badge key={i} variant="secondary">{s}</Badge>)}
                    {(!Array.isArray(c.skills) || c.skills.length === 0) && <p className="text-sm text-muted-foreground">No skills listed</p>}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base">Certifications</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(c.certifications) && c.certifications.map((cert, i) => <Badge key={i} variant="outline">{cert}</Badge>)}
                    {(!Array.isArray(c.certifications) || c.certifications.length === 0) && <p className="text-sm text-muted-foreground">No certifications listed</p>}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right Column - Actions & Timeline */}
          <div className="space-y-6">
            {/* Stage Timeline */}
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Pipeline Stage</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {STAGES.map((s, i) => {
                    const isActive = i === stageIdx
                    const isPast = i < stageIdx
                    return (
                      <div key={s} className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium border-2 ${isActive ? 'border-primary bg-primary text-primary-foreground' : isPast ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-muted bg-muted/50 text-muted-foreground'}`}>
                          {i + 1}
                        </div>
                        <span className={`text-sm ${isActive ? 'font-semibold' : isPast ? 'text-emerald-700' : 'text-muted-foreground'}`}>{STAGE_LABELS[s]}</span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Next Action */}
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Next Action</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm mb-4">{c.next_action || 'No action required at this time'}</p>
                <div className="space-y-2">
                  {(c.current_stage === 'screening') && (
                    <Button className="w-full gap-2" onClick={() => onNavigateTo('interviews')}><FiCalendar className="h-4 w-4" /> Schedule Interview</Button>
                  )}
                  {(c.current_stage === 'interview') && (
                    <>
                      <Button className="w-full gap-2" onClick={() => onNavigateTo('interviews')}><FiClipboard className="h-4 w-4" /> View Brief / Start Debrief</Button>
                    </>
                  )}
                  {(c.current_stage === 'preboarding') && (
                    <Button className="w-full gap-2" onClick={() => onNavigateTo('preboarding')}><FiSend className="h-4 w-4" /> Start Pre-boarding</Button>
                  )}
                  {(c.current_stage === 'onboarding') && (
                    <Button className="w-full gap-2" onClick={() => onNavigateTo('buddy')}><FiMessageSquare className="h-4 w-4" /> Open Buddy / Pulse Check</Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Rejection Draft */}
            {c.rejection_email_draft && (
              <Card className="border-red-200">
                <CardHeader className="pb-3"><CardTitle className="text-base text-red-700">Rejection Email Draft</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-sm bg-red-50 p-3 rounded-lg border border-red-100">{renderMarkdown(c.rejection_email_draft)}</div>
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" variant="destructive" className="gap-1"><FiSend className="h-3 w-3" /> Send</Button>
                    <Button size="sm" variant="outline">Edit</Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </ScrollArea>
  )
}
