import React, { useState, useEffect } from 'react';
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
  AlertCircle,
} from 'lucide-react';
import { getInstantDiagnosis, api } from '../../services/api';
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

  // Live Pre-Signup AI Growth Diagnosis State
  const [diagUrl, setDiagUrl] = useState('');
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState(null);
  const [diagnosisResult, setDiagnosisResult] = useState(null);

  const handleRunDiagnosis = async () => {
    if (!diagUrl.trim()) return;
    try {
      setDiagLoading(true);
      setDiagError(null);
      const res = await getInstantDiagnosis(diagUrl.trim());
      if (res?.success && res.diagnosis) {
        setDiagnosisResult(res.diagnosis);
      } else {
        setDiagError(res?.message || 'Unable to scan target URL. Please verify address and retry.');
      }
    } catch (err) {
      setDiagError(err.message || 'Diagnosis service timed out.');
    } finally {
      setDiagLoading(false);
    }
  };

  const handleUnlockStrategy = () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('vyuhox_prefill_url', diagUrl.trim());
    }
    if (typeof window !== 'undefined') {
      const targetPath = `/signup?url=${encodeURIComponent(diagUrl.trim())}`;
      window.history.pushState({}, '', targetPath);
    }
    handleAuth('signup');
  };

  // Live Public Regional Pricing Floor (Zero-Hardcode Sync)
  const [starterPriceDisplay, setStarterPriceDisplay] = useState(null);
  useEffect(() => {
    let active = true;
    api.getPublicPricing(isINR ? 'IN' : 'US')
      .then((res) => {
        if (!active || !res?.success || !Array.isArray(res.plans) || res.plans.length === 0) return;
        const lowest = res.plans.reduce((min, p) => {
          const m = Number(p.monthlyPrice ?? p.price ?? Infinity);
          return Number.isFinite(m) && m > 0 && m < min ? m : min;
        }, Infinity);
        if (Number.isFinite(lowest)) {
          const sym = res.symbol || (isINR ? '₹' : '$');
          setStarterPriceDisplay(`${sym}${lowest.toLocaleString(isINR ? 'en-IN' : 'en-US')}`);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isINR]);

  // Interactive Multi-Agent Showcase Tab
  const [activeShowcaseTab, setActiveShowcaseTab] = useState('sanjaya');

  // Interactive Cost Savings Calculator State
  const [leadsVolume, setLeadsVolume] = useState(2500);
  const [voiceHours, setVoiceHours] = useState(60);
  const [monthlyAdSpend, setMonthlyAdSpend] = useState(4000);

  const humanTeamCostUSD = 13000 + Math.round(monthlyAdSpend * 0.15);
  const vyuhoxCostUSD = 299 + Math.round(leadsVolume * 0.02) + Math.round(voiceHours * 0.72);
  const netSavingsUSD = Math.max(0, humanTeamCostUSD - vyuhoxCostUSD);
  const savingsPct = Math.round((netSavingsUSD / humanTeamCostUSD) * 100);

  const showcaseTabs = [
    {
      id: 'sanjaya',
      title: 'Sanjaya 360° Co-Founder',
      badge: 'Active Screen HUD & Voice',
      desc: 'Sees what the founder is looking at in real-time, orchestrating multi-channel campaigns grounded in your Business Brain.',
      snippet: {
        speaker: 'Sanjaya AI Co-Founder',
        language: 'Multilingual Autonomous Brain',
        prompt: '"Sanjaya, turn our new enterprise offer into an ad creative and multi-scene video reel."',
        response: 'Directive grounded in your 4-Pass Business Brain and extracted Visual Brand Kit. Dispatched Ethan for 4:5 creative composition and multi-scene 9:16 motion reel with neural TTS narration.',
        action: 'Assets persisted to Workspace Object Storage with Zero-Key AI inheritance.',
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

      {/* 1. VERCEL-STYLE ARCHITECTURAL BLUEPRINT HERO */}
      <section
        style={{
          position: 'relative',
          padding: '44px 24px 64px 24px',
          overflow: 'hidden',
          borderBottom: '1px solid var(--vy-border-subtle)',
        }}
      >
        <div
          className="vy-vercel-grid-frame vy-vercel-crosshair vy-vercel-blueprint vy-stagger-1"
          style={{
            maxWidth: '1160px',
            margin: '0 auto',
            overflow: 'hidden',
          }}
        >
          {/* Centered High-Contrast Hero Header */}
          <div
            style={{
              padding: '64px 28px 44px 28px',
              textAlign: 'center',
              background: 'radial-gradient(ellipse 80% 70% at 50% 0%, var(--vy-bg-canvas) 45%, transparent 100%)',
              borderBottom: '1px solid var(--vy-border-subtle)',
            }}
          >
            <div style={{ display: 'inline-flex', marginBottom: '20px' }}>
              <button
                type="button"
                onClick={() => handleNav('/sanjaya')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '5px 14px',
                  borderRadius: '9999px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-strong)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'border-color 180ms ease, color 180ms ease',
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--vy-accent-primary)' }} />
                <span>Sanjaya Voice Co-Founder + 6 AI Specialists</span>
                <ChevronRight size={13} />
              </button>
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display, var(--font-sans))',
                fontSize: 'clamp(2.45rem, 5.4vw, 4.3rem)',
                fontWeight: '800',
                lineHeight: 1.05,
                letterSpacing: '-0.048em',
                color: 'var(--vy-text-primary)',
                maxWidth: '880px',
                margin: '0 auto 20px auto',
              }}
            >
              Build and deploy an{' '}
              <span
                className="vy-editorial-serif"
                style={{
                  color: 'var(--vy-accent-primary)',
                  fontWeight: 400,
                  fontSize: '1.08em',
                }}
              >
                autonomous
              </span>{' '}
              revenue engine.
            </h1>

            <p
              style={{
                fontSize: 'clamp(1rem, 1.35vw, 1.18rem)',
                lineHeight: 1.6,
                color: 'var(--vy-text-secondary)',
                maxWidth: '640px',
                margin: '0 auto 30px auto',
                letterSpacing: '-0.01em',
              }}
            >
              VYUHOX gives your company the intelligence and multi-agent infrastructure to crawl your business, discover verified buyers, and close pipeline across 7 channels.
            </p>

            {/* Primary Dual Vercel Pill CTAs */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '30px' }}>
              <button
                type="button"
                className="vy-vercel-pill-primary"
                onClick={() => handleAuth('signup')}
              >
                <Zap size={14} />
                <span>Start Deploying</span>
              </button>
              <button
                type="button"
                className="vy-vercel-pill-secondary"
                onClick={() => handleNav('/platform')}
              >
                <span>Explore Architecture</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Monospace Live 30-Second AI Growth Diagnosis Console */}
            <div
              style={{
                maxWidth: '620px',
                margin: '0 auto',
                background: 'var(--vy-bg-surface)',
                border: '1px solid var(--vy-border-strong)',
                borderRadius: '12px',
                padding: '6px 8px',
                boxShadow: 'var(--vy-shadow-md)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  color: 'var(--vy-accent-primary)',
                  paddingLeft: '10px',
                  fontWeight: 600,
                }}
              >
                $ diagnose
              </span>
              <input
                type="text"
                placeholder="yourcompany.com — get a free 30s AI Growth Diagnosis"
                value={diagUrl}
                onChange={(e) => {
                  setDiagUrl(e.target.value);
                  if (diagError) setDiagError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRunDiagnosis();
                }}
                style={{
                  flex: 1,
                  minWidth: '200px',
                  background: 'transparent !important',
                  border: 'none !important',
                  boxShadow: 'none !important',
                  outline: 'none',
                  color: 'var(--vy-text-primary)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.82rem',
                  padding: '8px 6px',
                }}
              />
              <button
                type="button"
                onClick={handleRunDiagnosis}
                disabled={diagLoading || !diagUrl.trim()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  background: 'var(--vy-accent-primary)',
                  border: 'none',
                  color: 'var(--vy-on-accent)',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  cursor: diagLoading || !diagUrl.trim() ? 'not-allowed' : 'pointer',
                  opacity: diagLoading || !diagUrl.trim() ? 0.55 : 1,
                  whiteSpace: 'nowrap',
                  transition: 'opacity 160ms ease, transform 160ms ease',
                }}
              >
                <Sparkles size={13} />
                <span>{diagLoading ? 'Scanning...' : 'Run Audit'}</span>
              </button>
            </div>
          </div>

          {/* Embedded Split Interactive Telemetry Stage (Prism Glow + 3D Formation) */}
          <div
            className="vy-vercel-prism vy-stagger-2"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))',
              background: 'var(--vy-bg-canvas)',
            }}
          >
            <div style={{ padding: '24px 28px', borderRight: '1px solid var(--vy-border-subtle)', position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--vy-text-secondary)', letterSpacing: '0.04em' }}>
                  01 // LIVE EXECUTION TOPOLOGY
                </span>
                <Badge variant="emerald" size="sm" dot pulsing>
                  Zero-Key Architecture
                </Badge>
              </div>
              <VyuhaFormation3D height="250px" ringCount={4} interactive />
            </div>

            <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--vy-accent-primary)', marginBottom: '10px', fontWeight: 600 }}>
                  02 // FULL-CYCLE PIPELINE DEPLOYMENT
                </div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 700, letterSpacing: '-0.025em', color: 'var(--vy-text-primary)', margin: '0 0 10px 0' }}>
                  From raw URL to active revenue pipeline in 60 seconds.
                </h2>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.6, color: 'var(--vy-text-secondary)', margin: '0 0 18px 0' }}>
                  Crawl up to 10 high-signal pages, lock your regional currency &amp; visual brand kit, verify corporate buyer MX records, and deploy omnichannel follow-ups atomically.
                </p>
              </div>

              {/* Vercel 4-Cell 1px Hairline Bento Metrics */}
              <div className="vy-vercel-bento" style={{ gridTemplateColumns: 'repeat(2, 1fr)', borderRadius: '10px', overflow: 'hidden' }}>
                {[
                  { k: 'AI Workforce', v: 'Sanjaya + 6 Agents' },
                  { k: 'Maya Voice SLA', v: '< 800ms Duplex' },
                  { k: 'Tenant Isolation', v: 'Strict 1:1 Lock' },
                  { k: 'Regional Billing', v: isINR ? 'INR ₹ + GST' : 'USD $ (Stripe)' },
                ].map((item) => (
                  <div key={item.k} className="vy-vercel-bento-cell" style={{ padding: '12px 14px' }}>
                    <div style={{ fontSize: '0.67rem', fontFamily: 'var(--font-mono)', color: 'var(--vy-text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {item.k}
                    </div>
                    <div className="tabular-nums" style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--vy-text-primary)', marginTop: '3px' }}>
                      {item.v}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ maxWidth: '1160px', margin: '18px auto 0 auto' }}>

          {diagError && (
            <div
              style={{
                maxWidth: '720px',
                margin: '-12px auto 20px auto',
                background: 'rgba(229, 72, 77, 0.12)',
                border: '1px solid rgba(229, 72, 77, 0.3)',
                borderRadius: '8px',
                padding: '10px 14px',
                color: '#E5484D',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                textAlign: 'left',
              }}
            >
              <AlertCircle size={16} />
              {diagError}
            </div>
          )}

          {/* Live Executive Preview Card */}
          {diagnosisResult && (
            <div
              style={{
                maxWidth: '780px',
                margin: '0 auto 40px auto',
                background: 'var(--vy-bg-surface)',
                border: '1px solid var(--vy-border-accent)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'left',
                boxShadow: '0 16px 48px rgba(0, 0, 0, 0.6)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {diagnosisResult.logoUrl ? (
                    <img
                      src={diagnosisResult.logoUrl}
                      alt={diagnosisResult.businessName || 'Business Logo'}
                      style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'contain', background: 'var(--vy-bg-elevated)' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: 'var(--vy-accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vy-accent-primary)', fontWeight: '800' }}>
                      {diagnosisResult.businessName ? diagnosisResult.businessName.charAt(0) : 'B'}
                    </div>
                  )}
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      {diagnosisResult.businessName || 'Live Business Scan'}
                    </h3>
                    <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>{diagnosisResult.domain}</div>
                  </div>
                </div>

                {/* Extracted Color Swatches */}
                {Array.isArray(diagnosisResult.extractedColors) && diagnosisResult.extractedColors.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Brand Palette:</span>
                    {diagnosisResult.extractedColors.slice(0, 4).map((c, i) => (
                      <div
                        key={i}
                        title={c}
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '4px',
                          background: c,
                          border: '1px solid var(--vy-border-strong)',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Positioning */}
              {diagnosisResult.positioning && (
                <div style={{ background: 'var(--vy-bg-input)', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px', fontSize: '0.82rem', color: 'var(--vy-text-secondary)' }}>
                  <strong style={{ color: 'var(--vy-accent-primary)' }}>Positioning: </strong>
                  {diagnosisResult.positioning}
                </div>
              )}

              {/* 3 Genuine Blind Spots */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertCircle size={14} color="#E5484D" />
                  3 Detected Revenue &amp; AEO Blind Spots:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(diagnosisResult.blindSpots || []).map((spot, i) => (
                    <div
                      key={i}
                      style={{
                        background: 'var(--vy-bg-input)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: '800',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: spot.severity === 'HIGH' ? 'rgba(229, 72, 77, 0.15)' : 'var(--vy-accent-soft)',
                          color: spot.severity === 'HIGH' ? '#E5484D' : 'var(--vy-accent-primary)',
                          flexShrink: 0,
                          marginTop: '2px',
                        }}
                      >
                        {spot.type || 'GAP'}
                      </span>
                      <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)', lineHeight: 1.4 }}>
                        <strong>{spot.title}: </strong> {spot.description}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Outreach Angle */}
              {diagnosisResult.liveOutreachAngle && (
                <div style={{ background: 'rgba(34, 197, 139, 0.08)', border: '1px solid rgba(34, 197, 139, 0.25)', borderRadius: '10px', padding: '12px 14px', marginBottom: '18px' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: '800', color: '#22C58B', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={12} />
                    AI Outreach &amp; Ad Hook Dispatched:
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontStyle: 'italic' }}>
                    "{diagnosisResult.liveOutreachAngle}"
                  </div>
                </div>
              )}

              {/* Unlock Strategy CTA */}
              <div style={{ textAlign: 'center' }}>
                <Button
                  variant="primary"
                  size="md"
                  iconRight={ArrowRight}
                  onClick={handleUnlockStrategy}
                  style={{
                    background: 'var(--vy-cta-gradient)',
                    color: 'var(--vy-on-accent)',
                    fontWeight: '800',
                    width: '100%',
                    justifyContent: 'center',
                  }}
                >
                  Unlock Full 6-Agent Workspace &amp; Strategy &rarr;
                </Button>
              </div>
            </div>
          )}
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

        {/* Vercel Underline Tab Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '4px',
            justifyContent: 'center',
            marginBottom: '28px',
            borderBottom: '1px solid var(--vy-border-subtle)',
            paddingBottom: '0',
          }}
        >
          {showcaseTabs.map((tab) => {
            const active = tab.id === activeShowcaseTab;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveShowcaseTab(tab.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  borderBottom: active ? '2px solid var(--vy-text-primary)' : '2px solid transparent',
                  color: active ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
                  padding: '12px 18px',
                  fontSize: '0.875rem',
                  fontWeight: active ? '600' : '500',
                  cursor: 'pointer',
                  transition: 'color 160ms ease, border-color 180ms cubic-bezier(0.22, 1, 0.36, 1)',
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
                      background: 'var(--vy-accent-primary)',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Showcase Monitor Screen */}
        <SurfaceCard variant="elevated" padding="28px" glow>
          <div key={currentTab.id} className="vy-view-enter">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: '16px',
              borderBottom: '1px solid var(--vy-border-subtle)',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#EF4444' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#F59E0B' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10B981' }} />
              </div>
              <span style={{ fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: 'var(--vy-accent-hi)' }}>
                agent_runtime://{currentTab.id}.vyuhox.internal
              </span>
            </div>

            <Badge variant="emerald" size="sm" dot pulsing>
              {currentTab.badge}
            </Badge>
          </div>

          <p style={{ fontSize: '0.95rem', color: 'var(--vy-text-secondary)', marginBottom: '20px' }}>
            {currentTab.desc}
          </p>

          {/* Terminal / Conversation Window */}
          <div
            style={{
              background: 'var(--vy-bg-canvas)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '8px',
              padding: '20px',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.875rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ color: 'var(--vy-text-tertiary)', fontSize: '0.75rem' }}>
              // [Runtime Context: {currentTab.snippet.language}]
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <span style={{ color: '#F59E0B', fontWeight: '700' }}>USER:</span>
              <span style={{ color: 'var(--vy-text-primary)' }}>{currentTab.snippet.prompt}</span>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <span style={{ color: 'var(--vy-accent-hi)', fontWeight: '700' }}>{currentTab.snippet.speaker}:</span>
              <span style={{ color: 'var(--vy-text-primary)', lineHeight: 1.5 }}>{currentTab.snippet.response}</span>
            </div>

            <div
              style={{
                marginTop: '6px',
                paddingTop: '10px',
                borderTop: '1px dashed var(--vy-border-subtle)',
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
              color: 'var(--vy-accent-hi)',
              title: 'Waterfall Lead Scraper',
              desc: 'Enrich verified executive contacts across Google Maps, LinkedIn & directories with phone/email verification.',
              anchor: 'scraper',
            },
            {
              icon: Cpu,
              color: 'var(--vy-accent-hi)',
              title: 'AI-Native Autonomous CRM',
              desc: 'Autonomous pipeline tracking, intent sentiment scoring, and zero-data-entry stage advancement.',
              anchor: 'crm',
            },
            {
              icon: Share2,
              color: 'var(--vy-accent-hi)',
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
              color: 'var(--vy-accent-primary)',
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

                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: '0 0 10px 0' }}>
                  {pillar.title}
                </h3>

                <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                  {pillar.desc}
                </p>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8125rem',
                    fontWeight: '600',
                    color: 'var(--vy-accent-hi)',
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
          background: 'var(--surface-base)',
          borderTop: '1px solid var(--vy-border-subtle)',
          borderBottom: '1px solid var(--vy-border-subtle)',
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
                  <tr style={{ background: 'var(--vy-bg-subtle)', borderBottom: '1px solid var(--vy-border-subtle)' }}>
                    <th style={{ padding: '16px 20px', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Capability</th>
                    <th style={{ padding: '16px 20px', color: '#EF4444', fontWeight: '600' }}>Fragmented Stack</th>
                    <th style={{ padding: '16px 20px', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Typical Cost</th>
                    <th style={{ padding: '16px 20px', color: 'var(--vy-accent-hi)', fontWeight: '700' }}>VYUHOX Autonomous</th>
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
                        borderBottom: '1px solid var(--vy-bg-subtle)',
                        background: idx % 2 === 0 ? 'transparent' : 'var(--vy-bg-subtle)',
                      }}
                    >
                      <td style={{ padding: '16px 20px', fontWeight: '600', color: 'var(--vy-text-primary)' }}>{row.cap}</td>
                      <td style={{ padding: '16px 20px', color: '#EF4444' }}>{row.oldTool}</td>
                      <td style={{ padding: '16px 20px', color: 'var(--vy-text-secondary)' }}>{row.cost}</td>
                      <td style={{ padding: '16px 20px', color: '#34D399', fontWeight: '600' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <CheckCircle2 size={16} color="#10B981" />
                          <span>{row.vyuhox}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                  <tr style={{ background: 'var(--vy-accent-soft)' }}>
                    <td style={{ padding: '18px 20px', fontWeight: '800', color: 'var(--vy-text-primary)' }}>Total Monthly Outlay</td>
                    <td style={{ padding: '18px 20px', color: '#EF4444', fontWeight: '700' }}>6 Disconnected Dashboards</td>
                    <td style={{ padding: '18px 20px', color: '#EF4444', fontWeight: '800' }}>$1,196 - $2,597/mo</td>
                    <td style={{ padding: '18px 20px', color: 'var(--vy-accent-primary)', fontWeight: '800' }}>
                      {starterPriceDisplay ? `From ${starterPriceDisplay}/mo Unified` : 'Live Regional Price Book'}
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
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '24px' }}>
              Your Target GTM Velocity
            </h3>

            {/* Slider 1: Leads */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)' }}>Monthly Verified Leads:</span>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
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
                style={{ width: '100%', accentColor: 'var(--vy-accent-primary)', cursor: 'pointer' }}
              />
            </div>

            {/* Slider 2: Voice Hours */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)' }}>Outbound / Inbound Voice Hours:</span>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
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
                style={{ width: '100%', accentColor: 'var(--vy-accent-primary)', cursor: 'pointer' }}
              />
            </div>

            {/* Slider 3: Ad Spend */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)' }}>Managed Monthly Ad Budget:</span>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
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
                style={{ width: '100%', accentColor: 'var(--vy-accent-primary)', cursor: 'pointer' }}
              />
            </div>
          </SurfaceCard>

          {/* Results Summary Card */}
          <SurfaceCard variant="highlight" padding="32px">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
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
              <span style={{ fontSize: '1rem', fontWeight: '500', color: 'var(--vy-text-secondary)' }}> / month</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--vy-border-subtle)', paddingTop: '16px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span style={{ color: 'var(--vy-text-secondary)' }}>Traditional Agency / Headcount:</span>
                <span style={{ color: '#EF4444', fontWeight: '600' }}>{formatMoney(humanTeamCostUSD)}/mo</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span style={{ color: 'var(--vy-text-secondary)' }}>VYUHOX Autonomous Compute:</span>
                <span style={{ color: 'var(--vy-accent-hi)', fontWeight: '700' }}>{formatMoney(vyuhoxCostUSD)}/mo</span>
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
                <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)' }}>
                  Zero Hallucinations • Zero Uncapped Spends
                </span>
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: '0 0 8px 0' }}>
                Five-Level Autonomy Governance & Emergency Kill Switch
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', maxWidth: '680px', margin: 0 }}>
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

      {/* 7. VERCEL ARCHITECTURAL CLOSING SPLIT CONVERSION GRID */}
      <section style={{ padding: '48px 24px 88px 24px', borderTop: '1px solid var(--vy-border-subtle)' }}>
        <div
          className="vy-vercel-grid-frame vy-vercel-crosshair vy-vercel-bento"
          style={{
            maxWidth: '1160px',
            margin: '0 auto',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
          }}
        >
          <div className="vy-vercel-bento-cell" style={{ padding: '44px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--vy-accent-primary)', marginBottom: '12px', letterSpacing: '0.06em' }}>
                READY TO DEPLOY
              </div>
              <h2
                style={{
                  fontFamily: 'var(--font-display, var(--font-sans))',
                  fontSize: 'clamp(1.75rem, 3vw, 2.35rem)',
                  fontWeight: '700',
                  color: 'var(--vy-text-primary)',
                  margin: '0 0 12px 0',
                  letterSpacing: '-0.035em',
                  lineHeight: 1.15,
                }}
              >
                Start building with an autonomous revenue team today.
              </h2>
              <p style={{ fontSize: '0.94rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 28px 0' }}>
                Deploy in under 60 seconds with Zero-Key AI inheritance and strict 1:1 workspace tenant isolation.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button type="button" className="vy-vercel-pill-primary" onClick={() => handleAuth('signup')}>
                <span>Launch Workspace</span>
                <ArrowRight size={14} />
              </button>
              <button type="button" className="vy-vercel-pill-secondary" onClick={() => handleNav('/pricing')}>
                <span>View Pricing</span>
              </button>
            </div>
          </div>

          <div className="vy-vercel-bento-cell" style={{ padding: '44px 36px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginBottom: '12px', letterSpacing: '0.06em' }}>
                ENTERPRISE ARCHITECTURE
              </div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--vy-text-primary)', margin: '0 0 10px 0' }}>
                Multi-Region Governance &amp; Dedicated Sales Onboarding
              </h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 24px 0' }}>
                Operate seamlessly under India (INR ₹ + GST / Razorpay + DPDP + TRAI DLT) or Global (USD $ / Stripe) regulatory guardrails.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button type="button" className="vy-vercel-pill-secondary" onClick={() => handleNav('/contact')}>
                <span>Talk to Sales</span>
              </button>
              <button type="button" className="vy-vercel-pill-secondary" onClick={() => handleNav('/security')}>
                <span>Security &amp; Trust Center</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
