import React from 'react';

/**
 * GrowthRadarChart
 * 6-Axis Procedural SVG Spider / Radar Chart (Theme-Adaptive)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const GrowthRadarChart = ({
  data = null,
  telemetry = null,
  size = 320,
  showLabels = true,
  className = '',
  style = {},
}) => {
  const axes = [
    { key: 'speedToLead', label: 'Speed to Lead' },
    { key: 'contentVelocity', label: 'Content Velocity' },
    { key: 'roasEfficiency', label: 'ROAS Efficiency' },
    { key: 'pipelineHealth', label: 'Pipeline Health' },
    { key: 'aiAutonomy', label: 'AI Autonomy' },
    { key: 'omnichannelReach', label: 'Omnichannel' },
  ];

  let resolvedData = data;
  if (!resolvedData) {
    if (telemetry) {
      const leads = telemetry?.leads?.totalLeads || 0;
      const verified = telemetry?.leads?.verifiedLeads || 0;
      const ads = telemetry?.ads?.activeCampaigns || 0;
      const unread = telemetry?.inbox?.unreadCount || 0;
      const posts = telemetry?.social?.totalPosts || 0;

      resolvedData = [
        { axis: 'Speed to Lead', value: Math.min(100, unread === 0 ? 95 : Math.max(20, 100 - unread * 10)) },
        { axis: 'Content Velocity', value: Math.min(100, posts * 12 + ads * 10) },
        { axis: 'ROAS Efficiency', value: Math.min(100, ads > 0 ? 78 : 0) },
        { axis: 'Pipeline Health', value: Math.min(100, leads > 0 ? (verified / leads) * 100 : 0) },
        { axis: 'AI Autonomy', value: 85 },
        { axis: 'Omnichannel', value: Math.min(100, (leads > 0 ? 30 : 0) + (ads > 0 ? 35 : 0) + (posts > 0 ? 35 : 0)) },
      ];
    } else {
      resolvedData = axes.map((a) => ({ axis: a.label, value: 0 }));
    }
  }

  const isAllZero = resolvedData.every((d) => !d.value || d.value === 0);

  const radius = size * 0.38;
  const cx = size / 2;
  const cy = size / 2;
  const totalAxes = resolvedData.length;
  const angleStep = (Math.PI * 2) / totalAxes;
  const levels = [0.2, 0.4, 0.6, 0.8, 1.0];

  const points = resolvedData.map((d, i) => {
    const angle = i * angleStep - Math.PI / 2;
    const valRatio = Math.max(0, Math.min(100, d.value || 0)) / 100;
    const r = radius * valRatio;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      rawAngle: angle,
      label: d.axis,
      val: d.value,
    };
  });

  const polygonPath = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div
      className={`growth-radar-chart ${className}`}
      style={{
        position: 'relative',
        width: `${size}px`,
        height: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {levels.map((lvl, idx) => {
          const ringPoints = Array.from({ length: totalAxes })
            .map((_, i) => {
              const angle = i * angleStep - Math.PI / 2;
              const r = radius * lvl;
              return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
            })
            .join(' ');

          return (
            <polygon
              key={`web-${idx}`}
              points={ringPoints}
              fill="none"
              stroke="var(--vy-border-subtle)"
              strokeWidth="1"
            />
          );
        })}

        {Array.from({ length: totalAxes }).map((_, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const ex = cx + radius * Math.cos(angle);
          const ey = cy + radius * Math.sin(angle);
          return (
            <line
              key={`axis-${i}`}
              x1={cx}
              y1={cy}
              x2={ex}
              y2={ey}
              stroke="var(--vy-border-strong)"
              strokeWidth="1"
            />
          );
        })}

        {!isAllZero && (
          <>
            <polygon
              points={polygonPath}
              fill="var(--vy-accent-soft)"
              stroke="var(--vy-accent-primary)"
              strokeWidth="1.8"
            />
            {points.map((p, idx) => (
              <circle
                key={`dot-${idx}`}
                cx={p.x}
                cy={p.y}
                r="3.5"
                fill="var(--vy-accent-hi)"
                stroke="var(--vy-bg-canvas)"
                strokeWidth="1.5"
              />
            ))}
          </>
        )}

        {showLabels &&
          points.map((p, idx) => {
            const labelDist = radius + 18;
            const lx = cx + labelDist * Math.cos(p.rawAngle);
            const ly = cy + labelDist * Math.sin(p.rawAngle);
            const isTop = Math.abs(Math.sin(p.rawAngle) + 1) < 0.2;
            const isBottom = Math.abs(Math.sin(p.rawAngle) - 1) < 0.2;
            let textAnchor = 'middle';
            if (!isTop && !isBottom) {
              textAnchor = Math.cos(p.rawAngle) > 0 ? 'start' : 'end';
            }

            return (
              <text
                key={`label-${idx}`}
                x={lx}
                y={ly + 4}
                textAnchor={textAnchor}
                fill="var(--vy-text-secondary)"
                fontSize="9.5"
                fontFamily="var(--font-sans, sans-serif)"
                fontWeight="500"
              >
                {p.label}
              </text>
            );
          })}
      </svg>

      {isAllZero && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '24px',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--vy-accent-primary)', marginBottom: '2px' }}>
            Awaiting Growth Signals
          </div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-secondary)', maxWidth: '165px' }}>
            Launch campaigns or sync CRM leads to generate live radar.
          </div>
        </div>
      )}
    </div>
  );
};

export default GrowthRadarChart;
