import React, { useRef, useState } from 'react';

/**
 * SpotlightCard
 * Luxury cursor-reactive card wrapper with gold hairline border sheen & subtle 3D tilt
 * Option A (Sovereign Carbon + Burnished Gold)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const SpotlightCard = ({
  children,
  className = '',
  style = {},
  spotlightColor = 'rgba(218, 174, 98, 0.14)',
  borderColor = 'rgba(244, 241, 234, 0.08)',
  tilt = true,
  tiltIntensity = 8,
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

  const handleMouseEnter = () => {
    setOpacity(1);
  };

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
        background: 'var(--surface-2, #18181D)',
        borderRadius: '12px',
        border: `1px solid ${borderColor}`,
        overflow: 'hidden',
        transition: 'transform 0.15s ease-out, border-color 0.2s ease',
        transform,
        willChange: 'transform',
        ...style,
      }}
      {...props}
    >
      {/* Dynamic Cursor Spotlight Radial Mask */}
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

      {/* Dynamic Specular Border Sheen */}
      <div
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          inset: '-1px',
          borderRadius: '13px',
          opacity,
          transition: 'opacity 0.25s ease',
          background: `radial-gradient(220px circle at ${position.x}px ${position.y}px, rgba(218, 174, 98, 0.45), transparent 70%)`,
          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          maskComposite: 'exclude',
          WebkitMaskComposite: 'xor',
          padding: '1px',
        }}
      />

      {/* Card Content */}
      <div style={{ position: 'relative', zIndex: 1, height: '100%' }}>
        {children}
      </div>
    </Component>
  );
};

export default SpotlightCard;