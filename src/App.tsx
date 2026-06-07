import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import LeadsCRM from './pages/LeadsCRM'
import Billing from './pages/Billing'
import Connections from './pages/Connections'
import ClientPortal from './pages/ClientPortal'
import Admin from './pages/Admin'

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="crm" element={<LeadsCRM />} />
              <Route path="billing" element={<Billing />} />
              <Route path="connections" element={<Connections />} />
              <Route path="public" element={<ClientPortal />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute requireAdmin />}>
            <Route path="/admin" element={<Layout />}>
              <Route index element={<Admin />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
