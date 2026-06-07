import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader } from 'lucide-react'
import { useAuth } from '../lib/auth'

function FullScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen items-center justify-center bg-[#050505]">
      {children}
    </div>
  )
}

/** Requires Supabase configured + an authenticated session. Optionally admin. */
export default function ProtectedRoute({ requireAdmin = false }: { requireAdmin?: boolean }) {
  const { loading, configured, user, isAdmin } = useAuth()
  const location = useLocation()

  if (!configured) return <Navigate to="/login" replace state={{ from: location }} />

  if (loading) {
    return (
      <FullScreen>
        <Loader className="animate-spin text-[#00FFC2]" size={28} />
      </FullScreen>
    )
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  if (requireAdmin && !isAdmin) {
    return (
      <FullScreen>
        <div className="text-center">
          <div className="text-red-400 font-bold tracking-widest mb-2">ACCESS DENIED</div>
          <p className="text-white/40 text-sm">Admin privileges are required for this area.</p>
        </div>
      </FullScreen>
    )
  }

  return <Outlet />
}
