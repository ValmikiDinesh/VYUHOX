import React, { useState } from 'react';

const SURFACE_VARIANTS = {
  obsidian: {
    background: 'var(--vy-bg-canvas)',
    border: '1px solid var(--vy-border-subtle)',
  },
  base: {
    background: 'var(--vy-bg-surface)',
    border: '1px solid var(--vy-border-subtle)',
    boxShadow: 'var(--vy-shadow-sm)',
  },
  elevated: {
    background: 'var(--vy-bg-elevated)',
    border: '1px solid var(--vy-border-strong)',
    boxShadow: 'var(--vy-shadow-md)',
  },
  glass: {
    background: 'var(--vy-bg-glass)',
    backdropFilter: 'blur(18px)',
    WebkitBackdropFilter: 'blur(18px)',
    border: '1px solid var(--vy-border-strong)',
    boxShadow: 'var(--vy-shadow-md)',
  },
  highlight: {
    background: 'linear-gradient(180deg, var(--vy-accent-soft) 0%, var(--vy-bg-surface) 95%)',
    border: '1px solid var(--vy-border-accent)',
    boxShadow: 'var(--vy-shadow-md)',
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
    borderColor: glow ? 'var(--vy-border-accent)' : 'var(--vy-border-strong)',
    boxShadow: glow
      ? 'var(--vy-shadow-lg), 0 0 24px var(--vy-accent-soft)'
      : 'var(--vy-shadow-lg)',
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
        transition: 'all 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
        cursor: onClick ? 'pointer' : 'default',
        overflow: 'hidden',
        ...currentVariantStyles,
        ...hoverEffects,
        ...style,
      }}
      className={`vyuhox-surface-card ${className}`}
      {...props}
    >
      {specular && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '8%',
            right: '8%',
            height: '1px',
            background: 'linear-gradient(90deg, transparent, var(--vy-specular-line), transparent)',
            pointerEvents: 'none',
          }}
        />
      )}

      {children}
    </div>
  );
}
