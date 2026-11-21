import React, { useState, useEffect, useRef } from 'react';
import Button from '../ui/Button';
import StatusPill from '../ui/StatusPill';
import { renderSafeIcon } from '../ui/renderSafeIcon';
import { authStorage } from '../../services/authStorage';
import {
  getVisualBrandKit,
  getCanvaTemplates,
  autofillCanvaTemplate,
} from '../../services/api';
import {
  Layers,
  Download,
  Save,
  Type,
  Palette,
  Sparkles,
  Plus,
  Trash2,
  Copy,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Check,
} from 'lucide-react';

/**
 * LayeredCanvasDesigner
 * Canva-Style Interactive Layered Graphic & Carousel Studio.
 * Real HTML5 Canvas compositor rendering multi-layer graphic designs with Unicode typography.
 * 100% explicit styles, Option A Burnished Gold tokens, ZERO uncompiled Tailwind classes.
 */
export const LayeredCanvasDesigner = ({
  initialImage = null,
  initialHeadline = '',
  initialSubheadline = '',
  initialCta = 'Book Strategy Call',
  onSaveToLibrary = () => {},
  className = '',
}) => {
  const canvasRef = useRef(null);
  const workspaceId = authStorage.getActiveWsId();

  // Aspect ratio dimensions
  const RATIOS = {
    '1:1': { width: 1080, height: 1080, label: '1:1 Square' },
    '4:5': { width: 1080, height: 1350, label: '4:5 Vertical' },
    '9:16': { width: 1080, height: 1920, label: '9:16 Story/Reel' },
    '16:9': { width: 1920, height: 1080, label: '16:9 Landscape' },
  };

  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [slides, setSlides] = useState([
    {
      id: 'slide-1',
      bgImage: initialImage,
      headline: initialHeadline || 'Autonomous Revenue Engineering',
      subheadline: initialSubheadline || 'Transform B2B acquisition with full-funnel autonomous execution.',
      ctaText: initialCta || 'Learn More',
      showScrim: true,
      scrimOpacity: 0.65,
      headlineColor: '#F4F1EA',
      subColor: '#A1A1AA',
      accentColor: '#DAAE62',
    },
  ]);

  const [brandKit, setBrandKit] = useState(null);
  const [canvaTemplates, setCanvaTemplates] = useState([]);
  const [canvaStatus, setCanvaStatus] = useState('CHECKING');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Load Brand Kit & Canva Templates on mount
  useEffect(() => {
    if (!workspaceId) return;

    getVisualBrandKit(workspaceId)
      .then((res) => {
        if (res?.success && res.visualBrandKit) {
          setBrandKit(res.visualBrandKit);
        }
      })
      .catch(() => {});

    getCanvaTemplates(workspaceId)
      .then((res) => {
        if (res?.success && Array.isArray(res.templates)) {
          setCanvaTemplates(res.templates);
          setCanvaStatus(res.status || 'CONNECTED');
        } else {
          setCanvaStatus(res?.code || 'AWAITING_CANVA_OAUTH');
        }
      })
      .catch(() => setCanvaStatus('AWAITING_CANVA_OAUTH'));
  }, [workspaceId]);

  const currentSlide = slides[activeSlideIdx] || slides[0];

  const updateCurrentSlide = (field, val) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, [field]: val } : s))
    );
  };

  // Render composite canvas frame
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const { width, height } = RATIOS[aspectRatio] || RATIOS['1:1'];

    canvas.width = width;
    canvas.height = height;

    // 1. Draw Background
    if (currentSlide.bgImage) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = currentSlide.bgImage;
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        drawOverlays(ctx, width, height);
      };
      img.onerror = () => {
        drawDefaultBackground(ctx, width, height);
        drawOverlays(ctx, width, height);
      };
    } else {
      drawDefaultBackground(ctx, width, height);
      drawOverlays(ctx, width, height);
    }
  }, [currentSlide, aspectRatio]);

  const drawDefaultBackground = (ctx, width, height) => {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#09090B');
    grad.addColorStop(0.5, '#111114');
    grad.addColorStop(1, '#18181D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle grid caustics
    ctx.strokeStyle = 'rgba(218, 174, 98, 0.05)';
    ctx.lineWidth = 1;
    const step = 80;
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
  };

  const drawOverlays = (ctx, width, height) => {
    // 2. Readability Scrim
    if (currentSlide.showScrim) {
      const scrim = ctx.createLinearGradient(0, height * 0.35, 0, height);
      scrim.addColorStop(0, 'rgba(9, 9, 11, 0.0)');
      scrim.addColorStop(1, `rgba(9, 9, 11, ${currentSlide.scrimOpacity || 0.75})`);
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height);
    }

    // 3. Typography & Copy Placement
    const padding = width * 0.08;
    const bottomBase = height * 0.88;

    // CTA Pill
    if (currentSlide.ctaText) {
      const ctaY = bottomBase;
      const ctaH = Math.max(48, width * 0.055);
      const ctaW = width * 0.38;
      const ctaX = padding;

      ctx.save();
      ctx.fillStyle = currentSlide.accentColor || '#DAAE62';
      ctx.beginPath();
      ctx.roundRect(ctaX, ctaY, ctaW, ctaH, ctaH / 2);
      ctx.fill();

      ctx.fillStyle = '#09090B';
      ctx.font = `bold ${Math.floor(ctaH * 0.42)}px 'Inter', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(currentSlide.ctaText, ctaX + ctaW / 2, ctaY + ctaH / 2);
      ctx.restore();
    }

    // Subheadline
    if (currentSlide.subheadline) {
      ctx.save();
      ctx.fillStyle = currentSlide.subColor || '#A1A1AA';
      const subSize = Math.floor(width * 0.032);
      ctx.font = `400 ${subSize}px 'Inter', sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      wrapText(ctx, currentSlide.subheadline, padding, bottomBase - 24, width * 0.84, subSize * 1.4);
      ctx.restore();
    }

    // Headline
    if (currentSlide.headline) {
      ctx.save();
      ctx.fillStyle = currentSlide.headlineColor || '#F4F1EA';
      const headSize = Math.floor(width * 0.055);
      ctx.font = `bold ${headSize}px 'Plus Jakarta Sans', 'Inter', sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      wrapText(ctx, currentSlide.headline, padding, bottomBase - 120, width * 0.84, headSize * 1.25);
      ctx.restore();
    }

    // Monogram / Watermark
    ctx.save();
    ctx.fillStyle = currentSlide.accentColor || '#DAAE62';
    ctx.font = `bold ${Math.floor(width * 0.024)}px 'Inter', sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText('VYUHOX SOVEREIGN', width - padding, padding + 20);
    ctx.restore();
  };

  const wrapText = (ctx, text, x, y, maxWidth, lineHeight) => {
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

    for (let i = lines.length - 1; i >= 0; i--) {
      ctx.fillText(lines[i].trim(), x, y - (lines.length - 1 - i) * lineHeight);
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `vyuhox-slide-${activeSlideIdx + 1}-${aspectRatio.replace(':', '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleSaveToLibrary = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setSaving(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      await onSaveToLibrary({
        title: currentSlide.headline || `Slide ${activeSlideIdx + 1}`,
        aspectRatio,
        dataUrl,
        slideData: currentSlide,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('[LayeredCanvasDesigner] Save error:', err);
    } finally {
      setSaving(false);
    }
  };

  const addSlide = () => {
    const newSlide = {
      id: `slide-${slides.length + 1}`,
      bgImage: initialImage,
      headline: `Phase 0${slides.length + 1}: Strategic Progression`,
      subheadline: 'Key milestones, conversion metrics, and ROI velocity.',
      ctaText: 'Next Step',
      showScrim: true,
      scrimOpacity: 0.65,
      headlineColor: '#F4F1EA',
      subColor: '#A1A1AA',
      accentColor: '#DAAE62',
    };
    setSlides([...slides, newSlide]);
    setActiveSlideIdx(slides.length);
  };

  const removeSlide = (idx) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setActiveSlideIdx(Math.max(0, activeSlideIdx - 1));
  };

  return (
    <div
      className={className}
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '24px',
      }}
    >
      {/* LEFT: INTERACTIVE CANVAS VIEWPORT */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* Aspect Ratio Switcher */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '12px',
            background: 'var(--vy-bg-surface, #111114)',
            padding: '6px 10px',
            borderRadius: '12px',
            border: '1px solid rgba(244, 241, 234, 0.08)',
          }}
        >
          {Object.entries(RATIOS).map(([key, val]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAspectRatio(key)}
              style={{
                padding: '4px 10px',
                borderRadius: '8px',
                fontSize: '12px',
                fontFamily: 'var(--font-mono, monospace)',
                background: aspectRatio === key ? 'rgba(218, 174, 98, 0.18)' : 'transparent',
                color: aspectRatio === key ? '#ECC986' : '#A1A1AA',
                border: aspectRatio === key ? '1px solid rgba(218, 174, 98, 0.42)' : '1px solid transparent',
                cursor: 'pointer',
                transition: 'all 160ms ease',
              }}
            >
              {val.label}
            </button>
          ))}
        </div>

        {/* Scaled Preview Frame */}
        <div
          style={{
            width: '100%',
            maxWidth: '420px',
            aspectRatio: '1/1',
            borderRadius: '16px',
            border: '1px solid rgba(244, 241, 234, 0.12)',
            background: 'var(--vy-bg-canvas, #09090B)',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            boxShadow: '0 16px 40px -8px rgba(0, 0, 0, 0.7)',
            position: 'relative',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              borderRadius: '12px',
            }}
          />

          {/* Quick Download Overlay */}
          <button
            type="button"
            onClick={handleDownloadPng}
            title="Download Slide PNG"
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              padding: '8px',
              borderRadius: '8px',
              background: 'rgba(9, 9, 11, 0.85)',
              color: '#F4F1EA',
              border: '1px solid rgba(244, 241, 234, 0.15)',
              cursor: 'pointer',
            }}
          >
            {renderSafeIcon(Download, { size: 16 })}
          </button>
        </div>

        {/* Carousel Slide Navigator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px' }}>
          <button
            type="button"
            disabled={activeSlideIdx === 0}
            onClick={() => setActiveSlideIdx((i) => i - 1)}
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid rgba(244, 241, 234, 0.08)',
              background: 'transparent',
              color: '#A1A1AA',
              cursor: activeSlideIdx === 0 ? 'not-allowed' : 'pointer',
              opacity: activeSlideIdx === 0 ? 0.3 : 1,
            }}
          >
            {renderSafeIcon(ChevronLeft, { size: 16 })}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                type="button"
                onClick={() => setActiveSlideIdx(idx)}
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontWeight: 500,
                  border: idx === activeSlideIdx ? '1px solid rgba(218, 174, 98, 0.42)' : '1px solid rgba(244, 241, 234, 0.08)',
                  background: idx === activeSlideIdx ? 'rgba(218, 174, 98, 0.18)' : 'transparent',
                  color: idx === activeSlideIdx ? '#ECC986' : '#A1A1AA',
                  cursor: 'pointer',
                }}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={activeSlideIdx === slides.length - 1}
            onClick={() => setActiveSlideIdx((i) => i + 1)}
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid rgba(244, 241, 234, 0.08)',
              background: 'transparent',
              color: '#A1A1AA',
              cursor: activeSlideIdx === slides.length - 1 ? 'not-allowed' : 'pointer',
              opacity: activeSlideIdx === slides.length - 1 ? 0.3 : 1,
            }}
          >
            {renderSafeIcon(ChevronRight, { size: 16 })}
          </button>

          <button
            type="button"
            onClick={addSlide}
            title="Add Slide to Carousel"
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid rgba(218, 174, 98, 0.35)',
              background: 'transparent',
              color: '#ECC986',
              cursor: 'pointer',
              marginLeft: '8px',
            }}
          >
            {renderSafeIcon(Plus, { size: 16 })}
          </button>

          {slides.length > 1 && (
            <button
              type="button"
              onClick={() => removeSlide(activeSlideIdx)}
              title="Delete Current Slide"
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid rgba(229, 72, 77, 0.3)',
                background: 'transparent',
                color: '#E5484D',
                cursor: 'pointer',
              }}
            >
              {renderSafeIcon(Trash2, { size: 16 })}
            </button>
          )}
        </div>
      </div>

      {/* RIGHT: LAYER CONTROLS & CANVA CONNECT */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div
          style={{
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(244, 241, 234, 0.08)',
              paddingBottom: '12px',
            }}
          >
            <h4
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: '#F4F1EA',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: 0,
              }}
            >
              {renderSafeIcon(Layers, { size: 16, color: '#DAAE62' })}
              Layer Controls
            </h4>
            <span style={{ fontSize: '12px', fontFamily: 'var(--font-mono, monospace)', color: '#A1A1AA' }}>
              Slide {activeSlideIdx + 1}
            </span>
          </div>

          {/* Headline Input */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
              Headline Text
            </label>
            <input
              type="text"
              value={currentSlide.headline}
              onChange={(e) => updateCurrentSlide('headline', e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          {/* Subheadline Input */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
              Subheadline / Pitch
            </label>
            <textarea
              rows={2}
              value={currentSlide.subheadline}
              onChange={(e) => updateCurrentSlide('subheadline', e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          {/* CTA Text */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
              Call to Action Pill
            </label>
            <input
              type="text"
              value={currentSlide.ctaText}
              onChange={(e) => updateCurrentSlide('ctaText', e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          {/* Color & Scrim Controls */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', paddingTop: '8px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', color: '#A1A1AA', marginBottom: '6px' }}>
                Brand Accent Color
              </label>
              <input
                type="color"
                value={currentSlide.accentColor}
                onChange={(e) => updateCurrentSlide('accentColor', e.target.value)}
                style={{ width: '100%', height: '34px', background: 'transparent', cursor: 'pointer', border: 'none' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#F4F1EA', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={currentSlide.showScrim}
                  onChange={(e) => updateCurrentSlide('showScrim', e.target.checked)}
                />
                Readability Scrim
              </label>
            </div>
          </div>

          {/* Export Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '12px', borderTop: '1px solid rgba(244, 241, 234, 0.08)' }}>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPng}
              style={{ flex: 1 }}
            >
              {renderSafeIcon(Download, { size: 14, style: { marginRight: '6px' } })}
              Download PNG
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveToLibrary}
              isLoading={saving}
              style={{ flex: 1 }}
            >
              {saveSuccess ? (
                <>
                  {renderSafeIcon(Check, { size: 14, color: '#22C58B', style: { marginRight: '6px' } })}
                  Saved!
                </>
              ) : (
                <>
                  {renderSafeIcon(Save, { size: 14, style: { marginRight: '6px' } })}
                  Save to Media Library
                </>
              )}
            </Button>
          </div>
        </div>

        {/* CANVA CONNECT PANEL */}
        <div
          style={{
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            padding: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <h4 style={{ fontSize: '13px', fontWeight: 600, color: '#F4F1EA', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#DAAE62' }} />
              Canva Connect Autofill
            </h4>
            <StatusPill
              status={canvaStatus === 'CONNECTED' ? 'CONFIGURED_DB' : 'UNCONFIGURED'}
              label={canvaStatus === 'CONNECTED' ? 'Canva Active' : 'Awaiting Super Admin OAuth'}
              size="sm"
            />
          </div>

          {canvaStatus === 'CONNECTED' && canvaTemplates.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
              <p style={{ fontSize: '11px', color: '#A1A1AA', margin: 0 }}>
                1-click autofill active Canva brand templates with LLM copy:
              </p>
              <div style={{ maxHeight: '144px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {canvaTemplates.map((tmpl) => (
                  <div
                    key={tmpl.id || tmpl.templateId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px',
                      borderRadius: '8px',
                      background: 'rgba(9, 9, 11, 0.4)',
                      border: '1px solid rgba(244, 241, 234, 0.06)',
                      fontSize: '12px',
                      color: '#F4F1EA',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                      {tmpl.name || tmpl.title}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await autofillCanvaTemplate({
                          workspaceId,
                          templateId: tmpl.id || tmpl.templateId,
                          title: currentSlide.headline,
                          data: {
                            headline: currentSlide.headline,
                            subheading: currentSlide.subheadline,
                            cta: currentSlide.ctaText,
                          },
                        });
                      }}
                      style={{
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '10px',
                        fontFamily: 'var(--font-mono, monospace)',
                        background: 'rgba(218, 174, 98, 0.2)',
                        color: '#ECC986',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        cursor: 'pointer',
                      }}
                    >
                      Autofill
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p style={{ fontSize: '11px', color: '#A1A1AA', margin: '8px 0 0 0' }}>
              Connect your Canva Developer App in Super Admin AI Vault to enable real-time template autofill & high-resolution PNG export.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LayeredCanvasDesigner;
