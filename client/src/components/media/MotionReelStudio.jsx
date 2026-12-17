import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Film,
  Sparkles,
  Volume2,
  VolumeX,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  Maximize2,
  X,
  Share2,
} from 'lucide-react';
import renderSafeIcon from '../ui/renderSafeIcon';
import StatusPill from '../ui/StatusPill';
import Button from '../ui/Button';

export default function MotionReelStudio({
  reelPackage = null,
  cloudVideoUrl = null,
  provider = null,
  onSaveAsset = null,
  onClose = null,
  title = 'Motion Reel Studio',
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [aspectRatio, setAspectRatio] = useState('9:16'); // '9:16' | '16:9' | '1:1'
  const [isMuted, setIsMuted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');

  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const animationFrameRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);

  // Default scenes if package is empty
  const scenes = reelPackage?.scenes?.length
    ? reelPackage.scenes
    : [
        {
          id: 'scene-1',
          name: '1. Hook',
          headline: reelPackage?.hook || 'Stop Leaking B2B Pipeline',
          subtext: 'Your manual follow-up is costing you deals.',
          durationSec: 3.5,
          bgColor: '#0B0F19',
          accentColor: '#18B77E',
        },
        {
          id: 'scene-2',
          name: '2. Value Proposition',
          headline: reelPackage?.valueProp || 'Autonomous Multi-Agent Speed',
          subtext: 'Instant 60-second outreach with human-grade empathy.',
          durationSec: 4.0,
          bgColor: '#0F172A',
          accentColor: '#3FE0A6',
        },
        {
          id: 'scene-3',
          name: '3. Proof Point',
          headline: reelPackage?.proof || '3.8x Qualified Pipeline',
          subtext: 'Zero manual data entry. 100% verified compliance.',
          durationSec: 3.5,
          bgColor: '#111827',
          accentColor: '#10B981',
        },
        {
          id: 'scene-4',
          name: '4. Call to Action',
          headline: reelPackage?.cta || 'Scale with VYUHOX Today',
          subtext: 'Get started in under 3 minutes.',
          durationSec: 3.0,
          bgColor: '#0D1119',
          accentColor: '#3FE0A6',
        },
      ];

  const totalDuration = scenes.reduce((acc, s) => acc + (s.durationSec || 3.5), 0);
  const currentScene = scenes[currentSceneIndex] || scenes[0];
  const audioUrl = reelPackage?.audioUrl || reelPackage?.voiceoverUrl;

  // Aspect ratio dimensions for canvas
  const getCanvasDimensions = () => {
    switch (aspectRatio) {
      case '9:16':
        return { width: 720, height: 1280, displayRatio: '9/16' };
      case '16:9':
        return { width: 1280, height: 720, displayRatio: '16/9' };
      case '1:1':
      default:
        return { width: 1080, height: 1080, displayRatio: '1/1' };
    }
  };

  const renderSceneToCanvas = useCallback(
    (scene, timeProgress = 0) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const { width, height } = getCanvasDimensions();

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      // Background Gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, scene.bgColor || '#06080D');
      grad.addColorStop(1, '#020408');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle Ken Burns scale effect
      const scale = 1.0 + timeProgress * 0.08;
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(scale, scale);
      ctx.translate(-width / 2, -height / 2);

      // Radial Ambient Glow
      const glowGrad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        20,
        width / 2,
        height / 2,
        width * 0.7
      );
      glowGrad.addColorStop(0, `${scene.accentColor || '#18B77E'}33`);
      glowGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Hairline Grid Lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 1;
      const step = 60;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Branding Badge
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1;
      const badgeW = 140;
      const badgeH = 34;
      const badgeX = (width - badgeW) / 2;
      const badgeY = height * 0.12;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 17);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = scene.accentColor || '#3FE0A6';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(scene.name.toUpperCase(), width / 2, badgeY + badgeH / 2);
      ctx.restore();

      // Kinetic Headline
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const fontSize = aspectRatio === '9:16' ? 44 : 48;
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;

      // Text glow
      ctx.shadowColor = scene.accentColor || '#18B77E';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#FFFFFF';

      const headlineY = height * 0.42;
      wrapText(ctx, scene.headline || '', width / 2, headlineY, width * 0.85, fontSize * 1.25);
      ctx.restore();

      // Subheadline / Caption
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const subSize = aspectRatio === '9:16' ? 24 : 26;
      ctx.font = `500 ${subSize}px "Inter", sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      const subY = height * 0.62;
      wrapText(ctx, scene.subtext || '', width / 2, subY, width * 0.8, subSize * 1.35);
      ctx.restore();

      // Watermark / Brand Logo at bottom
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillText('VYUHOX • AUTONOMOUS STUDIO', width / 2, height * 0.92);
      ctx.restore();

      // Timeline progress indicator bar at bottom
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(0, height - 6, width, 6);
      ctx.fillStyle = scene.accentColor || '#3FE0A6';
      const progressRatio = totalDuration > 0 ? currentTime / totalDuration : 0;
      ctx.fillRect(0, height - 6, width * progressRatio, 6);
    },
    [aspectRatio, currentTime, totalDuration]
  );

  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    const lines = [];

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        lines.push(line);
        line = words[n] + ' ';
      } else {
        line = testLine;
      }
    }
    lines.push(line);

    const startY = y - ((lines.length - 1) * lineHeight) / 2;
    for (let k = 0; k < lines.length; k++) {
      ctx.fillText(lines[k].trim(), x, startY + k * lineHeight);
    }
  }

  // Animation Loop for Playing
  useEffect(() => {
    if (cloudVideoUrl) return;

    let lastTimestamp = performance.now();

    const loop = (timestamp) => {
      const deltaSec = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      if (isPlaying) {
        setCurrentTime((prev) => {
          const next = prev + deltaSec;
          if (next >= totalDuration) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }

      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [isPlaying, totalDuration, cloudVideoUrl]);

  // Update active scene from currentTime
  useEffect(() => {
    if (cloudVideoUrl) return;
    let accumulated = 0;
    let foundIndex = 0;
    let sceneProgress = 0;

    for (let i = 0; i < scenes.length; i++) {
      const dur = scenes[i].durationSec || 3.5;
      if (currentTime >= accumulated && currentTime < accumulated + dur) {
        foundIndex = i;
        sceneProgress = (currentTime - accumulated) / dur;
        break;
      }
      accumulated += dur;
    }

    setCurrentSceneIndex(foundIndex);
    renderSceneToCanvas(scenes[foundIndex], sceneProgress);
  }, [currentTime, scenes, renderSceneToCanvas, cloudVideoUrl]);

  const currentTimeRef = useRef(currentTime);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  // Audio Playback Sync (only trigger play/pause on state transitions, seek on drift > 0.35s)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      if (Math.abs((audio.currentTime || 0) - currentTimeRef.current) > 0.35) {
        audio.currentTime = currentTimeRef.current;
      }
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    } else {
      audio.pause();
    }
  }, [isPlaying]);

  // Client-Side Video Export (.webm via Canvas captureStream)
  const handleExportWebM = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsExporting(true);
    setExportProgress(0);
    setStatusMsg('Rendering video frames...');

    try {
      const stream = canvas.captureStream(30);

      // If audio exists, mix into stream
      if (audioRef.current && audioUrl) {
        try {
          const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const source = audioCtx.createMediaElementSource(audioRef.current);
          const dest = audioCtx.createMediaStreamDestination();
          source.connect(dest);
          source.connect(audioCtx.destination);
          dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
        } catch (e) {
          console.warn('[Audio Mix Warn]:', e.message);
        }
      }

      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
      });
      mediaRecorderRef.current = recorder;
      recordedChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vyuhox-reel-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setIsExporting(false);
        setStatusMsg('Video successfully exported!');
        setTimeout(() => setStatusMsg(''), 4000);
      };

      recorder.start();
      setCurrentTime(0);
      setIsPlaying(true);

      const checkInterval = setInterval(() => {
        const liveT = currentTimeRef.current;
        const pct = totalDuration > 0 ? Math.min(98, Math.round((liveT / totalDuration) * 100)) : 98;
        setExportProgress(pct);
        if (liveT >= totalDuration - 0.2) {
          clearInterval(checkInterval);
          if (recorder.state !== 'inactive') recorder.stop();
          setIsPlaying(false);
        }
      }, 250);
    } catch (err) {
      console.error('[WebM Export Error]:', err);
      setIsExporting(false);
      setStatusMsg(`Export failed: ${err.message}`);
    }
  };

  const { width, height } = getCanvasDimensions();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#06080D',
        color: '#FFFFFF',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 24px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(13, 17, 25, 0.75)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #18B77E, #3FE0A6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {renderSafeIcon(Film, { size: 18, color: '#FFFFFF' })}
          </div>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: '800', letterSpacing: '-0.01em' }}>
              {title}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.45)' }}>
              {cloudVideoUrl
                ? `Cloud Video Render • Provider: ${provider || 'AI Video Cloud'}`
                : `Multi-Scene Dynamic Reel Package (${scenes.length} Scenes • ${totalDuration.toFixed(1)}s)`}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Aspect Ratio Switcher */}
          {!cloudVideoUrl && (
            <div
              style={{
                display: 'flex',
                background: 'rgba(255, 255, 255, 0.05)',
                padding: '3px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              {['9:16', '16:9', '1:1'].map((ratio) => (
                <button
                  key={ratio}
                  onClick={() => setAspectRatio(ratio)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    border: 'none',
                    background: aspectRatio === ratio ? 'rgba(24, 183, 126, 0.25)' : 'transparent',
                    color: aspectRatio === ratio ? '#A5B4FC' : 'rgba(255, 255, 255, 0.55)',
                    fontSize: '0.75rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  {ratio}
                </button>
              ))}
            </div>
          )}

          {/* Export Video */}
          {!cloudVideoUrl ? (
            <Button
              variant="primary"
              size="sm"
              icon={Download}
              onClick={handleExportWebM}
              disabled={isExporting}
            >
              {isExporting ? `Exporting (${exportProgress}%)` : 'Export Reel (.webm)'}
            </Button>
          ) : (
            <a
              href={cloudVideoUrl}
              download="vyuhox-video.mp4"
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: 'none' }}
            >
              <Button variant="primary" size="sm" icon={Download}>
                Download Cloud MP4
              </Button>
            </a>
          )}

          {onClose && (
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'rgba(255, 255, 255, 0.5)',
                cursor: 'pointer',
                padding: '4px',
              }}
            >
              {renderSafeIcon(X, { size: 20 })}
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left / Center Viewport */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#04060A',
            position: 'relative',
          }}
        >
          {cloudVideoUrl ? (
            <div
              style={{
                maxWidth: '720px',
                width: '100%',
                borderRadius: '16px',
                overflow: 'hidden',
                boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <video
                src={cloudVideoUrl}
                controls
                autoPlay
                style={{ width: '100%', display: 'block', maxHeight: '540px' }}
              />
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                maxHeight: '560px',
              }}
            >
              <div
                style={{
                  height: '100%',
                  aspectRatio: aspectRatio.replace(':', '/'),
                  maxHeight: '520px',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  background: '#000000',
                  position: 'relative',
                }}
              >
                <canvas
                  ref={canvasRef}
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'block',
                    objectFit: 'contain',
                  }}
                />
              </div>
            </div>
          )}

          {/* Transport Controls Bar */}
          {!cloudVideoUrl && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                marginTop: '16px',
                background: 'rgba(13, 17, 25, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                padding: '8px 20px',
                borderRadius: '9999px',
                backdropFilter: 'blur(12px)',
              }}
            >
              <button
                onClick={() => setCurrentTime(0)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'rgba(255, 255, 255, 0.7)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {renderSafeIcon(RotateCcw, { size: 16 })}
              </button>

              <button
                onClick={() => setIsPlaying(!isPlaying)}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: '#18B77E',
                  border: 'none',
                  color: '#FFFFFF',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {renderSafeIcon(isPlaying ? Pause : Play, { size: 16, fill: '#FFFFFF' })}
              </button>

              <div
                style={{
                  fontSize: '0.78rem',
                  fontFamily: 'JetBrains Mono, monospace',
                  color: 'rgba(255, 255, 255, 0.8)',
                  minWidth: '80px',
                  textAlign: 'center',
                }}
              >
                {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
              </div>

              {audioUrl && (
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: isMuted ? '#EF4444' : 'rgba(255, 255, 255, 0.7)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  {renderSafeIcon(isMuted ? VolumeX : Volume2, { size: 16 })}
                </button>
              )}
            </div>
          )}

          {audioUrl && (
            <audio ref={audioRef} src={audioUrl} muted={isMuted} loop={false} preload="auto" />
          )}

          {statusMsg && (
            <div
              style={{
                position: 'absolute',
                bottom: '16px',
                padding: '6px 14px',
                borderRadius: '8px',
                background: 'rgba(16, 185, 129, 0.2)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                color: '#34D399',
                fontSize: '0.8rem',
                fontWeight: '600',
              }}
            >
              {statusMsg}
            </div>
          )}
        </div>

        {/* Right Sidebar: Multi-Scene Timeline & Inspector */}
        <div
          style={{
            width: '340px',
            borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
            background: '#0B0F19',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
              fontSize: '0.85rem',
              fontWeight: '700',
              color: 'rgba(255, 255, 255, 0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Scene Timeline ({scenes.length})</span>
            <span style={{ fontSize: '0.72rem', color: '#3FE0A6' }}>
              {totalDuration.toFixed(1)}s Total
            </span>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {scenes.map((scene, idx) => {
              const isSelected = currentSceneIndex === idx;
              return (
                <div
                  key={scene.id || idx}
                  onClick={() => {
                    let acc = 0;
                    for (let s = 0; s < idx; s++) acc += scenes[s].durationSec || 3.5;
                    setCurrentTime(acc);
                    setCurrentSceneIndex(idx);
                  }}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: isSelected
                      ? '1px solid #18B77E'
                      : '1px solid rgba(255, 255, 255, 0.06)',
                    background: isSelected ? 'rgba(24, 183, 126, 0.1)' : 'rgba(255, 255, 255, 0.02)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '6px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        color: isSelected ? '#A5B4FC' : 'rgba(255, 255, 255, 0.6)',
                      }}
                    >
                      {scene.name}
                    </span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        color: 'rgba(255, 255, 255, 0.4)',
                        fontFamily: 'JetBrains Mono, monospace',
                      }}
                    >
                      {scene.durationSec || 3.5}s
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: '0.85rem',
                      fontWeight: '600',
                      color: '#FFFFFF',
                      marginBottom: '4px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {scene.headline}
                  </div>

                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: 'rgba(255, 255, 255, 0.5)',
                      lineHeight: '1.3',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {scene.subtext}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
