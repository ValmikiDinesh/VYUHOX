import React, { useState } from 'react';

/**
 * SparklineChart
 * Lightweight SVG micro-chart with gradient area fill and live hover telemetry.
 * Driven strictly by real data arrays (no hardcoded static points).
 */
export const SparklineChart = ({
  data = [],
  width = 120,
  height = 36,
  color = '#6366F1',
  fillOpacity = 0.18,
  strokeWidth = 2,
  showDot = true,
  showGradient = true,
  label = '',
  unit = '',
  className = '',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);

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

  const gradId = `spark-grad-${Math.random().toString(36).substr(2, 6)}`;
  const activePt = hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div
      className={`relative inline-flex items-center select-none ${className}`}
      style={{ width, height }}
      onMouseLeave={() => setHoveredIdx(null)}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={fillOpacity} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>

        {showGradient && (
          <path d={areaD} fill={`url(#${gradId})`} />
        )}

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
            fill="#F8FAFC"
            stroke={color}
            strokeWidth={2}
            className="transition-transform duration-100"
          />
        )}

        {/* Hover interaction targets */}
        {points.map((pt, idx) => (
          <rect
            key={idx}
            x={pt.x - usableWidth / (points.length * 2)}
            y={0}
            width={usableWidth / points.length}
            height={height}
            fill="transparent"
            onMouseEnter={() => setHoveredIdx(idx)}
            className="cursor-crosshair"
          />
        ))}
      </svg>

      {hoveredIdx !== null && activePt && (
        <div
          className="absolute pointer-events-none -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums whitespace-nowrap shadow-lg border"
          style={{
            backgroundColor: '#0D1119',
            borderColor: 'rgba(255,255,255,0.12)',
            color: '#F8FAFC',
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
