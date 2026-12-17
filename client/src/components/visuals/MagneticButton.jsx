import React, { useRef, useState } from 'react';

export const MagneticButton = ({
  children,
  onClick,
  className = '',
  style = {},
  variant = 'primary',
  disabled = false,
  type = 'button',
  ...restProps
}) => {
  const buttonRef = useRef(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e) => {
    if (disabled || typeof window === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const button = buttonRef.current;
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const deltaX = e.clientX - centerX;
    const deltaY = e.clientY - centerY;

    const pullFactor = 0.12;
    const maxPull = 4;

    const x = Math.max(-maxPull, Math.min(maxPull, deltaX * pullFactor));
    const y = Math.max(-maxPull, Math.min(maxPull, deltaY * pullFactor));

    setOffset({ x, y });
  };

  const handleMouseLeave = () => setOffset({ x: 0, y: 0 });

  const variantStyles = {
    primary: {
      background: 'var(--vy-cta-gradient)',
      color: 'var(--vy-on-accent)',
      border: '1px solid rgba(255, 255, 255, 0.2)',
      boxShadow: 'var(--vy-shadow-cta)',
      fontWeight: 600,
    },
    secondary: {
      background: 'var(--vy-bg-elevated)',
      color: 'var(--vy-text-primary)',
      border: '1px solid var(--vy-border-strong)',
      boxShadow: 'var(--vy-shadow-sm)',
      fontWeight: 500,
    },
    ghost: {
      background: 'transparent',
      color: 'var(--vy-text-primary)',
      border: '1px solid transparent',
      fontWeight: 500,
    },
  };

  return (
    <button
      ref={buttonRef}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={className}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '10px 22px',
        fontSize: '14px',
        fontFamily: 'inherit',
        borderRadius: '11px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
        outline: 'none',
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: 'transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.18s ease',
        willChange: 'transform',
        ...variantStyles[variant],
        ...style,
      }}
      {...restProps}
    >
      {children}
    </button>
  );
};

export default MagneticButton;
