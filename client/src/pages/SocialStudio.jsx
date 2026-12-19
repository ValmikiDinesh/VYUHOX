import React, { useState, useEffect, useRef } from 'react';
import {
  Video,
  Calendar as CalendarIcon,
  Sparkles,
  Play,
  Pause,
  Share2,
  Heart,
  Eye,
  MessageCircle,
  CheckCircle2,
  Clock,
  Sliders,
  Plus,
  RefreshCw,
  Flame,
  Zap,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Layers,
  Type,
  Image as ImageIcon,
  Send,
  AlertCircle,
  Settings,
  Smartphone,
  Check,
  Globe,
  Radio,
  Upload,
  UploadCloud,
  X,
  FileVideo,
  FileImage,
  Trash2,
  Megaphone,
  Mic,
  Palette,
} from 'lucide-react';
import { api } from '../services/api';
import { resolveSafeMediaUrl, getDynamicBrandPlaceholder, isSafeMediaUrl } from '../utils/safeMediaResolver';
import LayeredCanvasDesigner from '../components/media/LayeredCanvasDesigner';
import MotionReelStudio from '../components/media/MotionReelStudio';
import WorkspaceMediaPicker from '../components/media/WorkspaceMediaPicker';

// Dynamic, Industry-Aware Brand Placeholder Generator for Organic Social Media
export const getDynamicSocialPlaceholder = (workspace, isReel = true) => {
  return getDynamicBrandPlaceholder(workspace, { isReel });
};

export const resolveSafeSocialMediaUrl = (url, workspace, isReel = true) => {
  return resolveSafeMediaUrl(url, workspace, { isReel });
};

