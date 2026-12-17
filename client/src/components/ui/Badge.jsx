import React from 'react';

const SIZE_STYLES = {
  sm: {
    padding: '2px 8px',
    fontSize: '0.6875rem',
    lineHeight: '1rem',
    gap: '5px',
  },
  md: {
    padding: '4px 11px',
    fontSize: '0.74rem',
    lineHeight: '1rem',
    gap: '6px',
  },
  lg: {
    padding: '6px 14px',
    fontSize: '0.8125rem',
    lineHeight: '1.25rem',
    gap: '8px',
  },
};

const BADGE_VARIANTS = {
  default: {
    background: 'var(--vy-bg-subtle)',
    color: 'var(--vy-text-secondary)',
    border: '1px solid var(--vy-border-subtle)',
    dotColor: 'var(--vy-text-tertiary)',
  },
  gold: {
    background: 'var(--vy-accent-soft)',
    color: 'var(--vy-accent-hi)',
    border: '1px solid var(--vy-border-accent)',
    dotColor: 'var(--vy-accent-primary)',
  },
  indigo: {
    background: 'var(--vy-accent-soft)',
    color: 'var(--vy-accent-hi)',
    border: '1px solid var(--vy-border-accent)',
    dotColor: 'var(--vy-accent-primary)',
  },
  emerald: {
    background: 'rgba(34, 197, 139, 0.12)',
    color: 'var(--vy-status-live)',
    border: '1px solid rgba(34, 197, 139, 0.28)',
    dotColor: 'var(--vy-status-live)',
  },
  amber: {
    background: 'rgba(245, 158, 11, 0.12)',
    color: 'var(--vy-status-warn)',
    border: '1px solid rgba(245, 158, 11, 0.28)',
    dotColor: 'var(--vy-status-warn)',
  },
  cyan: {
    background: 'var(--vy-accent-soft)',
    color: 'var(--vy-accent-hi)',
    border: '1px solid var(--vy-border-accent)',
    dotColor: 'var(--vy-accent-primary)',
  },
  purple: {
    background: 'var(--vy-accent-copper-soft)',
    color: 'var(--vy-accent-copper)',
    border: '1px solid rgba(200, 138, 85, 0.34)',
    dotColor: 'var(--vy-accent-copper)',
  },
  neutral: {
    background: 'var(--vy-bg-subtle)',
    color: 'var(--vy-text-secondary)',
    border: '1px solid var(--vy-border-subtle)',
    dotColor: 'var(--vy-text-tertiary)',
  },
  outline: {
    background: 'transparent',
    color: 'var(--vy-text-primary)',
    border: '1px solid var(--vy-border-strong)',
    dotColor: 'var(--vy-text-primary)',
  },
};

export default function Badge({
  children,
  variant = 'default',
  dot = false,
  dotColor,
  pulsing = false,
  size = 'md',
  className = '',
  style = {},
  ...props
}) {
  const currentSizeStyles = SIZE_STYLES[size] || SIZE_STYLES.md;
  const currentVariantStyles = BADGE_VARIANTS[variant] || BADGE_VARIANTS.default;
  const activeDotColor = dotColor || currentVariantStyles.dotColor;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        fontWeight: '600',
        letterSpacing: '0.025em',
        borderRadius: '9999px',
        whiteSpace: 'nowrap',
        ...currentSizeStyles,
        background: currentVariantStyles.background,
        color: currentVariantStyles.color,
        border: currentVariantStyles.border,
        ...style,
      }}
      className={`vyuhox-badge vyuhox-badge-${variant} ${className}`}
      {...props}
    >
      {dot && (
        <span
          style={{
            position: 'relative',
            display: 'inline-flex',
            width: '6px',
            height: '6px',
          }}
        >
          <span
            className={pulsing ? 'vy-pulse-ring' : ''}
            style={{
              position: 'relative',
              display: 'inline-block',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: activeDotColor,
            }}
          />
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
