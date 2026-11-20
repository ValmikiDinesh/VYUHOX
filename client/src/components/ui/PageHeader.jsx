import React from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * PageHeader - Executive page header with title, breadcrumbs, badge, and action toolbar.
 * Styled with Plus Jakarta Sans title, refined slate description, and clean hairline separation.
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
        paddingBottom: '20px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        marginBottom: '24px',
        ...style,
      }}
      {...props}
    >
      {/* Breadcrumbs Row */}
      {breadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.75rem',
            color: 'var(--text-tertiary, #64748B)',
            fontFamily: 'var(--font-sans, Inter, sans-serif)',
          }}
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.label || idx}>
                {idx > 0 && <ChevronRight size={12} style={{ opacity: 0.5 }} />}
                {crumb.onClick ? (
                  <button
                    onClick={crumb.onClick}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: isLast ? '#F8FAFC' : '#94A3B8',
                      fontWeight: isLast ? '600' : '500',
                      padding: 0,
                      cursor: 'pointer',
                      fontSize: 'inherit',
                      fontFamily: 'inherit',
                      transition: 'color 0.15s',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#FFFFFF')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = isLast ? '#F8FAFC' : '#94A3B8')}
                  >
                    {crumb.label}
                  </button>
                ) : crumb.href ? (
                  <a
                    href={crumb.href}
                    style={{
                      color: isLast ? '#F8FAFC' : '#94A3B8',
                      fontWeight: isLast ? '600' : '500',
                      textDecoration: 'none',
                      transition: 'color 0.15s',
                    }}
                  >
                    {crumb.label}
                  </a>
                ) : (
                  <span
                    style={{
                      color: isLast ? '#F8FAFC' : '#94A3B8',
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

      {/* Main Title Row & Actions */}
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
              color: '#FFFFFF',
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              letterSpacing: '-0.025em',
              margin: 0,
              lineHeight: 1.25,
            }}
          >
            {title}
          </h1>
          {badge && (
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {badge}
            </div>
          )}
        </div>

        {actions && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            {actions}
          </div>
        )}
      </div>

      {/* Description */}
      {description && (
        <p
          style={{
            fontSize: '0.85rem',
            color: 'var(--text-secondary, #94A3B8)',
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