export default function SocialStudio({ activeWorkspace, socket }) {
  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState('calendar'); // 'calendar' | 'reel_player' | 'canvas_studio' | 'media_library' | 'config'
  const [calendarView, setCalendarView] = useState('monthly'); // 'monthly' | 'weekly'
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

  // Data State
  const [posts, setPosts] = useState([]);
  const [workspaceAssets, setWorkspaceAssets] = useState([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [assetFilter, setAssetFilter] = useState('ALL');
  const [analytics, setAnalytics] = useState({
    totalScheduled: 0,
    totalPublished: 0,
    totalViews: 0,
    totalLikes: 0,
    totalReach: 0,
    totalShares: 0,
  });
  const [config, setConfig] = useState(null);
  const [integrationsStatus, setIntegrationsStatus] = useState({});
  const [loading, setLoading] = useState(false);
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Selected Post for Inspector / Player
  const [selectedPost, setSelectedPost] = useState(null);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [reelBrief, setReelBrief] = useState('');
  const [reelLanguage, setReelLanguage] = useState('en-IN');
  const [reelAspectRatio, setReelAspectRatio] = useState('9:16');
  const [generatingReel, setGeneratingReel] = useState(false);
  const [reelQuotaBanner, setReelQuotaBanner] = useState(null);
  const [activeReelPackage, setActiveReelPackage] = useState(null);

  const handleGenerateAiReelAndVoiceover = async () => {
    if (!activeWorkspace?._id) return;
    setGeneratingReel(true);
    setReelQuotaBanner(null);
    try {
      const topic = reelBrief || selectedPost?.caption || activeWorkspace?.tagline || 'Autonomous High-Velocity Growth';
      const [videoRes, voiceRes] = await Promise.allSettled([
        api.generateVisualVideo({
          workspaceId: activeWorkspace._id,
          prompt: topic,
          language: reelLanguage,
          aspectRatio: reelAspectRatio,
        }),
        api.generateVoiceover({
          workspaceId: activeWorkspace._id,
          text: `Introducing the next tier of performance for ${activeWorkspace?.name || 'your business'}. Autonomous acquisition engineered for velocity.`,
          language: reelLanguage,
        }),
      ]);

      let audioUrl = null;
      if (voiceRes.status === 'fulfilled' && voiceRes.value?.success && voiceRes.value?.audioUrl) {
        audioUrl = voiceRes.value.audioUrl;
      }

      let scenes = null;
      let cloudVideoUrl = null;
      let videoProvider = null;
      if (videoRes.status === 'fulfilled' && videoRes.value?.success) {
        if (videoRes.value.scenes) scenes = videoRes.value.scenes;
        if (videoRes.value.url || videoRes.value.asset?.url) {
          cloudVideoUrl = videoRes.value.url || videoRes.value.asset?.url;
          videoProvider = videoRes.value.provider || videoRes.value.asset?.providerUsed || null;
        }
      } else if (videoRes.status === 'fulfilled' && videoRes.value?.error?.includes('MEDIA_PROVIDER_UNAVAILABLE')) {
        setReelQuotaBanner(
          'Live AI Image quota reached on active provider — enable Gemini Pay-As-You-Go or add a Meta Muse / fal.ai / OpenAI / Recraft / Runway key in Super Admin -> Media AI Vault. You can still generate live TTS voiceovers and build/export real Motion Reels right now using uploaded product photos or Media Library assets!'
        );
      }

      setActiveReelPackage({
        title: `${activeWorkspace?.name || 'Enterprise'} ${reelAspectRatio} Motion Reel`,
        hook: selectedPost?.caption || topic,
        valueProp: selectedPost?.hook || 'Autonomous Multi-Agent Speed',
        proof: '3.8x Qualified Pipeline',
        cta: 'Scale with VYUHOX Today',
        audioUrl,
        cloudVideoUrl,
        provider: videoProvider,
        scenes: scenes || [
          {
            id: 'scene-1',
            name: '1. Hook',
            headline: topic,
            subtext: 'Your manual follow-up is costing you pipeline.',
            durationSec: 3.5,
            bgColor: '#0B0F19',
            accentColor: 'var(--vy-accent-primary)',
          },
          {
            id: 'scene-2',
            name: '2. Value Proposition',
            headline: 'Autonomous Speed & Scale',
            subtext: 'Instant 60-second outreach with human-grade empathy.',
            durationSec: 4.0,
            bgColor: 'var(--vy-bg-surface)',
            accentColor: 'var(--vy-accent-hi)',
          },
          {
            id: 'scene-3',
            name: '3. Proof Point',
            headline: '3.8x Pipeline Velocity',
            subtext: 'Zero manual data entry. 100% verified compliance.',
            durationSec: 3.5,
            bgColor: '#111827',
            accentColor: '#22C58B',
          },
          {
            id: 'scene-4',
            name: '4. Call to Action',
            headline: 'Scale Today',
            subtext: 'Get started in under 3 minutes.',
            durationSec: 3.0,
            bgColor: 'var(--vy-bg-surface)',
            accentColor: 'var(--vy-accent-hi)',
          },
        ],
      });
    } catch (err) {
      console.warn('Reel generation error:', err.message);
      setReelQuotaBanner(
        'Live AI Image quota reached on active provider — enable Gemini Pay-As-You-Go or add a fal.ai / OpenAI / Recraft / Runway key in Super Admin -> Media AI Vault. You can still generate live TTS voiceovers and build/export real Motion Reels right now using uploaded product photos or Media Library assets!'
      );
    } finally {
      setGeneratingReel(false);
    }
  };

  // Video Reel Player Interactive State
  const [isPlayingReel, setIsPlayingReel] = useState(false);
  const [reelCurrentTime, setReelCurrentTime] = useState(0);
  const [reelDuration, setReelDuration] = useState(30);
  const reelAudioRef = useRef(new Audio());
  const reelVideoRef = useRef(null);
  const reelCanvasRef = useRef(null);

  // Carousel Slide State & View Mode
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [carouselViewMode, setCarouselViewMode] = useState('RENDER'); // 'RENDER' | 'SLIDES'

  // Dynamic Workspace Industry Detection
  const isWeddingOrLuxury = /wedding|invite|stationery|event|jewelry|luxury|fashion/i.test(`${activeWorkspace?.industry || ''} ${activeWorkspace?.name || ''}`);

  // 60FPS Dynamic Motion Canvas (Atmospheric Particles, Ambient Waves, Audio Spectrum)
  useEffect(() => {
    let animId;
    let tick = 0;
    const canvas = reelCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Generate 35 ambient particles
    const particles = Array.from({ length: 35 }, () => ({
      x: Math.random() * 340,
      y: Math.random() * 604,
      size: Math.random() * 2.5 + 0.8,
      speedY: Math.random() * 0.8 + 0.3,
      speedX: (Math.random() - 0.5) * 0.4,
      alpha: Math.random() * 0.7 + 0.2,
      color: isWeddingOrLuxury
        ? (Math.random() > 0.4 ? '#F59E0B' : Math.random() > 0.5 ? '#FBBF24' : '#18B77E')
        : (Math.random() > 0.4 ? '#18B77E' : Math.random() > 0.5 ? '#10B981' : '#3FE0A6'),
    }));

    const render = () => {
      tick++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 1. Draw Floating Cinematic Particles
      particles.forEach((p) => {
        p.y -= p.speedY;
        p.x += p.speedX;
        if (p.y < 0) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha * (isPlayingReel ? 0.95 : 0.5);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // 2. Draw Elegant Atmospheric Ambient Wave
      ctx.beginPath();
      const waveY = 460;
      ctx.moveTo(0, waveY);
      for (let x = 0; x <= canvas.width; x += 10) {
        const y = waveY + Math.sin(x * 0.02 + tick * 0.03) * 10 + Math.cos(x * 0.015 - tick * 0.02) * 5;
        ctx.lineTo(x, y);
      }
      const waveStrokeColor = isWeddingOrLuxury ? '#F59E0B' : '#18B77E';
      ctx.strokeStyle = waveStrokeColor;
      ctx.lineWidth = 2.0;
      ctx.shadowColor = waveStrokeColor;
      ctx.shadowBlur = 8;
      ctx.globalAlpha = isPlayingReel ? 0.8 : 0.4;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Fill area under wave
      ctx.lineTo(canvas.width, canvas.height);
      ctx.lineTo(0, canvas.height);
      ctx.closePath();
      const waveGrad = ctx.createLinearGradient(0, waveY, 0, canvas.height);
      waveGrad.addColorStop(0, isWeddingOrLuxury ? 'rgba(245, 158, 11, 0.18)' : 'rgba(24, 183, 126, 0.18)');
      waveGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = waveGrad;
      ctx.globalAlpha = isPlayingReel ? 0.7 : 0.3;
      ctx.fill();

      // 3. Top Audio Spectrum Frequency Bars (Right under header)
      const numBars = 22;
      const barWidth = 7;
      const barSpacing = 14;
      const startX = 18;
      const barBaseY = 92;

      for (let b = 0; b < numBars; b++) {
        const bx = startX + b * barSpacing;
        const bPhase = tick * 0.12 + b * 0.6;
        const rawHeight = (Math.sin(bPhase) * 0.5 + 0.5) * (isPlayingReel ? 22 : 8) + 4;
        ctx.fillStyle = isWeddingOrLuxury
          ? (b % 2 === 0 ? '#F59E0B' : '#18B77E')
          : (b % 2 === 0 ? '#3FE0A6' : '#10B981');
        ctx.globalAlpha = isPlayingReel ? 0.85 : 0.35;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 6;
        ctx.fillRect(bx, barBaseY - rawHeight, barWidth, rawHeight);
        ctx.shadowBlur = 0;
      }

      ctx.globalAlpha = 1.0;
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [isPlayingReel, activeTab]);

  // Modals
  const [is30DayModalOpen, setIs30DayModalOpen] = useState(false);
  const [isCreatingReelModalOpen, setIsCreatingReelModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [newReelTopic, setNewReelTopic] = useState('');
  const [newReelPlatform, setNewReelPlatform] = useState('INSTAGRAM');
  const [newReelTheme, setNewReelTheme] = useState('cinematic_luxury');

  // Business Owner Upload & Automated Publishing Modal State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState(null);
  const [uploadIsVideo, setUploadIsVideo] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPlatform, setUploadPlatform] = useState('INSTAGRAM');
  const [uploadPostType, setUploadPostType] = useState('REEL'); // 'REEL' | 'STATIC_GRAPHIC' | 'CAROUSEL'
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadHashtags, setUploadHashtags] = useState('#QualityFirst #CustomerSuccess #Growth');
  const [uploadPublishMode, setUploadPublishMode] = useState('AUTOMATIC_NOW'); // 'AUTOMATIC_NOW' | 'SCHEDULED_AUTOPILOT'
  const [uploadScheduledDate, setUploadScheduledDate] = useState('');
  const [uploadGenerateVoiceover, setUploadGenerateVoiceover] = useState(true);

  // AI Prompt-to-Post Studio Modal State (Multi-Voice, Tone, Language & Business Model Context)
  const [isPromptModalOpen, setIsPromptModalOpen] = useState(false);
  const [promptText, setPromptText] = useState('');
  const [promptPostType, setPromptPostType] = useState('REEL');
  const [promptPlatform, setPromptPlatform] = useState('INSTAGRAM');
  const [promptVoiceId, setPromptVoiceId] = useState('maya');
  const [promptLanguage, setPromptLanguage] = useState('en-US');
  const [promptTone, setPromptTone] = useState('aggressive_challenger');
  const [promptInjectBusinessData, setPromptInjectBusinessData] = useState(true);
  const [promptPublishMode, setPromptPublishMode] = useState('AUTOMATIC_NOW');
  const [promptScheduledDate, setPromptScheduledDate] = useState('');
  const [promptPreferredVisualProvider, setPromptPreferredVisualProvider] = useState('AUTO_ROTATE');
  const [isPromptGenerating, setIsPromptGenerating] = useState(false);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFile(file);
    const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|avi)$/i.test(file.name);
    setUploadIsVideo(isVid);
    setUploadPostType(isVid ? 'REEL' : 'STATIC_GRAPHIC');
    const localUrl = URL.createObjectURL(file);
    setUploadPreviewUrl(localUrl);
    if (!uploadTitle) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      setUploadTitle(baseName.charAt(0).toUpperCase() + baseName.slice(1));
    }
  };

  const handleClearUpload = () => {
    if (uploadPreviewUrl && uploadPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(uploadPreviewUrl);
    }
    setUploadFile(null);
    setUploadPreviewUrl(null);
  };

  const handleCreateCustomPost = async () => {
    if (!uploadFile && !uploadTitle && !uploadCaption) {
      showToast('⚠️ Please upload an image/video or provide a title.');
      return;
    }

    setIsUploading(true);
    try {
      let finalMediaUrl = '';

      if (uploadFile) {
        showToast('⏳ Uploading media asset to dashboard...');
        const uploadRes = await api.uploadSocialMedia(uploadFile);
        if (uploadRes.success && uploadRes.url) {
          finalMediaUrl = uploadRes.url;
        } else {
          throw new Error(uploadRes.message || 'File upload failed');
        }
      }

      showToast(uploadPublishMode === 'AUTOMATIC_NOW' ? '🚀 Distributing post live...' : '📅 Scheduling post on autopilot...');
      const tagsArray = uploadHashtags
        .split(/[,\s]+/)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
        .filter((t) => t.length > 1);

      const res = await api.createCustomSocialPost({
        workspaceId: activeWorkspace._id,
        platform: uploadPlatform,
        type: uploadPostType,
        title: uploadTitle || 'Custom Business Media Post',
        scriptHook: uploadTitle,
        scriptBody: uploadCaption,
        caption: `${uploadCaption}\n\n${tagsArray.join(' ')}`,
        hashtags: tagsArray,
        mediaUrl: finalMediaUrl,
        thumbnailUrl: finalMediaUrl,
        publishImmediately: uploadPublishMode === 'AUTOMATIC_NOW',
        scheduledAt: uploadPublishMode === 'SCHEDULED_AUTOPILOT' && uploadScheduledDate ? new Date(uploadScheduledDate) : null,
        generateVoiceover: uploadGenerateVoiceover,
      });

      if (res.success && res.post) {
        showToast(res.message || '✨ Post created successfully!');
        setIsUploadModalOpen(false);
        handleClearUpload();
        setUploadTitle('');
        setUploadCaption('');
        await loadSocialData();
        setSelectedPost(res.post);
        if (res.post.type === 'REEL') {
          setActiveTab('reel_player');
        }
      } else {
        showToast('❌ Failed: ' + (res.message || 'Unknown error'));
      }
    } catch (err) {
      console.error('Custom post error:', err);
      showToast('❌ ' + (err.message || 'Failed to publish post'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleGenerateFromPrompt = async () => {
    if (!promptText.trim()) {
      showToast('⚠️ Please enter a text prompt or topic.');
      return;
    }

    setIsPromptGenerating(true);
    try {
      showToast('✨ Synthesizing unique post from business model & prompt...');
      const res = await api.generateFromPrompt({
        workspaceId: activeWorkspace._id,
        prompt: promptText,
        postType: promptPostType,
        platform: promptPlatform,
        voiceId: promptVoiceId,
        language: promptLanguage,
        tone: promptTone,
        publishImmediately: promptPublishMode === 'AUTOMATIC_NOW',
        scheduledAt: promptPublishMode === 'SCHEDULED_AUTOPILOT' && promptScheduledDate ? new Date(promptScheduledDate) : null,
        preferredVisualProvider: promptPreferredVisualProvider === 'AUTO_ROTATE' ? null : promptPreferredVisualProvider,
      });

      if (res.success && res.post) {
        showToast(
          promptPublishMode === 'AUTOMATIC_NOW'
            ? '⚡ Generated & saved to studio (Connect live channels in Settings to broadcast)'
            : '✨ Generated unique post successfully!'
        );
        setIsPromptModalOpen(false);
        setPromptText('');
        await loadSocialData();
        setSelectedPost(res.post);
        if (res.post.type === 'REEL') {
          setActiveTab('reel_player');
        } else if (res.post.type === 'CAROUSEL') {
          setActiveTab('carousels');
        }
      } else {
        showToast('❌ Failed: ' + (res.message || 'Generation error'));
      }
    } catch (err) {
      console.error('Generate from prompt error:', err);
      showToast('❌ Failed: ' + err.message);
    } finally {
      setIsPromptGenerating(false);
    }
  };

  const handleBoostToAds = async (postId, customBudget) => {
    try {
      let budget = customBudget;
      if (budget === undefined || budget === null) {
        const userInput = window.prompt('Enter daily Meta Ad budget in USD ($5 – $10,000):', '50');
        if (!userInput) return; // founder cancelled
        budget = parseFloat(userInput);
      }
      budget = Number(budget);
      if (isNaN(budget) || budget < 5 || budget > 10000) {
        showToast('❌ Daily budget must be between $5 and $10,000 USD');
        return;
      }
      showToast(`⚡ Boosting post to Meta Ads ($${budget}/day)...`);
      const res = await api.boostPostToAds({
        postId,
        dailyBudgetUSD: budget,
        workspaceId: activeWorkspace?._id,
      });
      if (res.success) {
        showToast(`📢 Boosted live on Meta Ads! Campaign: ${res.campaign.campaignName} ($${budget}/day)`);
        loadSocialData();
      } else {
        showToast('❌ Failed: ' + (res.message || 'Error boosting post'));
      }
    } catch (err) {
      console.error('Boost error:', err);
      showToast('❌ Boost failed: ' + (err.message || 'Error'));
    }
  };

  // Toast
  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Initial Load of Posts & Social Config
  useEffect(() => {
    if (!activeWorkspace?._id) return;
    loadSocialData();
    loadSocialConfig();
  }, [activeWorkspace?._id, platformFilter, typeFilter]);

  const loadSocialData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (platformFilter !== 'ALL') params.platform = platformFilter;
      if (typeFilter !== 'ALL') params.type = typeFilter;

      const [res, assetsRes] = await Promise.all([
        api.getSocialPosts(activeWorkspace._id, params),
        api.getWorkspaceAssets({ workspaceId: activeWorkspace._id, limit: 60 }).catch(() => null),
      ]);
      if (res.success) {
        setPosts(res.posts || []);
        if (res.analytics) setAnalytics(res.analytics);
        if (!selectedPost && res.posts?.length > 0) {
          const firstReel = res.posts.find((p) => p.type === 'REEL') || res.posts[0];
          setSelectedPost(firstReel);
        }
      }
      if (assetsRes?.success && Array.isArray(assetsRes.assets)) {
        setWorkspaceAssets(assetsRes.assets);
      }
    } catch (err) {
      console.error('Failed to load social posts:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadSocialConfig = async () => {
    try {
      const [cfgRes, intRes] = await Promise.allSettled([
        api.getSocialConfig(activeWorkspace._id),
        api.getSocialIntegrationsStatus(activeWorkspace._id),
      ]);
      if (cfgRes.status === 'fulfilled' && cfgRes.value?.success && cfgRes.value?.config) {
        setConfig(cfgRes.value.config);
      }
      if (intRes.status === 'fulfilled' && intRes.value?.success && intRes.value?.integrations) {
        setIntegrationsStatus(intRes.value.integrations);
      }
    } catch (err) {
      console.error('Failed to load social config or integrations:', err);
    }
  };

  // 2. Real-time Socket.io Events
  useEffect(() => {
    if (!socket) return;

    const handlePostPublished = (data) => {
      showToast(data.message || '🚀 Social post published live!');
      loadSocialData();
    };

    const handlePostAwaitingOauth = (data) => {
      showToast(data.message || '⚠️ Social post awaiting OAuth connection.');
      loadSocialData();
    };

    const handleBatchGenerated = (data) => {
      showToast(data.message || '✨ 30 days of social content generated!');
      loadSocialData();
    };

    socket.on('social:post_published', handlePostPublished);
    socket.on('social:post_awaiting_oauth', handlePostAwaitingOauth);
    socket.on('social:batch_generated', handleBatchGenerated);

    return () => {
      socket.off('social:post_published', handlePostPublished);
      socket.off('social:post_awaiting_oauth', handlePostAwaitingOauth);
      socket.off('social:batch_generated', handleBatchGenerated);
    };
  }, [socket]);

  // 3. Audio / Video Synchronization for Reel Player
  useEffect(() => {
    const audio = reelAudioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setReelCurrentTime(audio.currentTime);
      if (audio.duration && !isNaN(audio.duration)) {
        setReelDuration(audio.duration);
      }
    };

    const handleEnded = () => {
      setIsPlayingReel(false);
      setReelCurrentTime(0);
      if (reelVideoRef.current) {
        reelVideoRef.current.currentTime = 0;
        reelVideoRef.current.pause();
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.pause();
    };
  }, []);

  // Browser Web Speech API synthesizer for real-time localized narration without crypto audio
  const stopWebSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const playWebSpeech = (text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[#@*]/g, '').slice(0, 320);
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.onend = () => {
      setIsPlayingReel(false);
    };
    utterance.onerror = () => {
      setIsPlayingReel(false);
    };
    window.speechSynthesis.speak(utterance);
  };

  // When selectedPost changes, update audio source and stop playback cleanly
  useEffect(() => {
    if (!selectedPost) return;
    stopWebSpeech();
    const audio = reelAudioRef.current;
    if (audio) {
      audio.pause();
      setIsPlayingReel(false);
      setReelCurrentTime(0);
      const isCryptoAudio = selectedPost.audioUrl?.includes('reel_fund_speed') || selectedPost.audioUrl?.includes('reel_arbitrage_speed');
      const isActualCryptoWorkspace = /crypto|quant|hedge|arbitrage/i.test(`${activeWorkspace?.industry || ''} ${activeWorkspace?.name || ''}`);
      const targetAudio = (selectedPost.audioUrl && (!isCryptoAudio || isActualCryptoWorkspace)) ? selectedPost.audioUrl : '';
      audio.src = targetAudio;
    }
    if (reelVideoRef.current) {
      reelVideoRef.current.pause();
      reelVideoRef.current.currentTime = 0;
    }
  }, [selectedPost?._id]);

  const togglePlayReel = () => {
    const audio = reelAudioRef.current;
    const video = reelVideoRef.current;

    if (isPlayingReel) {
      stopWebSpeech();
      if (audio) audio.pause();
      if (video) video.pause();
      setIsPlayingReel(false);
    } else {
      const isCryptoAudio = selectedPost?.audioUrl?.includes('reel_fund_speed') || selectedPost?.audioUrl?.includes('reel_arbitrage_speed');
      const isActualCryptoWorkspace = /crypto|quant|hedge|arbitrage/i.test(`${activeWorkspace?.industry || ''} ${activeWorkspace?.name || ''}`);
      const validAudioUrl = (selectedPost?.audioUrl && (!isCryptoAudio || isActualCryptoWorkspace)) ? selectedPost.audioUrl : null;

      if (validAudioUrl) {
        if (audio.src !== window.location.origin + validAudioUrl && !audio.src.endsWith(validAudioUrl)) {
          audio.src = validAudioUrl;
        }
        audio.play().catch((e) => console.log('Reel audio play notice:', e));
      } else {
        // Fall back to clean Web Speech API speaking the actual reel script (zero crypto voiceover)
        const scriptToSpeak = selectedPost?.scriptHook || selectedPost?.caption || selectedPost?.title || '';
        playWebSpeech(scriptToSpeak);
      }

      if (video) {
        video.play().catch(() => {});
      }
      setIsPlayingReel(true);
    }
  };

  const handleReelSeek = (e) => {
    const newTime = parseFloat(e.target.value);
    setReelCurrentTime(newTime);
    if (reelAudioRef.current) reelAudioRef.current.currentTime = newTime;
    if (reelVideoRef.current) reelVideoRef.current.currentTime = newTime % 15;
  };

  // 4. Toggle Autopilot Publishing Mode
  const handleToggleAutopilot = async () => {
    if (!config) return;
    const newMode = config.autopilotEnabled ? false : true;
    try {
      const res = await api.updateSocialConfig(activeWorkspace._id, {
        autopilotEnabled: newMode,
        publishingMode: newMode ? 'AUTOPILOT' : 'REVIEW_APPROVE',
      });
      if (res.success) {
        setConfig(res.config);
        showToast(
          newMode
            ? '🔘 Autopilot Mode Activated! Scheduled posts will publish automatically.'
            : '⚪ Review & Approve Mode: Posts will require manual sign-off before publishing.'
        );
      }
    } catch (err) {
      console.error('Failed to toggle autopilot:', err);
    }
  };

  // 5. Generate 30-Day Batch
  const handleGenerate30Days = async () => {
    setIsGenerating(true);
    try {
      const res = await api.generate30Days(activeWorkspace._id);
      if (res.success) {
        setIs30DayModalOpen(false);
        showToast(`✨ Successfully generated and mapped ${res.count} posts across the calendar!`);
        loadSocialData();
      }
    } catch (err) {
      console.error('Failed to generate 30 days:', err);
      showToast('Error generating 30-day plan');
    } finally {
      setIsGenerating(false);
    }
  };

  // 6. Generate Single Reel
  const handleGenerateReel = async () => {
    setIsGenerating(true);
    try {
      const res = await api.generateReel(activeWorkspace._id, {
        topic: newReelTopic || undefined,
        platform: newReelPlatform,
        theme: newReelTheme,
      });
      if (res.success) {
        setIsCreatingReelModalOpen(false);
        setNewReelTopic('');
        setSelectedPost(res.post);
        setActiveTab('reel_player');
        showToast('🎬 Vertical Reel rendered! Ready for preview & publishing.');
        loadSocialData();
      }
    } catch (err) {
      console.error('Failed to generate reel:', err);
      showToast('Error rendering reel');
    } finally {
      setIsGenerating(false);
    }
  };

  // 7. Approve Post
  const handleApprovePost = async (postId) => {
    try {
      const res = await api.approveSocialPost(postId);
      if (res.success) {
        showToast('✅ Post approved and scheduled for automated publication!');
        loadSocialData();
      }
    } catch (err) {
      console.error('Failed to approve post:', err);
    }
  };

  // 8. Publish Post Now
  const handlePublishNow = async (postId) => {
    try {
      const res = await api.publishSocialPostNow(postId);
      if (res.success) {
        showToast('🚀 Post published live to social feeds!');
        if (selectedPost?._id === postId) {
          setSelectedPost(res.post);
        }
        loadSocialData();
      }
    } catch (err) {
      console.error('Failed to publish post:', err);
    }
  };

  // Format seconds to mm:ss
  const formatSeconds = (sec = 0) => {
    const total = Math.floor(sec || 0);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Find active word for karaoke caption animation
  const getActiveWord = () => {
    if (!selectedPost?.timedCaptions) return null;
    for (const chunk of selectedPost.timedCaptions) {
      if (reelCurrentTime >= chunk.start && reelCurrentTime <= chunk.end) {
        const wordMatch = chunk.words?.find(
          (w) => reelCurrentTime >= w.start && reelCurrentTime <= w.end
        );
        return {
          chunkText: chunk.text,
          activeWord: wordMatch?.word || '',
        };
      }
    }
    return null;
  };

  const activeKaraoke = getActiveWord();

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: 'calc(100vh - 65px)',
      background: '#070C18',
      color: 'var(--vy-text-primary)',
      fontFamily: 'Inter, sans-serif',
      overflow: 'hidden',
      position: 'relative',
    }}>
      {/* Toast Alert */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '24px',
          background: 'var(--vy-border-accent)',
          color: 'var(--vy-bg-canvas)',
          padding: '12px 20px',
          borderRadius: '10px',
          fontWeight: '700',
          fontSize: '0.86rem',
          boxShadow: '0 8px 30px var(--vy-border-accent)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          animation: 'fadeIn 0.2s ease',
        }}>
          <Zap size={16} />
          {toastMessage}
        </div>
      )}

      {/* ========================================================================= */}
      {/* HEADER & KPI STRIP */}
      {/* ========================================================================= */}
      <div style={{
        padding: '16px 24px',
        borderBottom: '1px solid var(--vy-border-subtle)',
        background: 'var(--vy-bg-glass)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
      }}>
        {/* Left: Title & Persona */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            background: 'var(--vy-cta-gradient)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 20px var(--vy-border-accent)',
          }}>
            <Video size={22} color="#FFFFFF" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.02em', color: 'var(--vy-text-primary)' }}>
                Autonomous Social Studio
              </h2>
              <span style={{
                fontSize: '0.68rem',
                fontWeight: '700',
                padding: '2px 8px',
                borderRadius: '6px',
                background: 'var(--vy-accent-soft)',
                color: 'var(--vy-accent-hi)',
                border: '1px solid rgba(236, 72, 153, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                <Radio size={10} className="animate-pulse" />
                9:16 Video Engine
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
              Automated viral reel scripting, AI voice narration, kinetic subtitles &amp; multi-channel distribution.
            </p>
          </div>
        </div>

        {/* Center: Live KPI Strip */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            padding: '6px 14px',
            background: 'var(--vy-bg-subtle)',
            border: '1px solid var(--vy-border-subtle)',
            borderRadius: '8px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Scheduled</div>
            <div style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>{analytics.totalScheduled} Posts</div>
          </div>

          <div style={{
            padding: '6px 14px',
            background: 'var(--vy-bg-subtle)',
            border: '1px solid var(--vy-border-subtle)',
            borderRadius: '8px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Live Published</div>
            <div style={{ fontSize: '1.05rem', fontWeight: '800', color: '#10B981' }}>{analytics.totalPublished} Posts</div>
          </div>

          <div style={{
            padding: '6px 14px',
            background: 'var(--vy-bg-subtle)',
            border: '1px solid var(--vy-border-subtle)',
            borderRadius: '8px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '600' }}>Total Views</div>
            <div style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>
              {analytics.totalViews > 0 ? (analytics.totalViews >= 1000 ? `${(analytics.totalViews / 1000).toFixed(1)}k` : analytics.totalViews) : '0'}
            </div>
          </div>
        </div>

        {/* Right: Autopilot Switcher & Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Autopilot Mode Pill Toggle */}
          <button
            onClick={handleToggleAutopilot}
            style={{
              padding: '6px 12px',
              borderRadius: '8px',
              background: config?.autopilotEnabled ? 'rgba(16, 185, 129, 0.15)' : 'var(--vy-bg-subtle)',
              border: `1px solid ${config?.autopilotEnabled ? '#10B981' : 'var(--vy-border-strong)'}`,
              color: config?.autopilotEnabled ? '#10B981' : 'var(--vy-text-secondary)',
              cursor: 'pointer',
              fontSize: '0.74rem',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s ease',
            }}
            title="Toggle between 100% Autopilot Publishing and Review & Approve Mode"
          >
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: config?.autopilotEnabled ? '#10B981' : 'var(--vy-text-tertiary)',
              boxShadow: config?.autopilotEnabled ? '0 0 8px #10B981' : 'none',
            }} />
            {config?.autopilotEnabled ? 'Autopilot: Enabled' : 'Review & Approve'}
          </button>

          {/* Media Vault Quick Open Button */}
          <button
            type="button"
            onClick={() => setActiveTab('media_library')}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              background: activeTab === 'media_library' ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-accent)',
              color: 'var(--vy-accent-hi)',
              fontWeight: '700',
              fontSize: '0.78rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ImageIcon size={14} />
            Media Vault ({workspaceAssets.length})
          </button>

          {/* Primary CTA: Generate New AI Visual / Reel */}
          <button
            onClick={() => setIsCreatingReelModalOpen(true)}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              background: 'var(--vy-cta-gradient)',
              border: 'none',
              color: 'var(--vy-on-accent)',
              fontWeight: '800',
              fontSize: '0.78rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 0 16px var(--vy-border-accent)',
            }}
          >
            <Plus size={14} />
            + Generate New AI Visual / Reel
          </button>

          {/* Clean Executive Actions Menu */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setActionsMenuOpen(!actionsMenuOpen)}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                background: 'var(--vy-bg-subtle)',
                border: '1px solid var(--vy-border-strong)',
                color: 'var(--vy-text-primary)',
                fontWeight: '700',
                fontSize: '0.78rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              Actions ▾
            </button>
            {actionsMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: '6px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-accent)',
                  borderRadius: '10px',
                  padding: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  zIndex: 99,
                  minWidth: '180px',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.8)',
                }}
              >
                <button
                  onClick={() => { setActionsMenuOpen(false); setIs30DayModalOpen(true); }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.76rem',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  ⚡ Generate 30 Days
                </button>
                <button
                  onClick={() => { setActionsMenuOpen(false); setIsPromptModalOpen(true); }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.76rem',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  ✨ AI Prompt Studio
                </button>
                <button
                  onClick={() => { setActionsMenuOpen(false); setIsUploadModalOpen(true); }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.76rem',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  ☁ Upload &amp; Auto-Publish
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECONDARY NAVIGATION TABS */}
      {/* ========================================================================= */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 24px',
        borderBottom: '1px solid var(--vy-border-subtle)',
        background: 'rgba(8, 12, 22, 0.9)',
      }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          {[
            { id: 'calendar', label: 'Visual Content Calendar', icon: CalendarIcon },
            { id: 'reel_player', label: '9:16 Video & Motion Reel Studio', icon: Smartphone, badge: 'Interactive' },
            { id: 'canvas_studio', label: 'Layered Canvas & Carousel Studio', icon: Palette, badge: 'Deck Studio' },
            { id: 'media_library', label: 'Generated Images & Videos', icon: ImageIcon, badge: `${workspaceAssets.length}` },
            { id: 'config', label: 'Brand Voice & Channels', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '8px',
                  background: isActive ? 'var(--vy-accent-soft)' : 'transparent',
                  border: `1px solid ${isActive ? 'var(--vy-border-accent)' : 'transparent'}`,
                  color: isActive ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s ease',
                }}
              >
                <Icon size={14} />
                {tab.label}
                {tab.badge && (
                  <span style={{
                    fontSize: '0.62rem',
                    padding: '1px 6px',
                    borderRadius: '4px',
                    background: 'var(--vy-accent-soft)',
                    color: 'var(--vy-accent-hi)',
                  }}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Platform Filter Chips */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', fontWeight: '600', marginRight: '4px' }}>FILTER:</span>
          {['ALL', 'INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'YOUTUBE_SHORTS', 'LINKEDIN', 'TWITTER'].map((p) => (
            <button
              key={p}
              onClick={() => setPlatformFilter(p)}
              style={{
                padding: '4px 8px',
                borderRadius: '6px',
                background: platformFilter === p ? 'var(--vy-border-subtle)' : 'var(--vy-bg-subtle)',
                border: `1px solid ${platformFilter === p ? 'var(--vy-border-strong)' : 'var(--vy-bg-subtle)'}`,
                color: platformFilter === p ? 'var(--vy-text-primary)' : 'var(--vy-text-tertiary)',
                fontSize: '0.68rem',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              {p}
            </button>
          ))}
          <button
            onClick={loadSocialData}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--vy-text-secondary)',
              cursor: 'pointer',
              padding: '4px 6px',
              display: 'flex',
              alignItems: 'center',
            }}
            title="Refresh Posts"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={() => setMediaPickerOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: '6px',
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-border-accent)',
              color: '#A5B4FC',
              fontSize: '0.72rem',
              fontWeight: '700',
              cursor: 'pointer',
              marginLeft: '6px',
            }}
          >
            <Layers size={12} />
            <span>Media Library</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN CONTENT AREA */}
      {/* ========================================================================= */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', position: 'relative' }}>
        {/* TAB: LAYERED CANVAS STUDIO (WP-05.5) */}
        {activeTab === 'canvas_studio' && (
          <div style={{ height: 'calc(100vh - 200px)', minHeight: '680px', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--vy-border-subtle)' }}>
            <LayeredCanvasDesigner activeWorkspace={activeWorkspace} />
          </div>
        )}
        {/* ========================================================================= */}
        {/* TAB 1: VISUAL CONTENT CALENDAR */}
        {/* ========================================================================= */}
        {activeTab === 'calendar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Calendar Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Content Calendar ({posts.length} Posts Planned)
                </h3>
                <span style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)' }}>
                  Drag or click any card to inspect script, media, and publishing triggers.
                </span>
              </div>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={() => setCalendarView('monthly')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '6px',
                    background: calendarView === 'monthly' ? 'var(--vy-accent-primary)' : 'var(--vy-bg-subtle)',
                    border: 'none',
                    color: calendarView === 'monthly' ? 'var(--vy-bg-canvas)' : 'var(--vy-text-secondary)',
                    fontSize: '0.72rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Monthly Grid
                </button>
                <button
                  onClick={() => setCalendarView('weekly')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '6px',
                    background: calendarView === 'weekly' ? 'var(--vy-accent-primary)' : 'var(--vy-bg-subtle)',
                    border: 'none',
                    color: calendarView === 'weekly' ? 'var(--vy-bg-canvas)' : 'var(--vy-text-secondary)',
                    fontSize: '0.72rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  List Pipeline
                </button>
              </div>
            </div>

            {/* Posts Grid View */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: '16px',
            }}>
              {posts.map((post) => {
                const isReel = post.type === 'REEL';
                const isPublished = post.status === 'PUBLISHED';
                const isScheduled = post.status === 'SCHEDULED';
                const isAwaitingOAuth = post.status === 'AWAITING_OAUTH' || post.deliveryStatus === 'AWAITING_PLATFORM_CONNECTION';

                return (
                  <div
                    key={post._id}
                    onClick={() => {
                      setSelectedPost(post);
                      if (isReel) setActiveTab('reel_player');
                      else setActiveTab('carousels');
                    }}
                    style={{
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '14px',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      transition: 'transform 0.15s ease, border-color 0.15s ease',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
                    }}
                  >
                    {/* Top Media / Thumbnail Preview */}
                    <div style={{
                      height: '140px',
                      background: 'linear-gradient(135deg, #0B1120 0%, #1E1B4B 100%)',
                      position: 'relative',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      {(post.thumbnailUrl || post.mediaUrl) && (
                        isReel && post.mediaUrl && (post.mediaUrl.includes('/api/assets/view/') || /\.(mp4|mov|webm)(\?|$)/i.test(post.mediaUrl)) && !post.thumbnailUrl?.startsWith('data:image') ? (
                          <video
                            src={resolveSafeSocialMediaUrl(post.mediaUrl, activeWorkspace, true)}
                            muted
                            playsInline
                            preload="metadata"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.9 }}
                          />
                        ) : (
                          <img
                            src={resolveSafeSocialMediaUrl(post.thumbnailUrl || post.mediaUrl, activeWorkspace, post.type === 'REEL')}
                            alt={post.title}
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = getDynamicSocialPlaceholder(activeWorkspace, post.type === 'REEL');
                            }}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }}
                          />
                        )
                      )}

                      {/* Overlay Badges */}
                      <div style={{
                        position: 'absolute',
                        top: '10px',
                        left: '10px',
                        display: 'flex',
                        gap: '6px',
                      }}>
                        <span style={{
                          fontSize: '0.66rem',
                          fontWeight: '800',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: 'rgba(0, 0, 0, 0.75)',
                          backdropFilter: 'blur(4px)',
                          color: 'var(--vy-accent-hi)',
                          border: '1px solid var(--vy-border-accent)',
                        }}>
                          {post.platform}
                        </span>
                        <span style={{
                          fontSize: '0.66rem',
                          fontWeight: '800',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: 'rgba(0, 0, 0, 0.75)',
                          color: isReel ? 'var(--vy-accent-hi)' : '#FACC15',
                          border: `1px solid ${isReel ? 'rgba(244, 114, 182, 0.3)' : 'rgba(250, 204, 21, 0.3)'}`,
                        }}>
                          {post.type}
                        </span>
                      </div>

                      {/* Status Chip */}
                      <div style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                      }}>
                        <span style={{
                          fontSize: '0.66rem',
                          fontWeight: '700',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: isPublished
                            ? 'rgba(16, 185, 129, 0.2)'
                            : isAwaitingOAuth
                            ? 'rgba(245, 158, 11, 0.25)'
                            : isScheduled
                            ? 'var(--vy-accent-soft)'
                            : 'rgba(245, 158, 11, 0.2)',
                          color: isPublished ? '#10B981' : isAwaitingOAuth ? '#F59E0B' : isScheduled ? 'var(--vy-accent-hi)' : '#F59E0B',
                          border: `1px solid ${isPublished ? '#10B981' : isAwaitingOAuth ? '#F59E0B' : isScheduled ? 'var(--vy-accent-hi)' : '#F59E0B'}`,
                        }}>
                          {isAwaitingOAuth ? 'AWAITING OAUTH' : post.status}
                        </span>
                      </div>

                      {/* Reel Play Icon or Slide Count */}
                      <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        right: '10px',
                        background: 'rgba(0, 0, 0, 0.8)',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '0.7rem',
                        fontWeight: '700',
                        color: 'var(--vy-text-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}>
                        {isReel ? <Play size={12} fill='var(--vy-text-primary)' /> : <Layers size={12} />}
                        {isReel ? '0:35' : `${post.carouselSlides?.length || 5} Slides`}
                      </div>
                    </div>

                    {/* Post Content Details */}
                    <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <h4 style={{
                        margin: '0 0 6px',
                        fontSize: '0.88rem',
                        fontWeight: '700',
                        color: 'var(--vy-text-primary)',
                        lineHeight: '1.35',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }}>
                        {post.title}
                      </h4>

                      <p style={{
                        margin: '0 0 12px',
                        fontSize: '0.74rem',
                        color: 'var(--vy-text-secondary)',
                        overflow: 'hidden',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        lineHeight: '1.4',
                      }}>
                        {post.scriptHook || post.caption}
                      </p>

                      {/* Performance or Schedule Footer */}
                      <div style={{
                        marginTop: 'auto',
                        paddingTop: '10px',
                        borderTop: '1px solid var(--vy-bg-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.72rem',
                      }}>
                        {isPublished ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#10B981' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <Eye size={12} /> {post.metrics?.views ?? 0}
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <Heart size={12} /> {post.metrics?.likes ?? 0}
                            </span>
                          </div>
                        ) : isAwaitingOAuth ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#F59E0B', fontSize: '0.68rem', fontWeight: '700' }}>
                            <Clock size={12} />
                            OAuth Setup Required
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--vy-accent-hi)' }}>
                            <Clock size={12} />
                            {post.scheduledAt
                              ? new Date(post.scheduledAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Ready to Schedule'}
                          </div>
                        )}

                        {/* Action buttons */}
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPost(post);
                              setActiveTab('canvas_studio');
                            }}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              background: 'var(--vy-accent-soft)',
                              border: '1px solid var(--vy-border-accent)',
                              color: 'var(--vy-accent-hi)',
                              fontSize: '0.68rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                            title="Edit in Layered Canvas Designer"
                          >
                            Edit in Canvas
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPost(post);
                              setActiveTab('reel_player');
                            }}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              background: 'var(--vy-bg-subtle)',
                              border: '1px solid var(--vy-border-strong)',
                              color: 'var(--vy-text-primary)',
                              fontSize: '0.68rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                            title="Open in Motion Reel Studio"
                          >
                            Open Reel Studio
                          </button>
                          {post.status === 'DRAFT' ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleApprovePost(post._id);
                              }}
                              style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                background: 'rgba(34, 197, 139, 0.15)',
                                border: '1px solid #22C58B',
                                color: '#22C58B',
                                fontSize: '0.68rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                              }}
                            >
                              Approve
                            </button>
                          ) : !isPublished ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePublishNow(post._id);
                              }}
                              style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                background: 'var(--vy-accent-soft)',
                                border: '1px solid var(--vy-accent-primary)',
                                color: 'var(--vy-accent-hi)',
                                fontSize: '0.68rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                              }}
                            >
                              Publish
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: 9:16 VIDEO REEL STUDIO & PLAYER */}
        {/* ========================================================================= */}
        {activeTab === 'reel_player' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Top 1-Click Multi-Scene Generator Controls */}
            <div
              style={{
                background: 'var(--vy-bg-surface)',
                border: '1px solid var(--vy-border-subtle)',
                borderRadius: '16px',
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    Multi-Scene AI Motion Reel &amp; Live Voiceover Studio
                  </h3>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                    Autonomous storyboard architecture with real HTML5 Ken Burns canvas compositor and Gemini TTS voiceover.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAiReelAndVoiceover}
                  disabled={generatingReel}
                  style={{
                    padding: '9px 18px',
                    borderRadius: '8px',
                    background: 'var(--vy-cta-gradient)',
                    border: 'none',
                    color: 'var(--vy-on-accent)',
                    fontWeight: '800',
                    fontSize: '0.8rem',
                    cursor: generatingReel ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 0 20px var(--vy-border-accent)',
                  }}
                >
                  <Sparkles size={15} />
                  {generatingReel ? 'Synthesizing Storyboard & Audio...' : '✨ Generate Multi-Scene AI Reel + Live Voiceover'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '12px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Enter strategic topic or campaign hook..."
                  value={reelBrief}
                  onChange={(e) => setReelBrief(e.target.value)}
                  style={{
                    background: 'var(--vy-bg-input)',
                    color: 'var(--vy-text-primary)',
                    border: '1px solid var(--vy-border-strong)',
                    padding: '9px 14px',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    outline: 'none',
                  }}
                />

                <select
                  value={reelLanguage}
                  onChange={(e) => setReelLanguage(e.target.value)}
                  style={{
                    background: 'var(--vy-bg-input)',
                    color: 'var(--vy-text-primary)',
                    border: '1px solid var(--vy-border-strong)',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    fontSize: '0.8rem',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="en-IN">English (India)</option>
                  <option value="te-IN">Telugu (తెలుగు)</option>
                  <option value="hi-IN">Hindi (हिन्दी)</option>
                  <option value="ta-IN">Tamil (தமிழ்)</option>
                </select>

                <div style={{ display: 'flex', gap: '4px', background: 'var(--vy-bg-subtle)', padding: '2px', borderRadius: '8px' }}>
                  {['9:16', '16:9', '1:1'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReelAspectRatio(r)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: reelAspectRatio === r ? 'var(--vy-accent-primary)' : 'transparent',
                        border: 'none',
                        color: reelAspectRatio === r ? 'var(--vy-bg-canvas)' : 'var(--vy-text-secondary)',
                        fontSize: '0.74rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Honest Sovereign Alert Banner */}
              {reelQuotaBanner && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--vy-accent-soft)',
                    border: '1px solid var(--vy-border-accent)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    fontSize: '0.78rem',
                    color: 'var(--vy-text-primary)',
                    lineHeight: '1.45',
                  }}
                >
                  <AlertCircle size={16} color='var(--vy-accent-primary)' style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ flex: 1 }}>{reelQuotaBanner}</div>
                  <button
                    onClick={() => setReelQuotaBanner(null)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', cursor: 'pointer', padding: 0 }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Motion Reel Studio Component */}
            <div style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--vy-border-subtle)' }}>
              <MotionReelStudio
                reelPackage={activeReelPackage}
                cloudVideoUrl={activeReelPackage?.cloudVideoUrl || null}
                provider={activeReelPackage?.provider || null}
                activeWorkspace={activeWorkspace}
                onSaveAsset={() => {
                  loadSocialData();
                }}
              />
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: LAYERED CANVAS & CAROUSEL STUDIO */}
        {/* ========================================================================= */}
        {activeTab === 'canvas_studio' && (
          <div style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--vy-border-subtle)' }}>
            <LayeredCanvasDesigner
              activeWorkspace={activeWorkspace}
              initialHeadline={selectedPost?.caption || ''}
              initialSubheadline={selectedPost?.hook || ''}
              initialCta="Learn More"
              onSaveToLibrary={() => {
                loadSocialData();
              }}
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3B: GENERATED IMAGES & VIDEOS MEDIA VAULT                             */}
        {/* ========================================================================= */}
        {activeTab === 'media_library' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1, overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', background: 'var(--vy-bg-surface)', padding: '16px 20px', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Workspace Media Library (All AI Images, Videos &amp; Voiceovers)
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.76rem', color: 'var(--vy-text-secondary)' }}>
                  Every visual, video reel, and voiceover created in Creative Studio or Paid Growth is stored here for instant playback &amp; reuse.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {['ALL', 'IMAGE', 'VIDEO', 'AUDIO'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setAssetFilter(f)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      background: assetFilter === f ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                      border: `1px solid ${assetFilter === f ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)'}`,
                      color: assetFilter === f ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                      fontSize: '0.74rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {f}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    if (!activeWorkspace?._id) return;
                    setLoadingAssets(true);
                    try {
                      const aRes = await api.getWorkspaceAssets({ workspaceId: activeWorkspace._id, limit: 60 });
                      if (aRes?.success && Array.isArray(aRes.assets)) setWorkspaceAssets(aRes.assets);
                    } finally {
                      setLoadingAssets(false);
                    }
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.74rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <RefreshCw size={12} className={loadingAssets ? 'animate-spin' : ''} /> Refresh
                </button>
                <button
                  type="button"
                  onClick={() => setMediaPickerOpen(true)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    background: 'var(--vy-cta-gradient)',
                    border: 'none',
                    color: 'var(--vy-on-accent)',
                    fontSize: '0.74rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Plus size={13} /> Upload / Generate New
                </button>
              </div>
            </div>

            {workspaceAssets.filter((a) => {
              if (assetFilter === 'ALL') return true;
              if (assetFilter === 'VIDEO') return a.assetType === 'VIDEO' || a.mimeType?.includes('video');
              if (assetFilter === 'AUDIO') return a.assetType === 'AUDIO' || a.mimeType?.includes('audio');
              return !a.mimeType?.includes('video') && !a.mimeType?.includes('audio');
            }).length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center', background: 'var(--vy-bg-surface)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', color: 'var(--vy-text-secondary)', fontSize: '0.85rem' }}>
                No assets match this filter yet. Click <strong>Upload / Generate New</strong> or create a campaign/reel.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
                {workspaceAssets
                  .filter((a) => {
                    if (assetFilter === 'ALL') return true;
                    if (assetFilter === 'VIDEO') return a.assetType === 'VIDEO' || a.mimeType?.includes('video');
                    if (assetFilter === 'AUDIO') return a.assetType === 'AUDIO' || a.mimeType?.includes('audio');
                    return !a.mimeType?.includes('video') && !a.mimeType?.includes('audio');
                  })
                  .map((asset) => {
                    const isVid = asset.assetType === 'VIDEO' || asset.mimeType?.includes('video');
                    const isAud = asset.assetType === 'AUDIO' || asset.mimeType?.includes('audio');
                    const safeUrl = resolveSafeSocialMediaUrl(asset.url, activeWorkspace, isVid);
                    return (
                      <div
                        key={asset._id}
                        style={{
                          background: 'var(--vy-bg-surface)',
                          borderRadius: '12px',
                          border: '1px solid var(--vy-border-subtle)',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        <div style={{ height: '190px', background: '#05080F', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {isVid ? (
                            <video src={safeUrl} controls playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : isAud ? (
                            <div style={{ padding: '16px', width: '100%' }}>
                              <audio src={safeUrl} controls style={{ width: '100%' }} />
                            </div>
                          ) : (
                            <img src={safeUrl} alt={asset.originalName || 'Asset'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          )}
                          <span style={{ position: 'absolute', top: '8px', left: '8px', padding: '3px 7px', borderRadius: '5px', background: 'rgba(0,0,0,0.75)', color: 'var(--vy-accent-hi)', fontSize: '0.66rem', fontWeight: '700' }}>
                            {asset.providerUsed || 'vault'}{asset.modelUsed ? ` • ${asset.modelUsed}` : ''}
                          </span>
                        </div>
                        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <div style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--vy-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {asset.generationPrompt || asset.originalName || asset.filename}
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {isVid && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveReelPackage({
                                    title: asset.originalName || 'Workspace Reel',
                                    cloudVideoUrl: asset.url,
                                    provider: asset.providerUsed || 'meta',
                                  });
                                  setActiveTab('reel_player');
                                }}
                                style={{ padding: '5px 10px', borderRadius: '6px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', color: 'var(--vy-accent-hi)', fontSize: '0.7rem', fontWeight: '700', cursor: 'pointer' }}
                              >
                                Play in Reel Studio
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setUploadPreviewUrl(safeUrl);
                                setUploadIsVideo(isVid);
                                setUploadPostType(isVid ? 'REEL' : 'STATIC_GRAPHIC');
                                setUploadCaption(asset.generationPrompt || '');
                                setIsUploadModalOpen(true);
                              }}
                              style={{ padding: '5px 10px', borderRadius: '6px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', color: 'var(--vy-text-primary)', fontSize: '0.7rem', fontWeight: '600', cursor: 'pointer' }}
                            >
                              Create Post
                            </button>
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ padding: '5px 10px', borderRadius: '6px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', color: 'var(--vy-text-secondary)', fontSize: '0.7rem', textDecoration: 'none' }}
                            >
                              Open ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: BRAND VOICE & SOCIAL ACCOUNTS CONFIG */}
        {/* ========================================================================= */}
        {activeTab === 'config' && config && (
          <div style={{ maxWidth: '820px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Connected Accounts Matrix */}
            <div style={{
              background: 'var(--vy-bg-glass)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '16px',
              padding: '20px',
            }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '0.94rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                Connected Social Media Channels
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                {Object.entries(config.connectedAccounts || {}).map(([key, acc]) => {
                  const intStat = integrationsStatus[key] || integrationsStatus[key === 'twitter' ? 'x' : key === 'facebook' ? 'meta' : key];
                  const isConnected = intStat?.connected ?? (acc.connected && (acc.oauthConnected || Boolean(acc.accessToken)));
                  const username = acc.username || acc.handle || acc.channelName || acc.pageName || acc.companyName || intStat?.username;

                  return (
                    <div
                      key={key}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '10px',
                        background: 'var(--vy-bg-subtle)',
                        border: '1px solid var(--vy-border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--vy-text-primary)', textTransform: 'capitalize' }}>
                          {key === 'twitter' ? 'X (Twitter)' : key === 'facebook' ? 'Meta (Facebook)' : key}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: isConnected ? 'var(--vy-accent-hi)' : 'var(--vy-text-tertiary)' }}>
                          {username ? `@${username.replace(/^@/, '')}` : (isConnected ? 'Account Connected' : 'Not Connected')}
                        </div>
                      </div>
                      <span style={{
                        fontSize: '0.65rem',
                        fontWeight: '800',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: isConnected ? '#10B981' : 'var(--vy-text-secondary)',
                        border: `1px solid ${isConnected ? 'rgba(16, 185, 129, 0.3)' : 'var(--vy-border-subtle)'}`,
                      }}>
                        {isConnected ? 'Connected' : 'Not Connected'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Brand Voice Persona Settings */}
            <div style={{
              background: 'var(--vy-bg-glass)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '16px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}>
              <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                Autonomous Brand Voice Persona
              </h3>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Brand Tone &amp; Cadence
                </label>
                <input
                  type="text"
                  defaultValue={config.brandVoice?.tone || activeWorkspace?.brandVoiceAndProof?.tone || 'Strategic, Authoritative & Executive'}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Default SEO Hashtags
                </label>
                <input
                  type="text"
                  defaultValue={config.defaultHashtags?.join(' ') || activeWorkspace?.brandVoiceAndProof?.hashtags?.join(' ') || '#Growth #BrandStrategy #Excellence'}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.8rem',
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: 1-CLICK 30-DAY CONTENT MATRIX */}
      {/* ========================================================================= */}
      {is30DayModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(4, 7, 16, 0.85)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            width: '540px',
            maxWidth: '92vw',
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.9)',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} color='var(--vy-accent-primary)' />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  1-Click 30-Day Content Matrix
                </h3>
              </div>
              <button
                onClick={() => setIs30DayModalOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--vy-text-tertiary)', cursor: 'pointer', fontSize: '1.1rem' }}
              >
                ✕
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--vy-text-secondary)', lineHeight: '1.45' }}>
              Our AI Script Agent will generate 30 high-retention video reels, 5-slide carousels, and quote cards mapped systematically across your publishing calendar.
            </p>

            <div style={{
              padding: '14px',
              borderRadius: '10px',
              background: 'rgba(236, 72, 153, 0.08)',
              border: '1px solid rgba(236, 72, 153, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              fontSize: '0.76rem',
              color: 'var(--vy-text-primary)',
            }}>
              <div>• 14 Vertical 9:16 Video Reels (Instagram &amp; TikTok)</div>
              <div>• 8 Educational 5-Slide Carousels (LinkedIn)</div>
              <div>• 8 Authoritative Stat &amp; Quote Graphics (X / Twitter)</div>
              <div>• Timed kinetic subtitles &amp; audio voiceover sync</div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                onClick={() => setIs30DayModalOpen(false)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  background: 'var(--vy-border-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleGenerate30Days}
                disabled={isGenerating}
                style={{
                  padding: '8px 20px',
                  borderRadius: '8px',
                  background: 'var(--vy-cta-gradient)',
                  border: 'none',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.78rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 0 16px var(--vy-border-accent)',
                }}
              >
                {isGenerating ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                {isGenerating ? 'Rendering 30 Days...' : 'Generate 30 Days Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: CREATE SINGLE REEL / GRAPHIC */}
      {/* ========================================================================= */}
      {isCreatingReelModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(4, 7, 16, 0.85)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            width: '520px',
            maxWidth: '92vw',
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.9)',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Video size={18} color='var(--vy-accent-primary)' />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Create Viral Video Reel
                </h3>
              </div>
              <button
                onClick={() => setIsCreatingReelModalOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--vy-text-tertiary)', cursor: 'pointer', fontSize: '1.1rem' }}
              >
                ✕
              </button>
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                Reel Topic or Custom Hook Prompt (Optional)
              </label>
              <input
                type="text"
                placeholder={isWeddingOrLuxury ? "e.g. Why personalized digital wedding invitations leave guests speechless" : "e.g. How our custom solutions elevate your client experience"}
                value={newReelTopic}
                onChange={(e) => setNewReelTopic(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.8rem',
                }}
              />
              {/* 1-Click Tailored Business Topic Chips */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                {(isWeddingOrLuxury ? [
                  '✨ Royal Bespoke Digital Invitation Suite',
                  '💌 Personalized Native Guest Greetings (Telugu, Hindi, Tamil)',
                  '🌸 Cinematic Wedding Invitation Reel Preview',
                  '📱 Unified Photo-Aggregation & Instant RSVP Tracking',
                ] : [
                  `🚀 How ${activeWorkspace?.name || 'We'} Outperform Legacy Alternatives`,
                  '⭐ Real Client Results & Verified Satisfaction',
                  '🎯 The New Standard in Modern Experience',
                  '💡 Exclusive Behind-The-Scenes Feature',
                ]).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setNewReelTopic(chip)}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '6px',
                      background: isWeddingOrLuxury ? 'rgba(245, 158, 11, 0.12)' : 'var(--vy-accent-soft)',
                      border: `1px solid ${isWeddingOrLuxury ? 'rgba(245, 158, 11, 0.3)' : 'var(--vy-border-accent)'}`,
                      color: isWeddingOrLuxury ? '#FBBF24' : 'var(--vy-accent-hi)',
                      fontSize: '0.66rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Target Platform
                </label>
                <select
                  value={newReelPlatform}
                  onChange={(e) => setNewReelPlatform(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.78rem',
                  }}
                >
                  <option value="INSTAGRAM">Instagram Reels</option>
                  <option value="TIKTOK">TikTok</option>
                  <option value="YOUTUBE_SHORTS">YouTube Shorts</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  B-Roll Visual Style
                </label>
                <select
                  value={newReelTheme}
                  onChange={(e) => setNewReelTheme(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.78rem',
                  }}
                >
                  <option value="cinematic_luxury">Cinematic Luxury &amp; Elegance</option>
                  <option value="golden_hour_editorial">Golden Hour Editorial</option>
                  <option value="minimal_clean_studio">Minimalist Studio Showcase</option>
                  <option value="cyber_tech_stream">Modern High-Tech Flow</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
              <button
                onClick={() => setIsCreatingReelModalOpen(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  background: 'var(--vy-border-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleGenerateReel}
                disabled={isGenerating}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  background: 'var(--vy-accent-primary)',
                  border: 'none',
                  color: 'var(--vy-bg-canvas)',
                  fontSize: '0.78rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {isGenerating ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
                {isGenerating ? 'Rendering...' : 'Render Reel Preview'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: BUSINESS OWNER MEDIA UPLOAD & AUTOMATIC PUBLISHING */}
      {/* ========================================================================= */}
      {isUploadModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(4, 7, 16, 0.88)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px',
        }}>
          <div style={{
            width: '680px',
            maxWidth: '96vw',
            maxHeight: '92vh',
            overflowY: 'auto',
            background: 'var(--vy-bg-surface)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            borderRadius: '18px',
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.95), 0 0 40px rgba(16, 185, 129, 0.2)',
            padding: '24px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--vy-border-subtle)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '10px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid #10B981',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <UploadCloud size={18} color="#10B981" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    Upload Media &amp; Automated Publishing
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>
                    Upload your custom image, graphic, or video reel and publish automatically across your social channels.
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsUploadModalOpen(false);
                  handleClearUpload();
                }}
                style={{ background: 'none', border: 'none', color: 'var(--vy-text-tertiary)', cursor: 'pointer', fontSize: '1.2rem' }}
              >
                ✕
              </button>
            </div>

            {/* Drag & Drop File Zone */}
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                1. Select or Drop Your Media File (Image / Video Reel)
              </label>

              {!uploadFile ? (
                <label style={{
                  border: '2px dashed rgba(16, 185, 129, 0.4)',
                  borderRadius: '12px',
                  background: 'rgba(16, 185, 129, 0.03)',
                  padding: '28px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  textAlign: 'center',
                }}>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                  />
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: 'rgba(16, 185, 129, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '10px',
                  }}>
                    <Upload size={20} color="#34D399" />
                  </div>
                  <div style={{ fontSize: '0.86rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '4px' }}>
                    Click to browse or drag &amp; drop your media file
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                    Supports MP4, MOV, WebM (up to 100MB) for Reels • JPG, PNG, WebP for Graphics &amp; Carousels
                  </div>
                </label>
              ) : (
                <div style={{
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  borderRadius: '12px',
                  background: 'var(--vy-bg-glass)',
                  padding: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', overflow: 'hidden' }}>
                    {uploadIsVideo ? (
                      <div style={{ width: '64px', height: '64px', borderRadius: '8px', background: '#020617', overflow: 'hidden', flexShrink: 0, position: 'relative' }}>
                        <video src={uploadPreviewUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <div style={{ position: 'absolute', bottom: '2px', right: '2px', background: 'rgba(0,0,0,0.7)', borderRadius: '3px', padding: '1px 3px', fontSize: '0.55rem', color: '#34D399' }}>VIDEO</div>
                      </div>
                    ) : (
                      <div style={{ width: '64px', height: '64px', borderRadius: '8px', background: '#020617', overflow: 'hidden', flexShrink: 0 }}>
                        <img src={uploadPreviewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    )}
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: '700', color: 'var(--vy-text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                        {uploadFile.name}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                        {(uploadFile.size / (1024 * 1024)).toFixed(2)} MB • {uploadIsVideo ? 'Vertical Video Reel' : 'Static Image Graphic'}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleClearUpload}
                    style={{
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      color: '#EF4444',
                      padding: '6px 10px',
                      borderRadius: '6px',
                      fontSize: '0.72rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              )}
            </div>

            {/* Post Title & Caption */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Post Title / Video Hook
                </label>
                <input
                  type="text"
                  placeholder={isWeddingOrLuxury ? "e.g. Royal Bespoke Invitation Film" : "e.g. Premium Client Transformation Story"}
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.78rem',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Target Platform &amp; Format
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <select
                    value={uploadPlatform}
                    onChange={(e) => setUploadPlatform(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-surface)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '8px',
                      padding: '8px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.76rem',
                    }}
                  >
                    <option value="INSTAGRAM">Instagram</option>
                    <option value="FACEBOOK">Facebook (Reels &amp; Feed)</option>
                    <option value="TIKTOK">TikTok</option>
                    <option value="YOUTUBE_SHORTS">YouTube Shorts</option>
                    <option value="LINKEDIN">LinkedIn</option>
                    <option value="TWITTER">X / Twitter</option>
                  </select>

                  <select
                    value={uploadPostType}
                    onChange={(e) => setUploadPostType(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-surface)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '8px',
                      padding: '8px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.76rem',
                    }}
                  >
                    <option value="REEL">Video Reel (9:16)</option>
                    <option value="STATIC_GRAPHIC">Graphic (1:1 / 4:5)</option>
                    <option value="CAROUSEL">Multi-Slide Carousel</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Caption & Hashtags */}
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                Caption &amp; Script Narration Text
              </label>
              <textarea
                rows={3}
                placeholder="Write your post caption. If this is a reel, this text will also power the kinetic karaoke subtitles and AI voiceover narration."
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.78rem',
                  resize: 'none',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                Hashtags
              </label>
              <input
                type="text"
                placeholder={isWeddingOrLuxury ? "#Wedding #LuxuryInvitations #Bespoke #EventTech" : "#QualityFirst #BrandGrowth #Innovation"}
                value={uploadHashtags}
                onChange={(e) => setUploadHashtags(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.78rem',
                }}
              />
            </div>

            {/* Voiceover & Kinetic Subtitles Option for Reels */}
            {uploadPostType === 'REEL' && (
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-border-accent)',
                cursor: 'pointer',
              }}>
                <input
                  type="checkbox"
                  checked={uploadGenerateVoiceover}
                  onChange={(e) => setUploadGenerateVoiceover(e.target.checked)}
                />
                <span style={{ fontSize: '0.74rem', color: 'var(--vy-accent-hi)', fontWeight: '600' }}>
                  🎙️ Generate Studio Single-Voice Narration &amp; Kinetic Word-by-Word Subtitles
                </span>
              </label>
            )}

            {/* Automated Publishing Trigger Selector */}
            <div style={{
              background: 'var(--vy-bg-glass)',
              borderRadius: '12px',
              border: '1px solid var(--vy-border-subtle)',
              padding: '14px',
            }}>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '10px' }}>
                Automated Publishing Mode
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  onClick={() => setUploadPublishMode('AUTOMATIC_NOW')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: `2px solid ${uploadPublishMode === 'AUTOMATIC_NOW' ? '#10B981' : 'var(--vy-border-subtle)'}`,
                    background: uploadPublishMode === 'AUTOMATIC_NOW' ? 'rgba(16, 185, 129, 0.15)' : 'var(--vy-bg-subtle)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981' }} />
                    <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Publish Automatically Now
                    </span>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>
                    Instantly dispatches live to your connected platform and records real-time analytics.
                  </span>
                </div>

                <div
                  onClick={() => setUploadPublishMode('SCHEDULED_AUTOPILOT')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: `2px solid ${uploadPublishMode === 'SCHEDULED_AUTOPILOT' ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)'}`,
                    background: uploadPublishMode === 'SCHEDULED_AUTOPILOT' ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--vy-accent-primary)' }} />
                    <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Autopilot Smart Schedule
                    </span>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>
                    Queues post to automatically publish at peak engagement times.
                  </span>
                </div>
              </div>

              {uploadPublishMode === 'SCHEDULED_AUTOPILOT' && (
                <div style={{ marginTop: '12px' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                    Target Publishing Date &amp; Time (Leave empty for optimal AI peak hour)
                  </label>
                  <input
                    type="datetime-local"
                    value={uploadScheduledDate}
                    onChange={(e) => setUploadScheduledDate(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-surface)',
                      border: '1px solid var(--vy-border-strong)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.78rem',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                onClick={() => {
                  setIsUploadModalOpen(false);
                  handleClearUpload();
                }}
                style={{
                  padding: '9px 16px',
                  borderRadius: '8px',
                  background: 'var(--vy-border-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.78rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateCustomPost}
                disabled={isUploading}
                style={{
                  padding: '9px 22px',
                  borderRadius: '8px',
                  background: uploadPublishMode === 'AUTOMATIC_NOW'
                    ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
                    : 'var(--vy-cta-gradient)',
                  border: 'none',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.8rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: uploadPublishMode === 'AUTOMATIC_NOW'
                    ? '0 0 18px rgba(16, 185, 129, 0.4)'
                    : '0 0 18px var(--vy-border-accent)',
                }}
              >
                {isUploading ? <RefreshCw size={14} className="animate-spin" /> : (uploadPublishMode === 'AUTOMATIC_NOW' ? <Send size={14} /> : <CalendarIcon size={14} />)}
                {isUploading ? 'Processing Asset...' : (uploadPublishMode === 'AUTOMATIC_NOW' ? 'Publish Automatically Now' : 'Schedule on Autopilot')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: AI PROMPT-TO-POST STUDIO (BUSINESS INTELLIGENCE & MULTI-VOICE) */}
      {/* ========================================================================= */}
      {isPromptModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(4, 7, 16, 0.9)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px',
        }}>
          <div style={{
            width: '740px',
            maxWidth: '96vw',
            maxHeight: '92vh',
            overflowY: 'auto',
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '20px',
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.95), 0 0 50px rgba(236, 72, 153, 0.25)',
            padding: '26px 30px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--vy-border-subtle)', paddingBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'var(--vy-cta-gradient)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 16px var(--vy-border-accent)',
                }}>
                  <Sparkles size={20} color="#FFFFFF" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    AI Prompt-to-Post Studio
                  </h3>
                  <span style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)' }}>
                    Turn any raw idea or prompt into unique, high-retention video reels, carousels, or graphics customized with your business model.
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsPromptModalOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--vy-text-tertiary)', cursor: 'pointer', fontSize: '1.25rem' }}
              >
                ✕
              </button>
            </div>

            {/* Business Intelligence Context Bar */}
            <div style={{
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-accent-soft)',
              borderRadius: '12px',
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-accent-hi)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  🏢 Active Business Context Engine
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-primary)', fontWeight: '600', marginTop: '2px' }}>
                  {activeWorkspace?.name || 'Active Workspace'} • {activeWorkspace?.industry || 'Enterprise Technology'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Domain: {activeWorkspace?.domain || 'Configured via Workspace'} • Autonomous multi-channel optimization
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#10B981', cursor: 'pointer', fontWeight: '700' }}>
                <input
                  type="checkbox"
                  checked={promptInjectBusinessData}
                  onChange={(e) => setPromptInjectBusinessData(e.target.checked)}
                  style={{ accentColor: '#10B981' }}
                />
                Auto-Inject Model Strategy
              </label>
            </div>

            {/* Prompt Input */}
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                1. Your Post Topic, Angle, or Custom Prompt
              </label>
              <textarea
                rows={3}
                placeholder={isWeddingOrLuxury
                  ? "e.g. Highlight why bespoke personalized digital wedding invitations ensure every family elder feels truly honored, or showcase our latest royal invitation suite..."
                  : "e.g. Highlight our signature approach, key client outcomes, and what makes our service unforgettable to discerning customers..."}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.84rem',
                  lineHeight: '1.4',
                  boxSizing: 'border-box',
                }}
              />

              {/* Quick Idea Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-tertiary)', alignSelf: 'center', marginRight: '4px' }}>Ideas:</span>
                {(isWeddingOrLuxury ? [
                  'Personalized invitations in family dialect',
                  'Behind the scenes of our royal invitation suite',
                  'Why traditional paper invites are being replaced',
                  'Client review: Leaving wedding guests speechless',
                ] : [
                  'Signature client transformation story',
                  'Behind the scenes of our bespoke craftsmanship',
                  'Why top clients choose our verified service',
                  'Key lessons from our latest customer milestone',
                ]).map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setPromptText(idea)}
                    style={{
                      background: 'var(--vy-bg-subtle)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '6px',
                      color: 'var(--vy-text-secondary)',
                      fontSize: '0.68rem',
                      padding: '3px 8px',
                      cursor: 'pointer',
                    }}
                  >
                    + {idea}
                  </button>
                ))}
              </div>
            </div>

            {/* Format & Platform */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Post Format
                </label>
                <select
                  value={promptPostType}
                  onChange={(e) => setPromptPostType(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '9px 12px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                  }}
                >
                  <option value="REEL">9:16 Video Reel (TikTok / Shorts / Reels)</option>
                  <option value="CAROUSEL">5-Slide Educational Carousel</option>
                  <option value="STATIC_GRAPHIC">High-Impact Stat Graphic</option>
                  <option value="TEXT_THREAD">Thought Leadership Thread</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  Target Distribution Channel
                </label>
                <select
                  value={promptPlatform}
                  onChange={(e) => setPromptPlatform(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '9px 12px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                  }}
                >
                  <option value="INSTAGRAM">Instagram (Reels &amp; Grid)</option>
                  <option value="FACEBOOK">Facebook (Page Feed &amp; Reels)</option>
                  <option value="TIKTOK">TikTok (For You Feed)</option>
                  <option value="YOUTUBE_SHORTS">YouTube Shorts</option>
                  <option value="LINKEDIN">LinkedIn Corporate</option>
                  <option value="TWITTER">X / Twitter</option>
                </select>
              </div>
            </div>

            {/* Voice Talent, Language, Tone & Visual Engine Selectors */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  🎙️ Studio Voice Talent
                </label>
                <select
                  value={promptVoiceId}
                  onChange={(e) => setPromptVoiceId(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.76rem',
                    fontWeight: '700',
                  }}
                >
                  <option value="maya">Maya (US Female • Energetic)</option>
                  <option value="marcus">Marcus (US Male • Deep Baritone)</option>
                  <option value="elena">Elena (UK Female • Executive)</option>
                  <option value="david">David (UK Male • Founder)</option>
                  <option value="priya">Priya (Indian Tech • Fast/Crisp)</option>
                  <option value="mateo">Mateo (LatAm • Dynamic Energy)</option>
                  <option value="kenji">Kenji (Global • Calm & Professional)</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  🌍 Local Language
                </label>
                <select
                  value={promptLanguage}
                  onChange={(e) => setPromptLanguage(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    color: '#10B981',
                    fontSize: '0.76rem',
                    fontWeight: '700',
                  }}
                >
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="es-ES">Spanish (Español)</option>
                  <option value="fr-FR">French (Français)</option>
                  <option value="de-DE">German (Deutsch)</option>
                  <option value="hi-IN">Hindi (हिन्दी)</option>
                  <option value="pt-BR">Portuguese (Português)</option>
                  <option value="ja-JP">Japanese (日本語)</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  🔥 Tone of Voice
                </label>
                <select
                  value={promptTone}
                  onChange={(e) => setPromptTone(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    color: '#FACC15',
                    fontSize: '0.76rem',
                    fontWeight: '700',
                  }}
                >
                  <option value="aggressive_challenger">Aggressive Challenger</option>
                  <option value="institutional_authority">Institutional Authority</option>
                  <option value="visionary_founder">Visionary Founder</option>
                  <option value="educational_breakdown">Educational Breakdown</option>
                  <option value="urgent_fomo">Urgent FOMO</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                  🎨 Visual AI Engine
                </label>
                <select
                  value={promptPreferredVisualProvider}
                  onChange={(e) => setPromptPreferredVisualProvider(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-surface)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    color: 'var(--vy-accent-primary)',
                    fontSize: '0.76rem',
                    fontWeight: '700',
                  }}
                >
                  <option value="AUTO_ROTATE">⚡ Auto-Rotating Engine</option>
                  <option value="META_MUSE">Meta Model API (Muse Image 2.0 &amp; Video 2.0)</option>
                  <option value="OPENAI_DALLE_3">OpenAI DALL-E 3</option>
                  <option value="STABILITY_AI">Stability AI (SD 3.5 & SDXL)</option>
                  <option value="NANO_BANANA_GPU">Nano Banana / SDXL</option>
                  <option value="GOOGLE_FLOW_IMAGEN">Google Flow / Imagen 3 (Autonomous + Studio Bridge)</option>
                  <option value="POLLINATIONS_FLUX">Pollinations FLUX.1</option>
                  <option value="HUGGINGFACE_FLUX">HuggingFace Schnell</option>
                  <option value="REPLICATE_FAL_FLUX">Fal.ai / Replicate Flux</option>
                  <option value="DYNAMIC_VECTOR_GRAPHIC">Dynamic Vector SVG</option>
                </select>

                {/* Dynamic Visual Engine Intelligence Notice */}
                <div style={{ marginTop: '6px', fontSize: '0.7rem', color: 'var(--vy-text-secondary)', lineHeight: '1.4' }}>
                  {promptPreferredVisualProvider === 'META_MUSE' && (
                    <div style={{ padding: '6px 10px', borderRadius: '6px', background: 'rgba(14, 165, 233, 0.12)', border: '1px solid rgba(14, 165, 233, 0.3)', color: '#7DD3FC' }}>
                      ✨ <strong>Meta Model API (Muse 2.0):</strong> Generates studio images (`muse-image-2.0`), reels/videos (`muse-video-2.0`), and captions (`muse-spark-1.3`) using your Super Admin vault key.
                    </div>
                  )}
                  {promptPreferredVisualProvider === 'GOOGLE_FLOW_IMAGEN' && (
                    <div style={{ padding: '6px 10px', borderRadius: '6px', background: 'rgba(66, 133, 244, 0.1)', border: '1px solid rgba(66, 133, 244, 0.25)', color: '#93C5FD' }}>
                      🎨 <strong>Google Flow Studio:</strong> Browser web studio (flow.google.com). Use "🎨 Open Google Flow Studio ↗" button below to design interactively, or let VYUHOX generate 8K visuals automatically.
                    </div>
                  )}
                  {promptPreferredVisualProvider === 'POLLINATIONS_FLUX' && (
                    <div style={{ padding: '6px 10px', borderRadius: '6px', background: 'rgba(34, 197, 139, 0.1)', border: '1px solid rgba(34, 197, 139, 0.25)', color: '#5EEAD4' }}>
                      ✅ <strong>100% Free & Unlimited:</strong> Zero-cost neural cluster active out-of-the-box. Zero API key required.
                    </div>
                  )}
                  {promptPreferredVisualProvider === 'NANO_BANANA_GPU' && (
                    <div style={{ padding: '6px 10px', borderRadius: '6px', background: 'rgba(251, 191, 36, 0.1)', border: '1px solid rgba(251, 191, 36, 0.25)', color: '#FDE68A' }}>
                      ⚡ <strong>Zero-Config GPU Cluster:</strong> Serverless SDXL diffusion cluster ready out-of-the-box.
                    </div>
                  )}
                  {(promptPreferredVisualProvider === 'OPENAI_DALLE_3' || promptPreferredVisualProvider === 'STABILITY_AI' || promptPreferredVisualProvider === 'REPLICATE_FAL_FLUX' || promptPreferredVisualProvider === 'HUGGINGFACE_FLUX') && (
                    <div style={{ padding: '6px 10px', borderRadius: '6px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.25)', color: '#FCD34D' }}>
                      🔑 <strong>Requires Developer API Key:</strong> Add credentials in Super Admin &gt; Integrations. If no key is set, VYUHOX automatically uses high-fidelity neural fallback.
                    </div>
                  )}
                  {promptPreferredVisualProvider === 'AUTO_ROTATE' && (
                    <div style={{ padding: '6px 10px', borderRadius: '6px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-accent-soft)', color: '#BAE6FD' }}>
                      ⚡ <strong>Autonomous Auto-Rotation:</strong> Intelligently rotates across active enterprise APIs and zero-cost clusters with zero-failure guarantee.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Publishing Setting */}
            <div style={{
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '12px',
              padding: '14px',
            }}>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
                Publishing Setting
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  onClick={() => setPromptPublishMode('AUTOMATIC_NOW')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: `2px solid ${promptPublishMode === 'AUTOMATIC_NOW' ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)'}`,
                    background: promptPublishMode === 'AUTOMATIC_NOW' ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--vy-accent-primary)' }} />
                    <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Publish Immediately Now
                    </span>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>
                    Dispatches live to platform feeds and immediately creates real-time metrics.
                  </span>
                </div>

                <div
                  onClick={() => setPromptPublishMode('SCHEDULED_AUTOPILOT')}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: `2px solid ${promptPublishMode === 'SCHEDULED_AUTOPILOT' ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)'}`,
                    background: promptPublishMode === 'SCHEDULED_AUTOPILOT' ? 'var(--vy-accent-soft)' : 'var(--vy-bg-subtle)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--vy-accent-primary)' }} />
                    <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Autopilot Smart Schedule
                    </span>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>
                    Schedules post for peak audience time on the content calendar.
                  </span>
                </div>
              </div>

              {promptPublishMode === 'SCHEDULED_AUTOPILOT' && (
                <div style={{ marginTop: '12px' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                    Custom Publish Date &amp; Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={promptScheduledDate}
                    onChange={(e) => setPromptScheduledDate(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-surface)',
                      border: '1px solid var(--vy-border-strong)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.78rem',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '4px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  const text = `${activeWorkspace?.name || 'VYUHOX'} social media creative for ${promptText || 'business'}. Format: ${promptPostType}. 8k resolution, cinematic lighting, ultra-realistic commercial photography.`;
                  navigator.clipboard?.writeText(text);
                  showToast('📋 Creative prompt copied! Opening Google Flow Studio (flow.google.com)...');
                  window.open('https://flow.google.com', '_blank');
                }}
                title="Google Flow is Google's creative web studio. Copies your generated prompt and opens flow.google.com directly."
                style={{
                  padding: '9px 14px',
                  borderRadius: '8px',
                  background: 'rgba(66, 133, 244, 0.12)',
                  border: '1px solid rgba(66, 133, 244, 0.35)',
                  color: '#93C5FD',
                  fontSize: '0.76rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                🎨 Open Google Flow Studio ↗
              </button>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsPromptModalOpen(false)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '8px',
                    background: 'var(--vy-border-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-secondary)',
                    fontSize: '0.78rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerateFromPrompt}
                  disabled={isPromptGenerating}
                  style={{
                    padding: '9px 24px',
                    borderRadius: '8px',
                    background: 'var(--vy-cta-gradient)',
                    border: 'none',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.82rem',
                    fontWeight: '800',
                    cursor: isPromptGenerating ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 0 20px var(--vy-border-accent)',
                  }}
                >
                  {isPromptGenerating ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {isPromptGenerating ? 'Synthesizing with Business AI...' : (promptPublishMode === 'AUTOMATIC_NOW' ? '⚡ Generate & Publish Live' : '✨ Generate & Schedule Post')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Media Library SlideOver Picker (WP-05.5) */}
      <WorkspaceMediaPicker
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        activeWorkspace={activeWorkspace}
        onSelect={(asset) => {
          loadSocialData();
          if (asset?.url) {
            const isVid = asset.assetType === 'VIDEO' || asset.mimeType?.includes('video');
            if (isVid) {
              setActiveReelPackage({
                title: asset.originalName || 'Workspace Reel',
                cloudVideoUrl: asset.url,
                provider: asset.providerUsed || 'meta',
              });
              setActiveTab('reel_player');
            } else {
              setUploadPreviewUrl(resolveSafeSocialMediaUrl(asset.url, activeWorkspace, false));
              setUploadIsVideo(false);
              setUploadPostType('STATIC_GRAPHIC');
              setUploadCaption(asset.generationPrompt || '');
              setIsUploadModalOpen(true);
            }
          }
          setMediaPickerOpen(false);
        }}
      />
    </div>
  );
}
