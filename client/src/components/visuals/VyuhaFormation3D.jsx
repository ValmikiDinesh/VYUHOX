import React, { useEffect, useRef } from 'react';

/**
 * VyuhaFormation3D
 * Procedural HTML5 3D Orbital Battle-Formation Rings
 * Concentric depth, interactive parallax, glowing node constellations
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const VyuhaFormation3D = ({
  width = '100%',
  height = '420px',
  interactive = true,
  ringCount = 4,
  nodeCount = 28,
  glowColor = '#DAAE62',
  className = '',
  style = {},
}) => {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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

    // Node particle constellation in 3D polar coordinates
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

      time += 0.015;
      // Smooth mouse lerp
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.08;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.08;

      ctx.save();
      ctx.scale(dpr, dpr);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cx = w / 2;
      const cy = h / 2;

      ctx.clearRect(0, 0, w, h);

      // Pitch & Yaw 3D tilt
      const pitch = 0.85 + mouseRef.current.y;
      const yaw = mouseRef.current.x;

      // 1. Draw Concentric Orbital Battle Rings (Vyuha)
      for (let r = 0; r < ringCount; r++) {
        const radius = 60 + r * 42;
        ctx.beginPath();
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(yaw * 0.2);
        ctx.scale(1, Math.cos(pitch));

        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.strokeStyle = r === 0
          ? 'rgba(218, 174, 98, 0.45)'
          : `rgba(218, 174, 98, ${0.12 + (1 - r / ringCount) * 0.15})`;
        ctx.lineWidth = r === 0 ? 1.5 : 1;
        ctx.stroke();

        // Subtle dash accent overlay
        ctx.beginPath();
        ctx.setLineDash([8, 16]);
        ctx.lineDashOffset = -time * 20 * (r % 2 === 0 ? 1 : -1);
        ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(236, 201, 134, 0.18)';
        ctx.stroke();
        ctx.restore();
      }

      // 2. Central Core Flare
      ctx.save();
      ctx.translate(cx, cy);
      const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 48);
      coreGrad.addColorStop(0, 'rgba(218, 174, 98, 0.35)');
      coreGrad.addColorStop(0.5, 'rgba(218, 174, 98, 0.08)');
      coreGrad.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();

      // Golden central diamond insignia
      ctx.rotate(time * 0.2);
      ctx.strokeStyle = '#ECC986';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.rect(-10, -10, 20, 20);
      ctx.stroke();
      ctx.restore();

      // 3. Project and draw 3D Constellation Nodes
      const projectedNodes = [];
      nodes.forEach((node) => {
        node.angle += node.speed;
        const currentRadius = node.baseRadius + Math.sin(time + node.ringIndex) * 3;
        // 3D coordinates
        const x3d = Math.cos(node.angle) * currentRadius;
        const y3d = Math.sin(node.angle) * currentRadius;
        const z3d = node.zOffset + Math.cos(time * 1.5 + node.pulse) * 12;

        // Apply pitch (rotation around X) and yaw (rotation around Y)
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const yRot = y3d * cosP - z3d * sinP;
        const zRot = y3d * sinP + z3d * cosP;

        const fov = 350;
        const scale = fov / (fov + zRot);
        const projX = cx + x3d * scale;
        const projY = cy + yRot * scale;

        projectedNodes.push({
          x: projX,
          y: projY,
          scale,
          z: zRot,
          node,
        });
      });

      // Sort by Z for realistic depth
      projectedNodes.sort((a, b) => b.z - a.z);

      // Connect near neighbors with golden filament lines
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
            ctx.strokeStyle = `rgba(218, 174, 98, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }

      // Draw each node
      projectedNodes.forEach((p) => {
        const pulseAlpha = 0.5 + 0.5 * Math.sin(time * 3 + p.node.pulse);
        const radius = Math.max(1, p.node.size * p.scale);

        // Halo
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 2.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(218, 174, 98, ${0.15 * pulseAlpha * p.scale})`;
        ctx.fill();

        // Node dot
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = p.node.ringIndex === 0 ? '#ECC986' : '#DAAE62';
        ctx.fill();
      });

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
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

export default VyuhaFormation3D;