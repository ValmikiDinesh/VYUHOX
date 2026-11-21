import React from 'react';

const SIZE_STYLES = {
  sm: {
    padding: '2px 8px',
    fontSize: '0.6875rem',
    lineHeight: '1rem',
    gap: '4px',
  },
  md: {
    padding: '4px 10px',
    fontSize: '0.75rem',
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
    background: 'rgba(244, 241, 234, 0.06)',
    color: 'var(--vy-text-secondary, #A1A1AA)',
    border: '1px solid rgba(244, 241, 234, 0.12)',
    dotColor: '#A1A1AA',
  },
  gold: {
    background: 'rgba(218, 174, 98, 0.14)',
    color: 'var(--vy-accent-gold-hi, #ECC986)',
    border: '1px solid rgba(218, 174, 98, 0.42)',
    dotColor: '#DAAE62',
  },
  indigo: {
    background: 'rgba(218, 174, 98, 0.14)',
    color: '#ECC986',
    border: '1px solid rgba(218, 174, 98, 0.35)',
    dotColor: '#DAAE62',
  },
  emerald: {
    background: 'rgba(34, 197, 139, 0.12)',
    color: '#34D399',
    border: '1px solid rgba(34, 197, 139, 0.3)',
    dotColor: '#22C58B',
  },
  amber: {
    background: 'rgba(245, 158, 11, 0.12)',
    color: '#FCD34D',
    border: '1px solid rgba(245, 158, 11, 0.3)',
    dotColor: '#F59E0B',
  },
  cyan: {
    background: 'rgba(218, 174, 98, 0.14)',
    color: '#ECC986',
    border: '1px solid rgba(218, 174, 98, 0.35)',
    dotColor: '#DAAE62',
  },
  purple: {
    background: 'rgba(218, 174, 98, 0.14)',
    color: '#ECC986',
    border: '1px solid rgba(218, 174, 98, 0.35)',
    dotColor: '#DAAE62',
  },
  neutral: {
    background: 'rgba(24, 24, 29, 0.6)',
    color: '#A1A1AA',
    border: '1px solid rgba(244, 241, 234, 0.08)',
    dotColor: '#63636E',
  },
  outline: {
    background: 'transparent',
    color: 'var(--vy-text-primary, #F4F1EA)',
    border: '1px solid rgba(244, 241, 234, 0.16)',
    dotColor: '#F4F1EA',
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
        fontWeight: '500',
        letterSpacing: '0.02em',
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
          {pulsing && (
            <span
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                backgroundColor: activeDotColor,
                opacity: 0.75,
                animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite',
              }}
            />
          )}
          <span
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
