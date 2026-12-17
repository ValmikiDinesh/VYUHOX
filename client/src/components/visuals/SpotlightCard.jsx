import React, { useRef, useState } from 'react';

/**
 * SpotlightCard
 * Cursor-reactive card wrapper with theme-adaptive specular border sheen & optional 3D tilt
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const SpotlightCard = ({
  children,
  className = '',
  style = {},
  spotlightColor = 'var(--vy-accent-soft)',
  borderColor = 'var(--vy-border-subtle)',
  tilt = true,
  tiltIntensity = 6,
  glowSize = 350,
  as = 'div',
  onClick,
  ...props
}) => {
  const cardRef = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);
  const [transform, setTransform] = useState('perspective(1000px) rotateX(0deg) rotateY(0deg)');

  const effectiveTilt = tilt === false ? 0 : tiltIntensity;

  const handleMouseMove = (e) => {
    if (typeof window === 'undefined' || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setPosition({ x, y });
    setOpacity(1);

    if (effectiveTilt > 0) {
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = ((y - centerY) / centerY) * -effectiveTilt;
      const rotateY = ((x - centerX) / centerX) * effectiveTilt;
      setTransform(`perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`);
    } else {
      setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg)');
    }
  };

  const handleMouseEnter = () => setOpacity(1);
  const handleMouseLeave = () => {
    setOpacity(0);
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg)');
  };

  const Component = as;

  return (
    <Component
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={`spotlight-card ${className}`}
      style={{
        position: 'relative',
        background: 'var(--vy-bg-elevated)',
        borderRadius: '13px',
        border: `1px solid ${borderColor}`,
        boxShadow: 'var(--vy-shadow-sm)',
        overflow: 'hidden',
        transition: 'transform 0.15s ease-out, border-color 0.2s ease, box-shadow 0.2s ease',
        transform,
        willChange: 'transform',
        ...style,
      }}
      {...props}
    >
      <div
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          inset: 0,
          opacity,
          transition: 'opacity 0.25s ease',
          background: `radial-gradient(${glowSize}px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 80%)`,
        }}
      />

      <div
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          inset: '-1px',
          borderRadius: '14px',
          opacity,
          transition: 'opacity 0.25s ease',
          background: `radial-gradient(220px circle at ${position.x}px ${position.y}px, var(--vy-border-accent), transparent 70%)`,
          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          maskComposite: 'exclude',
          WebkitMaskComposite: 'xor',
          padding: '1px',
        }}
      />

      <div style={{ position: 'relative', zIndex: 1, height: '100%' }}>
        {children}
      </div>
    </Component>
  );
};

export default SpotlightCard;
