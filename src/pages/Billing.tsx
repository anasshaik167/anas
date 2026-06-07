import { useEffect, useState, useCallback } from 'react'
import { Plus, DollarSign, Clock, CheckCircle, CreditCard, Loader } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import { isConfigured } from '../lib/config'
import type { Transaction, Lead } from '../lib/types'
import { format } from 'date-fns'

const PAYMENT_METHODS = ['UPI', 'Stripe', 'Razorpay', 'USDT_BNB', 'Bank Transfer', 'Cash']

function emptyTx(): Partial<Transaction> {
  return {
    business_name: '',
    amount: 0,
    description: '',
    method: 'UPI',
    status: 'Pending',
    date: new Date().toISOString().split('T')[0],
    is_upfront_payment: false,
  }
}

export default function Billing() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [leads, setLeads] = useState<Pick<Lead, 'id' | 'business_name'>[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editTx, setEditTx] = useState<Partial<Transaction>>(emptyTx())
  const [saving, setSaving] = useState(false)
  const [settling, setSettling] = useState<string | null>(null)
  const configured = isConfigured()

  const fetchData = useCallback(async () => {
    if (!configured) { setLoading(false); return }
    try {
      const [txRes, leadRes] = await Promise.all([
        getSupabase().from('transactions').select('*').order('created_at', { ascending: false }),
        getSupabase().from('leads').select('id, business_name').order('business_name'),
      ])
      setTransactions((txRes.data || []) as Transaction[])
      setLeads((leadRes.data || []) as Pick<Lead, 'id' | 'business_name'>[])
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [configured])

  useEffect(() => { fetchData() }, [fetchData])

  const totalRevenue = transactions
    .filter(t => t.status === 'Paid')
    .reduce((s, t) => s + t.amount, 0)

  const totalPending = transactions
    .filter(t => t.status === 'Pending')
    .reduce((s, t) => s + t.amount, 0)

  const thisMonth = transactions
    .filter(t => {
      const d = new Date(t.date)
      const now = new Date()
      return (
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear() &&
        t.status === 'Paid'
      )
    })
    .reduce((s, t) => s + t.amount, 0)

  async function saveTx() {
    if (!editTx.amount || !editTx.business_name?.trim()) return
    setSaving(true)
    try {
      const { data } = await getSupabase().from('transactions').insert(editTx).select().single()
      if (data) setTransactions(prev => [data as Transaction, ...prev])
      setShowModal(false)
      setEditTx(emptyTx())
    } catch {
      // silently fail
    } finally {
      setSaving(false)
    }
  }

  async function settle(id: string) {
    setSettling(id)
    try {
      await getSupabase().from('transactions').update({ status: 'Paid' }).eq('id', id)
      setTransactions(prev => prev.map(t => t.id === id ? { ...t, status: 'Paid' } : t))
    } catch {
      // silently fail
    } finally {
      setSettling(null)
    }
  }

  if (!configured) {
    return (
      <div className="p-8 text-center">
        <p className="text-white/40 text-sm">
          Configure Supabase in{' '}
          <a href="#/connections" className="text-[#00FFC2] hover:underline">Workspace Connect</a>{' '}
          to use the Financial Ledger.
        </p>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white tracking-wider">FINANCIAL LEDGER</h1>
          <p className="text-white/30 text-xs mt-1">{transactions.length} transactions</p>
        </div>
        <button
          onClick={() => { setEditTx(emptyTx()); setShowModal(true) }}
          className="flex items-center gap-2 px-4 py-2 bg-[#00FFC2] text-black font-bold text-xs rounded hover:bg-[#00FFC2]/90 transition"
        >
          <Plus size={14} />
          NEW TRANSACTION
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4">
        {([
          { label: 'Total Revenue', value: totalRevenue, icon: CheckCircle, color: 'text-green-400' },
          { label: 'Pending', value: totalPending, icon: Clock, color: 'text-amber-400' },
          { label: 'This Month', value: thisMonth, icon: DollarSign, color: 'text-[#00FFC2]' },
        ] as const).map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-[#0a0a0a] border border-white/5 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-white/40 text-xs">{label}</span>
              <Icon size={14} className={color} />
            </div>
            <div className="text-2xl font-bold text-white">${value.toLocaleString()}</div>
          </div>
        ))}
      </div>

      {/* Transactions Table */}
      {loading ? (
        <div className="text-white/30 text-sm text-center py-12">Loading transactions...</div>
      ) : transactions.length === 0 ? (
        <div className="text-white/20 text-sm text-center py-12">
          No transactions yet. Record your first transaction above.
        </div>
      ) : (
        <div className="bg-[#0a0a0a] border border-white/5 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left text-white/30 text-xs p-4">Business</th>
                  <th className="text-left text-white/30 text-xs p-4">Amount</th>
                  <th className="text-left text-white/30 text-xs p-4">Method</th>
                  <th className="text-left text-white/30 text-xs p-4">Status</th>
                  <th className="text-left text-white/30 text-xs p-4">Date</th>
                  <th className="text-left text-white/30 text-xs p-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-white/[0.02] transition">
                    <td className="p-4">
                      <div className="text-white text-xs font-medium">{tx.business_name}</div>
                      {tx.description && (
                        <div className="text-white/30 text-[10px]">{tx.description}</div>
                      )}
                      {tx.is_upfront_payment && (
                        <div className="text-[#00FFC2] text-[9px] mt-0.5">UPFRONT</div>
                      )}
                    </td>
                    <td className="p-4 text-white font-bold text-sm">
                      ${tx.amount.toLocaleString()}
                    </td>
                    <td className="p-4">
                      <span className="text-white/50 text-xs flex items-center gap-1">
                        <CreditCard size={10} />
                        {tx.method}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          tx.status === 'Paid'
                            ? 'text-green-400 bg-green-400/10'
                            : 'text-amber-400 bg-amber-400/10'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="p-4 text-white/40 text-xs font-mono">
                      {tx.date ? format(new Date(tx.date + 'T00:00:00'), 'MMM dd, yyyy') : '—'}
                    </td>
                    <td className="p-4">
                      {tx.status !== 'Paid' && (
                        <button
                          onClick={() => settle(tx.id)}
                          disabled={settling === tx.id}
                          className="flex items-center gap-1 text-[10px] px-3 py-1 bg-green-400/10 border border-green-400/20 text-green-400 rounded hover:bg-green-400/20 transition disabled:opacity-50"
                        >
                          {settling === tx.id
                            ? <Loader size={10} className="animate-spin" />
                            : <CheckCircle size={10} />}
                          SETTLE
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Transaction Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#0a0a0a] border border-white/10 rounded-lg w-full max-w-md">
            <div className="p-5 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-white font-bold text-sm">NEW TRANSACTION</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-white/30 hover:text-white text-xl leading-none"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="text-white/40 text-xs block mb-1">Business Name *</label>
                <input
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                  value={editTx.business_name || ''}
                  onChange={e => setEditTx(p => ({ ...p, business_name: e.target.value }))}
                  list="lead-names"
                  placeholder="Enter or select business..."
                />
                <datalist id="lead-names">
                  {leads.map(l => <option key={l.id} value={l.business_name} />)}
                </datalist>
              </div>
              <div>
                <label className="text-white/40 text-xs block mb-1">Amount ($) *</label>
                <input
                  type="number"
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                  value={editTx.amount || ''}
                  onChange={e => setEditTx(p => ({ ...p, amount: Number(e.target.value) }))}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="text-white/40 text-xs block mb-1">Description</label>
                <input
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                  value={editTx.description || ''}
                  onChange={e => setEditTx(p => ({ ...p, description: e.target.value }))}
                  placeholder="e.g. Automation setup - Phase 1"
                />
              </div>
              <div>
                <label className="text-white/40 text-xs block mb-1">Payment Method</label>
                <select
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                  value={editTx.method || 'UPI'}
                  onChange={e => setEditTx(p => ({ ...p, method: e.target.value }))}
                >
                  {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="text-white/40 text-xs block mb-1">Date</label>
                <input
                  type="date"
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                  value={editTx.date || ''}
                  onChange={e => setEditTx(p => ({ ...p, date: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-white/40 text-xs block mb-1">Status</label>
                <select
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2 text-white text-xs outline-none focus:border-[#00FFC2]/50"
                  value={editTx.status || 'Pending'}
                  onChange={e => setEditTx(p => ({ ...p, status: e.target.value }))}
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!editTx.is_upfront_payment}
                  onChange={e => setEditTx(p => ({ ...p, is_upfront_payment: e.target.checked }))}
                  className="accent-[#00FFC2]"
                />
                <span className="text-white/40 text-xs">Upfront / Deposit Payment</span>
              </label>
            </div>
            <div className="p-5 border-t border-white/5 flex gap-3 justify-end">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-white/40 text-xs hover:text-white transition"
              >
                Cancel
              </button>
              <button
                onClick={saveTx}
                disabled={saving || !editTx.amount || !editTx.business_name?.trim()}
                className="px-6 py-2 bg-[#00FFC2] text-black font-bold text-xs rounded hover:bg-[#00FFC2]/90 transition disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Record Transaction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
