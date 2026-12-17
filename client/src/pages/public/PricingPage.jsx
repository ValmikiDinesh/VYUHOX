import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';

export default function PricingPage({
  currency = 'INR',
  setCurrency,
  onNavigate,
  onAuthNavigate,
}) {
  const isINR = currency === 'INR';
  const regionCountry = isINR ? 'IN' : 'US';

  const [billingCycle, setBillingCycle] = useState('annual'); // 'monthly' | 'annual'
  const isAnnual = billingCycle === 'annual';
  const [expandedFaq, setExpandedFaq] = useState(0);

  const [pricingData, setPricingData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    let active = true;
    const fetchRegionalPricing = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.getPublicPricing(regionCountry);
        if (!active) return;
        if (res?.success && Array.isArray(res.plans)) {
          setPricingData(res);
        } else {
          setLoadError(res?.message || 'Unable to load regional price book.');
        }
      } catch (err) {
        if (active) {
          setLoadError(err?.message || 'Unable to load live pricing.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchRegionalPricing();
    return () => {
      active = false;
    };
  }, [regionCountry]);

  const symbol = pricingData?.symbol || (isINR ? '₹' : '$');
  const locale = isINR ? 'en-IN' : 'en-US';
  const plans = Array.isArray(pricingData?.plans) ? pricingData.plans : [];
  const carrierRates = pricingData?.carrierRates || null;
  const gstRate = pricingData?.gstRatePercent ?? 18;
  const isGstInclusive = pricingData?.isGstInclusive ?? !(pricingData?.gstExclusive ?? true);
  const gstNote = isINR
    ? (isGstInclusive
        ? `Incl. ${gstRate}% GST • Razorpay (UPI / Cards)`
        : `+ ${gstRate}% GST • Razorpay (UPI / Cards)`)
    : ((pricingData?.taxRatePercent || 0) > 0
        ? `+ ${pricingData.taxRatePercent}% Tax • Stripe (USD)`
        : 'Billed via Stripe in USD');

  const formatNativePrice = (amount) => {
    const num = Number(amount);
    if (!Number.isFinite(num)) return `${symbol}--`;
    return `${symbol}${num.toLocaleString(locale, { maximumFractionDigits: num < 10 ? 2 : 0 })}`;
  };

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

  const faqs = [
    {
      q: 'Do I need to configure OpenAI, Anthropic, or Gemini API keys?',
      a: 'No client API keys are required. Workspaces inherit centrally governed LLM routing (Gemini, OpenAI, and Anthropic) from the platform control plane with strict workspace isolation.',
    },
    {
      q: 'How does the Prepaid Compute Wallet work alongside subscriptions?',
      a: 'Your workspace wallet uses a double-entry financial ledger with atomic deductions. Subscriptions cover platform intelligence, while carrier SMS, voice minutes, enriched leads, and media renders debit only when verified events complete.',
    },
    {
      q: 'How does regional pricing handle India (INR) vs Global (USD)?',
      a: 'India workspaces operate on an independent INR price book via Razorpay (UPI, NetBanking, Cards) with 18% GST invoicing, while Global workspaces bill in USD via Stripe.',
    },
    {
      q: 'How do you guarantee multi-tenant data isolation between workspaces?',
      a: 'Every database query and WebSocket room enforces strict 1:1 authenticated workspace ownership with AES-256-GCM encrypted credential vaults and Super Admin RBAC protection.',
    },
  ];

  const utilityRows = carrierRates
    ? [
        { item: 'Verified B2B Lead Enrichment', rate: carrierRates.verifiedLead, unit: 'lead', model: 'Debited on verified contact' },
        { item: 'Outbound AI Voice Calls (Maya)', rate: carrierRates.voiceMinute, unit: 'min', model: 'Per-second metered telephony' },
        { item: 'WhatsApp Business Message', rate: carrierRates.whatsappMsg, unit: 'msg', model: 'Per dispatched template / reply' },
        { item: 'AI Image Generation', rate: carrierRates.aiImage, unit: 'asset', model: 'Per generated brand graphic' },
        { item: 'AI Motion Reel Generation', rate: carrierRates.aiVideo, unit: 'reel', model: 'Per rendered video asset' },
        { item: 'AI Neural Voiceover', rate: carrierRates.aiVoiceover, unit: 'clip', model: 'Per synthesized narration' },
      ]
    : [];

  return (
    <div>
      <SeoHead
        title="Transparent Pricing & Compute Economics | VYUHOX"
        description="Live regional pricing in INR (+ 18% GST via Razorpay) and USD (Stripe) with atomic utility compute rates."
        canonicalUrl="https://vyuhox.com/pricing"
      />

      {/* Header */}
      <section
        style={{
          padding: '80px 24px 60px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, var(--vy-accent-soft), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '880px', margin: '0 auto' }}>
          <Badge variant="gold" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            DUAL REGIONAL PRICE BOOK • {pricingData?.billingRegion || (isINR ? 'INDIA (INR ₹)' : 'GLOBAL (USD $)')}
          </Badge>

          <h1
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2.5rem, 5vw, 3.75rem)',
              fontWeight: '800',
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: 'var(--vy-text-primary)',
              margin: '0 0 20px 0',
            }}
          >
            Transparent Economics.{' '}
            <span
              style={{
                background: 'var(--vy-cta-gradient)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Zero Surprise Markups.
            </span>
          </h1>

          <p style={{ fontSize: '1.125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 auto 32px auto', maxWidth: '720px' }}>
            All plans load live from the platform regional price book. Switch cleanly between India (INR + GST) and Global (USD) billing.
          </p>

          {/* Controls: Billing Cycle + Currency Switcher */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: 'var(--vy-bg-subtle)',
                border: '1px solid var(--vy-border-subtle)',
                borderRadius: '8px',
                padding: '3px',
              }}
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                style={{
                  background: !isAnnual ? 'var(--vy-accent-deep)' : 'transparent',
                  color: !isAnnual ? '#FFFFFF' : 'var(--vy-text-secondary)',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.8125rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                style={{
                  background: isAnnual ? 'var(--vy-accent-deep)' : 'transparent',
                  color: isAnnual ? '#FFFFFF' : 'var(--vy-text-secondary)',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.8125rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>Annual Billing</span>
                <span
                  style={{
                    background: '#10B981',
                    color: 'var(--vy-on-accent)',
                    fontSize: '0.6875rem',
                    fontWeight: '800',
                    padding: '1px 6px',
                    borderRadius: '9999px',
                  }}
                >
                  ANNUAL RATE
                </span>
              </button>
            </div>

            {setCurrency && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '3px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  style={{
                    background: currency === 'USD' ? 'var(--vy-border-accent)' : 'transparent',
                    color: currency === 'USD' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.8125rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  GLOBAL • USD ($)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('INR')}
                  style={{
                    background: currency === 'INR' ? 'var(--vy-border-accent)' : 'transparent',
                    color: currency === 'INR' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '0.8125rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  INDIA • INR (₹)
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Pricing Cards Grid */}
      <section style={{ padding: '40px 24px 80px 24px', maxWidth: '1280px', margin: '0 auto' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px', color: 'var(--vy-text-secondary)' }}>
            Loading live regional pricing from price book...
          </div>
        ) : loadError ? (
          <SurfaceCard variant="base" padding="32px" style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--vy-status-danger)', marginBottom: '8px' }}>
              <AlertCircle size={18} />
              <strong>Unable to load pricing</strong>
            </div>
            <p style={{ margin: 0, color: 'var(--vy-text-secondary)', fontSize: '0.875rem' }}>{loadError}</p>
          </SurfaceCard>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '24px',
              alignItems: 'stretch',
            }}
          >
            {plans.map((plan, idx) => {
              const isPopular = plan.id === 'GROWTH' || /popular/i.test(plan.badge || '') || idx === 1;
              const activePrice = isAnnual ? (plan.priceAnnualMonthly ?? plan.priceMonthly) : plan.priceMonthly;

              return (
                <SurfaceCard
                  key={plan.id || idx}
                  variant={isPopular ? 'highlight' : 'base'}
                  padding="32px 28px"
                  glow={isPopular}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <Badge variant={isPopular ? 'amber' : 'neutral'} size="sm">
                        {plan.badge || plan.id}
                      </Badge>
                    </div>

                    <h3 style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '0 0 6px 0' }}>
                      {plan.name}
                    </h3>

                    <p style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5, margin: '0 0 20px 0', minHeight: '38px' }}>
                      {plan.description}
                    </p>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '2.5rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, var(--font-sans))' }}>
                        {formatNativePrice(activePrice)}
                      </span>
                      <span style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)' }}>/ month</span>
                    </div>

                    <div style={{ fontSize: '0.75rem', color: 'var(--vy-accent-gold-hi)', marginBottom: '20px', fontWeight: '600' }}>
                      {gstNote}
                    </div>

                    <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 32px 0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {(plan.features || []).map((feat, fIdx) => (
                        <li key={fIdx} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                          <CheckCircle2 size={16} color="#10B981" style={{ marginTop: '2px', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5 }}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    variant={isPopular ? 'primary' : 'secondary'}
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
        )}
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
                  AES-256-GCM ENCRYPTED VAULTS
                </Badge>
                <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)' }}>
                  Strict 1:1 Tenant Isolation &amp; Zero-Trust Multi-Tenancy
                </span>
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: '0 0 6px 0' }}>
                Zero-Key Client AI Inheritance
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                Every workspace automatically inherits enterprise AI compute through VYUHOX&apos;s centrally governed LLM Control Plane (Gemini, OpenAI, Anthropic). Keys remain encrypted server-side in AES-256-GCM vaults.
              </p>
            </div>
          </div>
        </SurfaceCard>
      </section>

      {/* Pay-As-You-Go Utility Rates from Live Regional Price Book */}
      {utilityRows.length > 0 && (
        <section
          style={{
            padding: '80px 24px',
            background: 'var(--surface-base)',
            borderTop: '1px solid var(--vy-border-subtle)',
            borderBottom: '1px solid var(--vy-border-subtle)',
          }}
        >
          <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
            <SectionHeader
              badge={`METERED COMPUTE (${pricingData?.currency || (isINR ? 'INR' : 'USD')})`}
              title="Prepaid Utility"
              titleHighlight="Execution Rates"
              description={`Live utility compute rates from ${isINR ? 'India INR' : 'Global USD'} price book.`}
            />

            <SurfaceCard variant="elevated" padding="0">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ background: 'var(--vy-bg-subtle)', borderBottom: '1px solid var(--vy-border-subtle)' }}>
                    <th style={{ padding: '16px 20px', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Utility Capability</th>
                    <th style={{ padding: '16px 20px', color: 'var(--vy-accent-hi)', fontWeight: '700' }}>Rate ({pricingData?.currency || 'INR'})</th>
                    <th style={{ padding: '16px 20px', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Billing Model</th>
                  </tr>
                </thead>
                <tbody>
                  {utilityRows.map((row, idx) => (
                    <tr
                      key={row.item}
                      style={{
                        borderBottom: '1px solid var(--vy-bg-subtle)',
                        background: idx % 2 === 0 ? 'transparent' : 'var(--vy-bg-subtle)',
                      }}
                    >
                      <td style={{ padding: '16px 20px', fontWeight: '600', color: 'var(--vy-text-primary)' }}>{row.item}</td>
                      <td style={{ padding: '16px 20px', color: 'var(--vy-accent-hi)', fontWeight: '600' }}>
                        {formatNativePrice(row.rate)} / {row.unit}
                      </td>
                      <td style={{ padding: '16px 20px', color: 'var(--vy-text-secondary)' }}>{row.model}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SurfaceCard>
          </div>
        </section>
      )}

      {/* Comprehensive FAQ Accordion */}
      <section style={{ padding: '80px 24px', maxWidth: '860px', margin: '0 auto' }}>
        <SectionHeader
          badge="Frequently Answered"
          title="Common Questions &"
          titleHighlight="Clear Answers"
          description="Transparent billing, regional gateways, and multi-tenant architecture details."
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
                  <h4 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0 }}>
                    {faq.q}
                  </h4>
                  <ChevronDown
                    size={18}
                    color='var(--vy-accent-hi)'
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      flexShrink: 0,
                      marginLeft: '12px',
                    }}
                  />
                </div>

                {isOpen && (
                  <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, marginTop: '14px', marginBottom: 0 }}>
                    {faq.a}
                  </p>
                )}
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion */}
      <section style={{ padding: '80px 24px', textAlign: 'center', background: 'var(--surface-base)', borderTop: '1px solid var(--vy-border-subtle)' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
            Launch with instant website intelligence.
          </h2>
          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', marginBottom: '32px' }}>
            Provision your isolated 1:1 workspace in minutes with zero client LLM keys required.
          </p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Launch Workspace Today
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/security')}>
              Inspect Security Architecture
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
