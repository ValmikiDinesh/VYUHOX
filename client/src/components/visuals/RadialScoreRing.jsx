import React, { useId } from 'react';

/**
 * RadialScoreRing
 * SVG Radial Progress / Score Gauge (Theme-Adaptive)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const RadialScoreRing = ({
  score = 0,
  maxScore = 100,
  size = 120,
  strokeWidth = 9,
  label = 'AEO Score',
  sublabel = 'Verified',
  statusColor = 'var(--vy-accent-primary)',
  className = '',
  style = {},
}) => {
  const reactId = useId();
  const gradId = `radialJadeGrad-${String(reactId).replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const normalized = Math.max(0, Math.min(maxScore, Number(score) || 0));
  const percentage = (normalized / maxScore) * 100;

  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div
      className={`radial-score-ring ${className}`}
      title={sublabel}
      style={{
        position: 'relative',
        width: `${size}px`,
        height: `${size}px`,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: 'rotate(-90deg)' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={statusColor} />
            <stop offset="60%" stopColor="var(--vy-accent-hi)" />
            <stop offset="100%" stopColor="var(--vy-status-live)" />
          </linearGradient>
        </defs>

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--vy-border-subtle)"
          strokeWidth={strokeWidth}
        />

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>

      <div
        style={{
          position: 'absolute',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <span
          className="tabular-nums"
          style={{
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: size > 100 ? '1.5rem' : '1.125rem',
            fontWeight: '700',
            color: 'var(--vy-text-primary)',
            lineHeight: 1,
          }}
        >
          {Math.round(normalized)}
        </span>
        {label && (
          <span
            style={{
              fontSize: '0.625rem',
              fontWeight: '600',
              color: 'var(--vy-text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginTop: '2px',
            }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
};

export default RadialScoreRing;
