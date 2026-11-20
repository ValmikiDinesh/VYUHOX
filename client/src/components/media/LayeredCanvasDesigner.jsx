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
      headlineColor: '#FFFFFF',
      subColor: '#94A3B8',
      accentColor: '#6366F1',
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

  // Re-draw Canvas whenever slide data or aspect ratio changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const { width, height } = RATIOS[aspectRatio] || RATIOS['1:1'];

    canvas.width = width;
    canvas.height = height;

    // 1. Draw Base Canvas
    ctx.fillStyle = '#05070C';
    ctx.fillRect(0, 0, width, height);

    const renderLayers = (imgObj) => {
      // Background Image
      if (imgObj) {
        ctx.drawImage(imgObj, 0, 0, width, height);
      } else {
        // Deep Obsidian Radial Glow Base
        const grad = ctx.createRadialGradient(
          width / 2,
          height * 0.35,
          50,
          width / 2,
          height / 2,
          width * 0.7
        );
        grad.addColorStop(0, '#1E1B4B');
        grad.addColorStop(0.6, '#0B101B');
        grad.addColorStop(1, '#05070C');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Cinematic Gradient Scrim (for crisp text readability)
      if (currentSlide.showScrim) {
        const scrim = ctx.createLinearGradient(0, 0, 0, height);
        scrim.addColorStop(0, 'rgba(5, 7, 12, 0.25)');
        scrim.addColorStop(0.4, 'rgba(5, 7, 12, 0.45)');
        scrim.addColorStop(0.75, `rgba(5, 7, 12, ${currentSlide.scrimOpacity || 0.7})`);
        scrim.addColorStop(1, 'rgba(5, 7, 12, 0.95)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      }

      // 3. Hairline Decorative Brand Border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 4;
      ctx.strokeRect(32, 32, width - 64, height - 64);

      // 4. Logo / Brand Mark Pill
      const logoText = brandKit?.brandName || 'VYUHOX';
      ctx.fillStyle = currentSlide.accentColor || '#6366F1';
      ctx.beginPath();
      ctx.roundRect(64, 64, 140, 40, 8);
      ctx.fill();

      ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(logoText.slice(0, 10).toUpperCase(), 78, 90);

      // 5. Typography: Headline
      const maxTextWidth = width - 140;
      ctx.font = `bold ${Math.round(width * 0.048)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = currentSlide.headlineColor || '#FFFFFF';

      const wrapText = (text, x, y, lineHeight) => {
        const words = (text || '').split(' ');
        let line = '';
        let curY = y;
        for (let n = 0; n < words.length; n++) {
          const testLine = line + words[n] + ' ';
          const metrics = ctx.measureText(testLine);
          if (metrics.width > maxTextWidth && n > 0) {
            ctx.fillText(line, x, curY);
            line = words[n] + ' ';
            curY += lineHeight;
          } else {
            line = testLine;
          }
        }
        ctx.fillText(line, x, curY);
        return curY;
      };

      const startY = height * 0.62;
      const finalY = wrapText(currentSlide.headline, 64, startY, width * 0.06);

      // 6. Subheadline
      if (currentSlide.subheadline) {
        ctx.font = `${Math.round(width * 0.026)}px "Inter", sans-serif`;
        ctx.fillStyle = currentSlide.subColor || '#94A3B8';
        wrapText(currentSlide.subheadline, 64, finalY + width * 0.05, width * 0.038);
      }

      // 7. CTA Pill
      if (currentSlide.ctaText) {
        const ctaY = height - 140;
        ctx.fillStyle = currentSlide.accentColor || '#6366F1';
        ctx.beginPath();
        ctx.roundRect(64, ctaY, 280, 56, 12);
        ctx.fill();

        ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(currentSlide.ctaText, 88, ctaY + 36);
      }
    };

    if (currentSlide.bgImage) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => renderLayers(img);
      img.onerror = () => renderLayers(null);
      img.src = currentSlide.bgImage;
    } else {
      renderLayers(null);
    }
  }, [aspectRatio, activeSlideIdx, currentSlide, brandKit]);

  // Download Current Slide as PNG
  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `vyuhox-creative-slide-${activeSlideIdx + 1}.png`;
    a.click();
  };

  // Save to Workspace Asset Library
  const handleSaveToLibrary = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !workspaceId) return;

    setSaving(true);
    setSaveSuccess(false);

    canvas.toBlob(async (blob) => {
      try {
        const formData = new FormData();
        formData.append('file', blob, `creative_${Date.now()}.png`);
        formData.append('workspaceId', workspaceId);

        const token = authStorage.getToken();
        const res = await fetch('/api/assets/upload', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'x-workspace-id': workspaceId,
          },
          body: formData,
        });

        const data = await res.json();
        if (data?.success && data.asset) {
          setSaveSuccess(true);
          onSaveToLibrary(data.asset);
          setTimeout(() => setSaveSuccess(false), 3000);
        }
      } catch (err) {
        console.warn('[LayeredCanvasDesigner] Save error:', err.message);
      } finally {
        setSaving(false);
      }
    }, 'image/png');
  };

  // Add / Duplicate Slide
  const addSlide = () => {
    const newSlide = {
      ...currentSlide,
      id: `slide-${slides.length + 1}`,
      headline: `Key Point #${slides.length + 1}`,
    };
    setSlides((prev) => [...prev, newSlide]);
    setActiveSlideIdx(slides.length);
  };

  const removeSlide = (idx) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setActiveSlideIdx(Math.max(0, activeSlideIdx - 1));
  };

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-12 gap-6 ${className}`}>
      {/* LEFT: INTERACTIVE CANVAS VIEWPORT */}
      <div className="lg:col-span-7 flex flex-col items-center">
        {/* Aspect Ratio Switcher */}
        <div className="flex items-center gap-2 mb-3 bg-[#0B101B] p-1.5 rounded-xl border border-white/[0.08]">
          {Object.entries(RATIOS).map(([key, val]) => (
            <button
              key={key}
              onClick={() => setAspectRatio(key)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all ${
                aspectRatio === key
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {val.label}
            </button>
          ))}
        </div>

        {/* Scaled Preview Frame */}
        <div className="w-full max-w-[420px] aspect-square rounded-2xl border border-white/[0.12] bg-[#05070C] p-2 flex items-center justify-center overflow-hidden shadow-2xl relative group">
          <canvas
            ref={canvasRef}
            className="w-full h-full object-contain rounded-xl shadow-lg"
          />

          {/* Quick Download Overlay */}
          <button
            onClick={handleDownloadPng}
            className="absolute top-4 right-4 p-2 rounded-lg bg-black/70 hover:bg-black/90 text-slate-200 border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity"
            title="Download Slide PNG"
          >
            {renderSafeIcon(Download, { className: 'w-4 h-4' })}
          </button>
        </div>

        {/* Carousel Slide Navigator */}
        <div className="flex items-center gap-2 mt-4">
          <button
            disabled={activeSlideIdx === 0}
            onClick={() => setActiveSlideIdx((i) => i - 1)}
            className="p-1.5 rounded-lg border border-white/[0.08] text-slate-400 disabled:opacity-30"
          >
            {renderSafeIcon(ChevronLeft, { className: 'w-4 h-4' })}
          </button>

          <div className="flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                onClick={() => setActiveSlideIdx(idx)}
                className={`w-7 h-7 rounded-lg text-xs font-mono font-medium border transition-all ${
                  idx === activeSlideIdx
                    ? 'border-indigo-500 bg-indigo-950/60 text-indigo-300 shadow-sm'
                    : 'border-white/[0.08] text-slate-400 hover:border-white/20'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <button
            disabled={activeSlideIdx === slides.length - 1}
            onClick={() => setActiveSlideIdx((i) => i + 1)}
            className="p-1.5 rounded-lg border border-white/[0.08] text-slate-400 disabled:opacity-30"
          >
            {renderSafeIcon(ChevronRight, { className: 'w-4 h-4' })}
          </button>

          <button
            onClick={addSlide}
            title="Add Slide to Carousel"
            className="p-1.5 rounded-lg border border-indigo-500/30 text-indigo-300 hover:bg-indigo-950/40 ml-2"
          >
            {renderSafeIcon(Plus, { className: 'w-4 h-4' })}
          </button>

          {slides.length > 1 && (
            <button
              onClick={() => removeSlide(activeSlideIdx)}
              title="Delete Current Slide"
              className="p-1.5 rounded-lg border border-rose-500/20 text-rose-400 hover:bg-rose-950/30"
            >
              {renderSafeIcon(Trash2, { className: 'w-4 h-4' })}
            </button>
          )}
        </div>
      </div>

      {/* RIGHT: LAYER CONTROLS & CANVA CONNECT */}
      <div className="lg:col-span-5 flex flex-col space-y-4">
        <div className="bg-[#0B101B] border border-white/[0.08] rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              {renderSafeIcon(Layers, { className: 'w-4 h-4 text-indigo-400' })}
              Layer Controls
            </h4>
            <span className="text-xs font-mono text-slate-400">Slide {activeSlideIdx + 1}</span>
          </div>

          {/* Headline Input */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Headline Text</label>
            <input
              type="text"
              value={currentSlide.headline}
              onChange={(e) => updateCurrentSlide('headline', e.target.value)}
              className="w-full px-3 py-1.5 bg-[#05070C] border border-white/[0.08] rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Subheadline Input */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Subheadline / Pitch</label>
            <textarea
              rows={2}
              value={currentSlide.subheadline}
              onChange={(e) => updateCurrentSlide('subheadline', e.target.value)}
              className="w-full px-3 py-1.5 bg-[#05070C] border border-white/[0.08] rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* CTA Text */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Call to Action Pill</label>
            <input
              type="text"
              value={currentSlide.ctaText}
              onChange={(e) => updateCurrentSlide('ctaText', e.target.value)}
              className="w-full px-3 py-1.5 bg-[#05070C] border border-white/[0.08] rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Color & Scrim Controls */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Brand Accent Color</label>
              <input
                type="color"
                value={currentSlide.accentColor}
                onChange={(e) => updateCurrentSlide('accentColor', e.target.value)}
                className="w-full h-8 bg-transparent rounded cursor-pointer"
              />
            </div>

            <div className="flex flex-col justify-center">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={currentSlide.showScrim}
                  onChange={(e) => updateCurrentSlide('showScrim', e.target.checked)}
                  className="rounded text-indigo-500"
                />
                Readability Scrim
              </label>
            </div>
          </div>

          {/* Export Action Buttons */}
          <div className="flex items-center gap-2 pt-3 border-t border-white/[0.08]">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPng}
              className="flex-1"
            >
              {renderSafeIcon(Download, { className: 'w-3.5 h-3.5 mr-1.5' })}
              Download PNG
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveToLibrary}
              isLoading={saving}
              className="flex-1"
            >
              {saveSuccess ? (
                <>
                  {renderSafeIcon(Check, { className: 'w-3.5 h-3.5 mr-1.5 text-emerald-400' })}
                  Saved!
                </>
              ) : (
                <>
                  {renderSafeIcon(Save, { className: 'w-3.5 h-3.5 mr-1.5' })}
                  Save to Media Library
                </>
              )}
            </Button>
          </div>
        </div>

        {/* CANVA CONNECT PANEL */}
        <div className="bg-[#0B101B] border border-white/[0.08] rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              Canva Connect Autofill
            </h4>
            <StatusPill
              status={canvaStatus === 'CONNECTED' ? 'CONFIGURED_DB' : 'UNCONFIGURED'}
              label={canvaStatus === 'CONNECTED' ? 'Canva Active' : 'Awaiting Super Admin OAuth'}
              size="sm"
            />
          </div>

          {canvaStatus === 'CONNECTED' && canvaTemplates.length > 0 ? (
            <div className="space-y-2 mt-3">
              <p className="text-[11px] text-slate-400">
                1-click autofill active Canva brand templates with LLM copy:
              </p>
              <div className="max-h-36 overflow-y-auto space-y-1.5">
                {canvaTemplates.map((tmpl) => (
                  <div
                    key={tmpl.id || tmpl.templateId}
                    className="flex items-center justify-between p-2 rounded-lg bg-black/30 border border-white/[0.06] text-xs text-slate-300"
                  >
                    <span className="truncate max-w-[180px]">{tmpl.name || tmpl.title}</span>
                    <button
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
                      className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30"
                    >
                      Autofill
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-400 mt-2">
              Connect your Canva Developer App in Super Admin AI Vault to enable real-time template autofill & high-resolution PNG export.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LayeredCanvasDesigner;
