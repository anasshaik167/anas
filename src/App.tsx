import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import LeadsCRM from './pages/LeadsCRM'
import Billing from './pages/Billing'
import Connections from './pages/Connections'
import ClientPortal from './pages/ClientPortal'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="crm" element={<LeadsCRM />} />
          <Route path="billing" element={<Billing />} />
          <Route path="connections" element={<Connections />} />
          <Route path="public" element={<ClientPortal />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
