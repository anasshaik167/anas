import { useState } from 'react'
import { Save, CheckCircle, XCircle, Loader, ExternalLink, Database, Brain, ShieldCheck, Lock } from 'lucide-react'
import { getConfig, saveConfig, isEnvConfigured } from '../lib/config'
import { invokeFunction } from '../lib/supabase'
import type { AppConfig } from '../lib/types'
import { createClient } from '@supabase/supabase-js'

export default function Connections() {
  const [config, setConfig] = useState<AppConfig>(getConfig())
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState<Record<string, boolean>>({})
  const [testResults, setTestResults] = useState<Record<string, boolean | null>>({})
  const envManaged = isEnvConfigured()

  function save() {
    saveConfig(config)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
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

  async function pingFunction(name: string, key: string) {
    setTesting(p => ({ ...p, [key]: true }))
    try {
      await invokeFunction(name, { ping: true })
      setTestResults(p => ({ ...p, [key]: true }))
    } catch {
      setTestResults(p => ({ ...p, [key]: false }))
    } finally {
      setTesting(p => ({ ...p, [key]: false }))
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-white tracking-wider">WORKSPACE CONNECT</h1>
        <p className="text-white/30 text-xs mt-1">
          Database connection + integration health. Secret API keys live server-side in Edge Function secrets — never in the browser.
        </p>
      </div>

      {/* Supabase */}
      <ConfigSection
        icon={<Database size={14} className="text-blue-400" />}
        title="Supabase Database"
        badge="REQUIRED"
      >
        {envManaged ? (
          <div className="flex items-center gap-2 text-xs text-[#00FFC2]">
            <Lock size={13} /> Managed via environment (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
          </div>
        ) : (
          <>
            <p className="text-white/30 text-xs mb-3">
              PostgreSQL database for all application data. Stored in this browser for local development.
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
              Create a free project at{' '}
              <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-[#00FFC2] hover:underline">
                supabase.com
              </a>
            </p>
          </>
        )}
      </ConfigSection>

      {/* Server-managed integrations */}
      <ConfigSection
        icon={<ShieldCheck size={14} className="text-[#00FFC2]" />}
        title="Server-Managed Integrations"
        badge="EDGE FUNCTIONS"
      >
        <p className="text-white/30 text-xs mb-4">
          Configure these as Supabase Edge Function secrets (<span className="font-mono text-white/50">supabase secrets set ...</span>).
          The browser only triggers them — it never holds the keys.
        </p>
        <div className="space-y-3">
          <IntegrationRow
            icon={<Brain size={13} className="text-[#00FFC2]" />}
            title="Gemma AI"
            secret="GEMINI_API_KEY"
            note="gemma-3-27b-it via Google AI Studio"
            loading={testing.gemma}
            result={testResults.gemma ?? null}
            onTest={() => pingFunction('gemma', 'gemma')}
          />
          <IntegrationRow
            icon={<ExternalLink size={13} className="text-amber-400" />}
            title="Apollo.io Lead Finder"
            secret="APOLLO_API_KEY"
            note="B2B prospect discovery"
            loading={testing.apollo}
            result={testResults.apollo ?? null}
            onTest={() => pingFunction('apollo-search', 'apollo')}
          />
          <IntegrationRow
            icon={<ExternalLink size={13} className="text-purple-400" />}
            title="Razorpay Payments"
            secret="RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET"
            note="Order creation + webhook verification"
          />
          <IntegrationRow
            icon={<ExternalLink size={13} className="text-indigo-400" />}
            title="Stripe Payments"
            secret="STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET"
            note="Checkout + subscription webhooks"
          />
          <IntegrationRow
            icon={<ExternalLink size={13} className="text-blue-400" />}
            title="Brevo Email"
            secret="BREVO_API_KEY"
            note="Transactional + campaign sending"
          />
        </div>
      </ConfigSection>

      {/* Database Schema */}
      <ConfigSection
        icon={<Database size={14} className="text-green-400" />}
        title="Database Schema"
        badge="MIGRATIONS"
      >
        <p className="text-white/30 text-xs">
          The full production schema (9+ tables, RLS, triggers) lives in{' '}
          <span className="font-mono text-white/50">supabase/migrations/</span>. Apply it with the Supabase CLI:
        </p>
        <pre className="mt-2 overflow-x-auto rounded bg-black/40 p-3 text-[10px] text-[#00FFC2]">supabase link --project-ref &lt;ref&gt;{'\n'}supabase db push</pre>
      </ConfigSection>

      {!envManaged && (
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
      )}
    </div>
  )
}

function IntegrationRow({
  icon, title, secret, note, loading, result, onTest,
}: {
  icon: React.ReactNode
  title: string
  secret: string
  note: string
  loading?: boolean
  result?: boolean | null
  onTest?: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded border border-white/5 bg-white/[0.02] px-3 py-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-sm text-white">{title}</span>
        </div>
        <div className="mt-0.5 truncate font-mono text-[10px] text-white/30">{secret}</div>
        <div className="truncate text-[10px] text-white/20">{note}</div>
      </div>
      {onTest && <TestBtn loading={loading} result={result ?? null} onClick={onTest} />}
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
