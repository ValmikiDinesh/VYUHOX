import React from 'react';

/**
 * ActivityHeatmap
 * 12-Week Execution & Telemetry Heatmap (Theme-Adaptive)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const ActivityHeatmap = ({
  events = [],
  weeks = 12,
  className = '',
  style = {},
}) => {
  const eventMap = {};
  if (Array.isArray(events)) {
    events.forEach((ev) => {
      if (ev && ev.date) {
        eventMap[ev.date] = (eventMap[ev.date] || 0) + (ev.count || 1);
      }
    });
  }

  const totalDays = weeks * 7;
  const days = [];
  const now = new Date();

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const count = eventMap[dateStr] || 0;
    days.push({
      date: dateStr,
      count,
      dayOfWeek: d.getDay(),
    });
  }

  const getColor = (count) => {
    if (count === 0) return 'var(--vy-bg-subtle)';
    if (count <= 2) return 'color-mix(in srgb, var(--vy-accent-primary) 26%, transparent)';
    if (count <= 5) return 'color-mix(in srgb, var(--vy-accent-primary) 54%, transparent)';
    if (count <= 10) return 'var(--vy-accent-primary)';
    return 'var(--vy-accent-hi)';
  };

  const columns = [];
  for (let w = 0; w < weeks; w++) {
    columns.push(days.slice(w * 7, (w + 1) * 7));
  }

  const totalActions = days.reduce((sum, d) => sum + d.count, 0);

  return (
    <div
      className={`activity-heatmap ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--vy-text-primary)' }}>
          Autonomous Execution Velocity
        </span>
        <span style={{ fontSize: '0.6875rem', color: 'var(--vy-accent-primary)', fontFamily: 'var(--font-mono, monospace)' }}>
          {totalActions} events / 12w
        </span>
      </div>

      <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
        {columns.map((col, wIdx) => (
          <div key={`col-${wIdx}`} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {col.map((cell, dIdx) => (
              <div
                key={`cell-${wIdx}-${dIdx}`}
                title={`${cell.date}: ${cell.count} actions`}
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: getColor(cell.count),
                  transition: 'background 0.15s ease',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', fontSize: '0.625rem', color: 'var(--vy-text-secondary)' }}>
        <span>Less</span>
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--vy-bg-subtle)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'color-mix(in srgb, var(--vy-accent-primary) 26%, transparent)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'color-mix(in srgb, var(--vy-accent-primary) 54%, transparent)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--vy-accent-primary)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--vy-accent-hi)' }} />
        <span>More</span>
      </div>
    </div>
  );
};

export default ActivityHeatmap;
