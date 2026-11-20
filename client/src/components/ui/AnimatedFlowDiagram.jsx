import React, { useState } from 'react';
import { renderSafeIcon } from './renderSafeIcon';
import { Sparkles, Layers, ShieldCheck, Zap, Video, CheckCircle2 } from 'lucide-react';

/**
 * AnimatedFlowDiagram
 * Crisp animated SVG node-and-beam workflow diagram with traveling light pulses.
 * Used for both public showcase and live workspace orchestration pipeline.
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
      color: '#6366F1',
    },
    {
      id: 'director',
      title: 'AI Art & Media Director',
      role: 'Creative Engine',
      desc: 'Precision camera, lighting, safe-zones & multi-scene script',
      icon: Layers,
      color: '#8B5CF6',
    },
    {
      id: 'synthesis',
      title: 'Multi-Engine Synthesis',
      role: 'Media Gateway',
      desc: 'Direct routes across Gemini, Runway, ElevenLabs & Canva',
      icon: Video,
      color: '#22D3EE',
    },
    {
      id: 'governance',
      title: 'CFO Governance & Audit',
      role: 'Marcus & Alexander',
      desc: 'Zero-silent fallbacks & client approval gate before spend',
      icon: ShieldCheck,
      color: '#10B981',
    },
    {
      id: 'activation',
      title: 'Omnichannel Growth',
      role: 'Multi-Channel Agents',
      desc: 'Live execution across Social, Paid Ads, SEO, and Outreach',
      icon: Zap,
      color: '#F59E0B',
    },
  ];

  const currentSteps = steps || defaultSteps;
  const activeIdx = selectedStep !== null ? selectedStep : activeStep;

  return (
    <div className={`w-full relative py-4 px-2 ${className}`}>
      {/* Horizontal Desktop Flow */}
      <div className="hidden md:flex items-center justify-between relative">
        {/* Animated Connecting Beam Background */}
        <div className="absolute top-1/2 left-8 right-8 -translate-y-1/2 h-[2px] bg-white/[0.06] -z-0">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 relative overflow-hidden transition-all duration-500"
            style={{ width: `${Math.min(100, ((activeIdx + 1) / currentSteps.length) * 100)}%` }}
          >
            <div className="absolute inset-0 bg-white/40 animate-[vy-shimmer_1.5s_infinite]" />
          </div>
        </div>

        {/* Nodes */}
        {currentSteps.map((step, idx) => {
          const isPassed = idx < activeIdx;
          const isCurrent = idx === activeIdx;

          return (
            <div
              key={step.id || idx}
              onClick={() => interactive && setSelectedStep(idx)}
              className={`relative z-10 flex flex-col items-center cursor-pointer transition-all duration-200 group ${
                isCurrent ? 'scale-105' : 'opacity-85 hover:opacity-100'
              }`}
            >
              {/* Outer Glow Halo */}
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-all duration-300 shadow-md ${
                  isCurrent
                    ? 'border-indigo-400 bg-indigo-950/80 shadow-[0_0_20px_rgba(99,102,241,0.35)]'
                    : isPassed
                    ? 'border-emerald-500/40 bg-[#0B101B]'
                    : 'border-white/10 bg-[#0B101B]'
                }`}
                style={{
                  boxShadow: isCurrent ? `0 0 24px ${step.color}40` : undefined,
                }}
              >
                {renderSafeIcon(isPassed ? CheckCircle2 : step.icon, {
                  className: `w-5 h-5 ${
                    isCurrent
                      ? 'text-white'
                      : isPassed
                      ? 'text-emerald-400'
                      : 'text-slate-400 group-hover:text-slate-200'
                  }`,
                })}
              </div>

              {/* Node Title & Role */}
              <div className="mt-2.5 text-center max-w-[120px]">
                <p className="text-[11px] font-semibold tracking-tight text-slate-200 truncate">
                  {step.title}
                </p>
                <p className="text-[9px] font-mono uppercase tracking-wider text-slate-400 mt-0.5">
                  {step.role}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile Stacked Flow */}
      <div className="flex md:hidden flex-col gap-3">
        {currentSteps.map((step, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <div
              key={step.id || idx}
              onClick={() => interactive && setSelectedStep(idx)}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${
                isCurrent
                  ? 'border-indigo-500/50 bg-indigo-950/30 shadow-sm'
                  : 'border-white/08 bg-[#0B101B]'
              }`}
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-white/10"
                style={{ backgroundColor: `${step.color}18` }}
              >
                {renderSafeIcon(step.icon, { className: 'w-4 h-4', style: { color: step.color } })}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-200">{step.title}</p>
                  <span className="text-[9px] font-mono text-slate-400 uppercase">{step.role}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{step.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Step Context Card */}
      {currentSteps[activeIdx] && (
        <div className="mt-4 p-3 rounded-xl bg-white/[0.02] border border-white/[0.08] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: currentSteps[activeIdx].color }} />
            <span className="font-semibold text-slate-200">{currentSteps[activeIdx].title}:</span>
            <span className="text-slate-400 hidden sm:inline">{currentSteps[activeIdx].desc}</span>
          </div>
          <span className="text-[10px] font-mono text-indigo-400 tracking-wider uppercase shrink-0">
            Step {activeIdx + 1} of {currentSteps.length}
          </span>
        </div>
      )}
    </div>
  );
};

export default AnimatedFlowDiagram;
