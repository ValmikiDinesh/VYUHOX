import React from 'react';
import Badge from './Badge';

export default function SectionHeader({
  badge,
  badgeVariant = 'indigo',
  badgeDot = true,
  title,
  titleHighlight,
  description,
  align = 'center',
  maxWidth = '760px',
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
            fontSize: 'clamp(1.75rem, 3.5vw, 2.75rem)',
            fontWeight: '700',
            lineHeight: 1.15,
            letterSpacing: '-0.03em',
            color: '#F8FAFC',
          }}
        >
          {title}{' '}
          {titleHighlight && (
            <span
              style={{
                background: 'linear-gradient(135deg, #ECC986 0%, #ECC986 50%, #ECC986 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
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
            fontSize: 'clamp(0.95rem, 1.5vw, 1.125rem)',
            lineHeight: 1.6,
            color: '#94A3B8',
            maxWidth: '640px',
          }}
        >
          {description}
        </p>
      )}
    </div>
  );
}
