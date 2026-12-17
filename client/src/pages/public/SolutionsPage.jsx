import React, { useState } from 'react';
import {
  Briefcase,
  Layers,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Stethoscope,
  ShoppingBag,
  Building,
  Sparkles,
  Zap,
  Target,
  Clock,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';

export default function SolutionsPage({
  currency = 'INR',
  exchangeRate = null,
  onNavigate,
  onAuthNavigate,
}) {
  const handleNav = (path) => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onNavigate) onNavigate(path);
  };

  const handleAuth = (mode) => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onAuthNavigate) onAuthNavigate(mode);
    else if (onNavigate) onNavigate(mode === 'signup' ? '/signup' : '/login');
  };

  const [activeVertical, setActiveVertical] = useState('saas');

  const playbooks = [
    {
      id: 'saas',
      icon: Briefcase,
      badge: 'B2B SAAS & SCALE-UPS',
      color: 'var(--vy-accent-hi)',
      title: 'Accelerate High-ACV Enterprise Pipeline',
      challenge: 'Long sales cycles, fragmented SDR outreach tools, and inconsistent demo qualification lead to high CAC and pipeline stagnation.',
      blueprint: [
        'Sarah Chen (SDR) runs waterfall scraping targeting verified Director+ tech decision makers.',
        'AI CRM scores buying intent and triggers multi-channel personalized email + LinkedIn touches.',
        'Inbound inquiries are answered within 14 seconds by Maya Vance (Voice Closer) to qualify budget and tech stack.',
        'Qualified enterprise demos are booked directly into Account Executive Google Calendars.',
      ],
      executives: ['Sarah Chen (SDR)', 'Alexander Vance (CEO)', 'Maya Vance (Closer)'],
      metrics: [
        { label: 'Speed to Inbound Lead', value: '<14 seconds' },
        { label: 'Demo Show-up Rate', value: '88%+' },
        { label: 'CAC Reduction', value: '38%' },
      ],
    },
    {
      id: 'agencies',
      icon: Layers,
      badge: 'GROWTH & PERFORMANCE AGENCIES',
      color: 'var(--vy-accent-hi)',
      title: 'Run 10x More Client Accounts Without Hiring Army of Juniors',
      challenge: 'Managing 20+ client ad accounts manually results in staff burnout, missed ad fatigue signals, and high operational overhead.',
      blueprint: [
        'Each agency client is provisioned an isolated workspace with tenant-scoped data and billing.',
        'Social Media Studio generates weekly carousel slide packs and thought leadership copy automatically.',
        'Autonomous Paid Ads Optimizer tracks real-time ROAS across Meta and Google, auto-shifting budgets.',
        'Automated white-label executive reporting delivers clean weekly GTM summaries to client founders.',
      ],
      executives: ['Ethan Vance (CMO)', 'Alexander Vance (CEO)', 'Marcus Cole (CFO)'],
      metrics: [
        { label: 'Clients per Manager', value: '5x Scale' },
        { label: 'ROAS Efficiency', value: '+32% Avg' },
        { label: 'Reporting Time', value: '0 Hours' },
      ],
    },
    {
      id: 'clinics',
      icon: Stethoscope,
      badge: 'CLINICS & HEALTHCARE',
      color: '#10B981',
      title: 'Sub-Second Patient Intake & Zero No-Show Scheduling',
      challenge: 'Front-desk staff cannot handle peak call volumes, resulting in missed appointment requests and high patient no-show rates.',
      blueprint: [
        'Maya Vance answers phone calls 24/7 with sub-800ms natural conversational empathy in regional languages.',
        'Instant WhatsApp confirmation sent with appointment time, preparation notes, and clinic location.',
        'Automated 24-hour and 2-hour WhatsApp reminder cadences eliminate patient no-shows.',
        'Secure multi-tenant workspace ensures complete patient confidentiality and compliance.',
      ],
      executives: ['Maya Vance (Voice Closer)', 'Chloe Kim (CS)'],
      metrics: [
        { label: 'Inbound Call Answer', value: '100% 24/7' },
        { label: 'No-Show Rate', value: '<6%' },
        { label: 'Staff Time Saved', value: '25 hrs/wk' },
      ],
    },
    {
      id: 'd2c',
      icon: ShoppingBag,
      badge: 'D2C & ECOMMERCE',
      color: 'var(--vy-accent-hi)',
      title: 'High-Velocity Creative Testing & Abandoned Cart Recovery',
      challenge: 'Rapid ad fatigue on Meta/TikTok coupled with high cart abandonment eats into gross margins.',
      blueprint: [
        'Social Media Studio continuously produces high-converting promotional assets and seasonal banners.',
        'Paid Ads Optimizer tests dozens of headline variations and immediately cuts losing creatives.',
        'Automated WhatsApp conversational recovery messages re-engage high-intent shoppers within 15 minutes.',
        'SEO/AEO engine optimizes product catalog pages for Google Shopping and conversational search.',
      ],
      executives: ['Ethan Vance (CMO)', 'Sarah Chen (SDR)', 'Marcus Cole (CFO)'],
      metrics: [
        { label: 'Cart Recovery Lift', value: '+22%' },
        { label: 'Creative Fatigue Cut', value: 'Real-time' },
        { label: 'Blended ROAS', value: '3.6x - 4.8x' },
      ],
    },
    {
      id: 'services',
      icon: Building,
      badge: 'HIGH-TICKET PROFESSIONAL SERVICES',
      color: '#F59E0B',
      title: 'Pre-Qualify High Net-Worth Clients Before Wasting Partner Time',
      challenge: 'Senior partners spend hours on unvetted discovery calls with prospects who lack budget or fit.',
      blueprint: [
        'Waterfall Scraper enriches corporate executives and business owners with verified financial indicators.',
        'Personalized executive outreach highlights specific regulatory or growth challenges.',
        'Inbound inquiries undergo comprehensive objection handling and financial qualification via Maya Vance.',
        'Sanjaya delivers a complete strategic dossier to the partner before the initial consultation.',
      ],
      executives: ['Sanjaya (AI Co-Founder)', 'Maya Vance (Closer)', 'Alexander Vance (CEO)'],
      metrics: [
        { label: 'Partner Time Saved', value: '18 hrs/mo' },
        { label: 'Lead Qualification', value: '96% Fit' },
        { label: 'Pipeline Velocity', value: '2.4x' },
      ],
    },
  ];

  const currentPlaybook = playbooks.find((p) => p.id === activeVertical) || playbooks[0];

  return (
    <div>
      <SeoHead
        title="Tailored GTM Solutions & Industry Playbooks | VYUHOX"
        description="Autonomous revenue playbooks tailored for B2B SaaS, Growth Marketing Agencies, Healthcare Clinics, D2C Brands, and High-Ticket Professional Services."
        canonicalUrl="https://vyuhox.com/solutions"
      />

      {/* Header */}
      <section
        style={{
          padding: '80px 24px 60px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, var(--vy-accent-soft), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <Badge variant="gold" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            INDUSTRY-SPECIFIC BLUEPRINTS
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
            Autonomous Playbooks for{' '}
            <span
              style={{
                background: 'var(--vy-cta-gradient)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Every Growth Model
            </span>
          </h1>

          <p style={{ fontSize: '1.125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 auto 36px auto', maxWidth: '720px' }}>
            Whether scaling a B2B SaaS ARR engine, managing 30 agency client ad accounts, or running clinic patient intake, VYUHOX deploys a dedicated autonomous team.
          </p>

          {/* Vertical Selector Buttons */}
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {playbooks.map((p) => {
              const active = p.id === activeVertical;
              return (
                <button
                  key={p.id}
                  onClick={() => setActiveVertical(p.id)}
                  style={{
                    background: active ? 'var(--vy-accent-deep)' : 'var(--vy-bg-subtle)',
                    border: active ? '1px solid var(--vy-accent-hi)' : '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {p.badge.split('&')[0]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Selected Playbook Showcase Card */}
      <section style={{ padding: '0 24px 80px 24px', maxWidth: '1100px', margin: '0 auto' }}>
        <SurfaceCard variant="highlight" padding="40px" glow>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <Badge variant="gold" size="sm">
              {currentPlaybook.badge}
            </Badge>
            <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-tertiary)' }}>Verified Production Playbook</span>
          </div>

          <h2 style={{ fontSize: '1.875rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '0 0 16px 0' }}>
            {currentPlaybook.title}
          </h2>

          <div
            style={{
              padding: '16px',
              borderRadius: '8px',
              background: 'rgba(239, 68, 68, 0.06)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              color: '#FCA5A5',
              fontSize: '0.875rem',
              marginBottom: '32px',
              lineHeight: 1.5,
            }}
          >
            <strong>The Legacy Bottleneck:</strong> {currentPlaybook.challenge}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '32px', marginBottom: '32px' }}>
            {/* Step-by-Step Blueprint */}
            <div>
              <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
                Autonomous Execution Flow:
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {currentPlaybook.blueprint.map((step, sIdx) => (
                  <div key={sIdx} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <div
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        background: 'var(--vy-accent-soft)',
                        color: 'var(--vy-accent-hi)',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                    >
                      {sIdx + 1}
                    </div>
                    <span style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6 }}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Metrics & Deployed Team */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
                  Quantified Production Lift:
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {currentPlaybook.metrics.map((m, mIdx) => (
                    <div
                      key={mIdx}
                      style={{
                        background: 'var(--vy-bg-canvas)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '8px',
                        padding: '16px',
                      }}
                    >
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>{m.label}</div>
                      <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#34D399', marginTop: '4px' }}>
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)' }}>Primary AI Executives Deployed:</span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                  {currentPlaybook.executives.map((ex, eIdx) => (
                    <Badge key={eIdx} variant="gold" size="sm">
                      {ex}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
            Deploy This Playbook in Your Workspace
          </Button>
        </SurfaceCard>
      </section>

      {/* Free Interactive Link Magnet Tools Section */}
      <section
        style={{
          padding: '80px 24px',
          background: 'var(--surface-base)',
          borderTop: '1px solid var(--vy-border-subtle)',
          borderBottom: '1px solid var(--vy-border-subtle)',
        }}
      >
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <SectionHeader
            badge="Free Enterprise Link Magnets"
            title="Instant Diagnostic"
            titleHighlight="Free Tools"
            description="Use our free standalone diagnostic utilities to audit your email deliverability, ICP sizing, and DNS health."
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
            <SurfaceCard variant="elevated" hover padding="28px" onClick={() => handleNav('/tools/spam-checker')}>
              <Badge variant="amber" size="sm" style={{ marginBottom: '12px' }}>
                SPAM AUDIT
              </Badge>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '8px' }}>
                Cold Email Spam Word Checker
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5, marginBottom: '20px' }}>
                Scan your outbound email pitch against 120+ trigger words, spam patterns, and spam-trap triggers before hitting send.
              </p>
              <span style={{ fontSize: '0.8125rem', color: 'var(--vy-accent-hi)', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Open Free Spam Checker <ArrowRight size={14} />
              </span>
            </SurfaceCard>

            <SurfaceCard variant="elevated" hover padding="28px" onClick={() => handleNav('/tools/icp-calculator')}>
              <Badge variant="gold" size="sm" style={{ marginBottom: '12px' }}>
                MARKET SIZING
              </Badge>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '8px' }}>
                B2B ICP Persona Calculator
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5, marginBottom: '20px' }}>
                Calculate your Total Addressable Market (TAM), target ACV conversion velocity, and outbound quota models.
              </p>
              <span style={{ fontSize: '0.8125rem', color: 'var(--vy-accent-hi)', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Open ICP Calculator <ArrowRight size={14} />
              </span>
            </SurfaceCard>

            <SurfaceCard variant="elevated" hover padding="28px" onClick={() => handleNav('/tools/dns-lookup')}>
              <Badge variant="emerald" size="sm" style={{ marginBottom: '12px' }}>
                DELIVERABILITY
              </Badge>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '8px' }}>
                DNS & MX Deliverability Tester
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5, marginBottom: '20px' }}>
                Verify SPF, DKIM, and DMARC record alignments to ensure outbound emails never land in recipient junk folders.
              </p>
              <span style={{ fontSize: '0.8125rem', color: 'var(--vy-accent-hi)', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Open DNS Tester <ArrowRight size={14} />
              </span>
            </SurfaceCard>
          </div>
        </div>
      </section>

      {/* Bottom Conversion */}
      <section style={{ padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
            Ready to test an autonomous playbook?
          </h2>
          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', marginBottom: '32px' }}>
            Deploy your dedicated multi-agent team in minutes.
          </p>
          <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
            Launch Workspace &rarr;
          </Button>
        </div>
      </section>
    </div>
  );
}
