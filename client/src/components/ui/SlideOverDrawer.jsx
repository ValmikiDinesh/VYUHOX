import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function SlideOverDrawer({
  isOpen = false,
  onClose,
  title,
  subtitle,
  children,
  width = '480px',
  footer,
  className = '',
  style = {},
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && onClose) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(5, 9, 12, 0.58)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      />

      <div
        className={`vyuhox-slideover-panel ${className}`}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: width,
          height: '100%',
          background: 'var(--vy-bg-surface)',
          borderLeft: '1px solid var(--vy-border-strong)',
          boxShadow: 'var(--vy-shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1,
          animation: 'slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          ...style,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '1px',
            background: 'linear-gradient(90deg, transparent, var(--vy-specular-line), transparent)',
            pointerEvents: 'none',
          }}
        />

        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '16px',
            background: 'var(--vy-bg-subtle)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <h2
              style={{
                fontSize: '1.125rem',
                fontWeight: '700',
                color: 'var(--vy-text-primary)',
                fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
                margin: 0,
                letterSpacing: '-0.02em',
              }}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                style={{
                  fontSize: '0.76rem',
                  color: 'var(--vy-text-secondary)',
                  fontFamily: 'var(--font-sans, Inter, sans-serif)',
                  margin: 0,
                }}
              >
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            style={{
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              color: 'var(--vy-text-secondary)',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
          {children}
        </div>

        {footer && (
          <div
            style={{
              padding: '16px 24px',
              borderTop: '1px solid var(--vy-border-subtle)',
              background: 'var(--vy-bg-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '10px',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
