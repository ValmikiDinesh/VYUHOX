import React from 'react';
import Badge from './Badge';

export default function SectionHeader({
  badge,
  badgeVariant = 'gold',
  badgeDot = true,
  title,
  titleHighlight,
  description,
  align = 'center',
  maxWidth = '780px',
  className = '',
  style = {},
}) {
  const isCenter = align === 'center';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isCenter ? 'center' : 'flex-start',
        textAlign: isCenter ? 'center' : 'left',
        maxWidth,
        margin: isCenter ? '0 auto 48px auto' : '0 0 40px 0',
        ...style,
      }}
      className={`vyuhox-section-header ${className}`}
    >
      {badge && (
        <div style={{ marginBottom: '14px' }}>
          {typeof badge === 'string' ? (
            <Badge variant={badgeVariant} dot={badgeDot} pulsing={badgeDot}>
              {badge}
            </Badge>
          ) : (
            badge
          )}
        </div>
      )}

      {title && (
        <h2
          style={{
            margin: '0 0 16px 0',
            fontFamily: 'var(--font-display, var(--font-sans))',
            fontSize: 'clamp(1.85rem, 3.6vw, 2.85rem)',
            fontWeight: '700',
            lineHeight: 1.12,
            letterSpacing: '-0.032em',
            color: 'var(--vy-text-primary)',
          }}
        >
          {title}{' '}
          {titleHighlight && (
            <span
              className="vy-editorial-serif"
              style={{
                color: 'var(--vy-accent-primary)',
                fontWeight: 400,
                fontSize: '1.08em',
                display: 'inline-block',
              }}
            >
              {titleHighlight}
            </span>
          )}
        </h2>
      )}

      {description && (
        <p
          style={{
            margin: 0,
            fontSize: 'clamp(0.95rem, 1.45vw, 1.1rem)',
            lineHeight: 1.62,
            color: 'var(--vy-text-secondary)',
            maxWidth: '650px',
          }}
        >
          {description}
        </p>
      )}
    </div>
  );
}
