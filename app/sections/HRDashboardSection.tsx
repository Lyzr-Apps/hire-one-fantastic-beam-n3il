'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { callAIAgent } from '@/lib/aiAgent'
import { listSchedules, pauseSchedule, resumeSchedule, cronToHuman, getScheduleLogs, triggerScheduleNow } from '@/lib/scheduler'
import { HiOutlineChartBarSquare, HiOutlineUsers, HiOutlineExclamationTriangle, HiOutlineArrowTrendingUp, HiOutlineLightBulb, HiOutlineClock, HiOutlinePlay, HiOutlinePause, HiOutlineFlag } from 'react-icons/hi2'
import { FiLoader, FiCheck, FiAlertCircle, FiCalendar } from 'react-icons/fi'

const HR_INTEL_ID = '69a3047221bc5fff54108aca'
const SCHEDULE_ID_INIT = '69a3047a25d4d77f732f4030'

interface HRDashboardSectionProps {
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
  showSample: boolean
}

interface HRReport {
  report_date: string
  report_period: string
  executive_summary: string
  total_active_onboardees: number
  average_engagement_score: number
  engagement_trend: string
  individual_summaries: Array<{ employee_name: string; days_since_start: number; engagement_score: number; sentiment: string; flags: string[]; key_interactions: number }>
  confusion_areas: string[]
  sentiment_trends: Array<{ week: string; average_sentiment: string; change: string }>
  flags_and_alerts: Array<{ employee_name: string; flag_type: string; severity: string; description: string }>
  recommended_actions: Array<{ priority: string; action: string; target: string }>
  process_improvements: string[]
}

interface ScheduleInfo {
  id: string
  is_active: boolean
  cron_expression: string
  next_run_time: string | null
  last_run_at: string | null
}

interface LogEntry {
  id?: string
  status?: string
  started_at?: string
  completed_at?: string
  error_message?: string
}

