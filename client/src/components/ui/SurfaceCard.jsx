import React, { useState } from 'react';

const SURFACE_VARIANTS = {
  obsidian: {
    background: 'var(--surface-obsidian, #06080D)',
    border: '1px solid rgba(255, 255, 255, 0.07)',
  },
  base: {
    background: 'var(--surface-base, #0D1119)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
  },
  elevated: {
    background: 'var(--surface-elevated, #141A26)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  glass: {
    background: 'rgba(13, 17, 25, 0.72)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    border: '1px solid rgba(255, 255, 255, 0.09)',
  },
  highlight: {
    background: 'linear-gradient(180deg, rgba(218, 174, 98, 0.08) 0%, rgba(13, 17, 25, 0.95) 100%)',
    border: '1px solid rgba(218, 174, 98, 0.3)',
    boxShadow: '0 8px 30px rgba(218, 174, 98, 0.12)',
  },
};

export default function SurfaceCard({
  children,
  variant = 'base',
  hover = false,
  glow = false,
  specular = true,
  padding = '24px',
  borderRadius = '14px',
  className = '',
  style = {},
  onClick,
  ...props
}) {
  const [isHovered, setIsHovered] = useState(false);

  const currentVariantStyles = SURFACE_VARIANTS[variant] || SURFACE_VARIANTS.base;

  const hoverEffects = hover && isHovered ? {
    transform: 'translateY(-2px)',
    borderColor: glow ? 'rgba(218, 174, 98, 0.45)' : 'rgba(255, 255, 255, 0.18)',
    boxShadow: glow
      ? '0 12px 36px rgba(218, 174, 98, 0.18), 0 0 0 1px rgba(218, 174, 98, 0.3)'
      : '0 12px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.12)',
  } : {};

  return (
    <div
      onMouseEnter={() => hover && setIsHovered(true)}
      onMouseLeave={() => hover && setIsHovered(false)}
      onClick={onClick}
      style={{
        position: 'relative',
        borderRadius,
        padding,
        transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        cursor: onClick ? 'pointer' : 'default',
        overflow: 'hidden',
        ...currentVariantStyles,
        ...hoverEffects,
        ...style,
      }}
      className={`vyuhox-surface-card ${className}`}
      {...props}
    >
      {/* Specular hairline top reflection */}
      {specular && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '10%',
            right: '10%',
            height: '1px',
            background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.18), transparent)',
            pointerEvents: 'none',
          }}
        />
      )}

      {children}
    </div>
  );
}
