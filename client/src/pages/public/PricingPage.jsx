import React, { useState } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Zap,
  HelpCircle,
  ChevronDown,
  Sparkles,
  Cpu,
  Layers,
  DollarSign,
  AlertCircle,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';

export default function PricingPage({
  currency = 'INR',
  setCurrency,
  exchangeRate = null,
  onNavigate,
  onAuthNavigate,
}) {
  const isINR = currency === 'INR';
  const symbol = isINR ? '₹' : '$';

  const formatPrice = (usdAmount) => {
    if (isINR) {
      if (!exchangeRate) return '₹--';
      const inrVal = Math.round(usdAmount * exchangeRate);
      return `₹${inrVal.toLocaleString('en-IN')}`;
    }
    return `$${Math.round(usdAmount).toLocaleString('en-US')}`;
  };

  const [billingCycle, setBillingCycle] = useState('annual'); // 'monthly' | 'annual'
  const isAnnual = billingCycle === 'annual';

  const [expandedFaq, setExpandedFaq] = useState(0);

  // Estimator sliders
  const [estLeads, setEstLeads] = useState(3000);
  const [estVoiceMins, setEstVoiceMins] = useState(120);

  // Utility rates
  const computeLeadsUSD = estLeads * 0.02;
  const computeVoiceUSD = estVoiceMins * 0.012;
  const estTotalComputeUSD = computeLeadsUSD + computeVoiceUSD;

  const handleNav = (path) => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onNavigate) onNavigate(path);
  };

  const handleAuth = (mode, planName) => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (planName) sessionStorage.setItem('vyuhox_selected_plan', planName);
    }
    if (onAuthNavigate) onAuthNavigate(mode);
    else if (onNavigate) onNavigate(mode === 'signup' ? '/signup' : '/login');
  };

  const plans = [
    {
      id: 'solo',
      name: 'Solo Starter',
      badge: 'FOR INDIE FOUNDERS',
      monthlyUSD: 99,
      annualUSD: 79,
      tagline: 'Essential prospecting and content automation for solo operators.',
      executives: '1 Dedicated AI Executive (Sarah SDR or Ethan CMO)',
      features: [
        '1,000 Verified Waterfall Leads / mo',
        '25 Minutes of Maya AI Voice Calls',
        'Social Media Content Studio Generator',
        'Level 1 & Level 2 Autonomy (Co-Pilot)',
        'Zero-Key Managed AI Engine Included',
        'Standard Email Support',
      ],
      popular: false,
    },
    {
      id: 'growth',
      name: 'Growth Modular',
      badge: 'FOR GROWING TEAMS',
      monthlyUSD: 199,
      annualUSD: 159,
      tagline: 'Multi-agent outbound and inbound closing for high-velocity teams.',
      executives: '3 Aligned AI Executives (Sarah SDR + Ethan CMO + Maya Closer)',
      features: [
        '5,000 Verified Waterfall Leads / mo',
        '100 Minutes of Maya AI Voice Calls',
        'Full AI-Native CRM with Intent Scoring',
        'Autonomous Paid Ads ROAS Optimizer',
        'Level 1 to Level 3 Autonomy (Spend Caps)',
        'Zero-Key Managed AI Engine Included',
        'Priority Slack / Discord Support',
      ],
      popular: false,
    },
    {
      id: 'company',
      name: 'Autonomous AI Company',
      badge: 'MOST POPULAR • COMPLETE SUITE',
      monthlyUSD: 299,
      annualUSD: 239,
      tagline: 'Your complete autonomous C-Suite with Sanjaya multilingual voice.',
      executives: 'All 8 Aligned AI Executives (Full C-Suite + Sanjaya)',
      features: [
        '15,000 Verified Waterfall Leads / mo',
        '300 Minutes of Sub-800ms Maya Voice Calls',
        'Sanjaya Omniscient Voice Co-Founder (Any Language)',
        'Autonomous Paid Ads Rebalancing & Creative Generation',
        'Level 1 to Level 5 Full Autonomy Governance',
        'Double-Entry Financial Ledger Protection',
        'Emergency Kill Switch & Daily Spend Caps',
        '24/7 Dedicated Support & Fast-Track Onboarding',
      ],
      popular: true,
    },
    {
      id: 'enterprise',
      name: 'Enterprise Scale',
      badge: 'MULTI-TENANT & AGENCIES',
      monthlyUSD: 699,
      annualUSD: 559,
      tagline: 'Multi-workspace governance for agencies and high-volume enterprises.',
      executives: 'Unlimited Custom AI Executives & Workspace Isolation',
      features: [
        '50,000+ Verified Waterfall Leads / mo',
        '1,000+ Minutes of Dedicated SIP Carrier Voice',
        'Multi-Client Workspace Isolation (Agency Ready)',
        'White-Label Client Portals & Reporting',
        'Custom Fine-Tuned Prompts & Brand Voice Isolation',
        '99.9% Uptime SLA & Dedicated Account Architect',
        'AES-256 Key Vault with Custom Private VPC Option',
      ],
      popular: false,
    },
  ];

  const faqs = [
    {
      q: 'Do I need to sign up for OpenAI, Anthropic, or Gemini API keys?',
      a: 'Zero API keys required. VYUHOX includes our centrally managed Zero-Key AI Engine. All workspaces immediately inherit high-throughput Gemini 2.5 Pro and OpenAI GPT-4o failover pipelines with zero configuration. You never need to manage API billing, rate limits, or key rotations.',
    },
    {
      q: 'How does the Prepaid Utility Compute Wallet work?',
      a: 'Each workspace has a built-in double-entry wallet. Plan subscriptions provide your platform seats, agents, and included monthly usage allowances. Any high-volume usage beyond allowances (extra voice minutes, millions of email dispatches) is billed strictly at wholesale utility pass-through rates with zero markups.',
    },
    {
      q: 'What is the Five-Level Autonomy Governance?',
      a: 'You hold complete control over what your digital workforce can do. At Level 1, agents only advise. At Level 2, they draft actions for human 1-click approval. At Level 3, they execute within strict daily spend and lead caps. At Level 5, the entire company runs autonomously with double-entry ledger validation and instant hardware kill switches.',
    },
    {
      q: 'Can I switch between USD ($) and INR (₹) billing?',
      a: 'Yes. We support global credit cards, debit cards, and Indian UPI via Stripe and Razorpay. All pricing is dynamically calculated against our live exchange rate with zero conversion penalties.',
    },
    {
      q: 'How do you guarantee data privacy between workspaces?',
      a: 'VYUHOX enforces strict workspace-scoped data isolation via cryptographic tenant verification on every single database query and API endpoint. Client workspace data is strictly private and is never used to train global AI models.',
    },
  ];

  return (
    <div>
      <SeoHead
        title="Transparent Pricing & Compute Economics | VYUHOX"
        description="Transparent pricing for autonomous AI companies. Zero client API keys required. Live USD/INR conversion and wholesale pay-as-you-go compute rates."
        canonicalUrl="https://vyuhox.com/pricing"
      />

      {/* Header */}
      <section
        style={{
          padding: '80px 24px 40px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, rgba(99, 102, 241, 0.18), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <Badge variant="indigo" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            TRANSPARENT VALUE-BASED PRICING
          </Badge>

          <h1
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2.5rem, 5vw, 4rem)',
              fontWeight: '800',
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
              margin: '0 0 16px 0',
            }}
          >
            Predictable Economics.{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #818CF8 0%, #C084FC 50%, #38BDF8 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Zero API Headaches.
            </span>
          </h1>

          <p style={{ fontSize: '1.125rem', color: '#94A3B8', lineHeight: 1.6, margin: '0 auto 32px auto', maxWidth: '680px' }}>
            Every plan includes our Zero-Key Managed AI Engine. No separate LLM developer accounts, no surprise carrier fees, and no per-seat penalties.
          </p>

          {/* Controls: Billing Cycle + Currency Switcher */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            {/* Monthly / Annual Toggle */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                padding: '3px',
              }}
            >
              <button
                onClick={() => setBillingCycle('monthly')}
                style={{
                  background: !isAnnual ? '#4F46E5' : 'transparent',
                  color: !isAnnual ? '#FFFFFF' : '#94A3B8',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.8125rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                Monthly Billing
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                style={{
                  background: isAnnual ? '#4F46E5' : 'transparent',
                  color: isAnnual ? '#FFFFFF' : '#94A3B8',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.8125rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>Annual Billing</span>
                <span
                  style={{
                    background: '#10B981',
                    color: '#06080D',
                    fontSize: '0.6875rem',
                    fontWeight: '800',
                    padding: '1px 6px',
                    borderRadius: '9999px',
                  }}
                >
                  SAVE 20%
                </span>
              </button>
            </div>

            {/* Currency Pill */}
            {setCurrency && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '8px',
                  padding: '3px',
                }}
              >
                <button
                  onClick={() => setCurrency('USD')}
                  style={{
                    background: currency === 'USD' ? 'rgba(99, 102, 241, 0.3)' : 'transparent',
                    color: currency === 'USD' ? '#818CF8' : '#94A3B8',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.8125rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  USD ($)
                </button>
                <button
                  onClick={() => setCurrency('INR')}
                  style={{
                    background: currency === 'INR' ? 'rgba(99, 102, 241, 0.3)' : 'transparent',
                    color: currency === 'INR' ? '#818CF8' : '#94A3B8',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.8125rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  INR (₹)
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Pricing Cards Grid */}
      <section style={{ padding: '40px 24px 80px 24px', maxWidth: '1280px', margin: '0 auto' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '24px',
            alignItems: 'stretch',
          }}
        >
          {plans.map((plan) => {
            const priceUSD = isAnnual ? plan.annualUSD : plan.monthlyUSD;

            return (
              <SurfaceCard
                key={plan.id}
                variant={plan.popular ? 'highlight' : 'base'}
                padding="32px 28px"
                glow={plan.popular}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <Badge variant={plan.popular ? 'amber' : 'neutral'} size="sm">
                      {plan.badge}
                    </Badge>
                  </div>

                  <h3 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#FFFFFF', margin: '0 0 6px 0' }}>
                    {plan.name}
                  </h3>

                  <p style={{ fontSize: '0.8125rem', color: '#94A3B8', lineHeight: 1.5, margin: '0 0 20px 0', minHeight: '38px' }}>
                    {plan.tagline}
                  </p>

                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '16px' }}>
                    <span style={{ fontSize: '2.5rem', fontWeight: '800', color: '#FFFFFF', fontFamily: 'var(--font-display, var(--font-sans))' }}>
                      {formatPrice(priceUSD)}
                    </span>
                    <span style={{ fontSize: '0.875rem', color: '#94A3B8' }}>/ month</span>
                  </div>

                  <div
                    style={{
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      fontSize: '0.75rem',
                      color: '#818CF8',
                      fontWeight: '600',
                      marginBottom: '24px',
                    }}
                  >
                    {plan.executives}
                  </div>

                  <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 32px 0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {plan.features.map((feat, fIdx) => (
                      <li key={fIdx} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                        <CheckCircle2 size={16} color="#10B981" style={{ marginTop: '2px', flexShrink: 0 }} />
                        <span style={{ fontSize: '0.8125rem', color: '#CBD5E1', lineHeight: 1.5 }}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  variant={plan.popular ? 'primary' : 'secondary'}
                  size="md"
                  style={{ width: '100%' }}
                  onClick={() => handleAuth('signup', plan.id)}
                >
                  Get Started with {plan.name} &rarr;
                </Button>
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* Zero-Key AI Guarantee Banner */}
      <section style={{ padding: '0 24px 80px 24px', maxWidth: '1100px', margin: '0 auto' }}>
        <SurfaceCard variant="elevated" padding="32px">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '12px',
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={28} color="#10B981" />
            </div>

            <div style={{ flex: 1, minWidth: '280px' }}>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                <Badge variant="emerald" size="sm">
                  ZERO-KEY GUARANTEE
                </Badge>
                <span style={{ fontSize: '0.8125rem', color: '#94A3B8' }}>
                  No OpenAI / Anthropic developer accounts needed
                </span>
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#FFFFFF', margin: '0 0 6px 0' }}>
                Zero-Key Client AI Inheritance
              </h3>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', margin: 0, lineHeight: 1.5 }}>
                Every workspace automatically inherits enterprise AI compute through VYUHOX&apos;s centrally governed Super Admin LLM Control Plane. Your team focuses on revenue, while we manage AES-256 encrypted keys, multi-model failover chains, and rate-limit arbitration.
              </p>
            </div>
          </div>
        </SurfaceCard>
      </section>

      {/* Pay-As-You-Go Wholesale Utility Rates */}
      <section
        style={{
          padding: '80px 24px',
          background: 'var(--surface-base, #0D1119)',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <SectionHeader
            badge="Usage Beyond Included Limits"
            title="Wholesale Pay-As-You-Go"
            titleHighlight="Utility Rates"
            description="Clear transparent utility pricing for high-volume scale. Zero markup surprises."
          />

          <SurfaceCard variant="elevated" padding="0">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ background: 'rgba(255, 255, 255, 0.03)', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <th style={{ padding: '16px 20px', color: '#94A3B8', fontWeight: '600' }}>Utility Capability</th>
                  <th style={{ padding: '16px 20px', color: '#94A3B8', fontWeight: '600' }}>USD Rate</th>
                  <th style={{ padding: '16px 20px', color: '#818CF8', fontWeight: '700' }}>INR Equivalent</th>
                  <th style={{ padding: '16px 20px', color: '#94A3B8', fontWeight: '600' }}>Billing Model</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { item: 'Outbound AI Voice Calls (Maya)', usd: '$0.012 / min', inr: exchangeRate ? `₹${(0.012 * exchangeRate).toFixed(2)} / min` : '₹--', model: 'Per second rounded' },
                  { item: 'Waterfall Contact Enrichment', usd: '$0.02 / lead', inr: exchangeRate ? `₹${(0.02 * exchangeRate).toFixed(2)} / lead` : '₹--', model: 'Only on verified contact found' },
                  { item: 'WhatsApp Business API Message', usd: '$0.005 / msg', inr: exchangeRate ? `₹${(0.005 * exchangeRate).toFixed(2)} / msg` : '₹--', model: 'Per delivered message' },
                  { item: 'Verified Email Dispatch', usd: '$0.0008 / msg', inr: exchangeRate ? `₹${(0.0008 * exchangeRate).toFixed(3)} / msg` : '₹--', model: 'With automated SPF/DKIM' },
                ].map((row, idx) => (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                      background: idx % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.01)',
                    }}
                  >
                    <td style={{ padding: '16px 20px', fontWeight: '600', color: '#F8FAFC' }}>{row.item}</td>
                    <td style={{ padding: '16px 20px', color: '#CBD5E1' }}>{row.usd}</td>
                    <td style={{ padding: '16px 20px', color: '#818CF8', fontWeight: '600' }}>{row.inr}</td>
                    <td style={{ padding: '16px 20px', color: '#94A3B8' }}>{row.model}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SurfaceCard>
        </div>
      </section>

      {/* Comprehensive FAQ Accordion */}
      <section style={{ padding: '80px 24px', maxWidth: '860px', margin: '0 auto' }}>
        <SectionHeader
          badge="Frequently Answered"
          title="Common Questions &"
          titleHighlight="Clear Answers"
          description="Everything you need to know about billing, compute allocations, and enterprise security."
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {faqs.map((faq, idx) => {
            const isOpen = expandedFaq === idx;
            return (
              <SurfaceCard
                key={idx}
                variant="base"
                padding="20px 24px"
                hover
                onClick={() => setExpandedFaq(isOpen ? null : idx)}
                style={{ cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: '700', color: '#F8FAFC', margin: 0 }}>
                    {faq.q}
                  </h4>
                  <ChevronDown
                    size={18}
                    color="#818CF8"
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      flexShrink: 0,
                      marginLeft: '12px',
                    }}
                  />
                </div>

                {isOpen && (
                  <p style={{ fontSize: '0.875rem', color: '#94A3B8', lineHeight: 1.6, marginTop: '14px', marginBottom: 0 }}>
                    {faq.a}
                  </p>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion */}
      <section style={{ padding: '80px 24px', textAlign: 'center', background: 'var(--surface-base, #0D1119)', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', color: '#FFFFFF', marginBottom: '16px' }}>
            Start with full 14-day access.
          </h2>
          <p style={{ fontSize: '1rem', color: '#94A3B8', marginBottom: '32px' }}>
            Deploy your autonomous team now. Zero upfront keys, guaranteed multi-tenant isolation.
          </p>
          <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
            Launch Workspace Today
          </Button>
        </div>
      </section>
    </div>
  );
}
