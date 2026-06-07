import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Zap, Loader, Database } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { getConfig, saveConfig, isConfigured, isEnvConfigured } from '../lib/config'

export default function Login() {
  const { configured, user, loading, signInWithGoogle, signInWithPassword, signUpWithPassword } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // BYOK fallback (dev): collect Supabase connection before auth is possible.
  const [sbUrl, setSbUrl] = useState(getConfig().supabaseUrl)
  const [sbKey, setSbKey] = useState(getConfig().supabaseKey)

  if (configured && user && !loading) return <Navigate to="/dashboard" replace />

  function connectSupabase(e: React.FormEvent) {
    e.preventDefault()
    if (!sbUrl.trim() || !sbKey.trim()) { setError('Enter both Supabase URL and anon key.'); return }
    saveConfig({ supabaseUrl: sbUrl.trim(), supabaseKey: sbKey.trim() })
    window.location.reload()
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      if (mode === 'signin') {
        await signInWithPassword(email, password)
      } else {
        await signUpWithPassword(email, password, fullName)
        setNotice('Account created. Check your email to confirm, then sign in.')
        setMode('signin')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  async function google() {
    setError('')
    try { await signInWithGoogle() }
    catch (err) { setError(err instanceof Error ? err.message : 'Google sign-in failed.') }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050505] p-5 font-mono">
      <div className="w-full max-w-md rounded-2xl border border-[#00FFC2]/20 bg-[#0a0a0a] p-8 shadow-[0_0_80px_rgba(0,255,194,0.06)]">
        <div className="mb-8 text-center">
          <Zap className="mx-auto mb-3 text-[#00FFC2]" size={34} />
          <div className="text-lg font-bold tracking-widest text-white">AXON</div>
          <div className="mt-1 text-[10px] tracking-wider text-white/30">AUTONOMOUS AI AGENCY OPERATIONS HUB</div>
        </div>

        {error && <div className="mb-4 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-xs text-red-400">{error}</div>}
        {notice && <div className="mb-4 rounded-lg border border-[#00FFC2]/30 bg-[#00FFC2]/10 px-4 py-2.5 text-xs text-[#00FFC2]">{notice}</div>}

        {!isConfigured() ? (
          <form onSubmit={connectSupabase} className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-amber-400">
              <Database size={14} /> Connect Supabase to continue
            </div>
            <input
              className="w-full rounded border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-white outline-none focus:border-[#00FFC2]/50"
              placeholder="https://your-project.supabase.co"
              value={sbUrl} onChange={e => setSbUrl(e.target.value)}
            />
            <input
              type="password"
              className="w-full rounded border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-white outline-none focus:border-[#00FFC2]/50"
              placeholder="anon / public key (eyJhbGci...)"
              value={sbKey} onChange={e => setSbKey(e.target.value)}
            />
            <button className="w-full rounded bg-[#00FFC2] py-2.5 text-xs font-bold tracking-widest text-black transition hover:bg-[#00FFC2]/90">
              CONNECT →
            </button>
            <p className="text-center text-[10px] text-white/20">
              Production deployments set <span className="text-white/40">VITE_SUPABASE_URL</span> / <span className="text-white/40">VITE_SUPABASE_ANON_KEY</span> at build time.
            </p>
          </form>
        ) : (
          <>
            <button
              onClick={google}
              className="mb-4 flex w-full items-center justify-center gap-2 rounded border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              <span className="text-base">G</span> Continue with Google
            </button>

            <div className="mb-4 flex items-center gap-3 text-[10px] text-white/20">
              <div className="h-px flex-1 bg-white/10" /> OR <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={submit} className="space-y-3">
              {mode === 'signup' && (
                <input
                  className="w-full rounded border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-white outline-none focus:border-[#00FFC2]/50"
                  placeholder="Full name" value={fullName} onChange={e => setFullName(e.target.value)} required
                />
              )}
              <input
                type="email" required
                className="w-full rounded border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-white outline-none focus:border-[#00FFC2]/50"
                placeholder="you@agency.com" value={email} onChange={e => setEmail(e.target.value)}
              />
              <input
                type="password" required
                className="w-full rounded border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-white outline-none focus:border-[#00FFC2]/50"
                placeholder="Password" value={password} onChange={e => setPassword(e.target.value)}
              />
              <button
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded bg-[#00FFC2] py-2.5 text-xs font-bold tracking-widest text-black transition hover:bg-[#00FFC2]/90 disabled:opacity-50"
              >
                {busy && <Loader size={12} className="animate-spin" />}
                {mode === 'signin' ? 'SIGN IN' : 'CREATE ACCOUNT'}
              </button>
            </form>

            <button
              onClick={() => { setMode(m => (m === 'signin' ? 'signup' : 'signin')); setError('') }}
              className="mt-4 w-full text-center text-[11px] text-white/40 hover:text-white/70"
            >
              {mode === 'signin' ? "No account? Create one" : 'Have an account? Sign in'}
            </button>
          </>
        )}

        <div className="mt-6 text-center text-[9px] text-white/15">
          {isEnvConfigured() ? 'Secured by Supabase Auth · RLS enforced' : 'Dev mode · browser-stored connection'}
        </div>
      </div>
    </div>
  )
}
