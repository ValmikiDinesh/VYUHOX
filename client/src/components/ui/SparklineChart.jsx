import React, { useState, useId } from 'react';

export const SparklineChart = ({
  data = [],
  width = 120,
  height = 36,
  color = 'var(--vy-accent-primary)',
  fillOpacity = 0.18,
  strokeWidth = 2,
  showDot = true,
  showGradient = true,
  label = '',
  unit = '',
  className = '',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const reactId = useId();
  const gradId = `spark-grad-${String(reactId).replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const values = Array.isArray(data) && data.length > 0 ? data.map(Number) : [0, 0];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 1;

  const paddingX = 4;
  const paddingY = 6;
  const usableWidth = Math.max(10, width - paddingX * 2);
  const usableHeight = Math.max(10, height - paddingY * 2);

  const points = values.map((val, idx) => {
    const x = paddingX + (idx / Math.max(1, values.length - 1)) * usableWidth;
    const y = height - paddingY - ((val - minVal) / range) * usableHeight;
    return { x, y, val };
  });

  const pathD = points.reduce((acc, pt, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`, '');
  const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;

  const activePt = hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div
      className={className}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        userSelect: 'none',
        width,
        height,
      }}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={fillOpacity} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>

        {showGradient && <path d={areaD} fill={`url(#${gradId})`} />}

        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {showDot && activePt && (
          <circle
            cx={activePt.x}
            cy={activePt.y}
            r={3}
            fill="var(--vy-bg-surface)"
            stroke={color}
            strokeWidth={2}
          />
        )}

        {points.map((pt, idx) => (
          <rect
            key={idx}
            x={pt.x - usableWidth / (points.length * 2)}
            y={0}
            width={usableWidth / points.length}
            height={height}
            fill="transparent"
            onMouseEnter={() => setHoveredIdx(idx)}
            style={{ cursor: 'crosshair' }}
          />
        ))}
      </svg>

      {hoveredIdx !== null && activePt && (
        <div
          className="tabular-nums"
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            top: '-28px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '2px 7px',
            borderRadius: '6px',
            fontSize: '10.5px',
            fontFamily: 'var(--font-mono, monospace)',
            whiteSpace: 'nowrap',
            backgroundColor: 'var(--vy-bg-overlay)',
            border: '1px solid var(--vy-border-strong)',
            color: 'var(--vy-text-primary)',
            boxShadow: 'var(--vy-shadow-sm)',
            zIndex: 10,
          }}
        >
          {label ? `${label}: ` : ''}
          {activePt.val.toLocaleString()}
          {unit ? ` ${unit}` : ''}
        </div>
      )}
    </div>
  );
};

export default SparklineChart;
