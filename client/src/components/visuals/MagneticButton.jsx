import React, { useRef, useState } from 'react';

/**
 * MagneticButton.jsx
 * 
 * Subtle cursor-attracted primary Burnished Gold CTA wrapper.
 * Features a bounded magnetic pull (max 4px translation), fluid spring return,
 * and strict prefers-reduced-motion safety.
 */

export const MagneticButton = ({
  children,
  onClick,
  className = '',
  style = {},
  variant = 'primary', // 'primary' | 'secondary' | 'ghost'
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

    // Bounded magnetic attraction (maximum 4px)
    const pullFactor = 0.12;
    const maxPull = 4;

    const x = Math.max(-maxPull, Math.min(maxPull, deltaX * pullFactor));
    const y = Math.max(-maxPull, Math.min(maxPull, deltaY * pullFactor));

    setOffset({ x, y });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const variantStyles = {
    primary: {
      background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
      color: '#09090B',
      border: '1px solid rgba(244, 241, 234, 0.25)',
      boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.4), 0 8px 24px -4px rgba(218, 174, 98, 0.35)',
      fontWeight: 600,
    },
    secondary: {
      background: 'rgba(24, 24, 29, 0.85)',
      color: '#F4F1EA',
      border: '1px solid rgba(244, 241, 234, 0.12)',
      boxShadow: 'inset 0 1px 0 0 rgba(244, 241, 234, 0.08), 0 4px 16px rgba(0, 0, 0, 0.4)',
      fontWeight: 500,
    },
    ghost: {
      background: 'transparent',
      color: '#F4F1EA',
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
        borderRadius: '12px',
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
