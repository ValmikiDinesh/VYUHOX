import React, { useEffect, useRef } from 'react';
import { getThemeCanvasPalette } from '../../theme/themeEngine';

/**
 * SovereignShaderBackdrop.jsx
 * High-performance WebGL2 GLSL fragment shader backdrop with live multi-theme uniforms.
 * 100% SSR-safe (typeof window !== 'undefined')
 */

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform vec3 u_canvas;
uniform vec3 u_elevated;
uniform vec3 u_accent;
uniform vec3 u_hi;
uniform float u_is_light;

out vec4 fragColor;

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
  vec2 pointerOffset = (u_pointer - 0.5) * 0.25;
  uv += pointerOffset;

  float t = u_time * 0.16;

  float wave1 = sin(uv.x * 2.2 + t + sin(uv.y * 1.8 - t * 0.8)) * 0.5;
  float wave2 = cos(uv.y * 2.5 - t * 1.2 + cos(uv.x * 2.0 + t)) * 0.5;
  float wave3 = sin((uv.x + uv.y) * 1.5 + t * 0.6) * 0.3;

  float combined = wave1 + wave2 + wave3;
  float ribbon = smoothstep(0.14, 0.0, abs(combined - 0.15));
  float subtleGlow = smoothstep(0.45, 0.0, abs(combined));

  vec3 baseColor = mix(u_canvas, u_elevated, combined * 0.5 + 0.5);
  vec3 finalColor = baseColor;

  if (u_is_light > 0.5) {
    finalColor = mix(finalColor, u_accent, subtleGlow * 0.055);
    finalColor = mix(finalColor, u_hi, ribbon * 0.09);
  } else {
    float vignette = clamp(1.0 - length(uv) * 0.42, 0.0, 1.0);
    finalColor += u_accent * subtleGlow * 0.13;
    finalColor += u_hi * ribbon * 0.19;
    finalColor *= vignette;
  }

  fragColor = vec4(finalColor, 1.0);
}
`;

export const SovereignShaderBackdrop = ({ className = '', style = {} }) => {
  const canvasRef = useRef(null);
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

    const gl = canvas.getContext('webgl2', {
      powerPreference: 'low-power',
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
    });

    if (!gl) {
      return () => window.removeEventListener('vyuhox:theme-changed', handleThemeChange);
    }

    const createShader = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertShader = createShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragShader = createShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vertShader || !fragShader) return () => window.removeEventListener('vyuhox:theme-changed', handleThemeChange);

    const program = gl.createProgram();
    gl.attachShader(program, vertShader);
    gl.attachShader(program, fragShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return () => window.removeEventListener('vyuhox:theme-changed', handleThemeChange);
    }

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionAttr = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionAttr);
    gl.vertexAttribPointer(positionAttr, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uPointer = gl.getUniformLocation(program, 'u_pointer');
    const uCanvas = gl.getUniformLocation(program, 'u_canvas');
    const uElevated = gl.getUniformLocation(program, 'u_elevated');
    const uAccent = gl.getUniformLocation(program, 'u_accent');
    const uHi = gl.getUniformLocation(program, 'u_hi');
    const uIsLight = gl.getUniformLocation(program, 'u_is_light');

    gl.useProgram(program);

    let animationFrameId = null;
    let isVisible = true;
    let isTabVisible = document.visibilityState === 'visible';
    let pointerTarget = { x: 0.5, y: 0.5 };
    let pointerCurrent = { x: 0.5, y: 0.5 };

    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const handleResize = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.floor(canvas.clientWidth * dpr);
      const height = Math.floor(canvas.clientHeight * dpr);

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const handlePointerMove = (e) => {
      if (prefersReducedMotion) return;
      pointerTarget.x = e.clientX / window.innerWidth;
      pointerTarget.y = 1.0 - e.clientY / window.innerHeight;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleVisibilityChange = () => {
      isTabVisible = document.visibilityState === 'visible';
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
    });
    observer.observe(canvas);

    const startTime = performance.now();

    const render = (now) => {
      if (isVisible && isTabVisible) {
        const pal = paletteRef.current;
        const elapsed = (now - startTime) * 0.001;

        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.04;
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.04;

        gl.uniform2f(uResolution, canvas.width, canvas.height);
        gl.uniform1f(uTime, prefersReducedMotion ? 0.0 : elapsed);
        gl.uniform2f(uPointer, pointerCurrent.x, pointerCurrent.y);
        gl.uniform3fv(uCanvas, pal.shaderCanvasVec3);
        gl.uniform3fv(uElevated, pal.shaderElevatedVec3);
        gl.uniform3fv(uAccent, pal.shaderAccentVec3);
        gl.uniform3fv(uHi, pal.shaderHiVec3);
        gl.uniform1f(uIsLight, pal.isLight ? 1.0 : 0.0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('vyuhox:theme-changed', handleThemeChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      observer.disconnect();

      try {
        gl.deleteBuffer(positionBuffer);
        gl.deleteProgram(program);
        gl.deleteShader(vertShader);
        gl.deleteShader(fragShader);
      } catch (e) {}
    };
  }, []);

  return (
    <div
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 0,
        background: 'var(--vy-gradient-glow), var(--vy-bg-canvas)',
        ...style,
      }}
    >
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
    </div>
  );
};

export default SovereignShaderBackdrop;
