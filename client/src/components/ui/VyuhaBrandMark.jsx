import React from 'react';

/**
 * VyuhaBrandMark
 * Geometric Strategic Formation (Vyuha Chakra) Vector Emblem.
 * Inherits current theme primary/highlight tokens cleanly.
 */
export default function VyuhaBrandMark({ size = 34, onClick, title = 'VYUHOX' }) {
  return (
    <div
      onClick={onClick}
      title={title}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.26)}px`,
        background: 'var(--vy-bg-elevated)',
        border: '1px solid var(--vy-border-accent)',
        boxShadow: 'inset 0 1px 0 var(--vy-specular-line), 0 4px 14px var(--vy-accent-soft)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), border-color 160ms ease',
      }}
    >
      <svg
        width={Math.round(size * 0.66)}
        height={Math.round(size * 0.66)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M12 2.25L21.75 12L12 21.75L2.25 12L12 2.25Z"
          stroke="var(--vy-accent-primary)"
          strokeWidth="1.9"
        />
        <path
          d="M12 6.6L17.4 12L12 17.4L6.6 12L12 6.6Z"
          fill="var(--vy-accent-soft)"
          stroke="var(--vy-accent-hi)"
          strokeWidth="1.5"
        />
        <circle cx="12" cy="12" r="2.1" fill="var(--vy-text-primary)" />
      </svg>
    </div>
  );
}
