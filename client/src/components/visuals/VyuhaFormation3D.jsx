import React, { useEffect, useRef } from 'react';
import { getThemeCanvasPalette } from '../../theme/themeEngine';

/**
 * VyuhaFormation3D
 * Procedural HTML5 3D Orbital Strategic-Formation Rings (Theme-Reactive)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const VyuhaFormation3D = ({
  width = '100%',
  height = '420px',
  interactive = true,
  ringCount = 4,
  nodeCount = 28,
  glowColor = null,
  className = '',
  style = {},
}) => {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
  const paletteRef = useRef(getThemeCanvasPalette());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    paletteRef.current = getThemeCanvasPalette();

    const handleThemeChange = (e) => {
      paletteRef.current = e?.detail?.palette || getThemeCanvasPalette();
    };
    window.addEventListener('vyuhox:theme-changed', handleThemeChange);

    const canvas = canvasRef.current;
    if (!canvas) return () => window.removeEventListener('vyuhox:theme-changed', handleThemeChange);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => window.removeEventListener('vyuhox:theme-changed', handleThemeChange);

    let dpr = window.devicePixelRatio || 1;
    let rect = canvas.getBoundingClientRect();
    canvas.width = (rect.width || 400) * dpr;
    canvas.height = (rect.height || 420) * dpr;

    const handleResize = () => {
      if (!canvas) return;
      rect = canvas.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      canvas.width = (rect.width || 400) * dpr;
      canvas.height = (rect.height || 420) * dpr;
    };
    window.addEventListener('resize', handleResize);

    const handleMouseMove = (e) => {
      if (!interactive || !canvas) return;
      const r = canvas.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      mouseRef.current.targetX = nx * 0.35;
      mouseRef.current.targetY = ny * 0.35;
    };
    if (interactive) {
      window.addEventListener('mousemove', handleMouseMove);
    }

    const nodes = [];
    for (let i = 0; i < nodeCount; i++) {
      const ringIndex = i % ringCount;
      const radius = 60 + ringIndex * 42;
      const angle = (i / nodeCount) * Math.PI * 2 + (ringIndex * Math.PI) / 4;
      const speed = (0.003 + (ringIndex % 2 === 0 ? 1 : -1) * 0.002) * (1 + ringIndex * 0.2);
      nodes.push({
        ringIndex,
        baseRadius: radius,
        angle,
        speed,
        zOffset: Math.sin(i * 1.3) * 30,
        size: 2.2 + (i % 3) * 0.8,
        pulse: Math.random() * Math.PI * 2,
      });
    }

    let time = 0;
    let isVisible = true;

    const handleVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const render = () => {
      if (!isVisible) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const pal = paletteRef.current;
      time += 0.015;
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.08;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.08;

      ctx.save();
      ctx.scale(dpr, dpr);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cx = w / 2;
      const cy = h / 2;

      ctx.clearRect(0, 0, w, h);

      const pitch = 0.85 + mouseRef.current.y;
      const yaw = mouseRef.current.x;

      for (let r = 0; r < ringCount; r++) {
        const radius = 60 + r * 42;
        ctx.beginPath();
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(yaw * 0.2);
        ctx.scale(1, Math.cos(pitch));

        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.strokeStyle = r === 0
          ? `${pal.primaryRgbaPrefix}0.48)`
          : `${pal.primaryRgbaPrefix}${0.14 + (1 - r / ringCount) * 0.16})`;
        ctx.lineWidth = r === 0 ? 1.5 : 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.setLineDash([8, 16]);
        ctx.lineDashOffset = -time * 20 * (r % 2 === 0 ? 1 : -1);
        ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
        ctx.strokeStyle = `${pal.hiRgbaPrefix}0.22)`;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, cy);
      const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 48);
      coreGrad.addColorStop(0, `${pal.primaryRgbaPrefix}0.34)`);
      coreGrad.addColorStop(0.5, `${pal.primaryRgbaPrefix}0.08)`);
      coreGrad.addColorStop(1, pal.fadeZeroRgba);
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 0.2);
      ctx.strokeStyle = glowColor || pal.primaryHiHex;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.rect(-10, -10, 20, 20);
      ctx.stroke();
      ctx.restore();

      const projectedNodes = [];
      nodes.forEach((node) => {
        node.angle += node.speed;
        const currentRadius = node.baseRadius + Math.sin(time + node.ringIndex) * 3;
        const x3d = Math.cos(node.angle) * currentRadius;
        const y3d = Math.sin(node.angle) * currentRadius;
        const z3d = node.zOffset + Math.cos(time * 1.5 + node.pulse) * 12;

        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const yRot = y3d * cosP - z3d * sinP;
        const zRot = y3d * sinP + z3d * cosP;

        const fov = 350;
        const scale = fov / (fov + zRot);
        const projX = cx + x3d * scale;
        const projY = cy + yRot * scale;

        projectedNodes.push({ x: projX, y: projY, scale, z: zRot, node });
      });

      projectedNodes.sort((a, b) => b.z - a.z);

      ctx.lineWidth = 0.75;
      for (let i = 0; i < projectedNodes.length; i++) {
        for (let j = i + 1; j < projectedNodes.length; j++) {
          const p1 = projectedNodes[i];
          const p2 = projectedNodes[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 65) {
            const alpha = (1 - dist / 65) * 0.28 * p1.scale * p2.scale;
            ctx.strokeStyle = `${pal.primaryRgbaPrefix}${alpha})`;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }

      projectedNodes.forEach((p) => {
        const pulseAlpha = 0.5 + 0.5 * Math.sin(time * 3 + p.node.pulse);
        const radius = Math.max(1, p.node.size * p.scale);

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 2.8, 0, Math.PI * 2);
        ctx.fillStyle = `${pal.primaryRgbaPrefix}${0.16 * pulseAlpha * p.scale})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = p.node.ringIndex === 0 ? pal.primaryHiHex : pal.primaryHex;
        ctx.fill();
      });

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('vyuhox:theme-changed', handleThemeChange);
      if (interactive) window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [interactive, ringCount, nodeCount, glowColor]);

  return (
    <div
      className={`vyuha-formation-container ${className}`}
      style={{
        position: 'relative',
        width,
        height,
        overflow: 'hidden',
        pointerEvents: interactive ? 'auto' : 'none',
        ...style,
      }}
    >
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
};

export default VyuhaFormation3D;
