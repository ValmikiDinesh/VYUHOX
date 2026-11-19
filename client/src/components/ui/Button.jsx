import React from 'react';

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
  const baseStyles = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    fontWeight: '600',
    fontFamily: 'var(--font-sans, inherit)',
    borderRadius: '8px',
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    border: 'none',
    outline: 'none',
    opacity: disabled || loading ? 0.6 : 1,
    ...style,
  };

  const sizeStyles = {
    sm: {
      padding: '6px 12px',
      fontSize: '0.8125rem',
      lineHeight: '1.25rem',
      borderRadius: '6px',
    },
    md: {
      padding: '10px 18px',
      fontSize: '0.875rem',
      lineHeight: '1.25rem',
      borderRadius: '8px',
    },
    lg: {
      padding: '14px 26px',
      fontSize: '1rem',
      lineHeight: '1.5rem',
      borderRadius: '10px',
    },
  }[size] || sizeStyles.md;

  const variantStyles = {
    primary: {
      background: 'linear-gradient(180deg, #6366F1 0%, #4F46E5 100%)',
      color: '#FFFFFF',
      border: '1px solid rgba(255, 255, 255, 0.18)',
      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
    },
    secondary: {
      background: 'rgba(255, 255, 255, 0.05)',
      color: '#F8FAFC',
      border: '1px solid rgba(255, 255, 255, 0.12)',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05)',
    },
    outline: {
      background: 'transparent',
      color: '#E2E8F0',
      border: '1px solid rgba(255, 255, 255, 0.16)',
    },
    ghost: {
      background: 'transparent',
      color: '#94A3B8',
      border: '1px solid transparent',
    },
    emerald: {
      background: 'linear-gradient(180deg, #10B981 0%, #059669 100%)',
      color: '#FFFFFF',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    },
    amber: {
      background: 'linear-gradient(180deg, #F59E0B 0%, #D97706 100%)',
      color: '#06080D',
      border: '1px solid rgba(255, 255, 255, 0.25)',
      boxShadow: '0 2px 8px rgba(245, 158, 11, 0.35)',
    },
    subtle: {
      background: 'rgba(99, 102, 241, 0.1)',
      color: '#818CF8',
      border: '1px solid rgba(99, 102, 241, 0.25)',
    },
  }[variant] || variantStyles.primary;

  const combinedStyles = {
    ...baseStyles,
    ...sizeStyles,
    ...variantStyles,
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
      ) : IconLeft ? (
        typeof IconLeft === 'function' ? <IconLeft size={size === 'sm' ? 14 : size === 'lg' ? 18 : 16} /> : IconLeft
      ) : null}

      <span>{children}</span>

      {!loading && IconRight ? (
        typeof IconRight === 'function' ? <IconRight size={size === 'sm' ? 14 : size === 'lg' ? 18 : 16} /> : IconRight
      ) : null}
    </button>
  );
}
