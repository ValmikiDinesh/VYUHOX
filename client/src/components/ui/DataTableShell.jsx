import React from 'react';
import { Inbox } from 'lucide-react';
import { renderSafeIcon } from './renderSafeIcon';

export default function DataTableShell({
  columns = [],
  data = [],
  keyField = 'id',
  emptyMessage = 'No records found',
  emptyIcon: EmptyIcon = Inbox,
  loading = false,
  onRowClick,
  headerActions,
  footer,
  className = '',
  style = {},
  ...props
}) {
  return (
    <div
      className={`vyuhox-data-table-shell ${className}`}
      style={{
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-border-subtle)',
        borderRadius: '13px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: 'var(--vy-shadow-sm)',
        ...style,
      }}
      {...props}
    >
      <div
        style={{
          height: '1px',
          width: '100%',
          background: 'linear-gradient(90deg, transparent, var(--vy-specular-line), transparent)',
        }}
      />

      {headerActions && (
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            background: 'var(--vy-bg-subtle)',
          }}
        >
          {headerActions}
        </div>
      )}

      <div style={{ overflowX: 'auto', width: '100%' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            textAlign: 'left',
            fontSize: '0.8125rem',
            fontFamily: 'var(--font-sans, Inter, sans-serif)',
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: '1px solid var(--vy-border-subtle)',
                background: 'var(--vy-bg-subtle)',
              }}
            >
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{
                    padding: '12px 16px',
                    fontSize: '0.71rem',
                    fontWeight: '600',
                    color: 'var(--vy-text-tertiary)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.055em',
                    width: col.width || 'auto',
                    textAlign: col.align || (col.isNumeric ? 'right' : 'left'),
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} style={{ padding: '48px 16px', textAlign: 'center' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'var(--vy-text-secondary)' }}>
                    <span>Loading data...</span>
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ padding: '48px 16px', textAlign: 'center' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      color: 'var(--vy-text-tertiary)',
                    }}
                  >
                    {renderSafeIcon(EmptyIcon, { size: 28, style: { opacity: 0.55 } })}
                    <span style={{ fontSize: '0.85rem' }}>{emptyMessage}</span>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, index) => {
                const key = row[keyField] ?? row._id ?? row.id ?? index;
                return (
                  <tr
                    key={key}
                    onClick={() => onRowClick && onRowClick(row)}
                    style={{
                      borderBottom: '1px solid var(--vy-border-subtle)',
                      transition: 'background 0.12s ease',
                      cursor: onRowClick ? 'pointer' : 'default',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--vy-bg-hover)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    {columns.map((col) => {
                      const value = row[col.key];
                      const rendered = col.render ? col.render(value, row, index) : value;
                      return (
                        <td
                          key={col.key}
                          className={col.isNumeric ? 'tabular-nums' : ''}
                          style={{
                            padding: '12px 16px',
                            color: 'var(--vy-text-primary)',
                            textAlign: col.align || (col.isNumeric ? 'right' : 'left'),
                            fontFamily: col.isNumeric ? 'var(--font-mono, "JetBrains Mono", monospace)' : 'inherit',
                            fontSize: '0.8125rem',
                          }}
                        >
                          {rendered ?? '—'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {footer && (
        <div
          style={{
            padding: '10px 16px',
            borderTop: '1px solid var(--vy-border-subtle)',
            background: 'var(--vy-bg-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.75rem',
            color: 'var(--vy-text-tertiary)',
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
