import React, { useEffect } from 'react';
import {
  Database,
  Cpu,
  Share2,
  TrendingUp,
  PhoneCall,
  Search,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Layers,
  Zap,
  Lock,
  GitBranch,
  Terminal,
  Activity,
  Sliders,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';
import { renderSafeIcon } from '../../components/ui/renderSafeIcon';

export default function PlatformPage({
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

  useEffect(() => {
    // If URL contains hash like #crm or #scraper, scroll to that section
    if (typeof window !== 'undefined' && window.location.hash) {
      const id = window.location.hash.replace('#', '');
      const element = document.getElementById(id);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    }
  }, []);

  const pillars = [
    {
      id: 'scraper',
      icon: Database,
      badge: 'PILLAR 01 • PROSPECTING',
      title: 'Waterfall Lead Scraper & Contact Enrichment',
      tagline: 'High-precision B2B prospect discovery with multi-source fallback and email/phone verification.',
      color: 'var(--vy-accent-hi)',
      capabilities: [
        'Multi-directory scraping across Google Maps, LinkedIn Sales Navigator, and local business registries',
        'Waterfall enrichment cascading through primary and secondary verified databases',
        'Real-time SMTP MX record validation and telephone carrier pinging (99.2% deliverability)',
        'Automatic DNC (Do-Not-Call) and opt-out suppression to safeguard workspace reputation',
      ],
      outputSample: {
        lead: 'Dr. Arjun Mehta',
        title: 'Chief Medical Officer',
        company: 'Apex Health Systems',
        verification: '100% SMTP Valid • Mobile Carrier Active',
        signals: 'Recent expansion: 3 new clinic locations',
      },
    },
    {
      id: 'crm',
      icon: Cpu,
      badge: 'PILLAR 02 • PIPELINE',
      title: 'AI-Native Autonomous CRM & Stage Progression',
      tagline: 'A CRM built from first principles for autonomous agents—zero manual data entry required.',
      color: 'var(--vy-accent-hi)',
      capabilities: [
        'Automatic inbound sentiment classification and high-intent buying signal extraction',
        'Algorithmic deal stage progression triggered by conversation events and calendar milestones',
        'Cross-agent event broadcasting so SDR, Closer, and CFO always have synchronized deal state',
        'Double-entry audit log tracking every agent decision, email dispatch, and phone interaction',
      ],
      outputSample: {
        lead: 'CloudScale Technologies',
        stage: 'Stage 3: Decision Maker Briefing',
        score: '94/100 Intent Score',
        sentiment: 'High Urgency (Contract Renewal in 30 Days)',
        nextAgent: 'Maya Vance (Scheduled Phone Closing Call)',
      },
    },
    {
      id: 'social',
      icon: Share2,
      badge: 'PILLAR 03 • ORGANIC GTM',
      title: 'Social Media & Multi-Format Creative Studio',
      tagline: 'Continuous brand visibility with multi-platform copy generation and automated scheduling.',
      color: 'var(--vy-accent-hi)',
      capabilities: [
        'Multi-platform copy generator calibrated for LinkedIn thought leadership, X/Twitter threads, and Instagram',
        'Visual creative rendering engine producing high-contrast branded carousel slides and graphics',
        'Integrated campaign boosting with strict daily budget constraints and currency synchronization',
        'Multi-account OAuth token management with isolated tenant token storage in AES-256 vault',
      ],
      outputSample: {
        campaign: 'B2B Cost Consolidation Thesis',
        formats: '1x LinkedIn Carousel (7 slides) + 1x X Thread (6 posts)',
        reach: 'Organic Industry Intent Cluster',
        status: 'Scheduled for optimal weekday engagement window',
      },
    },
    {
      id: 'ads',
      icon: TrendingUp,
      badge: 'PILLAR 04 • PAID ACQUISITION',
      title: 'Autonomous Paid Ads Optimizer & ROAS Arbiter',
      tagline: 'Algorithmic ad spend management that reallocates budgets in real-time to maximize qualified pipeline.',
      color: '#10B981',
      capabilities: [
        'Continuous ROAS monitoring across Meta Ads and Google Search campaigns',
        'Automated budget reallocation from underperforming ad sets to winning intent keywords',
        'Strict daily budget caps prevent accidental ad spend runaways (L3/L4 Autonomy)',
        'Autonomous ad copy refresh when creative fatigue is detected (frequency > 2.8)',
      ],
      outputSample: {
        targetROAS: '3.5x Target ROAS',
        activeSpend: '$120 / day (Governed by L3 Cap)',
        adjustment: 'Shifted $45 from Lookalike B to High-Intent Search',
        blendedCAC: 'Tracks trailing campaign efficiency automatically',
      },
    },
    {
      id: 'omnichannel',
      icon: PhoneCall,
      badge: 'PILLAR 05 • CONVERSATION CLOSING',
      title: 'Omnichannel Inbox & Maya Voice Closer',
      tagline: 'Unified conversational bridge across Phone, WhatsApp, and Email with sub-800ms voice response.',
      color: '#F59E0B',
      capabilities: [
        'Sub-800ms Bland.ai carrier telephony bridge for instant inbound dial back and outbound objection handling',
        'Official WhatsApp Business Cloud API integration for interactive catalog and appointment confirmations',
        'Unified cross-channel inbox threading phone recordings, WhatsApp messages, and email threads into one timeline',
        'Automated calendar booking into Google Calendar with timezone reconciliation and SMS reminders',
      ],
      outputSample: {
        agent: 'Maya Vance (AI Voice Closer)',
        channel: 'Inbound Phone (+1 Carrier Bridge)',
        duration: '3m 42s Objection Handling Call',
        outcome: 'Qualified Enterprise Demo Confirmed for Thursday 2 PM',
      },
    },
    {
      id: 'seo',
      icon: Search,
      badge: 'PILLAR 06 • DISCOVERY',
      title: 'SEO & AEO (Answer Engine Optimization)',
      tagline: 'Dominate traditional search results and AI answer engines like ChatGPT, Perplexity, and Google SGE.',
      color: 'var(--vy-accent-primary)',
      capabilities: [
        'Algorithmic schema injection and structured JSON-LD rendering for rich snippet placement',
        'Answer-Engine Optimization (AEO) modeling that structures site content to be cited by Perplexity & ChatGPT',
        'Automated technical audit scanning crawlability, core web vitals, and canonical tag integrity',
        'Long-tail programmatic landing page generation for niche industry ICPs',
      ],
      outputSample: {
        searchQuery: '"best autonomous ai sales company platform"',
        visibility: 'Cited in Perplexity Pro Answer & Google AI Overview',
        schemaStatus: '100% Validated SoftwareApplication JSON-LD',
      },
    },
  ];

  return (
    <div>
      <SeoHead
        title="Platform Architecture & 6 GTM Pillars | VYUHOX Autonomous SaaS"
        description="Deep dive into the 6 unified revenue pillars: Waterfall Lead Scraper, AI-Native CRM, Social Media Studio, Autonomous Paid Ads Optimizer, Omnichannel Maya Voice Closer, and SEO/AEO."
        canonicalUrl="https://vyuhox.com/platform"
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
            Enterprise GTM Infrastructure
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
            The Unified Architecture of an{' '}
            <span
              style={{
                background: 'var(--vy-cta-gradient)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Autonomous Company
            </span>
          </h1>

          <p style={{ fontSize: '1.125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 auto 36px auto', maxWidth: '720px' }}>
            Six mission-critical revenue pillars operating synchronously on a single multi-agent event bus. Zero API keys to juggle, zero Zapier duct tape.
          </p>

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {pillars.map((p) => (
              <a
                key={p.id}
                href={`#${p.id}`}
                style={{
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '0.8125rem',
                  color: 'var(--vy-text-secondary)',
                  textDecoration: 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                #{p.id}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Visual Flow / Pipeline Diagram */}
      <section style={{ padding: '40px 24px 80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <SurfaceCard variant="elevated" padding="32px">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <GitBranch size={20} color='var(--vy-accent-hi)' />
              <span style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                Event Bus Data Pipeline
              </span>
            </div>
            <Badge variant="emerald" size="sm" dot pulsing>
              Real-Time Event Synchronized
            </Badge>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '16px',
              textAlign: 'center',
            }}
          >
            {[
              { step: '1. Ingest', title: 'Waterfall Scraper', sub: 'Verified Contacts' },
              { step: '2. Qualify', title: 'AI-Native CRM', sub: 'Intent Scoring' },
              { step: '3. Engage', title: 'Omnichannel & Ads', sub: 'Email, Social & Meta' },
              { step: '4. Close', title: 'Maya Voice Closer', sub: 'Sub-800ms Telephony' },
              { step: '5. Govern', title: 'Sanjaya Co-Founder', sub: 'Executive Briefings' },
            ].map((node, i) => (
              <div
                key={i}
                style={{
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '16px 12px',
                }}
              >
                <div style={{ fontSize: '0.6875rem', color: 'var(--vy-accent-hi)', fontWeight: '700', textTransform: 'uppercase' }}>
                  {node.step}
                </div>
                <div style={{ fontSize: '0.9375rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginTop: '6px' }}>
                  {node.title}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '4px' }}>
                  {node.sub}
                </div>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </section>

      {/* 6 Deep-Dive Pillar Sections */}
      <section style={{ padding: '0 24px 80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>
          {pillars.map((pillar, index) => {
            const Icon = pillar.icon;
            const isEven = index % 2 === 0;

            return (
              <div
                key={pillar.id}
                id={pillar.id}
                style={{
                  scrollMarginTop: '100px',
                }}
              >
                <SurfaceCard variant="base" padding="36px" glow>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '36px', alignItems: 'center' }}>
                    {/* Left: Info */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            background: `color-mix(in srgb, ${pillar.color} 15%, transparent)`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {renderSafeIcon(pillar.icon, { size: 18, color: pillar.color })}
                        </div>
                        <Badge variant="gold" size="sm">
                          {pillar.badge}
                        </Badge>
                      </div>

                      <h2 style={{ fontSize: '1.75rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: '0 0 12px 0' }}>
                        {pillar.title}
                      </h2>

                      <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 24px 0' }}>
                        {pillar.tagline}
                      </p>

                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {pillar.capabilities.map((cap, cIdx) => (
                          <li key={cIdx} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                            <CheckCircle2 size={16} color={pillar.color} style={{ marginTop: '3px', flexShrink: 0 }} />
                            <span style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5 }}>
                              {cap}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Right: Live Telemetry Preview Card */}
                    <div
                      style={{
                        background: 'var(--vy-bg-canvas)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '12px',
                        padding: '24px',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--vy-border-subtle)', paddingBottom: '10px' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>// Output Stream Inspector</span>
                        <Badge variant="outline" size="sm">Live Mock</Badge>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.8125rem' }}>
                        {Object.entries(pillar.outputSample).map(([k, v]) => (
                          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                            <span style={{ color: 'var(--vy-accent-hi)', textTransform: 'capitalize' }}>{k}:</span>
                            <span style={{ color: 'var(--vy-text-primary)', textAlign: 'right', fontWeight: '500' }}>{v}</span>
                          </div>
                        ))}
                      </div>

                      <div
                        style={{
                          marginTop: '20px',
                          padding: '8px 12px',
                          background: 'var(--vy-bg-subtle)',
                          borderRadius: '6px',
                          border: '1px solid var(--vy-bg-subtle)',
                          fontSize: '0.6875rem',
                          color: 'var(--vy-text-tertiary)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <Lock size={12} color="#10B981" />
                        <span>Enforces workspace isolation via verifyWorkspaceAccess middleware</span>
                      </div>
                    </div>
                  </div>
                </SurfaceCard>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion */}
      <section
        style={{
          padding: '80px 24px',
          background: 'var(--surface-base)',
          textAlign: 'center',
          borderTop: '1px solid var(--vy-border-subtle)',
        }}
      >
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
            Ready to deploy the complete 6-pillar engine?
          </h2>
          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', marginBottom: '32px' }}>
            Experience an enterprise revenue organization configured in minutes with full multi-agent alignment.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Launch Workspace Now
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/pricing')}>
              View Pricing & Compute
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
