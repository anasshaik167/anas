import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Users, DollarSign, Plug, Globe, Zap, Shield, LogOut } from 'lucide-react'
import { useAuth } from '../lib/auth'

const navItems = [
  { path: '/dashboard', label: 'Command Center', icon: LayoutDashboard },
  { path: '/crm', label: 'Leads CRM', icon: Users },
  { path: '/billing', label: 'Financial Ledger', icon: DollarSign },
  { path: '/connections', label: 'Workspace Connect', icon: Plug },
  { path: '/public', label: 'Client Portal', icon: Globe },
]

export default function Sidebar() {
  const { user, profile, isAdmin, signOut } = useAuth()
  const displayName = profile?.full_name || profile?.email || user?.email || 'Operator'

  return (
    <aside className="w-64 bg-[#0a0a0a] border-r border-white/5 flex flex-col h-full shrink-0">
      <div className="p-5 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Zap className="text-[#00FFC2]" size={20} />
          <div>
            <div className="text-[#00FFC2] font-bold text-sm tracking-widest">AXON</div>
            <div className="text-white/30 text-[10px] tracking-wider">GEMMA ENGINE v4.2.0</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded text-sm transition-all ${
                isActive
                  ? 'bg-[#00FFC2]/10 text-[#00FFC2] border border-[#00FFC2]/20'
                  : 'text-white/40 hover:text-white/70 hover:bg-white/5'
              }`
            }
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
        {isAdmin && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded text-sm transition-all ${
                isActive
                  ? 'bg-[#00FFC2]/10 text-[#00FFC2] border border-[#00FFC2]/20'
                  : 'text-white/40 hover:text-white/70 hover:bg-white/5'
              }`
            }
          >
            <Shield size={16} />
            <span>Admin Control</span>
          </NavLink>
        )}
      </nav>
      <div className="p-3 border-t border-white/5 space-y-2">
        <div className="flex items-center gap-2 px-1">
          <div className="w-2 h-2 rounded-full bg-[#00FFC2] animate-pulse" />
          <span className="text-white/30 text-[10px] font-mono truncate">GEMMA-3-27B-IT ONLINE</span>
        </div>
        <div className="flex items-center justify-between gap-2 rounded bg-white/5 px-3 py-2">
          <div className="min-w-0">
            <div className="truncate text-xs text-white/70">{displayName}</div>
            <div className="truncate text-[10px] text-white/30">{isAdmin ? 'Administrator' : 'Member'}</div>
          </div>
          <button
            onClick={() => { void signOut() }}
            className="shrink-0 text-white/40 transition hover:text-red-400"
            title="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}
