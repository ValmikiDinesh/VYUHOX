import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Mic,
  Volume2,
  Sliders,
  Users,
  Award,
  Zap,
  Lock,
  Globe,
  Headphones,
  AlertTriangle,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';
import { DivyaDrishtiCore3D, SpotlightCard } from '../../components/visuals';

export default function SanjayaWorkforcePage({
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

  // Interactive Voice Language Demo State
  const [activeVoiceDemo, setActiveVoiceDemo] = useState('telugu');
  const [playingAudio, setPlayingAudio] = useState(false);

  // 5-Level Autonomy Slider State
  const [autonomyLevel, setAutonomyLevel] = useState(3);

  const voiceDemos = {
    telugu: {
      lang: 'Telugu (తెలుగు) / Tinglish',
      prompt: 'ఈరోజు high-intent outbound leads pipeline status enti?',
      replyScript: 'నమస్కారం కమాండర్! ఈరోజు 142 కొత్త leads enrich అయ్యాయి. Sarah Chen 85 personalized emails dispatch చేసింది, Maya Vance కి 3 inbound calls schedule అయ్యాయి.',
      replyLatin: 'Namaskaram! Ee roju 142 kotha leads enrich ayyayi. Sarah Chen 85 personalized emails dispatch chesindi, Maya Vance ki 3 inbound calls schedule ayyayi.',
      actions: 'Dispatched outbound email batch • Maya calendar locked',
    },
    hindi: {
      lang: 'Hindi (हिन्दी) / Hinglish',
      prompt: 'Is hafte hamari paid ads ka ROAS kaisa perform kar raha hai?',
      replyScript: 'नमस्ते कमांडर! हमारा Google Search campaign 3.8x ROAS deliver kar raha hai. Sophia ne underperforming Meta ad sets se budget high-converting keywords me shift kar diya hai.',
      replyLatin: 'Namaste Commander! Hamara Google Search campaign 3.8x ROAS deliver kar raha hai. Sophia ne underperforming Meta ad sets se budget high-converting keywords me shift kar diya hai.',
      actions: 'Shifted $140 daily spend • Guardrails intact',
    },
    english: {
      lang: 'English (Executive Global)',
      prompt: 'Give me our top 3 enterprise bottleneck risks for this quarter.',
      replyScript: 'Commander, Marcus Cole reports CAC is stable at $84, but Sarah SDR notes delivery drop-off on legacy Outlook domains. I recommend enabling automated SPF/DKIM rotation immediately.',
      replyLatin: null,
      actions: 'DNS audit triggered • Executive report sent to inbox',
    },
  };

  const activeDemo = voiceDemos[activeVoiceDemo] || voiceDemos.telugu;

  const autonomyLevels = [
    {
      level: 1,
      badge: 'Level 1: Observe & Suggest',
      color: '#94A3B8',
      desc: 'Agents analyze data and produce intelligence briefings, but take ZERO autonomous actions without explicit user clicks.',
      humanRole: '100% Manual Execution with AI Advice',
    },
    {
      level: 2,
      badge: 'Level 2: Co-Pilot Assistance',
      color: '#38BDF8',
      desc: 'Agents draft emails, generate ad creative, and propose budget shifts. Requires 1-click human approval before dispatch.',
      humanRole: 'Human in the Loop for Every Output',
    },
    {
      level: 3,
      badge: 'Level 3: Conditional Autonomy (Recommended)',
      color: '#818CF8',
      desc: 'Agents execute routine tasks within pre-set spend and volume caps (e.g. up to $100/day ad spend, 500 leads/day). Outliers escalate to human.',
      humanRole: 'Supervisory Exception Handling',
    },
    {
      level: 4,
      badge: 'Level 4: High Autonomy',
      color: '#10B981',
      desc: 'Agents execute end-to-end multi-channel campaigns, rebalance budgets, and close deals. Humans review weekly executive summaries.',
      humanRole: 'Strategic Governance & Target Setting',
    },
    {
      level: 5,
      badge: 'Level 5: Full Autonomy (Self-Driving Enterprise)',
      color: '#A855F7',
      desc: 'Self-driving revenue company. All 8 executives coordinate cross-functional GTM with cryptographic double-entry ledger protection and kill switch.',
      humanRole: 'Shareholder / Founder Vision Directives',
    },
  ];

  const currentLevel = autonomyLevels[autonomyLevel - 1] || autonomyLevels[2];

  const cSuiteRoster = [
    {
      name: 'Sanjaya (सञ्जय)',
      role: 'Omniscient AI Co-Founder',
      dept: 'Battlefield Strategy & Executive Voice',
      duty: 'Synthesizes real-time company telemetry, detects strategic blind spots, and speaks directly with the founder in natural multilingual voice.',
      color: '#818CF8',
    },
    {
      name: 'Alexander Vance',
      role: 'Autonomous Chief Executive Officer',
      dept: 'Corporate Governance & Alignment',
      duty: 'Aligns all 7 AI executives to company ARR milestones, resolves inter-agent resource conflicts, and sets cross-department goals.',
      color: '#38BDF8',
    },
    {
      name: 'Sophia Sterling',
      role: 'Chief Revenue Officer (CRO)',
      dept: 'Revenue & Pipeline Velocity',
      duty: 'Orchestrates the entire sales funnel from lead ingestion to high-value contract closure. Manages ad spend efficiency and CAC/LTV.',
      color: '#10B981',
    },
    {
      name: 'Ethan Vance',
      role: 'Chief Marketing Officer (CMO)',
      dept: 'Brand, Creative & Organic Growth',
      duty: 'Develops multi-channel narrative campaigns, directs Social Media Studio asset generation, and ensures brand consistency across networks.',
      color: '#C084FC',
    },
    {
      name: 'Sarah Chen',
      role: 'Autonomous SDR & Lead Researcher',
      dept: 'Outbound Discovery & Cadences',
      duty: 'Executes waterfall scraping, multi-point email/phone verification, personalized cold outbound copy, and deliverability monitoring.',
      color: '#F59E0B',
    },
    {
      name: 'Maya Vance',
      role: 'Conversational Voice Closer',
      dept: 'Sub-800ms Telephony & Qualification',
      duty: 'Handles inbound phone calls within 14 seconds, answers technical pricing/security questions, and locks qualified calendar appointments.',
      color: '#EC4899',
    },
    {
      name: 'Marcus Cole',
      role: 'Chief Financial Officer (CFO)',
      dept: 'Double-Entry Ledger & Unit Economics',
      duty: 'Monitors real-time compute wallet expenditures, enforces per-module budget caps, and prevents accidental overspending.',
      color: '#6366F1',
    },
    {
      name: 'Chloe Kim',
      role: 'Head of Customer Success',
      dept: 'Retention, Onboarding & Expansion',
      duty: 'Monitors client workspace usage, flags churn risks before they happen, and automates high-touch onboarding check-ins.',
      color: '#14B8A6',
    },
  ];

  return (
    <div>
      <SeoHead
        title="Sanjaya AI Co-Founder & The 8 Aligned Executives | VYUHOX"
        description="Meet Sanjaya (multilingual voice AI co-founder) and the 8 aligned AI executives running your autonomous company with L1-L5 autonomy governance."
        canonicalUrl="https://vyuhox.com/sanjaya"
      />

      {/* Hero Header */}
      <section
        style={{
          padding: '80px 24px 60px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, rgba(99, 102, 241, 0.2), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <Badge variant="indigo" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            MEET YOUR AI C-SUITE
          </Badge>

          <h1
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2.5rem, 5vw, 4rem)',
              fontWeight: '800',
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
              margin: '0 0 20px 0',
            }}
          >
            Sanjaya Co-Founder & the{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #818CF8 0%, #C084FC 50%, #38BDF8 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Aligned AI Workforce
            </span>
          </h1>

          <p style={{ fontSize: '1.125rem', color: '#94A3B8', lineHeight: 1.6, margin: '0 auto 36px auto', maxWidth: '740px' }}>
            Speak naturally to your AI Co-Founder in any language. Eight specialized AI executives work in continuous alignment under strict five-level autonomy guardrails.
          </p>

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Deploy Your Executive Roster
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/security')}>
              View Safety & Spend Caps
            </Button>
          </div>
        </div>
      </section>

      {/* 1. SANJAYA MULTILINGUAL VOICE SHOWCASE */}
      <section style={{ padding: '40px 24px 80px 24px', maxWidth: '1100px', margin: '0 auto' }}>
        <SurfaceCard variant="highlight" padding="36px" glow>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '28px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <DivyaDrishtiCore3D size={64} state={playingAudio ? 'listening' : 'idle'} />
              <div>
                <Badge variant="amber" size="sm" dot pulsing>
                  SANJAYA VOICE ENGINE 2.0
                </Badge>
                <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#FFFFFF', margin: '4px 0 0 0' }}>
                  True Multilingual Voice Auto-Detection
                </h2>
              </div>
            </div>

            {/* Language Selector Tabs */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { id: 'telugu', label: 'Telugu (తెలుగు)' },
                { id: 'hindi', label: 'Hindi (हिन्दी)' },
                { id: 'english', label: 'English (Global)' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => setActiveVoiceDemo(btn.id)}
                  style={{
                    background: activeVoiceDemo === btn.id ? '#4F46E5' : 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    color: '#FFFFFF',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    fontSize: '0.8125rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Simulated Voice Conversation Box */}
          <div
            style={{
              background: '#06080D',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '12px',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Mic size={16} color="#F59E0B" />
                <span style={{ fontSize: '0.8125rem', color: '#CBD5E1', fontWeight: '600' }}>
                  Spoken Input Detected &bull; {activeDemo.lang}
                </span>
              </div>
              <Badge variant="outline" size="sm">
                Latency: 280ms
              </Badge>
            </div>

            <div
              style={{
                padding: '14px 18px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                color: '#F8FAFC',
                fontSize: '1rem',
                fontStyle: 'italic',
              }}
            >
              &ldquo;{activeDemo.prompt}&rdquo;
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: '#6366F1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '4px',
                }}
              >
                <Volume2 size={16} color="#FFF" />
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: '#818CF8', fontWeight: '700', textTransform: 'uppercase' }}>
                  Sanjaya Spoken Response
                </div>
                <div style={{ fontSize: '1.05rem', color: '#F8FAFC', lineHeight: 1.5, marginTop: '4px' }}>
                  {activeDemo.replyScript}
                </div>
                {activeDemo.replyLatin && (
                  <div style={{ fontSize: '0.8125rem', color: '#94A3B8', marginTop: '6px', fontFamily: 'var(--font-mono)' }}>
                    [Latin TTS Fallback]: &ldquo;{activeDemo.replyLatin}&rdquo;
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                paddingTop: '12px',
                borderTop: '1px dashed rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: '#10B981',
                fontSize: '0.8125rem',
              }}
            >
              <CheckCircle2 size={14} />
              <span>{activeDemo.actions}</span>
            </div>
          </div>
        </SurfaceCard>
      </section>

      {/* 2. THE 8 ALIGNED C-SUITE EXECUTIVES ROSTER */}
      <section style={{ padding: '0 24px 80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <SectionHeader
          badge="Autonomous Organization Chart"
          title="Eight Specialized Executives."
          titleHighlight="One Unified Mission."
          description="Each digital executive possesses deep domain capabilities and operates on a shared real-time event bus."
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: '24px',
          }}
        >
          {cSuiteRoster.map((exec, idx) => (
            <SurfaceCard key={idx} variant="base" hover padding="24px">
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: `${exec.color}18`,
                  border: `1px solid ${exec.color}35`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '16px',
                }}
              >
                <Users size={20} color={exec.color} />
              </div>

              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: '#F8FAFC', margin: '0 0 4px 0' }}>
                {exec.name}
              </h3>

              <div style={{ fontSize: '0.8125rem', fontWeight: '600', color: exec.color, marginBottom: '4px' }}>
                {exec.role}
              </div>

              <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '14px' }}>
                {exec.dept}
              </div>

              <p style={{ fontSize: '0.8125rem', color: '#94A3B8', lineHeight: 1.6, margin: 0 }}>
                {exec.duty}
              </p>
            </SurfaceCard>
          ))}
        </div>
      </section>

      {/* 3. 5-LEVEL AUTONOMY GOVERNANCE SLIDER */}
      <section
        style={{
          padding: '80px 24px',
          background: 'var(--surface-base, #0D1119)',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ maxWidth: '960px', margin: '0 auto' }}>
          <SectionHeader
            badge="Risk & Spend Governance"
            title="Five Levels of"
            titleHighlight="Autonomous Governance"
            description="You determine how much authority your AI workforce holds. Adjust the slider to see how authority and human-in-the-loop safeguards scale."
          />

          <SurfaceCard variant="elevated" padding="36px">
            {/* Interactive Slider Input */}
            <div style={{ marginBottom: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '0.875rem', fontWeight: '700', color: '#CBD5E1' }}>
                  Select Governance Level:
                </span>
                <Badge variant="indigo" size="md">
                  {currentLevel.badge}
                </Badge>
              </div>

              <input
                type="range"
                min="1"
                max="5"
                step="1"
                value={autonomyLevel}
                onChange={(e) => setAutonomyLevel(Number(e.target.value))}
                style={{ width: '100%', accentColor: currentLevel.color, cursor: 'pointer', height: '8px' }}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '0.75rem', color: '#64748B' }}>
                <span>L1: Observe</span>
                <span>L2: Co-Pilot</span>
                <span>L3: Conditional (Default)</span>
                <span>L4: High Autonomy</span>
                <span>L5: Full Autonomy</span>
              </div>
            </div>

            {/* Selected Level Description Box */}
            <div
              style={{
                background: '#06080D',
                border: `1px solid ${currentLevel.color}40`,
                borderRadius: '10px',
                padding: '24px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <Sliders size={18} color={currentLevel.color} />
                <h4 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#FFFFFF', margin: 0 }}>
                  {currentLevel.badge}
                </h4>
              </div>

              <p style={{ fontSize: '0.95rem', color: '#CBD5E1', lineHeight: 1.6, margin: '0 0 16px 0' }}>
                {currentLevel.desc}
              </p>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '12px', fontSize: '0.8125rem' }}>
                <span style={{ color: '#94A3B8' }}>Human Governance Role:</span>
                <span style={{ color: currentLevel.color, fontWeight: '700' }}>{currentLevel.humanRole}</span>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </section>

      {/* Conversion Section */}
      <section style={{ padding: '80px 24px', textAlign: 'center' }}>
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', color: '#FFFFFF', marginBottom: '16px' }}>
            Empower your team with aligned AI executives.
          </h2>
          <p style={{ fontSize: '1rem', color: '#94A3B8', marginBottom: '32px' }}>
            Start with Level 2 Co-Pilot and elevate to Level 3 or 4 as your confidence grows.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => handleAuth('signup')}>
              Deploy Autonomous AI Company &rarr;
            </Button>
            <Button variant="secondary" size="lg" onClick={() => handleNav('/solutions')}>
              Explore Industry Solutions
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
