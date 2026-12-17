import React from 'react';
import { Sparkles } from 'lucide-react';
import { renderSafeIcon } from './renderSafeIcon';

export default function EmptyState({
  icon: Icon = Sparkles,
  title = 'No records found',
  description = 'Get started by creating your first entry or configuring your autonomous workflows.',
  action,
  compact = false,
  className = '',
  style = {},
  ...props
}) {
  return (
    <div
      className={`vyuhox-empty-state ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: compact ? '24px 16px' : '48px 24px',
        borderRadius: '13px',
        background: 'var(--vy-bg-subtle)',
        border: '1px dashed var(--vy-border-strong)',
        ...style,
      }}
      {...props}
    >
      <div
        style={{
          width: compact ? '40px' : '52px',
          height: compact ? '40px' : '52px',
          borderRadius: '50%',
          background: 'var(--vy-accent-soft)',
          border: '1px solid var(--vy-border-accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--vy-accent-primary)',
          marginBottom: compact ? '12px' : '16px',
        }}
      >
        {renderSafeIcon(Icon, { size: compact ? 20 : 24 })}
      </div>

      <h3
        style={{
          fontSize: compact ? '0.92rem' : '1.05rem',
          fontWeight: '700',
          color: 'var(--vy-text-primary)',
          fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
          margin: 0,
          letterSpacing: '-0.02em',
        }}
      >
        {title}
      </h3>

      {description && (
        <p
          style={{
            fontSize: '0.82rem',
            color: 'var(--vy-text-secondary)',
            fontFamily: 'var(--font-sans, Inter, sans-serif)',
            maxWidth: '420px',
            margin: '6px 0 0 0',
            lineHeight: 1.5,
          }}
        >
          {description}
        </p>
      )}

      {action && (
        <div style={{ marginTop: compact ? '14px' : '20px' }}>
          {action}
        </div>
      )}
    </div>
  );
}
