import React from 'react';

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
  const sizeStyles = {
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
  }[size] || sizeStyles.md;

  const variantStyles = {
    default: {
      background: 'rgba(255, 255, 255, 0.05)',
      color: '#CBD5E1',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      dotColor: '#94A3B8',
    },
    indigo: {
      background: 'rgba(99, 102, 241, 0.12)',
      color: '#A5B4FC',
      border: '1px solid rgba(99, 102, 241, 0.3)',
      dotColor: '#6366F1',
    },
    emerald: {
      background: 'rgba(16, 185, 129, 0.12)',
      color: '#6EE7B7',
      border: '1px solid rgba(16, 185, 129, 0.3)',
      dotColor: '#10B981',
    },
    amber: {
      background: 'rgba(245, 158, 11, 0.12)',
      color: '#FCD34D',
      border: '1px solid rgba(245, 158, 11, 0.3)',
      dotColor: '#F59E0B',
    },
    cyan: {
      background: 'rgba(6, 182, 212, 0.12)',
      color: '#67E8F9',
      border: '1px solid rgba(6, 182, 212, 0.3)',
      dotColor: '#06B6D4',
    },
    purple: {
      background: 'rgba(168, 85, 247, 0.12)',
      color: '#D8B4FE',
      border: '1px solid rgba(168, 85, 247, 0.3)',
      dotColor: '#A855F7',
    },
    neutral: {
      background: 'rgba(15, 23, 42, 0.6)',
      color: '#94A3B8',
      border: '1px solid rgba(51, 65, 85, 0.5)',
      dotColor: '#64748B',
    },
    outline: {
      background: 'transparent',
      color: '#E2E8F0',
      border: '1px solid rgba(255, 255, 255, 0.16)',
      dotColor: '#E2E8F0',
    },
  }[variant] || variantStyles.default;

  const activeDotColor = dotColor || variantStyles.dotColor;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        fontWeight: '500',
        letterSpacing: '0.02em',
        borderRadius: '9999px',
        whiteSpace: 'nowrap',
        ...sizeStyles,
        background: variantStyles.background,
        color: variantStyles.color,
        border: variantStyles.border,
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
