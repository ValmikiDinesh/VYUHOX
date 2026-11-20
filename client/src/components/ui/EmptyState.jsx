import React from 'react';
import { Sparkles } from 'lucide-react';
import { renderSafeIcon } from './renderSafeIcon';

/**
 * EmptyState - Clean, restrained empty state container for tables, cards, and views.
 * Features: Circular muted icon container, Plus Jakarta Sans title, Inter muted copy, optional CTA.
 */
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
        borderRadius: '12px',
        background: 'rgba(255, 255, 255, 0.01)',
        border: '1px dashed rgba(255, 255, 255, 0.08)',
        ...style,
      }}
      {...props}
    >
      <div
        style={{
          width: compact ? '40px' : '52px',
          height: compact ? '40px' : '52px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-tertiary, #64748B)',
          marginBottom: compact ? '12px' : '16px',
        }}
      >
        {renderSafeIcon(Icon, { size: compact ? 20 : 24 })}
      </div>

      <h3
        style={{
          fontSize: compact ? '0.9rem' : '1.05rem',
          fontWeight: '700',
          color: '#FFFFFF',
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
            fontSize: '0.8125rem',
            color: 'var(--text-secondary, #94A3B8)',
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
