import React from 'react';

/**
 * RadialScoreRing
 * SVG Radial Progress / Score Gauge
 * Smooth stroke-dashoffset, burnished gold gradient, central metric typography
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const RadialScoreRing = ({
  score = 0, // 0 to 100
  maxScore = 100,
  size = 120,
  strokeWidth = 9,
  label = 'AEO Score',
  sublabel = 'Verified',
  statusColor = '#DAAE62',
  className = '',
  style = {},
}) => {
  const normalized = Math.max(0, Math.min(maxScore, Number(score) || 0));
  const percentage = (normalized / maxScore) * 100;

  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div
      className={`radial-score-ring ${className}`}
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
          <linearGradient id="radialGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#DAAE62" />
            <stop offset="60%" stopColor="#ECC986" />
            <stop offset="100%" stopColor="#22C58B" />
          </linearGradient>
        </defs>

        {/* Background Track Ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(244, 241, 234, 0.08)"
          strokeWidth={strokeWidth}
        />

        {/* Animated Progress Stroke */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#radialGoldGrad)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>

      {/* Central Metric Typography */}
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
            color: 'var(--vy-text-primary, #F4F1EA)',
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
              color: '#9E9B93',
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