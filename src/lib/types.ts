export interface Lead {
  id: string
  business_name: string
  industry: string | null
  owner_name: string | null
  email: string | null
  phone: string | null
  website: string | null
  linkedin: string | null
  country: string
  revenue_estimate: number | null
  employee_count: number | null
  status: LeadStatus
  deal_size: number
  notes: string | null
  audit: AuditReport | null
  outreach_sent: OutreachRecord | null
  created_at: string
  updated_at: string
}

export type LeadStatus = 'Lead' | 'Contacted' | 'Proposal Sent' | 'Meeting Booked' | 'Closed Won' | 'Closed Lost'

export interface AuditReport {
  generated_at: string
  summary: string
  issues: string[]
  opportunities: string[]
  revenue_impact: string
  recommendation: string
}

export interface OutreachRecord {
  sent_at: string
  subject: string
  email_body: string
  follow_ups: number
}

export interface Campaign {
  id: string
  name: string
  subject: string | null
  niche: string | null
  total_leads: number
  sent: number
  opens: number
  clicks: number
  replies: number
  meetings_booked: number
  status: string
  ab_test_version: string | null
  created_at: string
}

export interface Appointment {
  id: string
  lead_id: string | null
  lead_name: string | null
  business_name: string | null
  date_time: string | null
  status: string
  summary: string | null
  google_calendar_synced: boolean
  cal_com_synced: boolean
  created_at: string
}

export interface Transaction {
  id: string
  lead_id: string | null
  business_name: string | null
  amount: number
  description: string | null
  method: string | null
  status: string
  date: string
  is_upfront_payment: boolean
  created_at: string
}

export interface Task {
  id: string
  title: string
  phase: string | null
  completed: boolean
  notes: string | null
  created_at: string
}

export interface AppConfig {
  supabaseUrl: string
  supabaseKey: string
}

export type Role = 'admin' | 'user'

export interface Profile {
  id: string
  organization_id: string | null
  email: string
  full_name: string | null
  avatar_url: string | null
  role: Role
  created_at: string
  updated_at: string
}

export interface Organization {
  id: string
  name: string
  owner_id: string | null
  plan: string
  created_at: string
  updated_at: string
}

export interface Subscription {
  id: string
  organization_id: string
  provider: string | null
  provider_subscription_id: string | null
  plan: string
  status: string
  current_period_end: string | null
  created_at: string
  updated_at: string
}

export interface Contact {
  id: string
  organization_id: string
  lead_id: string | null
  name: string | null
  email: string | null
  phone: string | null
  title: string | null
  linkedin: string | null
  created_at: string
}

export interface Invoice {
  id: string
  organization_id: string
  transaction_id: string | null
  number: string
  business_name: string | null
  amount: number
  currency: string
  status: string
  due_date: string | null
  issued_at: string
  created_at: string
}

export interface Activity {
  id: string
  organization_id: string | null
  actor_id: string | null
  type: string
  entity: string | null
  entity_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface Setting {
  id: string
  organization_id: string
  key: string
  value: Record<string, unknown> | null
  updated_at: string
}
