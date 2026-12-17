import React from 'react';

/**
 * DemographicsBreakdownCard
 * Multi-Segment Distribution Card (Theme-Adaptive)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const DemographicsBreakdownCard = ({
  title = 'Regional Distribution (India vs Global)',
  segments = null,
  totalLabel = 'Total Workspaces',
  className = '',
  style = {},
}) => {
  const resolvedSegments = segments || [
    { label: 'India (IN • ₹ / Razorpay)', count: 0, color: 'var(--vy-accent-primary)' },
    { label: 'Global (US • $ / Stripe)', count: 0, color: 'var(--vy-accent-copper)' },
  ];

  const totalCount = resolvedSegments.reduce((sum, s) => sum + (Number(s.count) || 0), 0);

  const calculated = resolvedSegments.map((s) => {
    const pct = totalCount > 0 ? ((s.count / totalCount) * 100).toFixed(1) : 0;
    return {
      ...s,
      percentage: s.percentage !== undefined ? s.percentage : Number(pct),
    };
  });

  return (
    <div
      className={`demographics-breakdown-card ${className}`}
      style={{
        background: 'var(--vy-bg-elevated)',
        border: '1px solid var(--vy-border-subtle)',
        borderRadius: '12px',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-primary)' }}>
          {title}
        </span>
        <span className="tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--vy-accent-primary)', fontFamily: 'var(--font-mono, monospace)' }}>
          {totalCount} {totalLabel}
        </span>
      </div>

      <div
        style={{
          width: '100%',
          height: '8px',
          borderRadius: '4px',
          background: 'var(--vy-bg-subtle)',
          display: 'flex',
          overflow: 'hidden',
          gap: '2px',
        }}
      >
        {totalCount > 0 ? (
          calculated.map((s, idx) => (
            <div
              key={`bar-${idx}`}
              title={`${s.label}: ${s.count} (${s.percentage}%)`}
              style={{
                width: `${s.percentage}%`,
                background: s.color || 'var(--vy-accent-primary)',
                transition: 'width 0.4s ease',
              }}
            />
          ))
        ) : (
          <div style={{ width: '100%', background: 'var(--vy-bg-subtle)' }} />
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {calculated.map((s, idx) => (
          <div key={`leg-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: s.color || 'var(--vy-accent-primary)',
                }}
              />
              <span style={{ color: 'var(--vy-text-secondary)' }}>{s.label}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="tabular-nums" style={{ fontWeight: '600', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)' }}>
                {s.count}
              </span>
              <span style={{ fontSize: '0.6875rem', color: 'var(--vy-text-tertiary)', minWidth: '36px', textAlign: 'right' }}>
                {s.percentage}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DemographicsBreakdownCard;
