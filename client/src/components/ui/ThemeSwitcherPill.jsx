import React, { useState, useEffect } from 'react';
import { Sun, Moon, Sparkles } from 'lucide-react';
import { VYUHOX_THEMES, getActiveTheme, applyTheme } from '../../theme/themeEngine';

const THEME_ICONS = {
  'jade-titanium': Moon,
  'ivory-daylight': Sun,
  'sovereign-carbon': Sparkles,
};

/**
 * ThemeSwitcherPill
 * Sleek 1-click multi-theme switcher for TopBar and Public Header.
 */
export default function ThemeSwitcherPill({ compact = false, onThemeChange }) {
  const [activeTheme, setActiveTheme] = useState(() => getActiveTheme());

  useEffect(() => {
    const handleSync = (e) => {
      if (e?.detail?.theme) {
        setActiveTheme(e.detail.theme);
      }
    };
    window.addEventListener('vyuhox:theme-changed', handleSync);
    return () => window.removeEventListener('vyuhox:theme-changed', handleSync);
  }, []);

  const handleSelect = (themeId) => {
    const next = applyTheme(themeId, { persist: true });
    setActiveTheme(next);
    if (onThemeChange) onThemeChange(next);
  };

  if (compact) {
    const currentIdx = VYUHOX_THEMES.findIndex((t) => t.id === activeTheme);
    const currentObj = VYUHOX_THEMES[currentIdx >= 0 ? currentIdx : 0];
    const nextObj = VYUHOX_THEMES[(currentIdx + 1) % VYUHOX_THEMES.length];
    const Icon = THEME_ICONS[currentObj.id] || Moon;

    return (
      <button
        type="button"
        data-theme-cycle={currentObj.id}
        onClick={() => handleSelect(nextObj.id)}
        title={`Theme: ${currentObj.label} (Click for ${nextObj.label})`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '5px 10px',
          borderRadius: '9999px',
          background: 'var(--vy-bg-subtle)',
          border: '1px solid var(--vy-border-subtle)',
          color: 'var(--vy-text-secondary)',
          fontSize: '0.73rem',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 160ms ease',
        }}
      >
        <Icon size={13} style={{ color: 'var(--vy-accent-primary)' }} />
        <span>{currentObj.shortLabel}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Interface theme"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '2px',
        padding: '3px',
        borderRadius: '9999px',
        background: 'var(--vy-bg-subtle)',
        border: '1px solid var(--vy-border-subtle)',
      }}
    >
      {VYUHOX_THEMES.map((t) => {
        const isSelected = activeTheme === t.id;
        const Icon = THEME_ICONS[t.id] || Moon;
        return (
          <button
            key={t.id}
            type="button"
            data-theme-choice={t.id}
            onClick={() => handleSelect(t.id)}
            title={t.description}
            aria-pressed={isSelected}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 9px',
              borderRadius: '9999px',
              border: isSelected ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
              background: isSelected ? 'var(--vy-accent-soft)' : 'transparent',
              color: isSelected ? 'var(--vy-text-primary)' : 'var(--vy-text-tertiary)',
              fontSize: '0.71rem',
              fontWeight: isSelected ? 600 : 500,
              cursor: 'pointer',
              transition: 'all 150ms cubic-bezier(0.16, 1, 0.3, 1)',
              whiteSpace: 'nowrap',
            }}
          >
            <Icon
              size={12}
              style={{
                color: isSelected ? 'var(--vy-accent-primary)' : 'var(--vy-text-tertiary)',
                flexShrink: 0,
              }}
            />
            <span>{t.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
