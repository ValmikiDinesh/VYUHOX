import React from 'react';
import { renderSafeIcon } from './renderSafeIcon';

/**
 * ViewTabsBar
 * Sleek executive segmented multi-view switcher with active gold pill indicator.
 * 100% explicit styles, zero uncompiled Tailwind classes.
 * Renders icons safely via renderSafeIcon.
 */
export const ViewTabsBar = ({
  tabs = [],
  activeTab = '',
  onChange = () => {},
  className = '',
  size = 'md',
}) => {
  if (!Array.isArray(tabs) || tabs.length === 0) return null;

  const sizeStyles = {
    sm: { padding: '5px 10px', fontSize: '11px', gap: '6px' },
    md: { padding: '7px 14px', fontSize: '12px', gap: '8px' },
    lg: { padding: '9px 18px', fontSize: '13px', gap: '10px' },
  };

  const currentSize = sizeStyles[size] || sizeStyles.md;

  return (
    <div
      role="tablist"
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '5px',
        gap: '6px',
        borderRadius: '12px',
        background: 'var(--vy-bg-surface, #111114)',
        border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
        backdropFilter: 'blur(12px)',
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
              fontWeight: 500,
              borderRadius: '8px',
              border: isActive
                ? '1px solid var(--vy-border-accent, rgba(218, 174, 98, 0.42))'
                : '1px solid transparent',
              background: isActive
                ? 'rgba(218, 174, 98, 0.14)'
                : 'transparent',
              color: isActive
                ? 'var(--vy-accent-gold-hi, #ECC986)'
                : 'var(--vy-text-secondary, #A1A1AA)',
              boxShadow: isActive
                ? '0 0 14px rgba(218, 174, 98, 0.22)'
                : 'none',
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
                color: isActive ? '#ECC986' : '#A1A1AA',
                style: { flexShrink: 0 },
              })}

            <span>{tab.label}</span>

            {typeof tab.count === 'number' && (
              <span
                style={{
                  marginLeft: '4px',
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontVariantNumeric: 'tabular-nums',
                  background: isActive
                    ? 'rgba(218, 174, 98, 0.28)'
                    : 'rgba(244, 241, 234, 0.08)',
                  color: isActive ? '#F4F1EA' : '#A1A1AA',
                }}
              >
                {tab.count}
              </span>
            )}

            {tab.badge && (
              <span
                style={{
                  marginLeft: '4px',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  fontSize: '9px',
                  fontFamily: 'var(--font-mono, monospace)',
                  textTransform: 'uppercase',
                  background: 'rgba(34, 197, 139, 0.18)',
                  color: '#22C58B',
                  border: '1px solid rgba(34, 197, 139, 0.35)',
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
