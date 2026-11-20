import React from 'react';

/**
 * StatusPill - Executive status badge with optional pulsing heartbeat dot
 * Variants: success (emerald), warning (amber), error (rose), info (sky/cyan), indigo, neutral (slate)
 */
export default function StatusPill({
  status,
  label,
  variant = 'neutral',
  pulse = false,
  size = 'sm',
  className = '',
  style = {},
  ...props
}) {
  const displayLabel = label || status || 'Unknown';

  const variantMap = {
    success: {
      bg: 'rgba(16, 185, 129, 0.1)',
      border: '1px solid rgba(16, 185, 129, 0.28)',
      color: '#34D399',
      dot: '#10B981',
      glow: 'rgba(16, 185, 129, 0.4)',
    },
    warning: {
      bg: 'rgba(245, 158, 11, 0.1)',
      border: '1px solid rgba(245, 158, 11, 0.28)',
      color: '#FBBF24',
      dot: '#F59E0B',
      glow: 'rgba(245, 158, 11, 0.4)',
    },
    error: {
      bg: 'rgba(239, 68, 68, 0.1)',
      border: '1px solid rgba(239, 68, 68, 0.28)',
      color: '#F87171',
      dot: '#EF4444',
      glow: 'rgba(239, 68, 68, 0.4)',
    },
    info: {
      bg: 'rgba(56, 189, 248, 0.1)',
      border: '1px solid rgba(56, 189, 248, 0.28)',
      color: '#38BDF8',
      dot: '#0284C7',
      glow: 'rgba(56, 189, 248, 0.4)',
    },
    indigo: {
      bg: 'rgba(99, 102, 241, 0.1)',
      border: '1px solid rgba(99, 102, 241, 0.28)',
      color: '#818CF8',
      dot: '#6366F1',
      glow: 'rgba(99, 102, 241, 0.4)',
    },
    neutral: {
      bg: 'rgba(255, 255, 255, 0.05)',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      color: '#94A3B8',
      dot: '#64748B',
      glow: 'transparent',
    },
  };

  const v = variantMap[variant] || variantMap.neutral;

  const isSmall = size === 'sm';

  return (
    <span
      className={`vyuhox-status-pill ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isSmall ? '5px' : '7px',
        padding: isSmall ? '2px 8px' : '4px 10px',
        borderRadius: '9999px',
        background: v.bg,
        border: v.border,
        color: v.color,
        fontSize: isSmall ? '0.6875rem' : '0.75rem',
        fontWeight: '600',
        fontFamily: 'var(--font-sans, Inter, sans-serif)',
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap',
        ...style,
      }}
      {...props}
    >
      <span
        style={{
          width: isSmall ? '5px' : '6px',
          height: isSmall ? '5px' : '6px',
          borderRadius: '50%',
          background: v.dot,
          boxShadow: pulse ? `0 0 6px ${v.glow}` : 'none',
          animation: pulse ? 'pulse 1.8s infinite ease-in-out' : 'none',
          flexShrink: 0,
        }}
      />
      <span>{displayLabel}</span>
    </span>
  );
}
