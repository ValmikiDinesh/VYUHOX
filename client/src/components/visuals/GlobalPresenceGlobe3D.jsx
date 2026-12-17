import React, { useEffect, useRef } from 'react';
import { getThemeCanvasPalette } from '../../theme/themeEngine';

/**
 * GlobalPresenceGlobe3D
 * Procedural HTML5 Rotating Dotted / Wireframe Globe (Theme-Reactive)
 * 100% SSR-safe (typeof window !== 'undefined')
 */
export const GlobalPresenceGlobe3D = ({
  width = '100%',
  height = '440px',
  globeRadius = 150,
  interactive = true,
  className = '',
  style = {},
}) => {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const rotationRef = useRef({ yaw: 0, pitch: 0.28 });
  const mouseRef = useRef({ isDown: false, startX: 0, startY: 0 });
  const paletteRef = useRef(getThemeCanvasPalette());

  const hubs = [
    { name: 'India (HQ)', city: 'Bengaluru', lat: 12.9716, lon: 77.5946, isPrimary: true },
    { name: 'India', city: 'Mumbai', lat: 19.076, lon: 72.8777, isPrimary: false },
    { name: 'India', city: 'Delhi NCR', lat: 28.6139, lon: 77.209, isPrimary: false },
    { name: 'United States', city: 'San Francisco', lat: 37.7749, lon: -122.4194, isPrimary: true },
    { name: 'United States', city: 'New York', lat: 40.7128, lon: -74.006, isPrimary: false },
    { name: 'United Kingdom', city: 'London', lat: 51.5074, lon: -0.1278, isPrimary: true },
    { name: 'UAE', city: 'Dubai', lat: 25.2048, lon: 55.2708, isPrimary: false },
    { name: 'Singapore', city: 'Singapore', lat: 1.3521, lon: 103.8198, isPrimary: true },
  ];

  const activeArcs = [
    { from: 'Bengaluru', to: 'San Francisco' },
    { from: 'Bengaluru', to: 'London' },
    { from: 'Bengaluru', to: 'Dubai' },
    { from: 'Bengaluru', to: 'Singapore' },
    { from: 'San Francisco', to: 'New York' },
    { from: 'London', to: 'Dubai' },
  ];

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
    canvas.height = (rect.height || 440) * dpr;

    const handleResize = () => {
      if (!canvas) return;
      rect = canvas.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      canvas.width = (rect.width || 400) * dpr;
      canvas.height = (rect.height || 440) * dpr;
    };
    window.addEventListener('resize', handleResize);

    const numPoints = 380;
    const globePoints = [];
    const phi = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < numPoints; i++) {
      const y = 1 - (i / (numPoints - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      globePoints.push({ x, y, z });
    }

    const hubPoints = hubs.map((h) => {
      const latRad = (h.lat * Math.PI) / 180;
      const lonRad = (h.lon * Math.PI) / 180;
      return {
        ...h,
        x: Math.cos(latRad) * Math.sin(lonRad),
        y: -Math.sin(latRad),
        z: Math.cos(latRad) * Math.cos(lonRad),
      };
    });

    let time = 0;
    let isVisible = true;

    const handleVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const handleMouseDown = (e) => {
      mouseRef.current.isDown = true;
      mouseRef.current.startX = e.clientX;
      mouseRef.current.startY = e.clientY;
    };
    const handleMouseMove = (e) => {
      if (!mouseRef.current.isDown) return;
      const dx = e.clientX - mouseRef.current.startX;
      const dy = e.clientY - mouseRef.current.startY;
      rotationRef.current.yaw += dx * 0.005;
      rotationRef.current.pitch = Math.max(-0.6, Math.min(0.6, rotationRef.current.pitch + dy * 0.005));
      mouseRef.current.startX = e.clientX;
      mouseRef.current.startY = e.clientY;
    };
    const handleMouseUp = () => {
      mouseRef.current.isDown = false;
    };

    if (interactive) {
      canvas.addEventListener('mousedown', handleMouseDown);
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    const render = () => {
      if (!isVisible) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const pal = paletteRef.current;
      const dotRgb = pal.isLight ? '15, 28, 23' : '236, 245, 240';

      time += 0.015;
      if (!mouseRef.current.isDown) {
        rotationRef.current.yaw += 0.0035;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(globeRadius, Math.min(w, h) * 0.38);

      ctx.clearRect(0, 0, w, h);

      const yaw = rotationRef.current.yaw;
      const pitch = rotationRef.current.pitch;

      const project = (pt) => {
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const x1 = pt.x * cosY + pt.z * sinY;
        const z1 = -pt.x * sinY + pt.z * cosY;

        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const y2 = pt.y * cosP - z1 * sinP;
        const z2 = pt.y * sinP + z1 * cosP;

        return {
          px: cx + x1 * r,
          py: cy + y2 * r,
          pz: z2,
          isFront: z2 > 0,
        };
      };

      const glowGrad = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 1.25);
      glowGrad.addColorStop(0, `${pal.primaryRgbaPrefix}0.10)`);
      glowGrad.addColorStop(0.7, `${pal.primaryRgbaPrefix}0.025)`);
      glowGrad.addColorStop(1, pal.fadeZeroRgba);
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${dotRgb}, 0.14)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      globePoints.forEach((pt) => {
        const pr = project(pt);
        if (pr.isFront) {
          const depthAlpha = 0.15 + pr.pz * 0.55;
          ctx.beginPath();
          ctx.arc(pr.px, pr.py, 1.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${dotRgb}, ${depthAlpha * (pal.isLight ? 0.5 : 0.65)})`;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pr.px, pr.py, 0.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${dotRgb}, 0.08)`;
          ctx.fill();
        }
      });

      const projectedHubsMap = {};
      hubPoints.forEach((hp) => {
        projectedHubsMap[hp.city] = { ...hp, ...project(hp) };
      });

      activeArcs.forEach((arc) => {
        const p1 = projectedHubsMap[arc.from];
        const p2 = projectedHubsMap[arc.to];
        if (!p1 || !p2) return;

        if (p1.pz > -0.3 || p2.pz > -0.3) {
          const midX = (p1.px + p2.px) / 2;
          const midY = (p1.py + p2.py) / 2 - 25;

          ctx.beginPath();
          ctx.moveTo(p1.px, p1.py);
          ctx.quadraticCurveTo(midX, midY, p2.px, p2.py);
          ctx.strokeStyle = `${pal.primaryRgbaPrefix}0.34)`;
          ctx.lineWidth = 1.1;
          ctx.stroke();

          const tPacket = (time * 0.8 + p1.px * 0.01) % 1;
          const tx = (1 - tPacket) * (1 - tPacket) * p1.px + 2 * (1 - tPacket) * tPacket * midX + tPacket * tPacket * p2.px;
          const ty = (1 - tPacket) * (1 - tPacket) * p1.py + 2 * (1 - tPacket) * tPacket * midY + tPacket * tPacket * p2.py;

          ctx.beginPath();
          ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = pal.primaryHiHex;
          ctx.shadowColor = pal.primaryHex;
          ctx.shadowBlur = 6;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });

      hubPoints.forEach((hp) => {
        const pr = projectedHubsMap[hp.city];
        if (!pr || !pr.isFront) return;

        const pulse = (Math.sin(time * 3 + hp.lat) + 1) / 2;

        ctx.beginPath();
        ctx.arc(pr.px, pr.py, 4 + pulse * 6, 0, Math.PI * 2);
        ctx.strokeStyle = `${pal.primaryRgbaPrefix}${0.45 - pulse * 0.32})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pr.px, pr.py, hp.isPrimary ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = hp.isPrimary ? pal.primaryHiHex : pal.primaryHex;
        ctx.fill();

        if (hp.isPrimary) {
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(${dotRgb}, 0.86)`;
          ctx.fillText(hp.city, pr.px + 8, pr.py + 3);
        }
      });

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('vyuhox:theme-changed', handleThemeChange);
      if (interactive) {
        canvas.removeEventListener('mousedown', handleMouseDown);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [interactive, globeRadius]);

  return (
    <div
      className={`global-presence-globe-container ${className}`}
      style={{
        position: 'relative',
        width,
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: interactive ? 'grab' : 'default',
        }}
      />
    </div>
  );
};

export default GlobalPresenceGlobe3D;
