import React from 'react';
import { renderSafeIcon } from './renderSafeIcon';

/**
 * KpiCard - High-density executive KPI metric card (Theme-Adaptive)
 */
export default function KpiCard({
  title,
  value,
  change,
  isPositive = true,
  icon: Icon,
  accentColor = 'var(--vy-accent-primary)',
  badge,
  subtitle,
  loading = false,
  onClick,
  className = '',
  style = {},
  ...props
}) {
  const isCustomHex = typeof accentColor === 'string' && accentColor.startsWith('#');
  const iconBg = isCustomHex ? `${accentColor}16` : 'var(--vy-accent-soft)';
  const iconBorder = isCustomHex ? `1px solid ${accentColor}38` : '1px solid var(--vy-border-accent)';
  const iconText = isCustomHex ? accentColor : 'var(--vy-accent-primary)';

  return (
    <div
      onClick={onClick}
      className={`vyuhox-kpi-card ${className}`}
      style={{
        position: 'relative',
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-border-subtle)',
        borderRadius: '13px',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '136px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        overflow: 'hidden',
        boxShadow: 'var(--vy-shadow-sm)',
        ...style,
      }}
      onMouseEnter={(e) => {
        if (onClick) {
          e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.boxShadow = 'var(--vy-shadow-md)';
        }
      }}
      onMouseLeave={(e) => {
        if (onClick) {
          e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = 'var(--vy-shadow-sm)';
        }
      }}
      {...props}
    >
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

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            style={{
              fontSize: '0.73rem',
              fontWeight: '600',
              color: 'var(--vy-text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.045em',
              fontFamily: 'var(--font-sans, Inter, sans-serif)',
            }}
          >
            {title}
          </span>
          {badge && <div>{badge}</div>}
        </div>

        {Icon && (
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '9px',
              background: iconBg,
              border: iconBorder,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: iconText,
              flexShrink: 0,
            }}
          >
            {renderSafeIcon(Icon, { size: 17 })}
          </div>
        )}
      </div>

      <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {loading ? (
          <div
            className="vy-shimmer"
            style={{
              height: '32px',
              width: '55%',
              borderRadius: '6px',
            }}
          />
        ) : (
          <div
            className="tabular-nums"
            style={{
              fontSize: '1.625rem',
              fontWeight: '700',
              lineHeight: '1.1',
              color: 'var(--vy-text-primary)',
              fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
              letterSpacing: '-0.03em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {value}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minHeight: '18px' }}>
          {change !== undefined && change !== null && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '0.72rem',
                fontWeight: '600',
                fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                color: isPositive ? 'var(--vy-status-live)' : 'var(--vy-status-danger)',
                background: isPositive ? 'rgba(34, 197, 139, 0.12)' : 'rgba(229, 72, 77, 0.12)',
                padding: '1px 6px',
                borderRadius: '5px',
                border: `1px solid ${isPositive ? 'rgba(34, 197, 139, 0.25)' : 'rgba(229, 72, 77, 0.25)'}`,
              }}
            >
              {isPositive ? '↑' : '↓'} {change}
            </span>
          )}

          {subtitle && (
            <span
              style={{
                fontSize: '0.72rem',
                color: 'var(--vy-text-tertiary)',
                fontFamily: 'var(--font-sans, Inter, sans-serif)',
              }}
            >
              {subtitle}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
