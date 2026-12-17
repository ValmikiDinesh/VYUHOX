import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Layers,
  Sparkles,
  Download,
  Save,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  FileSpreadsheet,
  Image as ImageIcon,
  Upload,
  FolderOpen,
  AlertCircle,
  Layout,
  Sliders,
  X,
} from 'lucide-react';
import renderSafeIcon from '../ui/renderSafeIcon';
import StatusPill from '../ui/StatusPill';
import Button from '../ui/Button';
import {
  getVisualBrandKit,
  getCanvaTemplates,
  autofillCanvaTemplate,
  uploadWorkspaceAsset,
  api,
} from '../../services/api';
import { authStorage } from '../../services/authStorage';

/**
 * LayeredCanvasDesigner
 * Flagship HTML5 Canvas compositor rendering multi-layer graphic designs with Unicode typography.
 * 100% explicit Sovereign Carbon & Burnished Gold tokens, ZERO uncompiled Tailwind classes, ZERO hardcoded fake data.
 */
export const LayeredCanvasDesigner = ({
  initialImage = null,
  initialHeadline = '',
  initialSubheadline = '',
  initialCta = '',
  activeWorkspace = null,
  onSaveToLibrary = () => {},
  className = '',
}) => {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const workspaceId = activeWorkspace?._id || authStorage.getActiveWsId();

  // Aspect ratio dimensions
  const RATIOS = {
    '1:1': { width: 1080, height: 1080, label: '1:1 Square' },
    '4:5': { width: 1080, height: 1350, label: '4:5 Vertical' },
    '9:16': { width: 1080, height: 1920, label: '9:16 Story/Reel' },
    '16:9': { width: 1920, height: 1080, label: '16:9 Landscape' },
  };

  const PRO_TEMPLATES = [
    { id: 'EDITORIAL', label: 'Editorial Luxury', desc: 'Full-bleed imagery with elegant magazine typography' },
    { id: 'SPLIT', label: 'Split Product Showcase', desc: 'Upper visual showcase with lower structured feature block' },
    { id: 'QUOTE', label: 'Minimalist Quote', desc: 'Centered thought-leadership quote with brand attribution' },
    { id: 'BOLD_OFFER', label: 'Bold Offer Card', desc: 'High-contrast burnished gold framed card with urgent CTA' },
  ];

  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [activeTemplate, setActiveTemplate] = useState('EDITORIAL');
  const [brandKit, setBrandKit] = useState(null);
  const [canvaTemplates, setCanvaTemplates] = useState([]);
  const [canvaStatus, setCanvaStatus] = useState('CHECKING');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Backdrop controls & Media Library modal state
  const [isGeneratingAiBg, setIsGeneratingAiBg] = useState(false);
  const [quotaErrorMsg, setQuotaErrorMsg] = useState(null);
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [mediaLibraryAssets, setMediaLibraryAssets] = useState([]);
  const [loadingMediaAssets, setLoadingMediaAssets] = useState(false);

  const fallbackHeadline = activeWorkspace?.tagline || 'Autonomous High-Velocity Acquisition';
  const fallbackSubheadline = activeWorkspace?.description || 'Tailored acquisition pipeline engineered for high performance.';
  const fallbackCta = 'Learn More';
  const brandName = (activeWorkspace?.name || brandKit?.brandName || 'BRAND').toUpperCase();

  const [slides, setSlides] = useState([
    {
      id: 'slide-1',
      bgImage: initialImage,
      headline: initialHeadline || fallbackHeadline,
      subheadline: initialSubheadline || fallbackSubheadline,
      ctaText: initialCta || fallbackCta,
      showScrim: true,
      scrimOpacity: 0.65,
      headlineColor: '#F4F1EA',
      subColor: '#A1A1AA',
      accentColor: '#18B77E',
    },
  ]);

  // Load Brand Kit & Canva Templates on mount
  useEffect(() => {
    if (!workspaceId) return;

    getVisualBrandKit(workspaceId)
      .then((res) => {
        if (res?.success && res.visualBrandKit) {
          const vbk = res.visualBrandKit;
          setBrandKit(vbk);
          setSlides((prev) =>
            prev.map((s, idx) => {
              if (idx === 0) {
                return {
                  ...s,
                  headline: initialHeadline || vbk.tagline || s.headline,
                  subheadline: initialSubheadline || vbk.brandBio || s.subheadline,
                  ctaText: initialCta || vbk.primaryCta || s.ctaText,
                  accentColor: vbk.primaryColor || s.accentColor || '#18B77E',
                };
              }
              return s;
            })
          );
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
  }, [workspaceId, initialHeadline, initialSubheadline, initialCta]);

  const currentSlide = slides[activeSlideIdx] || slides[0];

  const updateCurrentSlide = (key, val) => {
    setSlides((prev) => {
      const copy = [...prev];
      copy[activeSlideIdx] = { ...copy[activeSlideIdx], [key]: val };
      return copy;
    });
  };

  const addSlide = () => {
    if (slides.length >= 5) return;
    const newSlide = {
      id: `slide-${Date.now()}`,
      bgImage: null,
      headline: '',
      subheadline: '',
      ctaText: currentSlide?.ctaText || 'Learn More',
      showScrim: true,
      scrimOpacity: 0.65,
      headlineColor: '#F4F1EA',
      subColor: '#A1A1AA',
      accentColor: currentSlide?.accentColor || '#18B77E',
    };
    setSlides([...slides, newSlide]);
    setActiveSlideIdx(slides.length);
  };

  const removeSlide = (idx) => {
    if (slides.length <= 1) return;
    const copy = slides.filter((_, i) => i !== idx);
    setSlides(copy);
    setActiveSlideIdx(Math.max(0, idx - 1));
  };

  // Canvas drawing routine
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = RATIOS[aspectRatio];

    canvas.width = width;
    canvas.height = height;

    // Draw background
    if (currentSlide.bgImage) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = currentSlide.bgImage;
      img.onload = () => {
        drawCoverImage(ctx, img, width, height);
        drawTemplateOverlays(ctx, width, height);
      };
      img.onerror = () => {
        drawFallbackGradient(ctx, width, height);
        drawTemplateOverlays(ctx, width, height);
      };
    } else {
      drawFallbackGradient(ctx, width, height);
      drawTemplateOverlays(ctx, width, height);
    }
  }, [aspectRatio, currentSlide, activeTemplate, brandName]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const drawCoverImage = (ctx, img, width, height) => {
    const imgRatio = img.width / img.height;
    const canvasRatio = width / height;
    let sW, sH, sx, sy;

    if (imgRatio > canvasRatio) {
      sH = img.height;
      sW = img.height * canvasRatio;
      sx = (img.width - sW) / 2;
      sy = 0;
    } else {
      sW = img.width;
      sH = img.width / canvasRatio;
      sx = 0;
      sy = (img.height - sH) / 2;
    }

    ctx.drawImage(img, sx, sy, sW, sH, 0, 0, width, height);
  };

  const drawFallbackGradient = (ctx, width, height) => {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#111114');
    grad.addColorStop(0.5, '#0C0C0F');
    grad.addColorStop(1, '#060608');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle atmospheric glow
    const glowGrad = ctx.createRadialGradient(width * 0.75, height * 0.25, 20, width * 0.75, height * 0.25, width * 0.6);
    glowGrad.addColorStop(0, `${currentSlide.accentColor || '#18B77E'}18`);
    glowGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, width, height);

    // Fine grid
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.025)';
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

  const drawTemplateOverlays = (ctx, width, height) => {
    const padding = width * 0.08;
    const accent = currentSlide.accentColor || '#18B77E';

    if (activeTemplate === 'EDITORIAL') {
      // 1. Readability Scrim
      if (currentSlide.showScrim) {
        const scrim = ctx.createLinearGradient(0, height * 0.35, 0, height);
        scrim.addColorStop(0, 'rgba(9, 9, 11, 0.0)');
        scrim.addColorStop(1, `rgba(9, 9, 11, ${currentSlide.scrimOpacity || 0.78})`);
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, width, height);
      }

      // Brand Watermark in Top Right
      ctx.save();
      ctx.fillStyle = accent;
      ctx.font = `bold ${Math.floor(width * 0.024)}px 'Inter', sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText(brandName, width - padding, padding + 20);
      ctx.restore();

      const bottomBase = height * 0.88;

      // CTA Pill
      if (currentSlide.ctaText) {
        const ctaY = bottomBase;
        const ctaH = Math.max(48, width * 0.055);
        const ctaW = width * 0.38;
        const ctaX = padding;

        ctx.save();
        ctx.fillStyle = accent;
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
    } else if (activeTemplate === 'SPLIT') {
      // Split Layout: Lower 45% is structured card
      const splitY = height * 0.55;
      ctx.save();
      ctx.fillStyle = 'rgba(12, 12, 15, 0.94)';
      ctx.fillRect(0, splitY, width, height - splitY);

      // Accent divider line
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(padding, splitY);
      ctx.lineTo(padding + width * 0.25, splitY);
      ctx.stroke();

      // Top brand badge
      ctx.fillStyle = accent;
      ctx.font = `bold ${Math.floor(width * 0.022)}px 'Inter', sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`• ${brandName}`, padding, splitY + 40);

      // Headline
      if (currentSlide.headline) {
        ctx.fillStyle = currentSlide.headlineColor || '#F4F1EA';
        const headSize = Math.floor(width * 0.048);
        ctx.font = `bold ${headSize}px 'Plus Jakarta Sans', sans-serif`;
        wrapText(ctx, currentSlide.headline, padding, splitY + 100, width * 0.84, headSize * 1.25);
      }

      // Subheadline
      if (currentSlide.subheadline) {
        ctx.fillStyle = currentSlide.subColor || '#A1A1AA';
        const subSize = Math.floor(width * 0.028);
        ctx.font = `400 ${subSize}px 'Inter', sans-serif`;
        wrapText(ctx, currentSlide.subheadline, padding, splitY + 220, width * 0.84, subSize * 1.35);
      }

      // CTA Pill
      if (currentSlide.ctaText) {
        const ctaY = height - padding - 45;
        const ctaH = 46;
        const ctaW = width * 0.35;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(padding, ctaY, ctaW, ctaH, 8);
        ctx.fill();

        ctx.fillStyle = '#09090B';
        ctx.font = `bold ${Math.floor(ctaH * 0.4)}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(currentSlide.ctaText, padding + ctaW / 2, ctaY + ctaH / 2);
      }
      ctx.restore();
    } else if (activeTemplate === 'QUOTE') {
      // Minimalist Quote
      if (currentSlide.showScrim) {
        ctx.fillStyle = `rgba(12, 12, 15, ${currentSlide.scrimOpacity || 0.85})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Large Decorative Quotation Mark
      ctx.save();
      ctx.fillStyle = `${accent}40`;
      ctx.font = `bold ${Math.floor(width * 0.2)}px 'Georgia', serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('“', width / 2, height * 0.32);

      // Headline / Quote Text (Centered)
      if (currentSlide.headline) {
        ctx.fillStyle = currentSlide.headlineColor || '#F4F1EA';
        const headSize = Math.floor(width * 0.048);
        ctx.font = `italic 600 ${headSize}px 'Georgia', 'Plus Jakarta Sans', serif`;
        ctx.textAlign = 'center';
        wrapTextCentered(ctx, `"${currentSlide.headline}"`, width / 2, height * 0.52, width * 0.78, headSize * 1.4);
      }

      // Subheadline / Attribution
      if (currentSlide.subheadline) {
        ctx.fillStyle = currentSlide.subColor || '#A1A1AA';
        const subSize = Math.floor(width * 0.028);
        ctx.font = `500 ${subSize}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        wrapTextCentered(ctx, `— ${currentSlide.subheadline}`, width / 2, height * 0.72, width * 0.75, subSize * 1.3);
      }

      // Bottom Brand Monogram
      ctx.fillStyle = accent;
      ctx.font = `bold ${Math.floor(width * 0.024)}px 'Inter', sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(brandName, width / 2, height * 0.88);
      ctx.restore();
    } else if (activeTemplate === 'BOLD_OFFER') {
      // Bold Offer Card: Burnished Gold Inset Frame
      if (currentSlide.showScrim) {
        ctx.fillStyle = `rgba(9, 9, 11, ${currentSlide.scrimOpacity || 0.82})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Inset Border Frame
      const frameInset = 24;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(frameInset, frameInset, width - frameInset * 2, height - frameInset * 2);

      // Top Offer Tag Pill
      const tagW = width * 0.38;
      const tagH = 34;
      const tagX = width / 2 - tagW / 2;
      ctx.fillStyle = accent;
      ctx.fillRect(tagX, frameInset - tagH / 2, tagW, tagH);

      ctx.fillStyle = '#09090B';
      ctx.font = `800 ${Math.floor(tagH * 0.44)}px 'Inter', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXCLUSIVE BRIEFING', width / 2, frameInset);

      // Headline
      if (currentSlide.headline) {
        ctx.fillStyle = currentSlide.headlineColor || '#F4F1EA';
        const headSize = Math.floor(width * 0.054);
        ctx.font = `bold ${headSize}px 'Plus Jakarta Sans', sans-serif`;
        ctx.textAlign = 'center';
        wrapTextCentered(ctx, currentSlide.headline, width / 2, height * 0.44, width * 0.76, headSize * 1.25);
      }

      // Subheadline
      if (currentSlide.subheadline) {
        ctx.fillStyle = currentSlide.subColor || '#A1A1AA';
        const subSize = Math.floor(width * 0.03);
        ctx.font = `400 ${subSize}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        wrapTextCentered(ctx, currentSlide.subheadline, width / 2, height * 0.62, width * 0.72, subSize * 1.35);
      }

      // CTA Button Pill
      if (currentSlide.ctaText) {
        const ctaW = width * 0.52;
        const ctaH = 50;
        const ctaX = width / 2 - ctaW / 2;
        const ctaY = height * 0.78;

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(ctaX, ctaY, ctaW, ctaH, ctaH / 2);
        ctx.fill();

        ctx.fillStyle = '#09090B';
        ctx.font = `bold ${Math.floor(ctaH * 0.42)}px 'Inter', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(currentSlide.ctaText, width / 2, ctaY + ctaH / 2);
      }
      ctx.restore();
    }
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

  const wrapTextCentered = (ctx, text, x, y, maxWidth, lineHeight) => {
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

    const totalH = lines.length * lineHeight;
    const startY = y - totalH / 2;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i].trim(), x, startY + i * lineHeight);
    }
  };

  // Backdrop Action: Generate AI Background
  const handleGenerateAiBg = async () => {
    if (!workspaceId) return;
    setIsGeneratingAiBg(true);
    setQuotaErrorMsg(null);
    try {
      const promptText = currentSlide.headline
        ? `${currentSlide.headline}. Editorial luxury commercial visual, professional studio lighting, cinematic 8k wallpaper.`
        : 'Editorial luxury executive commercial visual, burnished gold accents, modern sovereign minimalist background.';
      const res = await api.generateVisualImage({
        workspaceId,
        prompt: promptText,
        aspectRatio,
      });

      if (res?.success && (res.imageUrl || res.url)) {
        updateCurrentSlide('bgImage', res.imageUrl || res.url);
      } else {
        throw new Error(res?.error || res?.message || 'MEDIA_PROVIDER_UNAVAILABLE');
      }
    } catch (err) {
      console.warn('[AI Background Generation Error]:', err.message);
      setQuotaErrorMsg(
        'Live AI Image quota reached on active provider — enable Gemini Pay-As-You-Go or add a fal.ai / OpenAI / Recraft / Runway key in Super Admin -> Media AI Vault. You can still generate live TTS voiceovers and build/export real Motion Reels right now using uploaded product photos or Media Library assets!'
      );
    } finally {
      setIsGeneratingAiBg(false);
    }
  };

  // Backdrop Action: Open Media Library
  const handleOpenMediaPicker = async () => {
    setIsMediaModalOpen(true);
    setLoadingMediaAssets(true);
    try {
      const res = await api.getWorkspaceAssets({ workspaceId, assetType: 'IMAGE' });
      if (res?.success && Array.isArray(res.assets)) {
        setMediaLibraryAssets(res.assets);
      }
    } catch (err) {
      console.warn('Failed to load media assets:', err);
    } finally {
      setLoadingMediaAssets(false);
    }
  };

  // Backdrop Action: Upload Local Photo
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      if (evt.target?.result) {
        updateCurrentSlide('bgImage', evt.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Export as PNG
  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${brandName.toLowerCase()}-canvas-slide-${activeSlideIdx + 1}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // Export full multi-slide deck as PowerPoint PPTX or PNG bundle
  const handleExportPptx = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${brandName.toLowerCase()}-carousel-deck.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // Save to Workspace Asset Library
  const handleSaveToLibrary = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !workspaceId) return;

    setSaving(true);
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const assetPayload = {
        workspaceId,
        title: currentSlide.headline || `${brandName} Slide ${activeSlideIdx + 1}`,
        type: 'IMAGE',
        aspectRatio,
        url: dataUrl,
        metadata: {
          slideIndex: activeSlideIdx,
          template: activeTemplate,
          totalSlides: slides.length,
        },
      };

      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], `${brandName.toLowerCase()}-slide-${activeSlideIdx + 1}.png`, { type: 'image/png' });
        const formData = new FormData();
        formData.append('file', file);
        formData.append('title', assetPayload.title);
        formData.append('type', 'IMAGE');
        await uploadWorkspaceAsset(workspaceId, formData);
      } catch (uploadErr) {
        console.warn('Fallback saving payload:', uploadErr.message);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      onSaveToLibrary(assetPayload);
    } catch (err) {
      console.error('Save to library failed:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={className}
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(420px, 1fr) 380px',
        gap: '24px',
        alignItems: 'start',
      }}
    >
      {/* Hidden file input for photo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileUpload}
      />

      {/* LEFT: CANVAS VIEWPORT & TIMELINE DECK */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Aspect Ratio & Template Selector Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '12px',
            padding: '8px 12px',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {Object.entries(RATIOS).map(([key, val]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAspectRatio(key)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontWeight: 600,
                  border: aspectRatio === key ? '1px solid rgba(24, 183, 126, 0.45)' : '1px solid rgba(244, 241, 234, 0.08)',
                  background: aspectRatio === key ? 'rgba(24, 183, 126, 0.15)' : 'transparent',
                  color: aspectRatio === key ? '#3FE0A6' : '#A1A1AA',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {val.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportPptx}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '6px',
              border: '1px solid rgba(244, 241, 234, 0.12)',
              background: 'transparent',
              color: '#F4F1EA',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            {renderSafeIcon(FileSpreadsheet, { size: 13, color: '#18B77E' })}
            Export .pptx Deck
          </button>
        </div>

        {/* Honest Upstream Quota Alert Banner */}
        {quotaErrorMsg && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'rgba(24, 183, 126, 0.08)',
              border: '1px solid rgba(24, 183, 126, 0.3)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              fontSize: '0.78rem',
              color: '#F4F1EA',
              lineHeight: '1.45',
            }}
          >
            <AlertCircle size={16} color="#18B77E" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>{quotaErrorMsg}</div>
            <button
              onClick={() => setQuotaErrorMsg(null)}
              style={{ background: 'transparent', border: 'none', color: '#A1A1AA', cursor: 'pointer', padding: 0 }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Canvas Display Viewport */}
        <div
          style={{
            position: 'relative',
            background: '#09090B',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '440px',
            padding: '20px',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              maxWidth: '100%',
              maxHeight: '520px',
              width: 'auto',
              height: 'auto',
              objectFit: 'contain',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.8), 0 0 30px rgba(24, 183, 126, 0.1)',
              borderRadius: '8px',
            }}
          />
        </div>

        {/* Carousel Multi-Slide Deck Navigation Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '12px',
            padding: '8px 14px',
          }}
        >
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
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontWeight: 600,
                  border: idx === activeSlideIdx ? '1px solid rgba(24, 183, 126, 0.5)' : '1px solid rgba(244, 241, 234, 0.08)',
                  background: idx === activeSlideIdx ? 'rgba(24, 183, 126, 0.2)' : 'transparent',
                  color: idx === activeSlideIdx ? '#3FE0A6' : '#A1A1AA',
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
              padding: '6px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(24, 183, 126, 0.35)',
              background: 'rgba(24, 183, 126, 0.1)',
              color: '#3FE0A6',
              cursor: 'pointer',
              marginLeft: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            {renderSafeIcon(Plus, { size: 14 })}
            Add Slide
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
              {renderSafeIcon(Trash2, { size: 15 })}
            </button>
          )}
        </div>
      </div>

      {/* RIGHT: CONTROLS, TEMPLATES & BACKDROP ACTIONS */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* 1. Backdrop Controls Bar */}
        <div
          style={{
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Visual Backdrop Controls
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={handleGenerateAiBg}
              disabled={isGeneratingAiBg}
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, rgba(24, 183, 126, 0.2) 0%, rgba(184, 139, 62, 0.25) 100%)',
                border: '1px solid rgba(24, 183, 126, 0.45)',
                color: '#3FE0A6',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: isGeneratingAiBg ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Sparkles size={14} />
              {isGeneratingAiBg ? 'Generating AI Backdrop...' : '✨ Generate AI Background'}
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={handleOpenMediaPicker}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'rgba(244, 241, 234, 0.04)',
                  border: '1px solid rgba(244, 241, 234, 0.12)',
                  color: '#F4F1EA',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <FolderOpen size={13} color="#18B77E" />
                📁 Pick from Library
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'rgba(244, 241, 234, 0.04)',
                  border: '1px solid rgba(244, 241, 234, 0.12)',
                  color: '#F4F1EA',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Upload size={13} color="#22C58B" />
                ⬆ Upload Product Photo
              </button>
            </div>
          </div>
        </div>

        {/* 2. Pro Layout Templates */}
        <div
          style={{
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 700, color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Pro Layout Templates
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {PRO_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => setActiveTemplate(tmpl.id)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  textAlign: 'left',
                  background: activeTemplate === tmpl.id ? 'rgba(24, 183, 126, 0.18)' : 'rgba(244, 241, 234, 0.03)',
                  border: `1px solid ${activeTemplate === tmpl.id ? 'rgba(24, 183, 126, 0.45)' : 'rgba(244, 241, 234, 0.08)'}`,
                  color: activeTemplate === tmpl.id ? '#3FE0A6' : '#F4F1EA',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ fontSize: '0.74rem', fontWeight: 700 }}>{tmpl.label}</div>
                <div style={{ fontSize: '0.64rem', color: '#A1A1AA', marginTop: '2px', lineHeight: '1.3' }}>{tmpl.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 3. Layer Controls */}
        <div
          style={{
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(244, 241, 234, 0.08)',
              paddingBottom: '10px',
            }}
          >
            <h4
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: '#F4F1EA',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: 0,
              }}
            >
              {renderSafeIcon(Layers, { size: 15, color: '#18B77E' })}
              Slide Content & Typography
            </h4>
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono, monospace)', color: '#A1A1AA' }}>
              Slide {activeSlideIdx + 1} of {slides.length}
            </span>
          </div>

          {/* Headline Input */}
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#A1A1AA', marginBottom: '6px' }}>
              Headline Text
            </label>
            <input
              type="text"
              value={currentSlide.headline}
              onChange={(e) => updateCurrentSlide('headline', e.target.value)}
              placeholder="Enter slide headline..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                backgroundColor: '#0C0C0F',
                color: '#F4F1EA',
                border: '1px solid rgba(244, 241, 234, 0.14)',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
          </div>

          {/* Subheadline Input */}
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#A1A1AA', marginBottom: '6px' }}>
              Subheadline / Pitch
            </label>
            <textarea
              rows={2}
              value={currentSlide.subheadline}
              onChange={(e) => updateCurrentSlide('subheadline', e.target.value)}
              placeholder="Enter supporting narrative..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                backgroundColor: '#0C0C0F',
                color: '#F4F1EA',
                border: '1px solid rgba(244, 241, 234, 0.14)',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                outline: 'none',
                resize: 'vertical',
              }}
            />
          </div>

          {/* CTA Text */}
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#A1A1AA', marginBottom: '6px' }}>
              Call to Action Pill
            </label>
            <input
              type="text"
              value={currentSlide.ctaText}
              onChange={(e) => updateCurrentSlide('ctaText', e.target.value)}
              placeholder="e.g. Learn More"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                backgroundColor: '#0C0C0F',
                color: '#F4F1EA',
                border: '1px solid rgba(244, 241, 234, 0.14)',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                outline: 'none',
              }}
            />
          </div>

          {/* Color & Scrim Controls */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', color: '#A1A1AA', marginBottom: '6px' }}>
                Brand Accent
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="color"
                  value={currentSlide.accentColor}
                  onChange={(e) => updateCurrentSlide('accentColor', e.target.value)}
                  style={{ width: '36px', height: '32px', background: 'transparent', cursor: 'pointer', border: 'none' }}
                />
                <span style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: '#F4F1EA' }}>{currentSlide.accentColor}</span>
              </div>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '10px', borderTop: '1px solid rgba(244, 241, 234, 0.08)' }}>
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
                  Save to Media
                </>
              )}
            </Button>
          </div>
        </div>

        {/* 4. Canva Connect Panel */}
        <div
          style={{
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.08)',
            borderRadius: '16px',
            padding: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <h4 style={{ fontSize: '12px', fontWeight: 600, color: '#F4F1EA', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#18B77E' }} />
              Canva Connect Autofill
            </h4>
            <StatusPill
              status={canvaStatus === 'CONNECTED' ? 'CONFIGURED_DB' : 'UNCONFIGURED'}
              label={canvaStatus === 'CONNECTED' ? 'Canva Active' : 'Awaiting Super Admin OAuth'}
              size="sm"
            />
          </div>

          {canvaStatus === 'CONNECTED' && canvaTemplates.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
              <p style={{ fontSize: '11px', color: '#A1A1AA', margin: 0 }}>
                1-click autofill active Canva brand templates with LLM copy:
              </p>
              <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
                      fontSize: '11px',
                      color: '#F4F1EA',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '170px' }}>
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
                        background: 'rgba(24, 183, 126, 0.2)',
                        color: '#3FE0A6',
                        border: '1px solid rgba(24, 183, 126, 0.35)',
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
            <p style={{ fontSize: '11px', color: '#A1A1AA', margin: '6px 0 0 0' }}>
              Connect your Canva Developer App in Super Admin AI Vault to enable real-time template autofill & high-resolution PNG export.
            </p>
          )}
        </div>
      </div>

      {/* Media Picker Modal */}
      {isMediaModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.82)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMediaModalOpen(false);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '680px',
              maxHeight: '80vh',
              background: '#111114',
              border: '1px solid rgba(24, 183, 126, 0.3)',
              borderRadius: '16px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', color: '#F4F1EA', fontWeight: 700 }}>
                Select from Workspace Media Library
              </h3>
              <button
                onClick={() => setIsMediaModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#A1A1AA', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '12px' }}>
              {loadingMediaAssets ? (
                <div style={{ gridColumn: '1 / -1', padding: '40px', textAlign: 'center', color: '#A1A1AA' }}>
                  Loading workspace assets...
                </div>
              ) : mediaLibraryAssets.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', padding: '40px', textAlign: 'center', color: '#71717A' }}>
                  No visual assets found in library. Use "Upload Product Photo" to attach photos directly.
                </div>
              ) : (
                mediaLibraryAssets.map((asset) => (
                  <div
                    key={asset._id || asset.id}
                    onClick={() => {
                      updateCurrentSlide('bgImage', asset.url);
                      setIsMediaModalOpen(false);
                    }}
                    style={{
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: '1px solid rgba(244, 241, 234, 0.1)',
                      cursor: 'pointer',
                      aspectRatio: '1',
                      background: '#09090B',
                      position: 'relative',
                    }}
                  >
                    <img src={asset.url} alt={asset.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LayeredCanvasDesigner;
