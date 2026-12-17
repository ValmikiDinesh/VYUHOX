import React from 'react';
import { renderSafeIcon } from './renderSafeIcon';

const SIZE_STYLES = {
  sm: { padding: '5px 11px', fontSize: '11.5px', gap: '6px' },
  md: { padding: '7px 14px', fontSize: '12.5px', gap: '8px' },
  lg: { padding: '9px 18px', fontSize: '13.5px', gap: '10px' },
};

export const ViewTabsBar = ({
  tabs = [],
  activeTab = '',
  onChange = () => {},
  className = '',
  size = 'md',
}) => {
  if (!Array.isArray(tabs) || tabs.length === 0) return null;

  const currentSize = SIZE_STYLES[size] || SIZE_STYLES.md;

  return (
    <div
      role="tablist"
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '4px',
        gap: '4px',
        borderRadius: '11px',
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-border-subtle)',
        boxShadow: 'var(--vy-shadow-sm)',
        overflowX: 'auto',
        maxWidth: '100%',
      }}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              appearance: 'none',
              fontFamily: 'inherit',
              fontWeight: isActive ? 600 : 500,
              borderRadius: '8px',
              border: isActive
                ? '1px solid var(--vy-border-accent)'
                : '1px solid transparent',
              background: isActive ? 'var(--vy-accent-soft)' : 'transparent',
              color: isActive ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
              cursor: 'pointer',
              userSelect: 'none',
              whiteSpace: 'nowrap',
              transition: 'all 160ms cubic-bezier(0.16, 1, 0.3, 1)',
              ...currentSize,
            }}
          >
            {tab.icon &&
              renderSafeIcon(tab.icon, {
                size: size === 'sm' ? 13 : 15,
                color: isActive ? 'var(--vy-accent-primary)' : 'var(--vy-text-tertiary)',
                style: { flexShrink: 0 },
              })}

            <span>{tab.label}</span>

            {typeof tab.count === 'number' && (
              <span
                style={{
                  marginLeft: '3px',
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontVariantNumeric: 'tabular-nums',
                  background: isActive ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                  color: isActive ? 'var(--vy-accent-hi)' : 'var(--vy-text-tertiary)',
                  border: isActive ? '1px solid var(--vy-border-accent)' : '1px solid var(--vy-border-subtle)',
                }}
              >
                {tab.count}
              </span>
            )}

            {tab.badge && (
              <span
                style={{
                  marginLeft: '3px',
                  padding: '1px 6px',
                  borderRadius: '5px',
                  fontSize: '9.5px',
                  fontFamily: 'var(--font-mono, monospace)',
                  textTransform: 'uppercase',
                  background: 'rgba(34, 197, 139, 0.14)',
                  color: 'var(--vy-status-live)',
                  border: '1px solid rgba(34, 197, 139, 0.30)',
                }}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default ViewTabsBar;