export default function HRDashboardSection({ activeAgentId, setActiveAgentId, showSample }: HRDashboardSectionProps) {
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<HRReport | null>(null)

  const [scheduleId, setScheduleId] = useState(SCHEDULE_ID_INIT)
  const [schedule, setSchedule] = useState<ScheduleInfo | null>(null)
  const [schedLoading, setSchedLoading] = useState(false)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [triggerLoading, setTriggerLoading] = useState(false)

  useEffect(() => { loadSchedule(); loadLogs() }, [])

  const loadSchedule = async () => {
    setSchedLoading(true)
    try {
      const res = await listSchedules()
      if (res?.success && Array.isArray(res?.schedules)) {
        const found = res.schedules.find((s: any) => s?.id === scheduleId)
        if (found) {
          setSchedule({ id: found.id, is_active: found.is_active, cron_expression: found.cron_expression, next_run_time: found.next_run_time, last_run_at: found.last_run_at })
        }
      }
    } catch { /* ignore */ }
    setSchedLoading(false)
  }

  const loadLogs = async () => {
    setLogsLoading(true)
    try {
      const res = await getScheduleLogs(scheduleId)
      if (Array.isArray(res)) {
        setLogs(res.slice(0, 10))
      } else if (res?.logs && Array.isArray(res.logs)) {
        setLogs(res.logs.slice(0, 10))
      }
    } catch { /* ignore */ }
    setLogsLoading(false)
  }

  const handleToggleSchedule = async () => {
    setSchedLoading(true)
    try {
      if (schedule?.is_active) {
        await pauseSchedule(scheduleId)
      } else {
        await resumeSchedule(scheduleId)
      }
      await loadSchedule()
    } catch { /* ignore */ }
    setSchedLoading(false)
  }

  const handleTriggerNow = async () => {
    setTriggerLoading(true)
    try {
      await triggerScheduleNow(scheduleId)
      await loadLogs()
    } catch { /* ignore */ }
    setTriggerLoading(false)
  }

  const handleGenerateReport = async () => {
    setLoading(true)
    setActiveAgentId(HR_INTEL_ID)
    try {
      const result = await callAIAgent('Generate the weekly HR intelligence report for all active onboardees.', HR_INTEL_ID)
      if (result?.success) {
        const d = result?.response?.result
        setReport({
          report_date: d?.report_date ?? '',
          report_period: d?.report_period ?? '',
          executive_summary: d?.executive_summary ?? '',
          total_active_onboardees: d?.total_active_onboardees ?? 0,
          average_engagement_score: d?.average_engagement_score ?? 0,
          engagement_trend: d?.engagement_trend ?? '',
          individual_summaries: Array.isArray(d?.individual_summaries) ? d.individual_summaries : [],
          confusion_areas: Array.isArray(d?.confusion_areas) ? d.confusion_areas : [],
          sentiment_trends: Array.isArray(d?.sentiment_trends) ? d.sentiment_trends : [],
          flags_and_alerts: Array.isArray(d?.flags_and_alerts) ? d.flags_and_alerts : [],
          recommended_actions: Array.isArray(d?.recommended_actions) ? d.recommended_actions : [],
          process_improvements: Array.isArray(d?.process_improvements) ? d.process_improvements : [],
        })
      }
    } catch { /* ignore */ }
    setLoading(false)
    setActiveAgentId(null)
  }

  const sampleReport: HRReport = {
    report_date: '2026-02-28', report_period: 'Feb 22-28, 2026',
    executive_summary: 'Overall onboarding health is strong. 3 active onboardees with an average engagement score of 7.8/10. One flag raised for VPN access delay.',
    total_active_onboardees: 3, average_engagement_score: 7.8, engagement_trend: 'improving',
    individual_summaries: [
      { employee_name: 'Sarah Chen', days_since_start: 5, engagement_score: 8.5, sentiment: 'positive', flags: [], key_interactions: 12 },
      { employee_name: 'James Rodriguez', days_since_start: 14, engagement_score: 7.2, sentiment: 'neutral', flags: ['Documentation confusion'], key_interactions: 8 },
      { employee_name: 'Priya Patel', days_since_start: 28, engagement_score: 7.8, sentiment: 'positive', flags: [], key_interactions: 15 },
    ],
    confusion_areas: ['VPN setup documentation', 'Internal tool access process', 'Team standup schedule'],
    sentiment_trends: [
      { week: 'Week 1', average_sentiment: 'positive', change: 'stable' },
      { week: 'Week 2', average_sentiment: 'neutral', change: 'slight decline' },
      { week: 'Week 3', average_sentiment: 'positive', change: 'improving' },
    ],
    flags_and_alerts: [
      { employee_name: 'James Rodriguez', flag_type: 'Access Delay', severity: 'medium', description: 'VPN access pending for 5 days, blocking staging environment work.' },
    ],
    recommended_actions: [
      { priority: 'high', action: 'Expedite VPN access for James Rodriguez', target: 'IT Operations' },
      { priority: 'medium', action: 'Update VPN setup documentation', target: 'Documentation Team' },
      { priority: 'low', action: 'Schedule team social for new hires', target: 'People & Culture' },
    ],
    process_improvements: ['Automate VPN provisioning as part of Day 0 checklist', 'Create video walkthroughs for internal tool setup', 'Add team standup info to welcome email'],
  }

  const displayReport = showSample && !report ? sampleReport : report

  const sevColor = (s: string) => {
    const sl = s?.toLowerCase() ?? ''
    if (sl === 'high') return 'bg-red-100 text-red-700 border-red-200'
    if (sl === 'medium') return 'bg-amber-100 text-amber-700 border-amber-200'
    return 'bg-blue-100 text-blue-700 border-blue-200'
  }

  const prioColor = (p: string) => {
    const pl = p?.toLowerCase() ?? ''
    if (pl === 'high') return 'bg-red-100 text-red-700'
    if (pl === 'medium') return 'bg-amber-100 text-amber-700'
    return 'bg-blue-100 text-blue-700'
  }

  const trendColor = (t: string) => {
    const tl = t?.toLowerCase() ?? ''
    if (tl.includes('improv') || tl.includes('up')) return 'text-emerald-600'
    if (tl.includes('declin') || tl.includes('down')) return 'text-red-600'
    return 'text-muted-foreground'
  }

  function renderMarkdown(text: string) {
    if (!text) return null
    return <p className="text-sm leading-relaxed">{text}</p>
  }

  return (
    <ScrollArea className="h-[calc(100vh-6rem)]">
      <div className="space-y-6 pr-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">HR Intelligence</h2>
            <p className="text-sm text-muted-foreground mt-1">Weekly pulse reports, engagement analytics, and schedule management</p>
          </div>
          <Button onClick={handleGenerateReport} disabled={loading} className="gap-2">
            {loading ? <><FiLoader className="h-4 w-4 animate-spin" /> Generating...</> : <><HiOutlineChartBarSquare className="h-4 w-4" /> Generate Report</>}
          </Button>
        </div>

        <Tabs defaultValue="report" className="space-y-4">
          <TabsList><TabsTrigger value="report">Intelligence Report</TabsTrigger><TabsTrigger value="schedule">Schedule</TabsTrigger></TabsList>

          <TabsContent value="report" className="space-y-4">
            {!displayReport ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <HiOutlineChartBarSquare className="h-12 w-12 text-muted-foreground/40 mb-4" />
                  <h3 className="font-medium text-lg mb-1">No report generated yet</h3>
                  <p className="text-sm text-muted-foreground">Click "Generate Report" to create a weekly HR intelligence report.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Metrics Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center"><HiOutlineUsers className="h-5 w-5 text-blue-600" /></div>
                        <div><p className="text-2xl font-bold">{displayReport.total_active_onboardees}</p><p className="text-xs text-muted-foreground">Active Onboardees</p></div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center"><HiOutlineChartBarSquare className="h-5 w-5 text-emerald-600" /></div>
                        <div><p className="text-2xl font-bold">{displayReport.average_engagement_score}<span className="text-sm font-normal text-muted-foreground">/10</span></p><p className="text-xs text-muted-foreground">Avg Engagement</p></div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center"><HiOutlineArrowTrendingUp className="h-5 w-5 text-amber-600" /></div>
                        <div><p className={`text-lg font-semibold capitalize ${trendColor(displayReport.engagement_trend)}`}>{displayReport.engagement_trend}</p><p className="text-xs text-muted-foreground">Trend</p></div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Executive Summary */}
                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-base">Executive Summary</CardTitle></CardHeader>
                  <CardContent>{renderMarkdown(displayReport.executive_summary)}</CardContent>
                </Card>

                {/* Individual Summaries */}
                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-base">Employee Summaries</CardTitle></CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {displayReport.individual_summaries.map((emp, i) => (
                        <div key={i} className="p-4 bg-muted/30 rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h4 className="font-medium text-sm">{emp.employee_name}</h4>
                              <p className="text-xs text-muted-foreground">Day {emp.days_since_start} | {emp.key_interactions} interactions</p>
                            </div>
                            <div className="text-right">
                              <span className="text-lg font-bold">{emp.engagement_score}</span><span className="text-xs text-muted-foreground">/10</span>
                              <Badge className={`ml-2 text-xs ${emp.sentiment === 'positive' ? 'bg-emerald-100 text-emerald-700' : emp.sentiment === 'negative' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{emp.sentiment}</Badge>
                            </div>
                          </div>
                          <Progress value={emp.engagement_score * 10} className="h-2" />
                          {Array.isArray(emp.flags) && emp.flags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {emp.flags.map((f, fi) => <Badge key={fi} variant="outline" className="text-xs border-amber-300 text-amber-700">{f}</Badge>)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Flags, Confusion, Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><HiOutlineExclamationTriangle className="h-4 w-4 text-red-500" /> Flags & Alerts</CardTitle></CardHeader>
                    <CardContent>
                      {displayReport.flags_and_alerts.length > 0 ? (
                        <div className="space-y-3">
                          {displayReport.flags_and_alerts.map((f, i) => (
                            <div key={i} className="p-3 border rounded-lg">
                              <div className="flex items-center gap-2 mb-1"><Badge className={`text-xs ${sevColor(f.severity)}`}>{f.severity}</Badge><span className="text-sm font-medium">{f.employee_name}</span></div>
                              <p className="text-xs text-muted-foreground">{f.flag_type}: {f.description}</p>
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-sm text-muted-foreground">No active flags</p>}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><HiOutlineLightBulb className="h-4 w-4 text-blue-500" /> Recommended Actions</CardTitle></CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {displayReport.recommended_actions.map((a, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <Badge className={`text-xs flex-shrink-0 mt-0.5 ${prioColor(a.priority)}`}>{a.priority}</Badge>
                            <div><p className="text-sm">{a.action}</p><p className="text-xs text-muted-foreground">Target: {a.target}</p></div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base">Confusion Areas</CardTitle></CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {displayReport.confusion_areas.map((c, i) => <li key={i} className="flex items-start gap-2 text-sm"><FiAlertCircle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />{c}</li>)}
                      </ul>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base">Process Improvements</CardTitle></CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {displayReport.process_improvements.map((p, i) => <li key={i} className="flex items-start gap-2 text-sm"><HiOutlineLightBulb className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />{p}</li>)}
                      </ul>
                    </CardContent>
                  </Card>
                </div>

                {/* Sentiment Trends */}
                <Card>
                  <CardHeader className="pb-3"><CardTitle className="text-base">Sentiment Trends</CardTitle></CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-3">
                      {displayReport.sentiment_trends.map((t, i) => (
                        <div key={i} className="p-3 bg-muted/30 rounded-lg text-center">
                          <p className="text-xs text-muted-foreground">{t.week}</p>
                          <p className="text-sm font-medium capitalize mt-1">{t.average_sentiment}</p>
                          <p className={`text-xs mt-0.5 ${trendColor(t.change)}`}>{t.change}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="schedule" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><HiOutlineClock className="h-5 w-5" /> Report Schedule</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div>
                    <p className="text-sm font-medium">Weekly HR Intelligence Report</p>
                    <p className="text-xs text-muted-foreground mt-1">{schedule?.cron_expression ? cronToHuman(schedule.cron_expression) : 'Every Monday at 9:00 AM UTC'}</p>
                    {schedule?.next_run_time && <p className="text-xs text-muted-foreground mt-0.5">Next run: {schedule.next_run_time}</p>}
                    {schedule?.last_run_at && <p className="text-xs text-muted-foreground mt-0.5">Last run: {schedule.last_run_at}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={schedule?.is_active ? 'default' : 'secondary'}>{schedule?.is_active ? 'Active' : 'Paused'}</Badge>
                    <Button variant="outline" size="sm" onClick={handleToggleSchedule} disabled={schedLoading} className="gap-1">
                      {schedLoading ? <FiLoader className="h-3 w-3 animate-spin" /> : schedule?.is_active ? <><HiOutlinePause className="h-4 w-4" /> Pause</> : <><HiOutlinePlay className="h-4 w-4" /> Resume</>}
                    </Button>
                  </div>
                </div>
                <Button variant="outline" onClick={handleTriggerNow} disabled={triggerLoading} className="gap-2">
                  {triggerLoading ? <><FiLoader className="h-4 w-4 animate-spin" /> Triggering...</> : <><HiOutlinePlay className="h-4 w-4" /> Run Now</>}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Run History</CardTitle>
                  <Button variant="ghost" size="sm" onClick={loadLogs} className="gap-1"><FiLoader className={`h-3 w-3 ${logsLoading ? 'animate-spin' : ''}`} /> Refresh</Button>
                </div>
              </CardHeader>
              <CardContent>
                {logs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No execution history yet.</p>
                ) : (
                  <div className="space-y-2">
                    {logs.map((log, i) => (
                      <div key={log.id ?? i} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg text-sm">
                        <div className="flex items-center gap-2">
                          {log.status === 'success' ? <FiCheck className="h-4 w-4 text-emerald-500" /> : <FiAlertCircle className="h-4 w-4 text-red-500" />}
                          <span className="capitalize">{log.status ?? 'unknown'}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">{log.started_at ?? ''}</span>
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
