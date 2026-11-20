import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  Database,
  Share2,
  PhoneCall,
  Search,
  Cpu,
  Layers,
  Zap,
  Terminal,
  Activity,
  DollarSign,
  ChevronRight,
  Play,
  Flame,
  Globe,
  Sliders,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';
import AnimatedFlowDiagram from '../../components/ui/AnimatedFlowDiagram';
import { renderSafeIcon } from '../../components/ui/renderSafeIcon';
import { VyuhaFormation3D, GlobalPresenceGlobe3D, SpotlightCard } from '../../components/visuals';

export default function HomePage({
  currency = 'INR',
  exchangeRate = null,
  onNavigate,
  onAuthNavigate,
}) {
  const isINR = currency === 'INR';
  const symbol = isINR ? '₹' : '$';

  const formatMoney = (usdAmount) => {
    if (isINR) {
      if (!exchangeRate) return '₹--';
      const val = Math.round(usdAmount * exchangeRate);
      return `₹${val.toLocaleString('en-IN')}`;
    }
    return `$${Math.round(usdAmount).toLocaleString('en-US')}`;
  };

  const handleNav = (path) => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onNavigate) onNavigate(path);
  };

  const handleAuth = (mode) => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onAuthNavigate) onAuthNavigate(mode);
    else if (onNavigate) onNavigate(mode === 'signup' ? '/signup' : '/login');
  };

  // Interactive Multi-Agent Showcase Tab
  const [activeShowcaseTab, setActiveShowcaseTab] = useState('sanjaya');

  // Interactive Cost Savings Calculator State
  const [leadsVolume, setLeadsVolume] = useState(2500);
  const [voiceHours, setVoiceHours] = useState(60);
  const [monthlyAdSpend, setMonthlyAdSpend] = useState(4000);

  // Human / Legacy Agency Cost calculation:
  // SDR ($4,500/mo) + Media Buyer ($4,000/mo) + Content Writer ($3,000/mo) + Tool licenses ($1,500/mo) = ~$13,000/mo
  const humanTeamCostUSD = 13000 + Math.round((monthlyAdSpend * 0.15));
  // VYUHOX Compute & Platform Cost:
  // Autonomous AI Company plan ($299/mo) + leads compute (2500 * $0.02 = $50) + voice compute (60 * 60 * $0.012 = $43.2) = ~$392/mo
  const vyuhoxCostUSD = 299 + Math.round(leadsVolume * 0.02) + Math.round(voiceHours * 0.72);
  const netSavingsUSD = Math.max(0, humanTeamCostUSD - vyuhoxCostUSD);
  const savingsPct = Math.round((netSavingsUSD / humanTeamCostUSD) * 100);

  const showcaseTabs = [
    {
      id: 'sanjaya',
      title: 'Sanjaya 360° Co-Founder',
      badge: 'Active Screen HUD & Voice',
      desc: 'Sees what the founder is looking at in real-time, orchestrating multi-channel campaigns with Brand Voice grounding.',
      snippet: {
        speaker: 'Sanjaya AI Co-Founder',
        language: 'Multilingual Autonomous Brain',
        prompt: '"Sanjaya, turn this B2B SaaS offer into an ad poster and multi-scene video reel."',
        response: 'Battlefield intelligence confirmed. Grounded in your Brand Voice Kit (#6366F1 indigo, Cabinet Grotesk typography). Dispatched Recraft AI for 4:5 image ad and Runway Gen-3 for 9:16 motion reel with Gemini TTS voiceover.',
        action: 'Artifacts generated & synced to Workspace Media Library with Zero-Key inheritance.',
      },
    },
    {
      id: 'media',
      title: 'Multi-Provider Media Studio',
      badge: '12 AI Engines',
      desc: 'Canva-style layered canvas, Runway & Kling video reels, and ElevenLabs neural audio without host dependencies.',
      snippet: {
        speaker: 'AI Creative Director',
        language: 'Multi-Engine Media Gateway',
        prompt: '"Generate 3 ad creatives for our post-quantum cryptography suite with negative prompt constraints."',
        response: 'Composed 3 variants via Recraft v3 and fal FLUX Schnell. Enforced brand exclusions (no cartoon caricatures, no low-res artifacts). Attached to Paid Ads manager with 1:1, 4:5, and 9:16 aspect ratios.',
        action: 'Zero Unsplash fallbacks • 100% genuine AI media synthesized.',
      },
    },
    {
      id: 'revenue',
      title: 'Autonomous Revenue Engine',
      badge: 'Outbound + Ads + Voice',
      desc: 'Waterfall lead discovery, autonomous Meta & Google ads with fatigue self-healing, and sub-800ms Maya voice closer.',
      snippet: {
        speaker: 'Sarah Chen • Outbound SDR',
        language: 'Autonomous Acquisition Loop',
        prompt: 'Target: "Fintech CTOs in California with >$5M ARR"',
        response: '142 verified accounts enriched in 9.4 seconds. Validated MX records, suppressed 3 DNC entries, and tagged 18 high-growth hiring signals.',
        action: 'Auto-routed to AI-Native CRM under "High Priority Inbound"',
      },
    },
    {
      id: 'seo',
      title: 'SEO & AEO Studio',
      badge: 'Technical Crawl & llms.txt',
      desc: 'Deterministic SSRF-hardened technical website audits, Schema.org JSON-LD generation, and ChatGPT/Perplexity indexing.',
      snippet: {
        speaker: 'SEO & AEO Director',
        language: 'Answer Engine Indexer',
        prompt: '"Run live crawl on vyuhox.com and optimize for ChatGPT & Perplexity discovery."',
        response: 'Crawl complete: 94/100 Technical Health. Generated 4 Schema.org JSON-LD definitions (SoftwareApplication, Organization) and synthesized /llms.txt with topical cluster outlines.',
        action: 'AEO schema generated & ready for 1-click deployment.',
      },
    },
  ];

  const currentTab = showcaseTabs.find((t) => t.id === activeShowcaseTab) || showcaseTabs[0];

  return (
    <div>
      <SeoHead
        title="VYUHOX — The Autonomous AI Company Platform | Multi-Agent GTM SaaS"
        description="Replace human agency bloat with autonomous AI executives and multi-agent revenue teams. Sanjaya omniscient voice co-founder, waterfall lead discovery, autonomous ads, and AI CRM."
        canonicalUrl="https://vyuhox.com"
        schema={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'VYUHOX',
          operatingSystem: 'All',
          applicationCategory: 'BusinessApplication',
          offers: {
            '@type': 'Offer',
            price: isINR && exchangeRate ? Math.round(99 * exchangeRate) : 99,
            priceCurrency: currency,
          },
        }}
      />

      {/* 1. HERO SECTION */}
      <section
        style={{
          position: 'relative',
          padding: '80px 24px 60px 24px',
          overflow: 'hidden',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, rgba(99, 102, 241, 0.18), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '1180px', margin: '0 auto', textAlign: 'center' }}>
          {/* Executive Pill */}
          <div style={{ display: 'inline-flex', marginBottom: '20px' }}>
            <Badge variant="indigo" size="md" dot pulsing>
              VYUHOX 2.0 &bull; Autonomous Multi-Agent GTM Architecture
            </Badge>
          </div>

          {/* Headline */}
          <h1
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2.5rem, 5.5vw, 4.25rem)',
              fontWeight: '800',
              lineHeight: 1.08,
              letterSpacing: '-0.04em',
              color: '#FFFFFF',
              margin: '0 auto 24px auto',
              maxWidth: '960px',
            }}
          >
            Deploy an Autonomous{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #818CF8 0%, #C084FC 50%, #38BDF8 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              AI Company
            </span>
            . Replace tool bloat with aligned AI executives.
          </h1>

          {/* Subtitle */}
          <p
            style={{
              fontSize: 'clamp(1.05rem, 1.8vw, 1.25rem)',
              lineHeight: 1.6,
              color: '#94A3B8',
              maxWidth: '780px',
              margin: '0 auto 36px auto',
            }}
          >
            A unified digital workforce of 8 specialized agents running your entire revenue engine—from waterfall lead discovery and autonomous paid ads to omnichannel pipeline closing and Sanjaya voice co-founder intelligence.
          </p>

          {/* Action CTAs */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: '48px',
            }}
          >
            <Button
              variant="primary"
              size="lg"
              iconRight={ArrowRight}
              onClick={() => handleAuth('signup')}
            >
              Launch Autonomous Company
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={() => handleNav('/platform')}
            >
              Explore Platform Architecture
            </Button>
          </div>

          {/* Vyuha 3D Battle-Formation Rings */}
          <div style={{ maxWidth: '640px', margin: '0 auto 32px auto' }}>
            <VyuhaFormation3D height="260px" ringCount={4} interactive />
          </div>

          {/* Key Metric Ticker */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
              maxWidth: '980px',
              margin: '0 auto',
            }}
          >
            {[
              { label: 'AI Digital Workforce', value: '8 Aligned Executives' },
              { label: 'Client API Setup', value: 'Zero Keys Required' },
              { label: 'Autonomy Governance', value: 'L1-L5 Spend Caps' },
              { label: 'Voice Response Bridge', value: '<800ms Sub-Second' },
            ].map((stat, idx) => (
              <SurfaceCard key={idx} variant="glass" padding="16px">
                <div style={{ fontSize: '0.75rem', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {stat.label}
                </div>
                <div style={{ fontSize: '1.125rem', fontWeight: '700', color: '#F8FAFC', marginTop: '4px' }}>
                  {stat.value}
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE MULTI-AGENT COMMAND SHOWCASE */}
      <section style={{ padding: '80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <SectionHeader
          badge="Live Interactive Terminal"
          title="See the AI Workforce"
          titleHighlight="in Action"
          description="Switch between agents to inspect real-time decision flows, multilingual speech transcription, and multi-tenant ledger guardrails."
        />

        {/* Tab Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            justifyContent: 'center',
            marginBottom: '24px',
          }}
        >
          {showcaseTabs.map((tab) => {
            const active = tab.id === activeShowcaseTab;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveShowcaseTab(tab.id)}
                style={{
                  background: active ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                  border: active ? '1px solid rgba(99, 102, 241, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
                  color: active ? '#FFFFFF' : '#94A3B8',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span>{tab.title}</span>
                {active && (
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: '#818CF8',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Showcase Monitor Screen */}
        <SurfaceCard variant="elevated" padding="28px" glow>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: '16px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#EF4444' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#F59E0B' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10B981' }} />
              </div>
              <span style={{ fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: '#818CF8' }}>
                agent_runtime://{currentTab.id}.vyuhox.internal
              </span>
            </div>

            <Badge variant="emerald" size="sm" dot pulsing>
              {currentTab.badge}
            </Badge>
          </div>

          <p style={{ fontSize: '0.95rem', color: '#CBD5E1', marginBottom: '20px' }}>
            {currentTab.desc}
          </p>

          {/* Terminal / Conversation Window */}
          <div
            style={{
              background: '#06080D',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '20px',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.875rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ color: '#64748B', fontSize: '0.75rem' }}>
              // [Runtime Context: {currentTab.snippet.language}]
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <span style={{ color: '#F59E0B', fontWeight: '700' }}>USER:</span>
              <span style={{ color: '#F8FAFC' }}>{currentTab.snippet.prompt}</span>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <span style={{ color: '#818CF8', fontWeight: '700' }}>{currentTab.snippet.speaker}:</span>
              <span style={{ color: '#E2E8F0', lineHeight: 1.5 }}>{currentTab.snippet.response}</span>
            </div>

            <div
              style={{
                marginTop: '6px',
                paddingTop: '10px',
                borderTop: '1px dashed rgba(255, 255, 255, 0.1)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: '#34D399',
                fontSize: '0.8125rem',
              }}
            >
              <CheckCircle2 size={14} />
              <span>{currentTab.snippet.action}</span>
            </div>
          </div>
        </SurfaceCard>

        {/* Animated Multi-Agent Workflow Loop (WP-UI.3) */}
        <div style={{ marginTop: '36px' }}>
          <AnimatedFlowDiagram activeStep={2} />
        </div>
      </section>

      {/* 3. 6-PILLAR BENTO GRID */}
      <section style={{ padding: '80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <SectionHeader
          badge="Complete GTM Engine"
          title="Six Unified Pillars."
          titleHighlight="Zero Fragmentation."
          description="Every component of an enterprise revenue team unified under one single multi-agent system."
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '24px',
          }}
        >
          {[
            {
              icon: Database,
              color: '#38BDF8',
              title: 'Waterfall Lead Scraper',
              desc: 'Enrich verified executive contacts across Google Maps, LinkedIn & directories with phone/email verification.',
              anchor: 'scraper',
            },
            {
              icon: Cpu,
              color: '#818CF8',
              title: 'AI-Native Autonomous CRM',
              desc: 'Autonomous pipeline tracking, intent sentiment scoring, and zero-data-entry stage advancement.',
              anchor: 'crm',
            },
            {
              icon: Share2,
              color: '#C084FC',
              title: 'Social Media & Content Studio',
              desc: 'Cross-platform content generation, visual asset rendering, and schedule synchronization.',
              anchor: 'social',
            },
            {
              icon: TrendingUp,
              color: '#10B981',
              title: 'Autonomous Paid Ads Optimizer',
              desc: 'Real-time ROAS bid adjustments, creative testing, and multi-channel budget reallocation.',
              anchor: 'ads',
            },
            {
              icon: PhoneCall,
              color: '#F59E0B',
              title: 'Omnichannel & Maya Voice Closer',
              desc: 'Sub-800ms natural conversational phone closing, WhatsApp follow-ups, and calendar bookings.',
              anchor: 'omnichannel',
            },
            {
              icon: Search,
              color: '#06B6D4',
              title: 'SEO & AEO Visibility Engine',
              desc: 'Answer-Engine Optimization for ChatGPT, Perplexity & Google AI Overviews plus algorithmic schema.',
              anchor: 'seo',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <SurfaceCard
                key={pillar.anchor}
                variant="base"
                hover
                padding="28px"
                onClick={() => handleNav(`/platform#${pillar.anchor}`)}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    background: `${pillar.color}18`,
                    border: `1px solid ${pillar.color}35`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '20px',
                  }}
                >
                  {renderSafeIcon(pillar.icon, { size: 22, color: pillar.color })}
                </div>

                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#F8FAFC', margin: '0 0 10px 0' }}>
                  {pillar.title}
                </h3>

                <p style={{ fontSize: '0.875rem', color: '#94A3B8', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                  {pillar.desc}
                </p>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8125rem',
                    fontWeight: '600',
                    color: '#818CF8',
                  }}
                >
                  Explore Pillar Details <ChevronRight size={14} />
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </section>

      {/* 4. 6-TOOL STACK VS VYUHOX COMPARISON */}
      <section
        style={{
          padding: '80px 24px',
          background: 'var(--surface-base, #0D1119)',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
          <SectionHeader
            badge="The Tool Bloat Trap"
            title="Consolidate Six Fragmented Subscriptions"
            titleHighlight="Into One Autonomous Brain"
            description="Traditional SaaS charges separate seats, separate API tiers, and requires Zapier duct tape. VYUHOX is purpose-built as one unified engine."
          />

          <SurfaceCard variant="elevated" padding="0" overflow="hidden">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(255, 255, 255, 0.03)', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                    <th style={{ padding: '16px 20px', color: '#94A3B8', fontWeight: '600' }}>Capability</th>
                    <th style={{ padding: '16px 20px', color: '#EF4444', fontWeight: '600' }}>Fragmented Stack</th>
                    <th style={{ padding: '16px 20px', color: '#94A3B8', fontWeight: '600' }}>Typical Cost</th>
                    <th style={{ padding: '16px 20px', color: '#818CF8', fontWeight: '700' }}>VYUHOX Autonomous</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { cap: 'B2B Lead Discovery', oldTool: 'Apollo / ZoomInfo', cost: '$99 - $350/mo', vyuhox: 'Included (Waterfall Scraper)' },
                    { cap: 'CRM & Pipeline', oldTool: 'HubSpot / Salesforce', cost: '$500 - $1,200/mo', vyuhox: 'Included (AI-Native Autonomous)' },
                    { cap: 'Social Content Studio', oldTool: 'Hootsuite / Buffer', cost: '$149 - $249/mo', vyuhox: 'Included (Multi-Agent Creative)' },
                    { cap: 'Paid Ads Optimization', oldTool: 'Madgicx / Revealbot', cost: '$149 - $299/mo', vyuhox: 'Included (Continuous ROAS AI)' },
                    { cap: 'Voice Telephony Closer', oldTool: 'Bland AI / Retell', cost: '$299 - $499/mo', vyuhox: 'Included (Sub-800ms Maya Vance)' },
                    { cap: 'Co-Founder Intelligence', oldTool: 'None (Founder Overload)', cost: 'Priceless time', vyuhox: 'Included (Sanjaya Multilingual)' },
                  ].map((row, idx) => (
                    <tr
                      key={idx}
                      style={{
                        borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                        background: idx % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.01)',
                      }}
                    >
                      <td style={{ padding: '16px 20px', fontWeight: '600', color: '#F8FAFC' }}>{row.cap}</td>
                      <td style={{ padding: '16px 20px', color: '#EF4444' }}>{row.oldTool}</td>
                      <td style={{ padding: '16px 20px', color: '#94A3B8' }}>{row.cost}</td>
                      <td style={{ padding: '16px 20px', color: '#34D399', fontWeight: '600' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <CheckCircle2 size={16} color="#10B981" />
                          <span>{row.vyuhox}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr style={{ background: 'rgba(99, 102, 241, 0.08)' }}>
                    <td style={{ padding: '18px 20px', fontWeight: '800', color: '#FFFFFF' }}>Total Monthly Outlay</td>
                    <td style={{ padding: '18px 20px', color: '#EF4444', fontWeight: '700' }}>6 Disconnected Dashboards</td>
                    <td style={{ padding: '18px 20px', color: '#EF4444', fontWeight: '800' }}>$1,196 - $2,597/mo</td>
                    <td style={{ padding: '18px 20px', color: '#818CF8', fontWeight: '800' }}>
                      From {formatMoney(99)}/mo Unified
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* 5. INTERACTIVE TEAM COST & COMPUTE SAVINGS CALCULATOR */}
      <section style={{ padding: '80px 24px', maxWidth: '1080px', margin: '0 auto' }}>
        <SectionHeader
          badge="ROI Modeling"
          title="Compute Economics:"
          titleHighlight="Calculate Your Savings"
          description="Compare the payroll cost of a traditional 5-person GTM agency team against VYUHOX compute economics."
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '32px' }}>
          {/* Sliders Card */}
          <SurfaceCard variant="base" padding="32px">
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#F8FAFC', marginBottom: '24px' }}>
              Your Target GTM Velocity
            </h3>

            {/* Slider 1: Leads */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', color: '#CBD5E1' }}>Monthly Verified Leads:</span>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: '#818CF8' }}>
                  {leadsVolume.toLocaleString()} leads
                </span>
              </div>
              <input
                type="range"
                min="500"
                max="10000"
                step="250"
                value={leadsVolume}
                onChange={(e) => setLeadsVolume(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#6366F1', cursor: 'pointer' }}
              />
            </div>

            {/* Slider 2: Voice Hours */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', color: '#CBD5E1' }}>Outbound / Inbound Voice Hours:</span>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: '#818CF8' }}>
                  {voiceHours} hours / month
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="250"
                step="10"
                value={voiceHours}
                onChange={(e) => setVoiceHours(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#6366F1', cursor: 'pointer' }}
              />
            </div>

            {/* Slider 3: Ad Spend */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', color: '#CBD5E1' }}>Managed Monthly Ad Budget:</span>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: '#818CF8' }}>
                  {formatMoney(monthlyAdSpend)} / month
                </span>
              </div>
              <input
                type="range"
                min="1000"
                max="30000"
                step="1000"
                value={monthlyAdSpend}
                onChange={(e) => setMonthlyAdSpend(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#6366F1', cursor: 'pointer' }}
              />
            </div>
          </SurfaceCard>

          {/* Results Summary Card */}
          <SurfaceCard variant="highlight" padding="32px">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <span style={{ fontSize: '0.8125rem', color: '#CBD5E1', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Estimated Monthly Savings
              </span>
              <Badge variant="emerald" size="sm">
                {savingsPct}% Cost Reduction
              </Badge>
            </div>

            <div
              style={{
                fontFamily: 'var(--font-display, var(--font-sans))',
                fontSize: 'clamp(2.2rem, 4vw, 3rem)',
                fontWeight: '800',
                color: '#34D399',
                lineHeight: 1,
                marginBottom: '16px',
              }}
            >
              {formatMoney(netSavingsUSD)}
              <span style={{ fontSize: '1rem', fontWeight: '500', color: '#94A3B8' }}> / month</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '16px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span style={{ color: '#94A3B8' }}>Traditional Agency / Headcount:</span>
                <span style={{ color: '#EF4444', fontWeight: '600' }}>{formatMoney(humanTeamCostUSD)}/mo</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span style={{ color: '#94A3B8' }}>VYUHOX Autonomous Compute:</span>
                <span style={{ color: '#818CF8', fontWeight: '700' }}>{formatMoney(vyuhoxCostUSD)}/mo</span>
              </div>
            </div>

            <Button
              variant="primary"
              size="md"
              style={{ width: '100%' }}
              onClick={() => handleAuth('signup')}
            >
              Deploy Autonomous AI Company &rarr;
            </Button>
          </SurfaceCard>
        </div>
      </section>

      {/* 6. 5-LEVEL AUTONOMY GOVERNANCE BANNER */}
      <section style={{ padding: '40px 24px 80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <SurfaceCard variant="elevated" padding="32px">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '20px' }}>
            <div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
                <Badge variant="amber" size="sm">
                  ENTERPRISE SAFETY
                </Badge>
                <span style={{ fontSize: '0.8125rem', color: '#94A3B8' }}>
                  Zero Hallucinations • Zero Uncapped Spends
                </span>
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#F8FAFC', margin: '0 0 8px 0' }}>
                Five-Level Autonomy Governance & Emergency Kill Switch
              </h3>
              <p style={{ fontSize: '0.875rem', color: '#94A3B8', maxWidth: '680px', margin: 0 }}>
                From Level 1 (Observe & Suggest) to Level 5 (Full Autonomy). You define budget limits, human approval thresholds, and strict compliance rules for every digital employee.
              </p>
            </div>

            <Button variant="outline" size="md" onClick={() => handleNav('/security')}>
              Review Security Controls &rarr;
            </Button>
          </div>
        </SurfaceCard>
      </section>

      {/* GLOBAL PRESENCE & DUAL REGIONAL SOVEREIGNTY */}
      <section style={{ padding: '40px 24px 60px 24px', maxWidth: '1200px', margin: '0 auto', textAlign: 'center' }}>
        <SectionHeader
          badge="GLOBAL PRESENCE"
          title="Dual Regional Sovereignty. India to Global Metros."
          description="Independent regional price books, sub-second latency across India (Razorpay / UPI) and Global markets (Stripe / USD)."
        />
        <div style={{ maxWidth: '480px', margin: '0 auto' }}>
          <GlobalPresenceGlobe3D height="380px" interactive />
        </div>
      </section>

      {/* 7. FINAL CONVERSION SECTION */}
      <section
        style={{
          padding: '80px 24px',
          background: 'linear-gradient(180deg, var(--surface-base, #0D1119) 0%, #06080D 100%)',
          textAlign: 'center',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ maxWidth: '780px', margin: '0 auto' }}>
          <Badge variant="indigo" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            14-Day Production Pilot
          </Badge>

          <h2
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2rem, 4vw, 3rem)',
              fontWeight: '800',
              color: '#FFFFFF',
              margin: '0 0 16px 0',
              letterSpacing: '-0.03em',
            }}
          >
            Deploy your autonomous revenue engine today.
          </h2>

          <p style={{ fontSize: '1.05rem', color: '#94A3B8', lineHeight: 1.6, marginBottom: '36px' }}>
            Get started in under 3 minutes. Zero API keys to configure, full workspace isolation, and an aligned AI executive team ready to scale.
          </p>

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Launch Workspace Now
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/contact')}>
              Schedule Enterprise Demo
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
