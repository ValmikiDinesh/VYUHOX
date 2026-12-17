import React, { useState } from 'react';
import { renderSafeIcon } from './renderSafeIcon';
import { Sparkles, Layers, ShieldCheck, Zap, Video } from 'lucide-react';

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
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-border-subtle)',
        boxShadow: 'var(--vy-shadow-sm)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '2px',
          background: 'var(--vy-border-subtle)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(100, ((activeIdx + 1) / currentSteps.length) * 100)}%`,
            background: 'var(--vy-gradient-brand)',
            transition: 'width 300ms cubic-bezier(0.16, 1, 0.3, 1)',
            boxShadow: '0 0 10px var(--vy-accent-glow)',
          }}
        />
      </div>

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
                background: isCurrent ? 'var(--vy-accent-soft)' : 'var(--vy-bg-elevated)',
                border: isCurrent ? '1px solid var(--vy-border-accent)' : '1px solid var(--vy-border-subtle)',
                boxShadow: isCurrent ? 'var(--vy-shadow-sm)' : 'none',
                cursor: interactive ? 'pointer' : 'default',
                transition: 'all 200ms ease',
              }}
            >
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
                      ? 'var(--vy-accent-primary)'
                      : isPassed
                      ? 'var(--vy-status-live)'
                      : 'var(--vy-text-tertiary)',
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
                    background: isCurrent ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                    border: isCurrent ? '1px solid var(--vy-border-accent)' : '1px solid var(--vy-border-subtle)',
                  }}
                >
                  {step.icon &&
                    renderSafeIcon(step.icon, {
                      size: 16,
                      color: isCurrent ? 'var(--vy-accent-primary)' : 'var(--vy-text-secondary)',
                    })}
                </div>
              </div>

              <h4
                style={{
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: isCurrent ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
                  margin: '0 0 4px 0',
                }}
              >
                {step.title}
              </h4>
              <span
                style={{
                  fontSize: '11px',
                  color: isCurrent ? 'var(--vy-accent-primary)' : 'var(--vy-text-tertiary)',
                  marginBottom: '8px',
                  fontWeight: 500,
                }}
              >
                {step.role}
              </span>

              <p
                style={{
                  fontSize: '12px',
                  lineHeight: '1.48',
                  color: 'var(--vy-text-secondary)',
                  margin: 0,
                }}
              >
                {step.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid var(--vy-border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '12px',
          color: 'var(--vy-text-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: 'var(--vy-status-live)',
              boxShadow: '0 0 8px rgba(34, 197, 139, 0.5)',
            }}
          />
          <span>
            Stage {activeIdx + 1} of {currentSteps.length}:{' '}
            <strong style={{ color: 'var(--vy-text-primary)' }}>{currentSteps[activeIdx]?.title}</strong>
          </span>
        </div>
        <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '11px', color: 'var(--vy-accent-primary)', fontWeight: 600 }}>
          AUTONOMOUS EXECUTION
        </span>
      </div>
    </div>
  );
};

export default AnimatedFlowDiagram;
