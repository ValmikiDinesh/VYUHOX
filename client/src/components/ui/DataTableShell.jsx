import React from 'react';
import { Inbox } from 'lucide-react';
import { renderSafeIcon } from './renderSafeIcon';

/**
 * DataTableShell - High-density executive tabular data container
 * Features: Obsidian surface (#0D1119), hairline cell borders, monospace numeric columns, hover highlight.
 */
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
        background: 'var(--surface-base, #0D1119)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '12px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))',
        ...style,
      }}
      {...props}
    >
      {/* Specular hairline top reflection */}
      <div
        style={{
          height: '1px',
          width: '100%',
          background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.16), transparent)',
        }}
      />

      {/* Optional Top Action Toolbar */}
      {headerActions && (
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            background: 'rgba(255, 255, 255, 0.01)',
          }}
        >
          {headerActions}
        </div>
      )}

      {/* Table Container */}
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
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(255, 255, 255, 0.02)',
              }}
            >
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{
                    padding: '12px 16px',
                    fontSize: '0.72rem',
                    fontWeight: '600',
                    color: 'var(--text-tertiary, #64748B)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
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
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#94A3B8' }}>
                    <div
                      style={{
                        width: '16px',
                        height: '16px',
                        border: '2px solid rgba(56, 189, 248, 0.3)',
                        borderTopColor: '#38BDF8',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                      }}
                    />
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
                      color: 'var(--text-tertiary, #64748B)',
                    }}
                  >
                    {renderSafeIcon(EmptyIcon, { size: 28, style: { opacity: 0.5 } })}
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
                      borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                      transition: 'background 0.12s ease',
                      cursor: onRowClick ? 'pointer' : 'default',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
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
                            color: '#EDEDED',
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

      {/* Optional Footer */}
      {footer && (
        <div
          style={{
            padding: '10px 16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            background: 'rgba(255, 255, 255, 0.01)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.75rem',
            color: 'var(--text-tertiary, #64748B)',
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
