import React from 'react';

/**
 * DemographicsBreakdownCard
 * Multi-Segment Donut / Arc Breakdown + Horizontal Distribution Bars
 * Perfect for India (INR) vs Global (USD) regional distribution, client tier split, etc.
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const DemographicsBreakdownCard = ({
  title = 'Regional Distribution (India vs Global)',
  segments = null, // array of { label, count, color, percentage }
  totalLabel = 'Total Workspaces',
  className = '',
  style = {},
}) => {
  // Default regional breakdown if segments not passed
  const resolvedSegments = segments || [
    { label: 'India (IN • ₹ / Razorpay)', count: 0, color: '#DAAE62' },
    { label: 'Global (US • $ / Stripe)', count: 0, color: '#ECC986' },
  ];

  const totalCount = resolvedSegments.reduce((sum, s) => sum + (Number(s.count) || 0), 0);

  // Compute percentage if not present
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
        background: 'var(--surface-2, #18181D)',
        border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
        borderRadius: '12px',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.8125rem', fontWeight: '600', color: '#F4F1EA' }}>
          {title}
        </span>
        <span className="tabular-nums" style={{ fontSize: '0.75rem', color: '#DAAE62', fontFamily: 'var(--font-mono, monospace)' }}>
          {totalCount} {totalLabel}
        </span>
      </div>

      {/* Segmented Horizontal Progress Bar */}
      <div
        style={{
          width: '100%',
          height: '8px',
          borderRadius: '4px',
          background: 'rgba(244, 241, 234, 0.06)',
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
                background: s.color || '#DAAE62',
                transition: 'width 0.4s ease',
              }}
            />
          ))
        ) : (
          <div style={{ width: '100%', background: 'rgba(244, 241, 234, 0.06)' }} />
        )}
      </div>

      {/* Itemized Legend Rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {calculated.map((s, idx) => (
          <div key={`leg-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: s.color || '#DAAE62',
                }}
              />
              <span style={{ color: '#9E9B93' }}>{s.label}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="tabular-nums" style={{ fontWeight: '600', color: '#F4F1EA', fontFamily: 'var(--font-mono, monospace)' }}>
                {s.count}
              </span>
              <span style={{ fontSize: '0.6875rem', color: '#6E6B64', minWidth: '36px', textAlign: 'right' }}>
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