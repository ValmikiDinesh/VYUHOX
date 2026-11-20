import React, { useEffect, useRef } from 'react';

/**
 * AmbientGoldGrid
 * Procedural spatial coordinate grid background with drifting micro gold embers
 * Lightweight canvas 2D, pause on tab hidden, zero library overhead
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const AmbientGoldGrid = ({
  density = 32, // grid spacing in px
  emberCount = 24,
  opacity = 0.65,
  className = '',
  style = {},
}) => {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = window.devicePixelRatio || 1;
    let rect = canvas.getBoundingClientRect();
    canvas.width = (rect.width || window.innerWidth) * dpr;
    canvas.height = (rect.height || window.innerHeight) * dpr;

    const handleResize = () => {
      if (!canvas) return;
      rect = canvas.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      canvas.width = (rect.width || window.innerWidth) * dpr;
      canvas.height = (rect.height || window.innerHeight) * dpr;
    };
    window.addEventListener('resize', handleResize);

    // Micro gold embers
    const embers = [];
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;

    for (let i = 0; i < emberCount; i++) {
      embers.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.2 - Math.random() * 0.4, // float upwards
        size: 0.8 + Math.random() * 1.6,
        alpha: 0.2 + Math.random() * 0.5,
        pulseSpeed: 0.02 + Math.random() * 0.03,
      });
    }

    let isVisible = true;
    const handleVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let t = 0;
    const render = () => {
      if (!isVisible) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      t += 0.02;
      ctx.save();
      ctx.scale(dpr, dpr);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      ctx.clearRect(0, 0, width, height);

      // 1. Draw Subtle Architectural Grid
      ctx.strokeStyle = 'rgba(244, 241, 234, 0.025)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < width; x += density) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y < height; y += density) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Cross intersections
      ctx.fillStyle = 'rgba(218, 174, 98, 0.12)';
      for (let x = 0; x < width; x += density * 4) {
        for (let y = 0; y < height; y += density * 4) {
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
      }

      // 2. Animate and Draw Drifting Embers
      embers.forEach((emb) => {
        emb.x += emb.vx;
        emb.y += emb.vy;

        // Wrap around boundaries
        if (emb.y < 0) emb.y = height;
        if (emb.y > height) emb.y = 0;
        if (emb.x < 0) emb.x = width;
        if (emb.x > width) emb.x = 0;

        const currentAlpha = emb.alpha * (0.6 + 0.4 * Math.sin(t * emb.pulseSpeed * 20));

        ctx.beginPath();
        ctx.arc(emb.x, emb.y, emb.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(218, 174, 98, ${currentAlpha})`;
        ctx.fill();
      });

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [density, emberCount]);

  return (
    <div
      className={`ambient-gold-grid ${className}`}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity,
        overflow: 'hidden',
        zIndex: 0,
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
    </div>
  );
};

export default AmbientGoldGrid;