import React, { useEffect, useState } from 'react';

/**
 * AnimatedCounter
 * Executive rolling odometer counter in JetBrains Mono / tabular-nums
 * Supports numeric interpolation with easeOutExpo curve
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const AnimatedCounter = ({
  value = 0,
  duration = 1200,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
  style = {},
}) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplayValue(value);
      return;
    }

    const target = Number(value) || 0;
    const startValue = displayValue;
    const startTime = performance.now();

    let animId;

    const easeOutExpo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutExpo(progress);

      const current = startValue + (target - startValue) * eased;
      setDisplayValue(current);

      if (progress < 1) {
        animId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    animId = requestAnimationFrame(step);

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [value, duration]);

  const formatted = decimals > 0
    ? displayValue.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : Math.round(displayValue).toLocaleString('en-US');

  return (
    <span
      className={`animated-counter tabular-nums ${className}`}
      style={{
        fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
        fontVariantNumeric: 'tabular-nums',
        letterSpacing: '-0.02em',
        ...style,
      }}
    >
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export default AnimatedCounter;