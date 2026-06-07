import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, ChevronDown, ChevronUp, Brain, Mail, Star, Loader, Trash2, Edit2, Filter } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import { generateAuditReport, generateColdEmail, scoreLeadPotential, detectAutomationOpportunities } from '../lib/gemma'
import { isConfigured, getConfig } from '../lib/config'
import type { Lead, LeadStatus } from '../lib/types'

const STATUSES: LeadStatus[] = ['Lead', 'Contacted', 'Proposal Sent', 'Meeting Booked', 'Closed Won', 'Closed Lost']

const INDUSTRIES = [
  'Legal', 'Healthcare', 'Real Estate', 'E-commerce', 'SaaS', 'Finance',
  'Manufacturing', 'Education', 'Hospitality', 'Retail', 'Construction',
  'Marketing Agency', 'Consulting', 'Technology', 'Other',
]

function emptyLead(): Partial<Lead> {
  return {
    business_name: '',
    industry: '',
    owner_name: '',
    email: '',
    phone: '',
    website: '',
    linkedin: '',
    country: 'US',
    revenue_estimate: undefined,
    employee_count: undefined,
    status: 'Lead',
    deal_size: 10000,
    notes: '',
  }
}

export default function LeadsCRM() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [showModal, setShowModal] = useState(false)
  const [editLead, setEditLead] = useState<Partial<Lead>>(emptyLead())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState<Record<string, boolean>>({})
  const [aiResults, setAiResults] = useState<Record<string, string>>({})
  const [apolloNiche, setApolloNiche] = useState('')
  const [apolloLoading, setApolloLoading] = useState(false)
  const [apolloError, setApolloError] = useState('')
  const configured = isConfigured()

  const fetchLeads = useCallback(async () => {
    if (!configured) { setLoading(false); return }
    try {
      const { data } = await getSupabase().from('leads').select('*').order('created_at', { ascending: false })
      setLeads((data || []) as Lead[])
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }, [configured])

  useEffect(() => { fetchLeads() }, [fetchLeads])

  async function saveLead() {
    if (!editLead.business_name?.trim()) return
    setSaving(true)
    try {
      const sb = getSupabase()
      if (editingId) {
        const { data } = await sb
          .from('leads')
          .update({ ...editLead, updated_at: new Date().toISOString() })
          .eq('id', editingId)
          .select()
          .single()
        if (data) setLeads(prev => prev.map(l => l.id === editingId ? data as Lead : l))
      } else {
        const { data } = await sb.from('leads').insert(editLead).select().single()
        if (data) setLeads(prev => [data as Lead, ...prev])
      }
      setShowModal(false)
      setEditLead(emptyLead())
      setEditingId(null)
    } catch (e) {
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  async function deleteLead(id: string) {
    if (!confirm('Delete this lead?')) return
    await getSupabase().from('leads').delete().eq('id', id)
    setLeads(prev => prev.filter(l => l.id !== id))
  }

  async function runGemmaAction(lead: Lead, action: string) {
    const key = `${lead.id}_${action}`
    setAiLoading(prev => ({ ...prev, [key]: true }))
    try {
      let result = ''
      if (action === 'audit') result = await generateAuditReport(lead)
      else if (action === 'email') result = await generateColdEmail(lead)
      else if (action === 'opportunities') result = await detectAutomationOpportunities(lead)
      else if (action === 'score') {
        const s = await scoreLeadPotential(lead)
        result = `Score: ${s.score}/100\n\n${s.reasoning}`
      }
      setAiResults(prev => ({ ...prev, [key]: result }))
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setAiResults(prev => ({ ...prev, [key]: `Error: ${msg}` }))
    } finally {
      setAiLoading(prev => { const n = { ...prev }; delete n[key]; return n })
    }
  }

  async function findLeadsWithApollo() {
    const config = getConfig()
    if (!config.apolloKey) { setApolloError('Apollo.io API key not configured'); return }
    if (!apolloNiche.trim()) { setApolloError('Enter a niche/industry to search'); return }
    setApolloLoading(true)
    setApolloError('')
    try {
      const res = await fetch('https://api.apollo.io/v1/mixed_people/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': config.apolloKey },
        body: JSON.stringify({
          q_keywords: apolloNiche,
          person_titles: ['CEO', 'Founder', 'Owner', 'Managing Director'],
          per_page: 10,
        }),
      })
      const data = await res.json() as { people?: Record<string, unknown>[] }
      const people = data.people || []
      if (people.length === 0) { setApolloError('No leads found for this niche'); return }

      const sb = getSupabase()
      const newLeads: Lead[] = []
      for (const p of people) {
        const org = p.organization as Record<string, unknown> | undefined
        const phones = p.phone_numbers as { sanitized_number?: string }[] | undefined
        const leadData = {
          business_name: (org?.name as string) || (p.name as string) || 'Unknown',
          industry: apolloNiche,
          owner_name: p.name as string | null,
          email: p.email as string | null,
          phone: phones?.[0]?.sanitized_number ?? null,
          website: org?.website_url as string | null,
          linkedin: p.linkedin_url as string | null,
          country: (p.country as string) || 'US',
          revenue_estimate: org?.estimated_num_employees
            ? (org.estimated_num_employees as number) * 150000
            : null,
          employee_count: org?.estimated_num_employees as number | null,
          status: 'Lead' as LeadStatus,
          deal_size: 10000,
        }
        const { data: inserted } = await sb.from('leads').insert(leadData).select().single()
        if (inserted) newLeads.push(inserted as Lead)
      }
      setLeads(prev => [...newLeads, ...prev])
      setApolloNiche('')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setApolloError(`Apollo error: ${msg}`)
    } finally {
      setApolloLoading(false)
    }
  }

  async function updateStatus(id: string, status: LeadStatus) {
    await getSupabase().from('leads').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
    setLeads(prev => prev.map(l => l.id === id ? { ...l, status } : l))
  }

  const filtered = leads.filter(l => {
    const q = search.toLowerCase()
    const matchSearch = !search ||
      l.business_name.toLowerCase().includes(q) ||
      (l.owner_name || '').toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q)
    const matchStatus = statusFilter === 'All' || l.status === statusFilter
    return matchSearch && matchStatus
  })

  if (!configured) {
    return (
      <div className="p-8 text-center">
        <p className="text-white/40 text-sm">Configure Supabase in <a href="#/connections" className="text-[#00FFC2] hover:underline">Workspace Connect</a> to use the CRM.</p>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider">LEADS CRM & INTEL</h1>
          <p className="text-white/30 text-xs mt-1">{leads.length} leads · AI analysis by Gemma-3-27B-IT</p>
        </div>
        <button
          onClick={() => { setEditLead(emptyLead()); setEditingId(null); setShowModal(true) }}
          className="flex items-center gap-2 px-4 py-2 bg-[#00FFC2] text-black font-bold text-xs rounded hover:bg-[#00FFC2]/90 transition"
        >
          <Plus size={14} />
          ADD LEAD
        </button>
      </div>

      {/* Apollo Lead Finder */}
      <div className="bg-[#0a0a0a] border border-white/5 rounded-lg p-4">
        <h3 className="text-white/60 text-xs font-bold tracking-wider mb-3">APOLLO LEAD FINDER</h3>
        <div className="flex gap-3 flex-wrap">
          <input
            className="flex-1 min-w-48 bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
            placeholder="Enter niche (e.g. 'legal firms', 'dental clinics')..."
            value={apolloNiche}
            onChange={e => setApolloNiche(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && findLeadsWithApollo()}
          />
          <button
            onClick={findLeadsWithApollo}
            disabled={apolloLoading}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 text-white/70 text-xs rounded hover:border-[#00FFC2]/30 hover:text-[#00FFC2] transition disabled:opacity-50"
          >
            {apolloLoading ? <Loader size={12} className="animate-spin" /> : <Search size={12} />}
            {apolloLoading ? 'FINDING...' : 'FIND LEADS'}
          </button>
        </div>
        {apolloError && <p className="text-red-400 text-xs mt-2">{apolloError}</p>}
      </div>

      {/* Search & Filter */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex-1 min-w-48 relative">
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            className="w-full bg-[#0a0a0a] border border-white/10 rounded pl-8 pr-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
            placeholder="Search leads..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <select
            className="bg-[#0a0a0a] border border-white/10 rounded pl-8 pr-6 py-2 text-white/60 text-xs outline-none focus:border-[#00FFC2]/50 appearance-none"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* Lead Cards */}
      {loading ? (
        <div className="text-white/30 text-sm text-center py-12">Loading leads...</div>
      ) : filtered.length === 0 ? (
        <div className="text-white/20 text-sm text-center py-12">
          {leads.length === 0
            ? 'No leads yet. Add your first lead or use Apollo Lead Finder.'
            : 'No leads match your search.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(lead => {
            const isExpanded = expandedId === lead.id
            const leadAiResults = Object.entries(aiResults).filter(([k]) => k.startsWith(lead.id + '_'))
            return (
              <div key={lead.id} className="bg-[#0a0a0a] border border-white/5 rounded-lg overflow-hidden hover:border-white/10 transition">
                <div className="p-4 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-white font-medium text-sm">{lead.business_name}</span>
                      <StatusBadge status={lead.status} />
                      {lead.industry && <span className="text-white/30 text-xs">{lead.industry}</span>}
                    </div>
                    <div className="flex items-center gap-4 mt-1 flex-wrap">
                      {lead.owner_name && <span className="text-white/50 text-xs">{lead.owner_name}</span>}
                      {lead.email && <span className="text-white/40 text-xs font-mono">{lead.email}</span>}
                      {lead.deal_size > 0 && (
                        <span className="text-[#00FFC2] text-xs font-bold">${lead.deal_size.toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white/60 text-[10px] outline-none"
                      value={lead.status}
                      onChange={e => updateStatus(lead.id, e.target.value as LeadStatus)}
                    >
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button
                      onClick={() => { setEditLead(lead); setEditingId(lead.id); setShowModal(true) }}
                      className="p-1.5 text-white/30 hover:text-white/70 transition"
                    >
                      <Edit2 size={12} />
                    </button>
                    <button
                      onClick={() => deleteLead(lead.id)}
                      className="p-1.5 text-white/20 hover:text-red-400 transition"
                    >
                      <Trash2 size={12} />
                    </button>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : lead.id)}
                      className="p-1.5 text-white/30 hover:text-[#00FFC2] transition"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-white/5 p-4 space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      {lead.phone && (
                        <div><span className="text-white/30">Phone</span><br /><span className="text-white/70">{lead.phone}</span></div>
                      )}
                      {lead.website && (
                        <div><span className="text-white/30">Website</span><br />
                          <a href={lead.website} target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline truncate block">{lead.website}</a>
                        </div>
                      )}
                      {lead.linkedin && (
                        <div><span className="text-white/30">LinkedIn</span><br />
                          <a href={lead.linkedin} target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline">View Profile</a>
                        </div>
                      )}
                      {lead.revenue_estimate != null && (
                        <div><span className="text-white/30">Revenue Est.</span><br /><span className="text-white/70">${lead.revenue_estimate.toLocaleString()}</span></div>
                      )}
                      {lead.employee_count != null && (
                        <div><span className="text-white/30">Employees</span><br /><span className="text-white/70">{lead.employee_count}</span></div>
                      )}
                      {lead.country && (
                        <div><span className="text-white/30">Country</span><br /><span className="text-white/70">{lead.country}</span></div>
                      )}
                    </div>

                    {lead.notes && (
                      <div className="text-xs text-white/50 bg-white/3 rounded p-3 border border-white/5">{lead.notes}</div>
                    )}

                    {/* Gemma AI Actions */}
                    <div>
                      <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
                        <Brain size={10} className="text-[#00FFC2]" />
                        GEMMA AI ACTIONS
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {[
                          { action: 'audit', label: 'Business Audit', icon: Brain },
                          { action: 'email', label: 'Cold Email', icon: Mail },
                          { action: 'score', label: 'Score Lead', icon: Star },
                          { action: 'opportunities', label: 'Automation Ops', icon: Brain },
                        ].map(({ action, label, icon: Icon }) => {
                          const key = `${lead.id}_${action}`
                          const isLoading = !!aiLoading[key]
                          return (
                            <button
                              key={action}
                              onClick={() => runGemmaAction(lead, action)}
                              disabled={isLoading}
                              className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] bg-white/5 border border-white/10 text-white/60 rounded hover:border-[#00FFC2]/30 hover:text-[#00FFC2] transition disabled:opacity-50"
                            >
                              {isLoading
                                ? <Loader size={10} className="animate-spin" />
                                : <Icon size={10} />}
                              {isLoading ? 'GEMMA...' : label}
                            </button>
                          )
                        })}
                      </div>
                      {leadAiResults.map(([key, result]) => (
                        <div key={key} className="mt-3 p-3 bg-white/3 border border-[#00FFC2]/10 rounded text-white/70 text-xs whitespace-pre-wrap font-mono">
                          <div className="text-[#00FFC2] text-[9px] mb-2 uppercase">
                            {key.split('_').slice(1).join('_')} — GEMMA-3-27B-IT
                          </div>
                          {result}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-white font-bold text-sm">{editingId ? 'EDIT LEAD' : 'NEW LEAD'}</h3>
              <button onClick={() => setShowModal(false)} className="text-white/30 hover:text-white transition text-xl leading-none">×</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Business Name *" value={editLead.business_name || ''} onChange={v => setEditLead(p => ({ ...p, business_name: v }))} />
                <div>
                  <label className="text-white/40 text-xs block mb-1">Industry</label>
                  <select
                    className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                    value={editLead.industry || ''}
                    onChange={e => setEditLead(p => ({ ...p, industry: e.target.value }))}
                  >
                    <option value="">Select industry</option>
                    {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                  </select>
                </div>
                <FormField label="Owner Name" value={editLead.owner_name || ''} onChange={v => setEditLead(p => ({ ...p, owner_name: v }))} />
                <FormField label="Email" type="email" value={editLead.email || ''} onChange={v => setEditLead(p => ({ ...p, email: v }))} />
                <FormField label="Phone" value={editLead.phone || ''} onChange={v => setEditLead(p => ({ ...p, phone: v }))} />
                <FormField label="Website" value={editLead.website || ''} onChange={v => setEditLead(p => ({ ...p, website: v }))} />
                <FormField label="LinkedIn URL" value={editLead.linkedin || ''} onChange={v => setEditLead(p => ({ ...p, linkedin: v }))} />
                <FormField label="Country" value={editLead.country || 'US'} onChange={v => setEditLead(p => ({ ...p, country: v }))} />
                <FormField
                  label="Revenue Estimate"
                  type="number"
                  value={editLead.revenue_estimate != null ? String(editLead.revenue_estimate) : ''}
                  onChange={v => setEditLead(p => ({ ...p, revenue_estimate: v ? Number(v) : undefined }))}
                />
                <FormField
                  label="Employee Count"
                  type="number"
                  value={editLead.employee_count != null ? String(editLead.employee_count) : ''}
                  onChange={v => setEditLead(p => ({ ...p, employee_count: v ? Number(v) : undefined }))}
                />
                <FormField
                  label="Deal Size ($)"
                  type="number"
                  value={String(editLead.deal_size ?? 10000)}
                  onChange={v => setEditLead(p => ({ ...p, deal_size: Number(v) }))}
                />
                <div>
                  <label className="text-white/40 text-xs block mb-1">Status</label>
                  <select
                    className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                    value={editLead.status || 'Lead'}
                    onChange={e => setEditLead(p => ({ ...p, status: e.target.value as LeadStatus }))}
                  >
                    {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-white/40 text-xs block mb-1">Notes</label>
                <textarea
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 resize-none h-20"
                  value={editLead.notes || ''}
                  onChange={e => setEditLead(p => ({ ...p, notes: e.target.value }))}
                />
              </div>
            </div>
            <div className="p-5 border-t border-white/5 flex gap-3 justify-end">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 text-white/40 text-xs hover:text-white transition">
                Cancel
              </button>
              <button
                onClick={saveLead}
                disabled={saving || !editLead.business_name?.trim()}
                className="px-6 py-2 bg-[#00FFC2] text-black font-bold text-xs rounded hover:bg-[#00FFC2]/90 transition disabled:opacity-50"
              >
                {saving ? 'Saving...' : (editingId ? 'Update Lead' : 'Add Lead')}
              </button>
            </div>
          </div>
        </div>
      )}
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
    <span className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${colorMap[status] ?? 'text-white/40 bg-white/5'}`}>
      {status}
    </span>
  )
}

function FormField({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
}) {
  return (
    <div>
      <label className="text-white/40 text-xs block mb-1">{label}</label>
      <input
        type={type}
        className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  )
}
