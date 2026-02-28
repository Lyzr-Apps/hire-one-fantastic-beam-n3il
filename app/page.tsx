'use client'

import React, { useState } from 'react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { HiOutlineUserGroup, HiOutlineCalendarDays, HiOutlineEnvelope, HiOutlineChatBubbleLeftRight, HiOutlineChartBarSquare, HiOutlineMicrophone, HiOutlineIdentification, HiOutlineCpuChip } from 'react-icons/hi2'
import { FiChevronDown, FiChevronRight } from 'react-icons/fi'

import HiringPipelineSection from './sections/HiringPipelineSection'
import CandidateDetailSection from './sections/CandidateDetailSection'
import InterviewSection from './sections/InterviewSection'
import PreboardingSection from './sections/PreboardingSection'
import OnboardingBuddySection from './sections/OnboardingBuddySection'
import PulseCheckSection from './sections/PulseCheckSection'
import HRDashboardSection from './sections/HRDashboardSection'

import type { CandidateData } from './sections/HiringPipelineSection'

const THEME_VARS = {
  '--background': '0 0% 100%',
  '--foreground': '222 47% 11%',
  '--card': '0 0% 98%',
  '--card-foreground': '222 47% 11%',
  '--primary': '222 47% 11%',
  '--primary-foreground': '210 40% 98%',
  '--secondary': '210 40% 96%',
  '--secondary-foreground': '222 47% 11%',
  '--accent': '210 40% 92%',
  '--muted': '210 40% 94%',
  '--muted-foreground': '215 16% 47%',
  '--border': '214 32% 91%',
  '--input': '214 32% 85%',
  '--destructive': '0 84% 60%',
  '--ring': '222 47% 11%',
  '--radius': '0.875rem',
  '--chart-1': '12 76% 61%',
  '--chart-2': '173 58% 39%',
  '--chart-3': '197 37% 24%',
  '--chart-4': '43 74% 66%',
  '--chart-5': '27 87% 67%',
} as React.CSSProperties

const AGENTS_INFO = [
  { id: '69a3041989a7585c804438fa', name: 'HIRE Orchestrator', type: 'json' },
  { id: '69a30399e7d556f541c6d696', name: 'Resume Parser', type: 'json' },
  { id: '69a303aa9584b911c261341f', name: 'Candidate Scoring', type: 'json' },
  { id: '69a3041a7dae55a11f83a1cd', name: 'Interview Scheduler', type: 'json' },
  { id: '69a3041aac20172aace0069f', name: 'Interview Brief', type: 'voice' },
  { id: '69a3041a7d10af8965e14ad8', name: 'Interview Debrief', type: 'voice' },
  { id: '69a3044c9584b911c2613425', name: 'Pre-boarding', type: 'json' },
  { id: '69a3044cac20172aace006a1', name: 'Pre-read Package', type: 'json' },
  { id: '69a304723dad68d04a05e740', name: 'Onboarding Buddy', type: 'voice' },
  { id: '69a3044c89a7585c804438fe', name: 'Pulse Check', type: 'voice' },
  { id: '69a3047221bc5fff54108aca', name: 'HR Intelligence', type: 'json' },
]

type ViewType = 'pipeline' | 'candidate' | 'interviews' | 'preboarding' | 'buddy' | 'pulse' | 'dashboard'

interface NavItem { id: ViewType; label: string; icon: React.ReactNode; stage: number }

const NAV_ITEMS: NavItem[] = [
  { id: 'pipeline', label: 'Pipeline', icon: <HiOutlineUserGroup className="h-5 w-5" />, stage: 1 },
  { id: 'interviews', label: 'Interviews', icon: <HiOutlineCalendarDays className="h-5 w-5" />, stage: 2 },
  { id: 'preboarding', label: 'Pre-boarding', icon: <HiOutlineEnvelope className="h-5 w-5" />, stage: 3 },
  { id: 'buddy', label: 'Buddy', icon: <HiOutlineChatBubbleLeftRight className="h-5 w-5" />, stage: 4 },
  { id: 'pulse', label: 'Pulse Check', icon: <HiOutlineMicrophone className="h-5 w-5" />, stage: 4 },
  { id: 'dashboard', label: 'HR Intelligence', icon: <HiOutlineChartBarSquare className="h-5 w-5" />, stage: 0 },
]

