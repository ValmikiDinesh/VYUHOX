import React, { useState } from 'react';
import { renderSafeIcon } from './renderSafeIcon';
import { Sparkles, Layers, ShieldCheck, Zap, Video } from 'lucide-react';

/**
 * AnimatedFlowDiagram
 * Clean horizontal responsive workflow stage grid inside a machined Sovereign Carbon frame.
 * 100% explicit styles, zero uncompiled Tailwind classes, Option A Burnished Gold styling.
 */
export const AnimatedFlowDiagram = ({
  activeStep = 2,
  steps = null,
  interactive = true,
  className = '',
}) => {
  const [selectedStep, setSelectedStep] = useState(null);

  const defaultSteps = [
    {
      id: 'brief',
      title: 'Founder Directive',
      role: 'Sanjaya 360°',
      desc: 'Voice or text brief grounded in Brand Voice & Living Dossier',
      icon: Sparkles,
    },
    {
      id: 'director',
      title: 'Art & Media Director',
      role: 'Creative Engine',
      desc: 'Camera, lighting, safe-zones & multi-scene script synthesis',
      icon: Layers,
    },
    {
      id: 'synthesis',
      title: 'Multi-Engine Synthesis',
      role: 'Media Gateway',
      desc: 'Direct routes across Gemini, Runway, ElevenLabs & Canva',
      icon: Video,
    },
    {
      id: 'governance',
      title: 'CFO Governance & Audit',
      role: 'Institutional Guard',
      desc: 'Zero-silent fallbacks & client approval gate before spend',
      icon: ShieldCheck,
    },
    {
      id: 'activation',
      title: 'Autonomous Revenue',
      role: 'Playbook Engine',
      desc: 'Speed-to-Lead, Quotes, Missed Call & Review Authority',
      icon: Zap,
    },
  ];

  const currentSteps = steps || defaultSteps;
  const activeIdx = selectedStep !== null ? selectedStep : activeStep;

  return (
    <div
      className={className}
      style={{
        width: '100%',
        padding: '20px',
        borderRadius: '16px',
        background: 'var(--vy-bg-surface, #111114)',
        border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Top Animated Progress Beam */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '2px',
          background: 'rgba(244, 241, 234, 0.08)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, ((activeIdx + 1) / currentSteps.length) * 100)}%`,
            background: 'linear-gradient(90deg, #ECC986, #DAAE62)',
            transition: 'width 300ms cubic-bezier(0.16, 1, 0.3, 1)',
            boxShadow: '0 0 10px rgba(218, 174, 98, 0.5)',
          }}
        />
      </div>

      {/* Responsive Card Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '14px',
        }}
      >
        {currentSteps.map((step, idx) => {
          const isCurrent = idx === activeIdx;
          const isPassed = idx < activeIdx;

          return (
            <div
              key={step.id || idx}
              onClick={() => interactive && setSelectedStep(idx)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '16px',
                borderRadius: '12px',
                background: isCurrent
                  ? 'rgba(218, 174, 98, 0.08)'
                  : 'var(--vy-bg-elevated, #18181D)',
                border: isCurrent
                  ? '1px solid var(--vy-border-accent, rgba(218, 174, 98, 0.42))'
                  : '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.07))',
                boxShadow: isCurrent
                  ? '0 0 20px rgba(218, 174, 98, 0.18)'
                  : 'none',
                cursor: interactive ? 'pointer' : 'default',
                transition: 'all 200ms ease',
              }}
            >
              {/* Header with Stage Number and Single Icon Badge */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono, monospace)',
                    color: isCurrent
                      ? '#ECC986'
                      : isPassed
                      ? '#22C58B'
                      : 'var(--vy-text-tertiary, #6E6B64)',
                    fontWeight: 600,
                  }}
                >
                  PHASE 0{idx + 1}
                </span>

                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isCurrent
                      ? 'rgba(218, 174, 98, 0.18)'
                      : 'rgba(244, 241, 234, 0.05)',
                    border: isCurrent
                      ? '1px solid rgba(218, 174, 98, 0.35)'
                      : '1px solid rgba(244, 241, 234, 0.08)',
                  }}
                >
                  {step.icon &&
                    renderSafeIcon(step.icon, {
                      size: 16,
                      color: isCurrent ? '#ECC986' : '#A1A1AA',
                    })}
                </div>
              </div>

              {/* Title & Role */}
              <h4
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: isCurrent
                    ? '#F4F1EA'
                    : 'var(--vy-text-secondary, #A1A1AA)',
                  margin: '0 0 4px 0',
                }}
              >
                {step.title}
              </h4>
              <span
                style={{
                  fontSize: '11px',
                  color: isCurrent
                    ? '#ECC986'
                    : 'var(--vy-text-tertiary, #6E6B64)',
                  marginBottom: '8px',
                }}
              >
                {step.role}
              </span>

              {/* Description */}
              <p
                style={{
                  fontSize: '12px',
                  lineHeight: '1.45',
                  color: 'var(--vy-text-secondary, #9E9B93)',
                  margin: 0,
                }}
              >
                {step.desc}
              </p>
            </div>
          );
        })}
      </div>

      {/* Single Bottom Status Bar */}
      <div
        style={{
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid rgba(244, 241, 234, 0.07)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: 'var(--vy-text-secondary, #A1A1AA)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#22C58B',
              boxShadow: '0 0 8px rgba(34, 197, 139, 0.6)',
            }}
          />
          <span>Stage {activeIdx + 1} of {currentSteps.length}: <strong style={{ color: '#F4F1EA' }}>{currentSteps[activeIdx]?.title}</strong></span>
        </div>
        <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '11px', color: '#ECC986' }}>
          AUTONOMOUS EXECUTION
        </span>
      </div>
    </div>
  );
};

export default AnimatedFlowDiagram;
