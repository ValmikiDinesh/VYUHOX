import React from 'react';
import {
  ShieldCheck,
  Lock,
  Database,
  RefreshCw,
  Sliders,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Server,
  FileText,
  Key,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';
import { renderSafeIcon } from '../../components/ui/renderSafeIcon';

export default function SecurityPage({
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

  const securityPillars = [
    {
      icon: Database,
      badge: 'PILLAR 01 • TENANCY',
      title: 'Cryptographic Workspace Isolation',
      desc: 'Every database query and API endpoint enforces strict workspace ownership checks via verifyWorkspaceAccess middleware.',
      points: [
        'Foreign workspace resource requests strictly return HTTP 403 Forbidden',
        'Customer leads, prompt history, and contacts are strictly siloed per workspace',
        'Zero cross-tenant data leakage across all 6 core platform pillars',
      ],
      color: 'var(--vy-accent-hi)',
    },
    {
      icon: Lock,
      badge: 'PILLAR 02 • LEDGER INTEGRITY',
      title: 'Double-Entry Financial Accounting',
      desc: 'All wallet transactions and compute consumption are recorded as balanced double-entry debits and credits.',
      points: [
        'Atomic balance updates with zero race-condition overspending',
        'Immutable financial audit trail with per-transaction hash tracking',
        'Automatic reconciliation prevents phantom or duplicate charges',
      ],
      color: '#10B981',
    },
    {
      icon: RefreshCw,
      badge: 'PILLAR 03 • RELIABILITY',
      title: 'Crash-Resilient Execution Idempotency',
      desc: 'System guarantees that campaigns, outbound calls, and billing events are never duplicated during network retries.',
      points: [
        'Unique execution idempotency keys on every outbound action',
        'Automatic recovery from server restarts or worker interruptions',
        'Safe parallel worker fan-out with guaranteed at-most-once execution',
      ],
      color: 'var(--vy-accent-hi)',
    },
    {
      icon: FileText,
      badge: 'PILLAR 04 • COMPLIANCE',
      title: 'Universal DNC & Carrier TCPA Guardrails',
      desc: 'Proactive compliance mechanisms built directly into every telephony, WhatsApp, and email dispatch route.',
      points: [
        'Immediate cross-channel suppression upon opt-out intent detection (STOP, Unsubscribe)',
        'Carrier TCR (The Campaign Registry) and A2P 10DLC registration integration',
        'Automated time-of-day calling restrictions matching recipient local timezones',
      ],
      color: '#F59E0B',
    },
    {
      icon: Key,
      badge: 'PILLAR 05 • ENCRYPTION',
      title: 'Super Admin RBAC & AES-256-GCM Vault',
      desc: 'Enterprise secrets, platform provider keys, and client OAuth tokens are encrypted at rest with AES-256-GCM.',
      points: [
        'Zero-Key client inheritance ensures client workspaces never see underlying platform credentials',
        'Super Admin role-based access control with audited key rotation',
        'Token encryption utilizing authenticated Galois/Counter Mode (GCM)',
      ],
      color: 'var(--vy-accent-primary)',
    },
    {
      icon: Sliders,
      badge: 'PILLAR 06 • SAFETY CONTROLS',
      title: 'L1–L5 Autonomy Spend Caps & Emergency Kill Switch',
      desc: 'Multi-layer safety guardrails give operators total control over autonomous AI agent spending and activity.',
      points: [
        'Configurable daily spend limits per module (Paid Ads, Voice, Outreach)',
        'Immediate global kill switch halts all agent activities in sub-100ms',
        'Human-in-the-loop review triggers whenever outlier thresholds are crossed',
      ],
      color: 'var(--vy-accent-hi)',
    },
  ];

  return (
    <div>
      <SeoHead
        title="Enterprise Trust, Security & Compliance Architecture | VYUHOX"
        description="Detailed review of VYUHOX security pillars: Workspace isolation, double-entry financial ledger, execution idempotency, AES-256-GCM vault, and L1-L5 autonomy controls."
        canonicalUrl="https://vyuhox.com/security"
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
          <Badge variant="emerald" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            ENTERPRISE TRUST & DATA SOVEREIGNTY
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
            Engineered for Radical Safety &{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #10B981 0%, var(--vy-accent-hi) 50%, var(--vy-accent-hi) 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Tenancy Isolation
            </span>
          </h1>

          <p style={{ fontSize: '1.125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 auto 36px auto', maxWidth: '720px' }}>
            Autonomous multi-agent execution demands ironclad boundaries. VYUHOX provides enterprise-grade tenancy controls, cryptographic accounting, and instant safety kill switches.
          </p>

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Launch Compliant Workspace
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/contact')}>
              Request Security Architecture Whitepaper
            </Button>
          </div>
        </div>
      </section>

      {/* 6 Security Pillars Grid */}
      <section style={{ padding: '0 24px 80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '24px',
          }}
        >
          {securityPillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <SurfaceCard key={idx} variant="base" padding="32px" hover>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    background: `color-mix(in srgb, ${pillar.color} 12%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${pillar.color} 26%, transparent)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '20px',
                  }}
                >
                  {renderSafeIcon(pillar.icon, { size: 22, color: pillar.color })}
                </div>

                <Badge variant="outline" size="sm" style={{ marginBottom: '12px' }}>
                  {pillar.badge}
                </Badge>

                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: '0 0 10px 0' }}>
                  {pillar.title}
                </h3>

                <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                  {pillar.desc}
                </p>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {pillar.points.map((pt, pIdx) => (
                    <li key={pIdx} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                      <CheckCircle2 size={14} color="#10B981" style={{ marginTop: '3px', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5 }}>
                        {pt}
                      </span>
                    </li>
                  ))}
                </ul>
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* Emergency Kill Switch Highlight */}
      <section
        style={{
          padding: '80px 24px',
          background: 'var(--surface-base)',
          borderTop: '1px solid var(--vy-border-subtle)',
          borderBottom: '1px solid var(--vy-border-subtle)',
        }}
      >
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <SurfaceCard variant="highlight" padding="36px">
            <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '10px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle size={24} color="#EF4444" />
              </div>

              <div>
                <h3 style={{ fontSize: '1.35rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '0 0 8px 0' }}>
                  Sub-100ms Hardware Kill Switch
                </h3>
                <p style={{ fontSize: '0.9375rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 16px 0' }}>
                  In the event of an unexpected market event, marketing pivot, or internal pause, every workspace features a one-click emergency kill switch. Triggering the switch instantly revokes active queue leases, terminates live outbound telephony bridges, and pauses all ad campaign budgets in sub-100 milliseconds.
                </p>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <Badge variant="neutral" size="sm">
                    Instant Outbound Dial Pause
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    Campaign Freeze
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    Audited Event Log
                  </Badge>
                </div>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* Security Contact */}
      <section style={{ padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
            Responsible Security Disclosure
          </h2>
          <p style={{ fontSize: '0.9375rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, marginBottom: '24px' }}>
            We prioritize platform integrity and welcome vulnerability reports from independent security researchers.
          </p>
          <div style={{ display: 'inline-flex', padding: '10px 18px', background: 'var(--vy-bg-subtle)', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', fontFamily: 'var(--font-mono)', fontSize: '0.875rem', color: 'var(--vy-accent-hi)' }}>
            security@vyuhox.com
          </div>
        </div>
      </section>
    </div>
  );
}