const STAGE_LABELS: Record<number, string> = { 0: 'Analytics', 1: 'Screening', 2: 'Interview', 3: 'Pre-boarding', 4: 'Onboarding' }

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: string }> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function Page() {
  const [activeView, setActiveView] = useState<ViewType>('pipeline')
  const [candidates, setCandidates] = useState<CandidateData[]>([])
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateData | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSample, setShowSample] = useState(false)
  const [showAgents, setShowAgents] = useState(false)

  const handleSelectCandidate = (c: CandidateData) => {
    setSelectedCandidate(c)
    setActiveView('candidate')
  }

  const handleNavigateTo = (view: string) => {
    setActiveView(view as ViewType)
  }

  const handleBackFromCandidate = () => {
    setSelectedCandidate(null)
    setActiveView('pipeline')
  }

  const viewLabel = () => {
    const labels: Record<ViewType, string> = {
      pipeline: 'Hiring Pipeline', candidate: 'Candidate Detail', interviews: 'Interviews',
      preboarding: 'Pre-boarding', buddy: 'Onboarding Buddy', pulse: 'Pulse Check', dashboard: 'HR Intelligence',
    }
    return labels[activeView] ?? ''
  }

  const groupedNav = [1, 2, 3, 4, 0].map(stage => ({
    stage,
    label: STAGE_LABELS[stage],
    items: NAV_ITEMS.filter(n => n.stage === stage),
  }))

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside className="w-64 border-r border-border flex flex-col flex-shrink-0" style={{ background: 'hsl(210 40% 97%)' }}>
          <div className="p-5 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <HiOutlineIdentification className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight" style={{ letterSpacing: '-0.01em' }}>HIRE.ONE</h1>
                <p className="text-[10px] text-muted-foreground leading-none">AI Hiring & Onboarding</p>
              </div>
            </div>
          </div>

          <ScrollArea className="flex-1 py-3">
            <nav className="px-3 space-y-4">
              {groupedNav.map(group => (
                <div key={group.stage}>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">{group.label}</p>
                  <div className="space-y-0.5">
                    {group.items.map(item => (
                      <button key={item.id} onClick={() => setActiveView(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${activeView === item.id ? 'bg-primary text-primary-foreground font-medium shadow-sm' : 'text-foreground/70 hover:bg-accent hover:text-foreground'}`}>
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </ScrollArea>

          {/* Agent Status */}
          <div className="border-t border-border p-3">
            <button onClick={() => setShowAgents(!showAgents)} className="w-full flex items-center justify-between px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <span className="flex items-center gap-2"><HiOutlineCpuChip className="h-4 w-4" /> Agents ({AGENTS_INFO.length})</span>
              {showAgents ? <FiChevronDown className="h-3 w-3" /> : <FiChevronRight className="h-3 w-3" />}
            </button>
            {showAgents && (
              <div className="mt-1 space-y-1 max-h-48 overflow-y-auto px-1">
                {AGENTS_INFO.map(a => (
                  <div key={a.id} className="flex items-center justify-between px-2 py-1.5 rounded-lg text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${activeAgentId === a.id ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                      <span className="text-foreground/80 truncate max-w-[130px]">{a.name}</span>
                    </div>
                    <Badge variant="secondary" className="text-[9px] px-1.5 py-0">{a.type}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border flex items-center justify-between px-6 flex-shrink-0">
            <h2 className="text-base font-semibold">{viewLabel()}</h2>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
              <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
            </div>
          </header>

          <div className="flex-1 overflow-hidden p-6">
            {activeView === 'pipeline' && (
              <HiringPipelineSection candidates={candidates} setCandidates={setCandidates} onSelectCandidate={handleSelectCandidate} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} showSample={showSample} />
            )}

            {activeView === 'candidate' && selectedCandidate && (
              <CandidateDetailSection candidate={selectedCandidate} onBack={handleBackFromCandidate} onNavigateTo={handleNavigateTo} />
            )}

            {activeView === 'interviews' && (
              <InterviewSection activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} showSample={showSample} />
            )}

            {activeView === 'preboarding' && (
              <PreboardingSection activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} showSample={showSample} />
            )}

            {activeView === 'buddy' && (
              <OnboardingBuddySection activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} showSample={showSample} />
            )}

            {activeView === 'pulse' && (
              <PulseCheckSection activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} showSample={showSample} />
            )}

            {activeView === 'dashboard' && (
              <HRDashboardSection activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} showSample={showSample} />
            )}

            {activeView === 'candidate' && !selectedCandidate && (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <HiOutlineUserGroup className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <h3 className="font-medium text-lg mb-1">No candidate selected</h3>
                <p className="text-sm text-muted-foreground">Go to the Pipeline to select a candidate.</p>
                <button onClick={() => setActiveView('pipeline')} className="mt-4 text-sm text-primary underline">Back to Pipeline</button>
              </div>
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
