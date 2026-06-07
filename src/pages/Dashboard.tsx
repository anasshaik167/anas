import { useEffect, useState, useCallback } from 'react'
import { Activity, Users, DollarSign, Calendar, CheckSquare, Zap, RefreshCw, AlertCircle } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import { isConfigured } from '../lib/config'
import type { Lead, Transaction, Appointment, Task } from '../lib/types'

interface DashboardStats {
  totalLeads: number
  newLeadsThisWeek: number
  pipelineValue: number
  revenue: number
  scheduledAppointments: number
  leadsByStatus: Record<string, number>
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentLeads, setRecentLeads] = useState<Lead[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [dbOnline, setDbOnline] = useState(false)
  const [loading, setLoading] = useState(true)
  const [autopilot, setAutopilot] = useState(localStorage.getItem('axon_autopilot_running') === '1')
  const configured = isConfigured()

  const fetchData = useCallback(async () => {
    if (!configured) { setLoading(false); return }
    setLoading(true)
    try {
      const sb = getSupabase()
      const [leadsRes, txRes, apptRes, taskRes] = await Promise.all([
        sb.from('leads').select('*').order('created_at', { ascending: false }),
        sb.from('transactions').select('*'),
        sb.from('appointments').select('*').eq('status', 'Scheduled'),
        sb.from('tasks').select('*').eq('completed', false).limit(10),
      ])

      const leads = (leadsRes.data || []) as Lead[]
      const txs = (txRes.data || []) as Transaction[]
      const appts = (apptRes.data || []) as Appointment[]
      const taskList = (taskRes.data || []) as Task[]

      const oneWeekAgo = new Date()
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)

      const pipeline = leads
        .filter(l => l.status !== 'Closed Lost' && l.status !== 'Closed Won')
        .reduce((sum, l) => sum + (l.deal_size || 0), 0)

      const revenue = txs
        .filter(t => t.status === 'Paid')
        .reduce((sum, t) => sum + (t.amount || 0), 0)

      const statusCount: Record<string, number> = {}
      leads.forEach(l => { statusCount[l.status] = (statusCount[l.status] || 0) + 1 })

      setStats({
        totalLeads: leads.length,
        newLeadsThisWeek: leads.filter(l => new Date(l.created_at) > oneWeekAgo).length,
        pipelineValue: pipeline,
        revenue,
        scheduledAppointments: appts.length,
        leadsByStatus: statusCount,
      })
      setRecentLeads(leads.slice(0, 5))
      setTasks(taskList.slice(0, 8))
      setDbOnline(true)
    } catch {
      setDbOnline(false)
    } finally {
      setLoading(false)
    }
  }, [configured])

  useEffect(() => { fetchData() }, [fetchData])

  function toggleAutopilot() {
    const next = !autopilot
    setAutopilot(next)
    localStorage.setItem('axon_autopilot_running', next ? '1' : '0')
  }

  async function toggleTask(id: string, completed: boolean) {
    try {
      await getSupabase().from('tasks').update({ completed: !completed }).eq('id', id)
      setTasks(prev => prev.map(t => t.id === id ? { ...t, completed: !completed } : t))
    } catch { /* ignore */ }
  }

  if (!configured) {
    return (
      <div className="p-8 flex items-center justify-center min-h-screen">
        <div className="text-center max-w-md">
          <AlertCircle className="mx-auto mb-4 text-amber-400" size={48} />
          <h2 className="text-xl font-bold text-white mb-2">Setup Required</h2>
          <p className="text-white/50 text-sm mb-6">
            Configure your Gemma API key and Supabase credentials in Workspace Connect to activate the Operations Hub.
          </p>
          <a
            href="#/connections"
            className="inline-block px-6 py-3 bg-[#00FFC2] text-black font-bold text-sm rounded hover:bg-[#00FFC2]/90 transition"
          >
            Go to Workspace Connect →
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider">COMMAND CENTER</h1>
          <p className="text-white/30 text-xs mt-1">Powered by Gemma-3-27B-IT</p>
        </div>
        <div className="flex items-center gap-4">
          <div className={`flex items-center gap-2 text-xs ${dbOnline ? 'text-[#00FFC2]' : 'text-red-400'}`}>
            <div className={`w-2 h-2 rounded-full ${dbOnline ? 'bg-[#00FFC2] animate-pulse' : 'bg-red-400'}`} />
            {dbOnline ? 'DB ONLINE' : 'DB OFFLINE'}
          </div>
          <button
            onClick={fetchData}
            className="p-2 text-white/30 hover:text-white/70 transition"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={toggleAutopilot}
            className={`flex items-center gap-2 px-4 py-2 rounded text-xs font-bold transition-all border ${
              autopilot
                ? 'bg-[#00FFC2]/10 border-[#00FFC2]/40 text-[#00FFC2]'
                : 'bg-white/5 border-white/10 text-white/40'
            }`}
          >
            <Zap size={12} />
            AUTOPILOT {autopilot ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {([
          { label: 'Total Leads', value: stats?.totalLeads ?? 0, sub: `+${stats?.newLeadsThisWeek ?? 0} this week`, icon: Users },
          { label: 'Pipeline Value', value: `$${(((stats?.pipelineValue ?? 0)) / 1000).toFixed(1)}K`, sub: 'Active deals', icon: Activity },
          { label: 'Revenue', value: `$${(((stats?.revenue ?? 0)) / 1000).toFixed(1)}K`, sub: 'Paid transactions', icon: DollarSign },
          { label: 'Appointments', value: stats?.scheduledAppointments ?? 0, sub: 'Scheduled', icon: Calendar },
        ] as const).map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="bg-[#0a0a0a] border border-white/5 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-white/40 text-xs">{label}</span>
              <Icon size={14} className="text-[#00FFC2]" />
            </div>
            <div className="text-2xl font-bold text-white">{loading ? '—' : value}</div>
            <div className="text-white/30 text-xs mt-1">{sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pipeline Diagnostics */}
        <div className="lg:col-span-2 bg-[#0a0a0a] border border-white/5 rounded-lg p-4">
          <h3 className="text-white/60 text-xs font-bold tracking-wider mb-4">PIPELINE DIAGNOSTICS</h3>
          {loading ? (
            <div className="text-white/30 text-sm">Loading...</div>
          ) : stats && Object.keys(stats.leadsByStatus).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(stats.leadsByStatus).map(([status, count]) => {
                const total = stats.totalLeads || 1
                const pct = Math.round((count / total) * 100)
                const colorMap: Record<string, string> = {
                  'Lead': '#00FFC2',
                  'Contacted': '#60a5fa',
                  'Proposal Sent': '#fbbf24',
                  'Meeting Booked': '#a78bfa',
                  'Closed Won': '#34d399',
                  'Closed Lost': '#f87171',
                }
                const color = colorMap[status] || '#00FFC2'
                return (
                  <div key={status}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-white/60">{status}</span>
                      <span style={{ color }}>{count} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="text-white/20 text-sm text-center py-8">
              No leads yet. Add leads in the CRM tab.
            </div>
          )}
        </div>

        {/* Recent Leads */}
        <div className="bg-[#0a0a0a] border border-white/5 rounded-lg p-4">
          <h3 className="text-white/60 text-xs font-bold tracking-wider mb-4">ACTIVE LEADS</h3>
          {loading ? (
            <div className="text-white/30 text-sm">Loading...</div>
          ) : recentLeads.length > 0 ? (
            <div className="space-y-3">
              {recentLeads.map(lead => (
                <div key={lead.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-white text-xs font-medium truncate">{lead.business_name}</div>
                    <div className="text-white/30 text-[10px]">{lead.industry || 'Unknown industry'}</div>
                  </div>
                  <StatusBadge status={lead.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-white/20 text-sm text-center py-8">No leads</div>
          )}
        </div>
      </div>

      {/* Tasks */}
      <div className="bg-[#0a0a0a] border border-white/5 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-4">
          <CheckSquare size={14} className="text-[#00FFC2]" />
          <h3 className="text-white/60 text-xs font-bold tracking-wider">ACTIVE TASKS</h3>
          <span className="text-white/30 text-xs ml-auto">{tasks.length} pending</span>
        </div>
        {loading ? (
          <div className="text-white/30 text-sm">Loading...</div>
        ) : tasks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {tasks.map(task => (
              <div
                key={task.id}
                className="flex items-center gap-3 p-2 rounded border border-white/5 hover:border-white/10 transition"
              >
                <button onClick={() => toggleTask(task.id, task.completed)} className="shrink-0">
                  <div
                    className={`w-4 h-4 rounded border transition ${
                      task.completed ? 'bg-[#00FFC2] border-[#00FFC2]' : 'border-white/20'
                    }`}
                  />
                </button>
                <div>
                  <div className={`text-xs ${task.completed ? 'line-through text-white/20' : 'text-white/70'}`}>
                    {task.title}
                  </div>
                  {task.phase && <div className="text-white/30 text-[10px]">{task.phase}</div>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-white/20 text-sm text-center py-4">No active tasks</div>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    'Lead': 'text-[#00FFC2] bg-[#00FFC2]/10',
    'Contacted': 'text-blue-400 bg-blue-400/10',
    'Proposal Sent': 'text-amber-400 bg-amber-400/10',
    'Meeting Booked': 'text-purple-400 bg-purple-400/10',
    'Closed Won': 'text-green-400 bg-green-400/10',
    'Closed Lost': 'text-red-400 bg-red-400/10',
  }
  return (
    <span className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 ${colorMap[status] ?? 'text-white/40 bg-white/5'}`}>
      {status}
    </span>
  )
}
