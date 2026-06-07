import { CheckCircle, Zap, Brain, Users, DollarSign, Calendar } from 'lucide-react'
import { isConfigured, getConfig } from '../lib/config'

export default function ClientPortal() {
  const configured = isConfigured()
  const config = getConfig()

  const capabilities = [
    {
      label: 'AI Business Audits',
      desc: 'Deep analysis of business processes and automation opportunities via Gemma',
      icon: Brain,
      active: !!config.geminiKey,
    },
    {
      label: 'Personalized Outreach',
      desc: 'AI-generated cold emails tailored to each prospect via Gemma-3-27B-IT',
      icon: Zap,
      active: !!config.geminiKey,
    },
    {
      label: 'Lead Intelligence',
      desc: 'Apollo.io-powered prospect discovery and enrichment',
      icon: Users,
      active: !!config.apolloKey,
    },
    {
      label: 'CRM & Pipeline',
      desc: 'Full lead lifecycle management from discovery to close',
      icon: Users,
      active: configured,
    },
    {
      label: 'Financial Tracking',
      desc: 'Transaction management with UPI, Stripe, Razorpay, and USDT support',
      icon: DollarSign,
      active: configured,
    },
    {
      label: 'Appointment Scheduling',
      desc: 'Calendar integration and meeting management',
      icon: Calendar,
      active: configured,
    },
  ]

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-8">
      <div className="text-center space-y-4 py-8">
        <div className="flex items-center justify-center gap-2 mb-4">
          <Zap className="text-[#00FFC2]" size={32} />
        </div>
        <h1 className="text-3xl font-bold text-white tracking-wider">AXON AGENCY</h1>
        <p className="text-[#00FFC2] text-sm tracking-widest">AUTONOMOUS AI OPERATIONS HUB</p>
        <p className="text-white/40 text-sm max-w-md mx-auto">
          We deploy intelligent automation systems that eliminate operational overhead,
          accelerate revenue cycles, and give your business an unfair competitive advantage.
        </p>
      </div>

      <div className="bg-[#0a0a0a] border border-[#00FFC2]/20 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-3">
          <div className={`w-2 h-2 rounded-full ${configured ? 'bg-[#00FFC2] animate-pulse' : 'bg-amber-400'}`} />
          <span className={`text-sm font-bold ${configured ? 'text-[#00FFC2]' : 'text-amber-400'}`}>
            {configured ? 'AXON ONLINE — All Systems Operational' : 'SETUP IN PROGRESS'}
          </span>
        </div>
        <p className="text-white/40 text-xs">
          {configured
            ? 'AXON Gemma Engine is active. All AI automation workflows are live and processing.'
            : 'Configure API integrations in Workspace Connect to activate the full AXON system.'}
        </p>
      </div>

      <div>
        <h2 className="text-white/60 text-xs font-bold tracking-wider mb-4">
          SYSTEM CAPABILITIES — POWERED BY GEMMA-3-27B-IT
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {capabilities.map(({ label, desc, icon: Icon, active }) => (
            <div
              key={label}
              className={`bg-[#0a0a0a] border rounded-lg p-4 transition ${
                active ? 'border-white/10' : 'border-white/5 opacity-50'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon size={14} className={active ? 'text-[#00FFC2]' : 'text-white/20'} />
                <span className="text-white text-sm font-medium">{label}</span>
                {active && <CheckCircle size={10} className="text-[#00FFC2] ml-auto" />}
              </div>
              <p className="text-white/30 text-xs">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="border border-white/5 rounded-lg p-6 text-center">
        <p className="text-white/20 text-xs font-mono">
          AXON ENGINE v4.2.0 · GEMMA-3-27B-IT · AUTONOMOUS OPERATIONS
        </p>
      </div>
    </div>
  )
}
