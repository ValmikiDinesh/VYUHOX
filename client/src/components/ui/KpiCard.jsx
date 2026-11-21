import React from 'react';
import { renderSafeIcon } from './renderSafeIcon';

/**
 * KpiCard - High-density executive KPI metric card
 * Styled with Obsidian Surface (#0D1119), specular hairline highlight, and JetBrains Mono tabular metrics.
 */
export default function KpiCard({
  title,
  value,
  change,
  isPositive = true,
  icon: Icon,
  accentColor = '#ECC986',
  badge,
  subtitle,
  loading = false,
  onClick,
  className = '',
  style = {},
  ...props
}) {
  return (
    <div
      onClick={onClick}
      className={`vyuhox-kpi-card ${className}`}
      style={{
        position: 'relative',
        background: 'var(--surface-base, #0D1119)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '12px',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: '136px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        overflow: 'hidden',
        boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))',
        ...style,
      }}
      onMouseEnter={(e) => {
        if (onClick) {
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.16)';
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.boxShadow = '0 10px 24px -4px rgba(0, 0, 0, 0.6)';
        }
      }}
      onMouseLeave={(e) => {
        if (onClick) {
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))';
        }
      }}
      {...props}
    >
      {/* Specular hairline top reflection */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: '8%',
          right: '8%',
          height: '1px',
          background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.16), transparent)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Header: Title + Icon / Badge */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: '600',
              color: 'var(--text-secondary, #94A3B8)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              fontFamily: 'var(--font-sans, Inter, sans-serif)',
            }}
          >
            {title}
          </span>
          {badge && (
            <div>{badge}</div>
          )}
        </div>

        {Icon && (
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              background: `linear-gradient(135deg, ${accentColor}18 0%, ${accentColor}08 100%)`,
              border: `1px solid ${accentColor}30`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: accentColor,
              flexShrink: 0,
              boxShadow: `0 0 12px ${accentColor}15`,
            }}
          >
            {renderSafeIcon(Icon, { size: 17 })}
          </div>
        )}
      </div>

      {/* Center/Bottom: Value + Change / Subtitle */}
      <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {loading ? (
          <div
            style={{
              height: '32px',
              width: '55%',
              background: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '6px',
              animation: 'pulse 1.5s infinite ease-in-out',
            }}
          />
        ) : (
          <div
            className="tabular-nums"
            style={{
              fontSize: '1.625rem',
              fontWeight: '700',
              lineHeight: '1.1',
              color: '#FFFFFF',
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
                color: isPositive ? '#10B981' : '#EF4444',
                background: isPositive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                padding: '1px 6px',
                borderRadius: '4px',
                border: `1px solid ${isPositive ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
              }}
            >
              {isPositive ? '↑' : '↓'} {change}
            </span>
          )}

          {subtitle && (
            <span
              style={{
                fontSize: '0.72rem',
                color: 'var(--text-tertiary, #64748B)',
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
