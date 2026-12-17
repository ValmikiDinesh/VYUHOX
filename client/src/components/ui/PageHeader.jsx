import React from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * PageHeader - Executive page header with title, breadcrumbs, badge, and action toolbar.
 */
export default function PageHeader({
  title,
  badge,
  description,
  breadcrumbs = [],
  actions,
  className = '',
  style = {},
  ...props
}) {
  return (
    <div
      className={`vyuhox-page-header ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        paddingBottom: '18px',
        borderBottom: '1px solid var(--vy-border-subtle)',
        marginBottom: '22px',
        ...style,
      }}
      {...props}
    >
      {breadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.75rem',
            color: 'var(--vy-text-tertiary)',
            fontFamily: 'var(--font-sans, Inter, sans-serif)',
          }}
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            const crumbColor = isLast ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)';
            return (
              <React.Fragment key={crumb.label || idx}>
                {idx > 0 && <ChevronRight size={12} style={{ opacity: 0.5 }} />}
                {crumb.onClick ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: crumbColor,
                      fontWeight: isLast ? '600' : '500',
                      padding: 0,
                      cursor: 'pointer',
                      fontSize: 'inherit',
                      fontFamily: 'inherit',
                    }}
                  >
                    {crumb.label}
                  </button>
                ) : crumb.href ? (
                  <a
                    href={crumb.href}
                    style={{
                      color: crumbColor,
                      fontWeight: isLast ? '600' : '500',
                      textDecoration: 'none',
                    }}
                  >
                    {crumb.label}
                  </a>
                ) : (
                  <span
                    style={{
                      color: crumbColor,
                      fontWeight: isLast ? '600' : '500',
                    }}
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: '700',
              color: 'var(--vy-text-primary)',
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              letterSpacing: '-0.025em',
              margin: 0,
              lineHeight: 1.25,
            }}
          >
            {title}
          </h1>
          {badge && <div style={{ display: 'flex', alignItems: 'center' }}>{badge}</div>}
        </div>

        {actions && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {actions}
          </div>
        )}
      </div>

      {description && (
        <p
          style={{
            fontSize: '0.85rem',
            color: 'var(--vy-text-secondary)',
            fontFamily: 'var(--font-sans, Inter, sans-serif)',
            margin: '2px 0 0 0',
            maxWidth: '720px',
            lineHeight: 1.5,
          }}
        >
          {description}
        </p>
      )}
    </div>
  );
}
