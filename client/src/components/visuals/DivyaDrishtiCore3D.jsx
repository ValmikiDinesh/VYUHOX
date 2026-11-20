import React, { useEffect, useRef } from 'react';

/**
 * DivyaDrishtiCore3D
 * Sanjaya Divine Vision Procedural 3D Core Orb
 * 4 Live States:
 *   - 'idle': calm ambient concentric breathing, burnished gold embers
 *   - 'listening': acoustic reactive ripple rings, champagne expansion
 *   - 'thinking': rapid golden dual-ring counter-rotation, synaptic core flash
 *   - 'executing': focused emerald/gold beam pulses, tactical locked matrix
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const DivyaDrishtiCore3D = ({
  state = 'idle', // 'idle' | 'listening' | 'thinking' | 'executing'
  size = 180,
  audioLevel = 0, // 0 to 1 for voice loudness reactive scaling
  interactive = true,
  className = '',
  style = {},
  onClick,
}) => {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let time = 0;
    let isVisible = true;

    const handleVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Particles inside the divine vision sphere
    const particles = [];
    for (let i = 0; i < 36; i++) {
      particles.push({
        angle: (i / 36) * Math.PI * 2,
        dist: 15 + Math.random() * (size * 0.28),
        speed: (0.01 + Math.random() * 0.02) * (i % 2 === 0 ? 1 : -1),
        radius: 1 + Math.random() * 1.5,
      });
    }

    const render = () => {
      if (!isVisible) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      // State speeds
      let stateSpeed = 0.02;
      if (state === 'thinking') stateSpeed = 0.055;
      else if (state === 'executing') stateSpeed = 0.038;
      else if (state === 'listening') stateSpeed = 0.03;

      time += stateSpeed;

      ctx.save();
      ctx.scale(dpr, dpr);
      const cx = size / 2;
      const cy = size / 2;
      ctx.clearRect(0, 0, size, size);

      // Dynamic reactive radius
      const voiceScale = 1 + (audioLevel || 0) * 0.45;
      const baseRadius = (size * 0.22) * voiceScale;

      // Color scheme based on state
      let primaryColor = 'rgba(218, 174, 98, '; // gold
      let coreAccent = '#ECC986';
      if (state === 'executing') {
        primaryColor = 'rgba(34, 197, 139, '; // emerald
        coreAccent = '#22C58B';
      } else if (state === 'thinking') {
        primaryColor = 'rgba(236, 201, 134, '; // champagne intense
        coreAccent = '#FFFFFF';
      }

      // 1. Outer Diffuse Radiance Glow
      const glowGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.3, cx, cy, size * 0.48);
      glowGrad.addColorStop(0, `${primaryColor}0.32)`);
      glowGrad.addColorStop(0.5, `${primaryColor}0.08)`);
      glowGrad.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
      ctx.fill();

      // 2. Concentric Sacred Rings
      const ringCount = 3;
      for (let r = 0; r < ringCount; r++) {
        const ringRadius = baseRadius + r * 14 + Math.sin(time * 2 + r) * 2;
        ctx.save();
        ctx.translate(cx, cy);

        // Counter-rotating rings
        const rotDir = r % 2 === 0 ? 1 : -1;
        ctx.rotate(time * (1 + r * 0.5) * rotDir);

        ctx.beginPath();
        ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `${primaryColor}${0.2 + (r === 0 ? 0.3 : 0.15)})`;
        ctx.lineWidth = r === 0 ? 1.5 : 1;
        ctx.stroke();

        // Dashed tactical ticks
        if (state === 'executing' || state === 'thinking') {
          ctx.beginPath();
          ctx.setLineDash([4, 8]);
          ctx.arc(0, 0, ringRadius + 3, 0, Math.PI * 2);
          ctx.strokeStyle = `${primaryColor}0.3)`;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Floating Internal Synaptic Particles
      particles.forEach((p) => {
        p.angle += p.speed * (state === 'thinking' ? 2.5 : 1);
        const px = cx + Math.cos(p.angle) * p.dist;
        const py = cy + Math.sin(p.angle) * p.dist;

        ctx.beginPath();
        ctx.arc(px, py, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = coreAccent;
        ctx.fill();
      });

      // 4. Central Sacred Eye Core ("Divya Drishti")
      ctx.save();
      ctx.translate(cx, cy);

      const breathingCore = baseRadius * 0.55 + Math.sin(time * 3) * 2;
      const innerGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, breathingCore);
      innerGrad.addColorStop(0, coreAccent);
      innerGrad.addColorStop(0.4, `${primaryColor}0.8)`);
      innerGrad.addColorStop(1, `${primaryColor}0.1)`);
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.arc(0, 0, breathingCore, 0, Math.PI * 2);
      ctx.fill();

      // Diamond Aperture
      ctx.rotate(time * 0.3);
      ctx.strokeStyle = coreAccent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.rect(-breathingCore * 0.4, -breathingCore * 0.4, breathingCore * 0.8, breathingCore * 0.8);
      ctx.stroke();

      ctx.restore();

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [state, size, audioLevel]);

  return (
    <div
      className={`divya-drishti-core ${className}`}
      onClick={onClick}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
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

export default DivyaDrishtiCore3D;