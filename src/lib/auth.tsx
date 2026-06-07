import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { getSupabase } from './supabase'
import { isConfigured } from './config'
import type { Profile } from './types'

interface AuthState {
  loading: boolean
  configured: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  isAdmin: boolean
  signInWithGoogle: () => Promise<void>
  signInWithPassword: (email: string, password: string) => Promise<void>
  signUpWithPassword: (email: string, password: string, fullName: string) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

function redirectUrl(): string {
  const base = import.meta.env.VITE_SITE_URL?.trim() || window.location.origin
  // HashRouter app: land back on the dashboard after OAuth.
  return `${base}/#/dashboard`
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isConfigured()
  const [loading, setLoading] = useState(configured)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

  async function loadProfile(userId: string) {
    try {
      const { data } = await getSupabase()
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
      setProfile((data as Profile) ?? null)
    } catch {
      setProfile(null)
    }
  }

  useEffect(() => {
    if (!configured) return
    const sb = getSupabase()
    let active = true

    sb.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session?.user) loadProfile(data.session.user.id)
      setLoading(false)
    })

    const { data: sub } = sb.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next?.user) loadProfile(next.user.id)
      else setProfile(null)
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [configured])

  const value = useMemo<AuthState>(() => ({
    loading,
    configured,
    session,
    user: session?.user ?? null,
    profile,
    isAdmin: profile?.role === 'admin',
    async signInWithGoogle() {
      await getSupabase().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: redirectUrl() },
      })
    },
    async signInWithPassword(email, password) {
      const { error } = await getSupabase().auth.signInWithPassword({ email, password })
      if (error) throw error
    },
    async signUpWithPassword(email, password, fullName) {
      const { error } = await getSupabase().auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName }, emailRedirectTo: redirectUrl() },
      })
      if (error) throw error
    },
    async signOut() {
      await getSupabase().auth.signOut()
      setSession(null)
      setProfile(null)
    },
    async refreshProfile() {
      if (session?.user) await loadProfile(session.user.id)
    },
  }), [loading, configured, session, profile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
