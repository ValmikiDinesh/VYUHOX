import React from 'react';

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
      bg: 'rgba(34, 197, 139, 0.12)',
      border: '1px solid rgba(34, 197, 139, 0.28)',
      color: 'var(--vy-status-live)',
      dot: 'var(--vy-status-live)',
      glow: 'rgba(34, 197, 139, 0.4)',
    },
    warning: {
      bg: 'rgba(245, 158, 11, 0.12)',
      border: '1px solid rgba(245, 158, 11, 0.28)',
      color: 'var(--vy-status-warn)',
      dot: 'var(--vy-status-warn)',
      glow: 'rgba(245, 158, 11, 0.4)',
    },
    error: {
      bg: 'rgba(229, 72, 77, 0.12)',
      border: '1px solid rgba(229, 72, 77, 0.28)',
      color: 'var(--vy-status-danger)',
      dot: 'var(--vy-status-danger)',
      glow: 'rgba(229, 72, 77, 0.4)',
    },
    info: {
      bg: 'var(--vy-accent-soft)',
      border: '1px solid var(--vy-border-accent)',
      color: 'var(--vy-accent-hi)',
      dot: 'var(--vy-accent-primary)',
      glow: 'var(--vy-accent-glow)',
    },
    indigo: {
      bg: 'var(--vy-accent-soft)',
      border: '1px solid var(--vy-border-accent)',
      color: 'var(--vy-accent-hi)',
      dot: 'var(--vy-accent-primary)',
      glow: 'var(--vy-accent-glow)',
    },
    neutral: {
      bg: 'var(--vy-bg-subtle)',
      border: '1px solid var(--vy-border-subtle)',
      color: 'var(--vy-text-secondary)',
      dot: 'var(--vy-text-tertiary)',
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
        padding: isSmall ? '2px 9px' : '4px 11px',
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
          flexShrink: 0,
        }}
      />
      <span>{displayLabel}</span>
    </span>
  );
}
