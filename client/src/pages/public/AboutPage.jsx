import React from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Cpu,
  Target,
  Compass,
  Zap,
  Globe,
  Layers,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';
import { renderSafeIcon } from '../../components/ui/renderSafeIcon';

export default function AboutPage({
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

  const principles = [
    {
      icon: Cpu,
      title: 'Autonomous Alignment Over Isolated Chatbots',
      desc: 'Point solutions sell text prompt boxes. VYUHOX builds aligned AI organizations where Sanjaya and 6 specialized executives share real-time context, coordinate pipeline handoffs, and report to the founder.',
      color: 'var(--vy-accent-hi)',
    },
    {
      icon: ShieldCheck,
      title: 'Zero-Key Managed AI Engine',
      desc: 'Business owners should never have to become cloud infrastructure engineers. We manage provider vaults, AES-256 encrypted keys, and multi-model failover chains with zero client setup.',
      color: '#10B981',
    },
    {
      icon: Target,
      title: 'Radical Financial Transparency',
      desc: 'No artificial markups or hidden carrier penalties. Every unit of compute is tracked in a transparent double-entry financial ledger at wholesale utility pass-through cost.',
      color: 'var(--vy-accent-hi)',
    },
    {
      icon: Compass,
      title: 'Human Strategic Sovereignty',
      desc: 'Autonomy is a dial, not a binary switch. Our 5-Level Autonomy Governance ensures operators maintain absolute veto power, spend caps, and instant kill-switch control at all times.',
      color: '#F59E0B',
    },
  ];

  return (
    <div>
      <SeoHead
        title="About VYUHOX — Vision & Autonomous Engineering Philosophy"
        description="Learn why VYUHOX is building the autonomous AI company platform. Our vision, principles, and 'Zero-Hardcode AI' engineering architecture."
        canonicalUrl="https://vyuhox.com/about"
      />

      {/* Hero Header */}
      <section
        style={{
          padding: '80px 24px 60px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, var(--vy-accent-soft), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <Badge variant="gold" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            THE VYUHOX MISSION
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
            We Are Building the{' '}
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
            Modern go-to-market teams spend 60% of their workday managing tool subscriptions, formatting CSVs, and duct-taping disjointed point solutions. We believe the future belongs to lean founders empowered by an autonomous digital workforce.
          </p>
        </div>
      </section>

      {/* The Story / Problem Section */}
      <section style={{ padding: '0 24px 80px 24px', maxWidth: '1000px', margin: '0 auto' }}>
        <SurfaceCard variant="base" padding="40px">
          <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
            Why We Built VYUHOX
          </h2>

          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', lineHeight: 1.7, marginBottom: '20px' }}>
            In ancient epic lore, <strong>Sanjaya (सञ्जय)</strong> was gifted divine vision to observe the entire battlefield in real-time, cutting through the fog of war to report truth without illusion.
          </p>

          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', lineHeight: 1.7, marginBottom: '20px' }}>
            In modern business, founders and revenue leaders are trapped in an endless maze of fragmented software: Apollo for leads, HubSpot for pipelines, Hootsuite for social, Madgicx for ads, Bland for phone calls, and Slack for endless pinging. Critical context leaks across tools, deals slip through the cracks, and founders spend evenings doing manual data hygiene instead of building products.
          </p>

          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', lineHeight: 1.7, margin: 0 }}>
            VYUHOX unites every phase of revenue generation under one brain: Sanjaya as your multilingual AI Co-Founder, partnered with 7 autonomous C-Suite executives executing prospecting, CRM progression, ad optimization, social publishing, and phone closing synchronously.
          </p>
        </SurfaceCard>
      </section>

      {/* Engineering Philosophy Principles */}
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
            badge="Engineering Philosophy"
            title="Four Non-Negotiable"
            titleHighlight="Design Principles"
            description="How we build autonomous intelligence without compromising safety, speed, or human sovereignty."
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
            {principles.map((p, idx) => {
              const Icon = p.icon;
              return (
                <SurfaceCard key={idx} variant="elevated" padding="32px">
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '8px',
                      background: `color-mix(in srgb, ${p.color} 12%, transparent)`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '16px',
                    }}
                  >
                    {renderSafeIcon(p.icon, { size: 20, color: p.color })}
                  </div>

                  <h3 style={{ fontSize: '1.2rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '10px' }}>
                    {p.title}
                  </h3>

                  <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: 0 }}>
                    {p.desc}
                  </p>
                </SurfaceCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Conversion */}
      <section style={{ padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
            Join the autonomous revenue revolution.
          </h2>
          <p style={{ fontSize: '1rem', color: 'var(--vy-text-secondary)', marginBottom: '32px' }}>
            Deploy your unified AI company in minutes.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Launch Workspace Now
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/contact')}>
              Contact Team &rarr;
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
