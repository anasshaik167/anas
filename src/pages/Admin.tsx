import { useCallback, useEffect, useState } from 'react'
import { Shield, Users, Building2, CreditCard, Activity as ActivityIcon, Loader, RefreshCw } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Profile, Organization, Subscription, Activity, Role } from '../lib/types'

export default function Admin() {
  const { user } = useAuth()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [subs, setSubs] = useState<Subscription[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const sb = getSupabase()
      const [p, o, s, a] = await Promise.all([
        sb.from('profiles').select('*').order('created_at', { ascending: false }),
        sb.from('organizations').select('*').order('created_at', { ascending: false }),
        sb.from('subscriptions').select('*').order('created_at', { ascending: false }),
        sb.from('activities').select('*').order('created_at', { ascending: false }).limit(50),
      ])
      setProfiles((p.data || []) as Profile[])
      setOrgs((o.data || []) as Organization[])
      setSubs((s.data || []) as Subscription[])
      setActivities((a.data || []) as Activity[])
    } catch { /* RLS will block non-admins */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  async function setRole(id: string, role: Role) {
    setSavingId(id)
    try {
      await getSupabase().from('profiles').update({ role }).eq('id', id)
      setProfiles(prev => prev.map(p => p.id === id ? { ...p, role } : p))
    } catch { /* ignore */ }
    finally { setSavingId(null) }
  }

  const activeSubs = subs.filter(s => s.status === 'active').length
  const stats = [
    { label: 'Users', value: profiles.length, icon: Users },
    { label: 'Organizations', value: orgs.length, icon: Building2 },
    { label: 'Active Subscriptions', value: activeSubs, icon: CreditCard },
    { label: 'Activity Events', value: activities.length, icon: ActivityIcon },
  ]

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="text-[#00FFC2]" size={20} />
          <div>
            <h1 className="text-xl font-bold tracking-wider text-white">ADMIN CONTROL</h1>
            <p className="mt-1 text-xs text-white/30">Organization, user, and subscription management</p>
          </div>
        </div>
        <button onClick={fetchAll} className="p-2 text-white/30 transition hover:text-white/70" title="Refresh">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-lg border border-white/5 bg-[#0a0a0a] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-white/40">{label}</span>
              <Icon size={14} className="text-[#00FFC2]" />
            </div>
            <div className="text-2xl font-bold text-white">{value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-white/5 bg-[#0a0a0a]">
        <div className="border-b border-white/5 px-4 py-3 text-xs font-bold tracking-wider text-white/60">USERS</div>
        {loading ? (
          <div className="flex justify-center p-8"><Loader className="animate-spin text-[#00FFC2]" size={20} /></div>
        ) : profiles.length === 0 ? (
          <div className="p-6 text-center text-xs text-white/30">No users yet.</div>
        ) : (
          <div className="divide-y divide-white/5">
            {profiles.map(p => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm text-white">{p.full_name || p.email}</div>
                  <div className="truncate text-xs text-white/30">{p.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider ${p.role === 'admin' ? 'bg-[#00FFC2]/15 text-[#00FFC2]' : 'bg-white/5 text-white/40'}`}>
                    {p.role.toUpperCase()}
                  </span>
                  <select
                    value={p.role}
                    disabled={savingId === p.id || p.id === user?.id}
                    onChange={e => setRole(p.id, e.target.value as Role)}
                    className="rounded border border-white/10 bg-white/5 px-2 py-1 text-xs text-white outline-none disabled:opacity-40"
                    title={p.id === user?.id ? 'You cannot change your own role' : 'Change role'}
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-white/5 bg-[#0a0a0a]">
        <div className="border-b border-white/5 px-4 py-3 text-xs font-bold tracking-wider text-white/60">RECENT ACTIVITY</div>
        {activities.length === 0 ? (
          <div className="p-6 text-center text-xs text-white/30">No activity recorded yet.</div>
        ) : (
          <div className="max-h-80 divide-y divide-white/5 overflow-y-auto">
            {activities.map(a => (
              <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <span className="text-white/70">{a.type}{a.entity ? ` · ${a.entity}` : ''}</span>
                <span className="text-white/20">{new Date(a.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
