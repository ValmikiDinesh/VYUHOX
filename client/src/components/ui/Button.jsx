import React from 'react';
import { renderSafeIcon } from './renderSafeIcon';

const SIZE_STYLES = {
  sm: {
    padding: '6px 12px',
    fontSize: '0.8125rem',
    lineHeight: '1.25rem',
    borderRadius: '7px',
  },
  md: {
    padding: '10px 18px',
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    borderRadius: '9px',
  },
  lg: {
    padding: '13px 24px',
    fontSize: '0.96875rem',
    lineHeight: '1.45rem',
    borderRadius: '11px',
  },
};

const VARIANT_STYLES = {
  primary: {
    background: 'var(--vy-cta-gradient)',
    color: 'var(--vy-on-accent)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    boxShadow: 'var(--vy-shadow-cta)',
  },
  secondary: {
    background: 'var(--vy-bg-subtle)',
    color: 'var(--vy-text-primary)',
    border: '1px solid var(--vy-border-strong)',
    boxShadow: 'inset 0 1px 0 var(--vy-specular-line)',
  },
  outline: {
    background: 'transparent',
    color: 'var(--vy-text-primary)',
    border: '1px solid var(--vy-border-strong)',
  },
  ghost: {
    background: 'transparent',
    color: 'var(--vy-text-secondary)',
    border: '1px solid transparent',
  },
  emerald: {
    background: 'var(--vy-cta-gradient)',
    color: 'var(--vy-on-accent)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    boxShadow: 'var(--vy-shadow-cta)',
  },
  amber: {
    background: 'linear-gradient(180deg, #F59E0B 0%, #D97706 100%)',
    color: '#070B0E',
    border: '1px solid rgba(255, 255, 255, 0.22)',
    boxShadow: '0 2px 8px rgba(245, 158, 11, 0.28)',
  },
  subtle: {
    background: 'var(--vy-accent-soft)',
    color: 'var(--vy-accent-hi)',
    border: '1px solid var(--vy-border-accent)',
  },
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  iconLeft: IconLeft,
  iconRight: IconRight,
  loading = false,
  disabled = false,
  className = '',
  style = {},
  onClick,
  type = 'button',
  ...props
}) {
  const currentSizeStyles = SIZE_STYLES[size] || SIZE_STYLES.md;
  const currentVariantStyles = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;

  const combinedStyles = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    fontWeight: '600',
    fontFamily: 'var(--font-sans, inherit)',
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    outline: 'none',
    opacity: disabled || loading ? 0.6 : 1,
    ...currentSizeStyles,
    ...currentVariantStyles,
    ...style,
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={disabled || loading ? undefined : onClick}
      style={combinedStyles}
      className={`vyuhox-btn vyuhox-btn-${variant} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          style={{
            width: '14px',
            height: '14px',
            border: '2px solid currentColor',
            borderRightColor: 'transparent',
            borderRadius: '50%',
            animation: 'spin 0.6s linear infinite',
            display: 'inline-block',
          }}
        />
      ) : (
        renderSafeIcon(IconLeft, { size: size === 'sm' ? 14 : size === 'lg' ? 18 : 16, style: { flexShrink: 0 } })
      )}

      <span>{children}</span>

      {!loading && renderSafeIcon(IconRight, { size: size === 'sm' ? 14 : size === 'lg' ? 18 : 16, style: { flexShrink: 0 } })}
    </button>
  );
}
