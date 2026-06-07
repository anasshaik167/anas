import { useState } from 'react'
import { Save, CheckCircle, XCircle, Loader, ExternalLink, Key, Database, Brain } from 'lucide-react'
import { getConfig, saveConfig } from '../lib/config'
import type { AppConfig } from '../lib/types'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { createClient } from '@supabase/supabase-js'

export default function Connections() {
  const [config, setConfig] = useState<AppConfig>(getConfig())
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState<Record<string, boolean>>({})
  const [testResults, setTestResults] = useState<Record<string, boolean | null>>({})

  function save() {
    saveConfig(config)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function testGemma() {
    if (!config.geminiKey) return
    setTesting(p => ({ ...p, gemma: true }))
    try {
      const genAI = new GoogleGenerativeAI(config.geminiKey)
      const model = genAI.getGenerativeModel({ model: 'gemma-3-27b-it' })
      await model.generateContent('Reply with: AXON online')
      setTestResults(p => ({ ...p, gemma: true }))
    } catch {
      setTestResults(p => ({ ...p, gemma: false }))
    } finally {
      setTesting(p => ({ ...p, gemma: false }))
    }
  }

  async function testSupabase() {
    if (!config.supabaseUrl || !config.supabaseKey) return
    setTesting(p => ({ ...p, supabase: true }))
    try {
      const sb = createClient(config.supabaseUrl, config.supabaseKey)
      const { error } = await sb.from('leads').select('id').limit(1)
      setTestResults(p => ({ ...p, supabase: !error }))
    } catch {
      setTestResults(p => ({ ...p, supabase: false }))
    } finally {
      setTesting(p => ({ ...p, supabase: false }))
    }
  }

  const schemaSql = `-- Run in Supabase SQL Editor (Project → SQL Editor)
CREATE TABLE IF NOT EXISTS leads (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_name text NOT NULL,
  industry text,
  owner_name text,
  email text,
  phone text,
  website text,
  linkedin text,
  country text DEFAULT 'US',
  revenue_estimate numeric,
  employee_count integer,
  status text DEFAULT 'Lead',
  deal_size numeric DEFAULT 10000,
  notes text,
  audit jsonb,
  outreach_sent jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS campaigns (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL, subject text, niche text,
  total_leads integer DEFAULT 0, sent integer DEFAULT 0,
  opens integer DEFAULT 0, replies integer DEFAULT 0,
  meetings_booked integer DEFAULT 0,
  status text DEFAULT 'Draft', ab_test_version text,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS appointments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id uuid, lead_name text, business_name text,
  date_time timestamptz, status text DEFAULT 'Scheduled',
  summary text,
  google_calendar_synced boolean DEFAULT false,
  cal_com_synced boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS transactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id uuid, business_name text,
  amount numeric NOT NULL, description text,
  method text, status text DEFAULT 'Pending',
  date date DEFAULT CURRENT_DATE,
  is_upfront_payment boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tasks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL, phase text,
  completed boolean DEFAULT false,
  notes text, created_at timestamptz DEFAULT now()
);
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY IF NOT EXISTS "Public access" ON leads FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY IF NOT EXISTS "Public access" ON campaigns FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY IF NOT EXISTS "Public access" ON appointments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY IF NOT EXISTS "Public access" ON transactions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY IF NOT EXISTS "Public access" ON tasks FOR ALL USING (true) WITH CHECK (true);`

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-white tracking-wider">WORKSPACE CONNECT</h1>
        <p className="text-white/30 text-xs mt-1">Configure API keys and integrations. Keys stored locally in your browser.</p>
      </div>

      {/* Gemma */}
      <ConfigSection
        icon={<Brain size={14} className="text-[#00FFC2]" />}
        title="Gemma AI — Google AI Studio"
        badge="CORE ENGINE"
      >
        <p className="text-white/30 text-xs mb-3">
          Powers all AI features using <span className="text-[#00FFC2] font-mono">gemma-3-27b-it</span>: business audits,
          cold emails, lead scoring, reply classification, and automation analysis.
        </p>
        <div className="flex gap-2">
          <input
            type="password"
            className="flex-1 bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 font-mono"
            placeholder="AIzaSy..."
            value={config.geminiKey}
            onChange={e => setConfig(p => ({ ...p, geminiKey: e.target.value }))}
          />
          <TestBtn loading={testing.gemma} result={testResults.gemma ?? null} onClick={testGemma} />
        </div>
        <p className="text-white/20 text-[10px] mt-1">
          Get key at{' '}
          <a href="https://aistudio.google.com" target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline">
            aistudio.google.com
          </a>
        </p>
      </ConfigSection>

      {/* Supabase */}
      <ConfigSection
        icon={<Database size={14} className="text-blue-400" />}
        title="Supabase Database"
        badge="REQUIRED"
      >
        <p className="text-white/30 text-xs mb-3">
          PostgreSQL database for leads, transactions, campaigns, appointments, and tasks.
        </p>
        <div className="space-y-2">
          <input
            className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 font-mono"
            placeholder="https://your-project.supabase.co"
            value={config.supabaseUrl}
            onChange={e => setConfig(p => ({ ...p, supabaseUrl: e.target.value }))}
          />
          <div className="flex gap-2">
            <input
              type="password"
              className="flex-1 bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 font-mono"
              placeholder="eyJhbGci... (anon/public key)"
              value={config.supabaseKey}
              onChange={e => setConfig(p => ({ ...p, supabaseKey: e.target.value }))}
            />
            <TestBtn loading={testing.supabase} result={testResults.supabase ?? null} onClick={testSupabase} />
          </div>
        </div>
        <p className="text-white/20 text-[10px] mt-1">
          Create free project at{' '}
          <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline">
            supabase.com
          </a>
        </p>
      </ConfigSection>

      {/* Apollo */}
      <ConfigSection
        icon={<Key size={14} className="text-amber-400" />}
        title="Apollo.io Lead Intelligence"
        badge="OPTIONAL"
      >
        <p className="text-white/30 text-xs mb-3">
          Used by the Lead Finder in CRM to discover niche-targeted B2B prospects.
        </p>
        <input
          type="password"
          className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 font-mono"
          placeholder="Apollo.io API key..."
          value={config.apolloKey}
          onChange={e => setConfig(p => ({ ...p, apolloKey: e.target.value }))}
        />
        <p className="text-white/20 text-[10px] mt-1">
          Get key at{' '}
          <a href="https://developer.apollo.io" target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline">
            developer.apollo.io
          </a>
        </p>
      </ConfigSection>

      {/* Razorpay */}
      <ConfigSection
        icon={<Key size={14} className="text-purple-400" />}
        title="Razorpay Payments"
        badge="OPTIONAL"
      >
        <p className="text-white/30 text-xs mb-3">
          Process UPI, cards, and net banking payments from Indian clients.
        </p>
        <div className="space-y-2">
          <input
            className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 font-mono"
            placeholder="rzp_live_... (Key ID)"
            value={config.rzpKeyId}
            onChange={e => setConfig(p => ({ ...p, rzpKeyId: e.target.value }))}
          />
          <input
            type="password"
            className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50 font-mono"
            placeholder="Razorpay Key Secret..."
            value={config.rzpKeySecret}
            onChange={e => setConfig(p => ({ ...p, rzpKeySecret: e.target.value }))}
          />
        </div>
        <p className="text-white/20 text-[10px] mt-1">
          Get keys at{' '}
          <a href="https://dashboard.razorpay.com/app/website-app-settings/api-keys" target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline">
            Razorpay Dashboard <ExternalLink size={8} className="inline" />
          </a>
        </p>
      </ConfigSection>

      {/* Database Schema */}
      <ConfigSection
        icon={<Database size={14} className="text-green-400" />}
        title="Database Schema Setup"
        badge="SQL"
      >
        <p className="text-white/30 text-xs mb-3">
          Run this SQL in your Supabase <strong className="text-white/50">SQL Editor</strong> to create all required tables.
        </p>
        <button
          onClick={() => {
            navigator.clipboard.writeText(schemaSql)
              .then(() => alert('SQL schema copied to clipboard!'))
              .catch(() => { /* clipboard not available */ })
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-400/10 border border-green-400/20 text-green-400 text-xs rounded hover:bg-green-400/20 transition"
        >
          Copy SQL Schema
        </button>
        <p className="text-white/20 text-[10px] mt-2">
          Then go to Supabase → SQL Editor → New Query → Paste → Run
        </p>
      </ConfigSection>

      <button
        onClick={save}
        className={`flex items-center gap-2 px-6 py-3 font-bold text-sm rounded transition-all ${
          saved
            ? 'bg-green-400/20 border border-green-400/40 text-green-400'
            : 'bg-[#00FFC2] text-black hover:bg-[#00FFC2]/90'
        }`}
      >
        {saved ? <CheckCircle size={14} /> : <Save size={14} />}
        {saved ? 'SAVED!' : 'SAVE CONFIGURATION'}
      </button>
    </div>
  )
}

function ConfigSection({
  icon,
  title,
  badge,
  children,
}: {
  icon: React.ReactNode
  title: string
  badge?: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-[#0a0a0a] border border-white/5 rounded-lg p-5">
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <h3 className="text-white font-bold text-sm">{title}</h3>
        {badge && (
          <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-white/5 text-white/40 tracking-wider ml-1">
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

function TestBtn({
  loading,
  result,
  onClick,
}: {
  loading?: boolean
  result: boolean | null
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`flex items-center gap-1 px-3 py-2 text-xs rounded border transition shrink-0 disabled:opacity-50 ${
        result === true
          ? 'bg-green-400/10 border-green-400/30 text-green-400'
          : result === false
          ? 'bg-red-400/10 border-red-400/30 text-red-400'
          : 'bg-white/5 border-white/10 text-white/40 hover:border-[#00FFC2]/30 hover:text-[#00FFC2]'
      }`}
    >
      {loading
        ? <Loader size={10} className="animate-spin" />
        : result === true
        ? <CheckCircle size={10} />
        : result === false
        ? <XCircle size={10} />
        : 'Test'}
    </button>
  )
}
