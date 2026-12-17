import React from 'react';
import {
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Globe,
  Users,
  MessageSquare,
  Zap,
  TrendingUp,
  Search,
} from 'lucide-react';
import { renderSafeIcon } from './ui/renderSafeIcon';

const STAGE_ICONS = {
  brain_strategy: Globe,
  waterfall_leads: Users,
  omnichannel_voice: MessageSquare,
  playbooks_quotes: Zap,
  creative_ads: TrendingUp,
  seo_aeo: Search,
};

/**
 * GtmLifecycleRail
 * Real-time 6-stage End-to-End GTM Workflow Rail powered by GET /api/workspaces/:id/pulse.
 * Zero fabricated numbers — every badge & nextBestAction resolves from live MongoDB state.
 */
export default function GtmLifecycleRail({ pulse, onNavigateTab, onOpenSanjaya }) {
  if (!pulse || !Array.isArray(pulse.stages) || pulse.stages.length === 0) {
    return null;
  }

  const { stages, readinessScore = 0, completedStages = 0, totalStages = 6, nextBestAction } = pulse;

  const handleTrigger = (targetTab) => {
    if (targetTab === 'sanjaya' && onOpenSanjaya) {
      onOpenSanjaya();
    } else if (onNavigateTab && targetTab) {
      onNavigateTab(targetTab);
    }
  };

  return (
    <section
      aria-label="End-to-End GTM Workflow Lifecycle"
      style={{
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-border-subtle)',
        borderRadius: '15px',
        padding: '20px 22px',
        marginBottom: '22px',
        boxShadow: 'var(--vy-shadow-sm)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Top Progress Hairline */}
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
            width: `${Math.max(6, Math.min(100, readinessScore))}%`,
            background: 'var(--vy-gradient-brand)',
            transition: 'width 400ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </div>

      {/* Header Row: Readiness Score + Next Best Action */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span
            className="tabular-nums"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 10px',
              borderRadius: '9999px',
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-border-accent)',
              color: 'var(--vy-accent-primary)',
              fontSize: '0.73rem',
              fontWeight: 700,
              fontFamily: 'var(--font-mono, monospace)',
            }}
          >
            <Sparkles size={12} />
            <span>GTM LIFECYCLE • {completedStages}/{totalStages} ACTIVE ({readinessScore}%)</span>
          </span>

          {nextBestAction && (
            <span style={{ fontSize: '0.82rem', color: 'var(--vy-text-secondary)' }}>
              <strong style={{ color: 'var(--vy-text-primary)' }}>Next Action:</strong> {nextBestAction.title}
            </span>
          )}
        </div>

        {nextBestAction && (
          <button
            type="button"
            onClick={() => handleTrigger(nextBestAction.targetTab)}
            className="btn-primary"
            style={{
              padding: '7px 14px',
              fontSize: '0.77rem',
              borderRadius: '8px',
            }}
          >
            <span>{nextBestAction.ctaLabel}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>

      {/* 6-Stage Responsive Pipeline Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: '10px',
        }}
      >
        {stages.map((st) => {
          const StageIcon = STAGE_ICONS[st.id] || Globe;
          const isNext = nextBestAction?.stageId === st.id;

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => handleTrigger(st.targetTab)}
              style={{
                textAlign: 'left',
                padding: '12px 13px',
                borderRadius: '11px',
                background: isNext
                  ? 'var(--vy-accent-soft)'
                  : 'var(--vy-bg-elevated)',
                border: isNext
                  ? '1px solid var(--vy-border-accent)'
                  : st.completed
                  ? '1px solid rgba(34, 197, 139, 0.25)'
                  : '1px solid var(--vy-border-subtle)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                transition: 'all 160ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: '0.67rem',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontWeight: 600,
                    color: st.completed
                      ? 'var(--vy-status-live)'
                      : isNext
                      ? 'var(--vy-accent-primary)'
                      : 'var(--vy-text-tertiary)',
                  }}
                >
                  0{st.step} • {st.completed ? 'READY' : isNext ? 'NEXT' : 'PENDING'}
                </span>

                {st.completed ? (
                  <CheckCircle2 size={14} style={{ color: 'var(--vy-status-live)', flexShrink: 0 }} />
                ) : (
                  renderSafeIcon(StageIcon, {
                    size: 14,
                    color: isNext ? 'var(--vy-accent-primary)' : 'var(--vy-text-tertiary)',
                  })
                )}
              </div>

              <div
                style={{
                  fontSize: '0.81rem',
                  fontWeight: 600,
                  color: 'var(--vy-text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {st.shortLabel || st.title}
              </div>

              <div
                className="tabular-nums"
                style={{
                  fontSize: '0.71rem',
                  color: 'var(--vy-text-secondary)',
                  fontFamily: 'var(--font-mono, monospace)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {st.metric}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
