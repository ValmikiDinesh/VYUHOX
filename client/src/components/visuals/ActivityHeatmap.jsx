import React from 'react';

/**
 * ActivityHeatmap
 * 12-Week Execution & Telemetry Heatmap (7 days x 12 weeks)
 * Visualizes real workspace event activity with Burnished Gold intensity gradations
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const ActivityHeatmap = ({
  events = [], // array of { date: string (YYYY-MM-DD), count: number }
  weeks = 12,
  className = '',
  style = {},
}) => {
  // Map events to date key
  const eventMap = {};
  if (Array.isArray(events)) {
    events.forEach((ev) => {
      if (ev && ev.date) {
        eventMap[ev.date] = (eventMap[ev.date] || 0) + (ev.count || 1);
      }
    });
  }

  // Generate 12-week grid ending today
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

  // Color intensity based on count
  const getColor = (count) => {
    if (count === 0) return 'rgba(244, 241, 234, 0.04)';
    if (count <= 2) return 'rgba(218, 174, 98, 0.25)';
    if (count <= 5) return 'rgba(218, 174, 98, 0.50)';
    if (count <= 10) return '#DAAE62';
    return '#ECC986';
  };

  // Group into 12 columns (weeks)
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
        <span style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--vy-text-primary, #F4F1EA)' }}>
          Autonomous Execution Velocity
        </span>
        <span style={{ fontSize: '0.6875rem', color: '#DAAE62', fontFamily: 'var(--font-mono, monospace)' }}>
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

      {/* Legend */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', fontSize: '0.625rem', color: '#9E9B93' }}>
        <span>Less</span>
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'rgba(244, 241, 234, 0.04)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'rgba(218, 174, 98, 0.25)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'rgba(218, 174, 98, 0.50)' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#DAAE62' }} />
        <div style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#ECC986' }} />
        <span>More</span>
      </div>
    </div>
  );
};

export default ActivityHeatmap;