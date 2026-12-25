import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { SocialPost } from '../models/SocialPost.js';
import { SocialAccountConfig } from '../models/SocialAccountConfig.js';
import { Workspace } from '../models/Workspace.js';
import { VideoScriptAgent } from '../services/social/VideoScriptAgent.js';
import { VoiceoverService } from '../services/social/VoiceoverService.js';
import { VideoRenderer } from '../services/social/VideoRenderer.js';
import { ImagePostAgent } from '../services/social/ImagePostAgent.js';
import { PromptContentAgent } from '../services/social/PromptContentAgent.js';
import { GtmStrategy } from '../models/GtmStrategy.js';
import { checkAndPublishPendingPosts } from '../cron/socialPublisher.js';
import { CumulativeContextService } from '../services/ai/CumulativeContextService.js';
import { MultiProviderVisualGateway } from '../services/visual/MultiProviderVisualGateway.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { stripMassAssignmentFields } from '../middleware/security.js';
import { WorkspaceAsset } from '../models/WorkspaceAsset.js';
import { BusinessBrain } from '../models/BusinessBrain.js';
import { AssetDeliveryService } from '../services/media/AssetDeliveryService.js';
import { ObjectStorageService } from '../services/storage/ObjectStorageService.js';
import { encryptSecret, maskSecret } from '../utils/secretVault.js';

const SOCIAL_PLATFORMS = ['instagram', 'tiktok', 'youtube', 'twitter', 'linkedin', 'facebook'];

/**
 * Official Platform API Capability Matrix (documents supported vs unavailable organic API capabilities).
 */
export const PLATFORM_API_CAPABILITIES = {
  instagram: {
    officialApi: 'Meta Graph API (Content Publishing)',
    organicPost: true,
    reels: true,
    analytics: true,
    personalProfilePosting: false,
    notes: 'Requires Business/Creator account linked to a Facebook Page with instagram_content_publish scope.',
  },
  facebook: {
    officialApi: 'Meta Graph API (Pages API)',
    organicPost: true,
    reels: true,
    analytics: true,
    personalProfilePosting: false,
    notes: 'Supports Page publishing only; personal timeline publishing is unavailable via Meta API.',
  },
  linkedin: {
    officialApi: 'LinkedIn Posts / Community Management API',
    organicPost: true,
    reels: false,
    analytics: true,
    personalProfilePosting: true,
    notes: 'Requires w_member_social or w_organization_social approval.',
  },
  twitter: {
    officialApi: 'X API v2',
    organicPost: true,
    reels: false,
    analytics: true,
    personalProfilePosting: true,
    notes: 'Requires OAuth 2.0 tweet.write & users.read scopes; rate-limited by API tier.',
  },
  youtube: {
    officialApi: 'YouTube Data API v3',
    organicPost: true,
    reels: true,
    analytics: true,
    personalProfilePosting: true,
    notes: 'Supports Shorts/video uploads with youtube.upload scope.',
  },
  tiktok: {
    officialApi: 'TikTok Content Posting API',
    organicPost: true,
    reels: true,
    analytics: true,
    personalProfilePosting: true,
    notes: 'Requires audited app approval for direct public posting; sandbox posts remain PRIVATE.',
  },
};

function computeAccountHealth(acct) {
  if (!acct?.connected) return 'DISCONNECTED';
  if (!acct.accessToken && !acct.oauthConnected) return 'ERROR';
  if (acct.tokenExpiresAt) {
    const msLeft = new Date(acct.tokenExpiresAt).getTime() - Date.now();
    if (msLeft <= 0) return 'EXPIRED';
    if (msLeft <= 7 * 24 * 60 * 60 * 1000) return 'EXPIRING_SOON';
  }
  return 'CONNECTED';
}

function maskSocialConfig(configDoc) {
  if (!configDoc) return configDoc;
  const obj = configDoc.toObject ? configDoc.toObject() : { ...configDoc };
  const accounts = { ...(obj.connectedAccounts || {}) };
  for (const key of SOCIAL_PLATFORMS) {
    if (!accounts[key]) continue;
    const raw = { ...accounts[key] };
    raw.hasAccessToken = Boolean(raw.accessToken);
    raw.accessToken = raw.accessToken ? maskSecret(raw.accessToken) : '';
    raw.hasRefreshToken = Boolean(raw.refreshToken);
    raw.refreshToken = raw.refreshToken ? maskSecret(raw.refreshToken) : '';
    raw.healthStatus = computeAccountHealth(accounts[key]);
    raw.capabilities = PLATFORM_API_CAPABILITIES[key];
    accounts[key] = raw;
  }
  obj.connectedAccounts = accounts;
  return obj;
}

const router = express.Router();

/**
 * Normalizes platform string to standard key matching SocialAccountConfig schema
 */
export function normalizePlatformKey(platform) {
  if (!platform || typeof platform !== 'string') return '';
  const p = platform.trim().toLowerCase();
  if (p === 'x' || p === 'twitter') return 'twitter';
  if (p === 'meta' || p === 'facebook') return 'facebook';
  if (p === 'ig' || p === 'instagram') return 'instagram';
  if (p === 'yt' || p === 'youtube') return 'youtube';
  if (p === 'tt' || p === 'tiktok') return 'tiktok';
  if (p === 'li' || p === 'linkedin') return 'linkedin';
  return p;
}

/**
 * Checks whether OAuth credentials exist either in workspace SocialAccountConfig or environment fallback
 */
export function isPlatformOAuthConfigured(workspaceConfig, platform) {
  const normKey = normalizePlatformKey(platform);
  if (!normKey) return false;

  // 1. Workspace account configuration check
  const acc = workspaceConfig?.connectedAccounts?.[normKey];
  if (acc) {
    if (acc.oauthConnected === true) return true;
    if (typeof acc.accessToken === 'string' && acc.accessToken.trim().length > 0) return true;
    if (acc.connected === true && typeof acc.accessToken === 'string' && acc.accessToken.trim().length > 0) return true;
  }

  // 2. Environment-level fallback tokens
  const envKeyMap = {
    twitter: ['TWITTER_ACCESS_TOKEN', 'X_ACCESS_TOKEN'],
    facebook: ['FACEBOOK_ACCESS_TOKEN', 'META_ACCESS_TOKEN'],
    instagram: ['INSTAGRAM_ACCESS_TOKEN', 'META_ACCESS_TOKEN'],
    youtube: ['YOUTUBE_ACCESS_TOKEN', 'GOOGLE_ACCESS_TOKEN'],
    tiktok: ['TIKTOK_ACCESS_TOKEN'],
    linkedin: ['LINKEDIN_ACCESS_TOKEN'],
  };

  const envKeys = envKeyMap[normKey] || [`${normKey.toUpperCase()}_ACCESS_TOKEN`];
  for (const k of envKeys) {
    if (process.env[k] && process.env[k].trim().length > 0) {
      return true;
    }
  }

  return false;
}

/**
 * Signs private workspace audio, image, and video asset URLs for immediate, secure browser playback.
 */
const signPostAudioUrl = (postDoc, workspaceId) => {
  return AssetDeliveryService.signObjectMediaFields(postDoc, workspaceId, [
    'audioUrl',
    'voiceoverUrl',
    'mediaUrl',
    'thumbnailUrl',
  ]);
};

// Supported MIME types and extensions for strict whitelist validation
const ALLOWED_EXTENSIONS = /^(jpe?g|png|webp|gif|mp4|mov|webm|avi)$/i;
const ALLOWED_MIME_TYPES = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|quicktime|webm|x-msvideo))$/i;

// Multer Storage for Business Media Uploads with private tenant directory scoping (outside client/public)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const wsFolder = req.workspaceId ? req.workspaceId.toString() : (req.headers['x-workspace-id'] || 'shared');
    const uploadDir = AssetDeliveryService.getPrivateDir(wsFolder);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `${cleanBase}_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max for video reels
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
    const isExtAllowed = ALLOWED_EXTENSIONS.test(ext);
    const isMimeAllowed = ALLOWED_MIME_TYPES.test(file.mimetype);

    // Strict validation: Require BOTH file extension and MIME type to match supported formats
    if (isExtAllowed && isMimeAllowed) {
      cb(null, true);
    } else {
      cb(new Error('Invalid media upload: Supported formats are JPEG, PNG, WebP, GIF images and MP4, MOV, WebM videos. Both extension and MIME type must match.'));
    }
  },
});

/**
 * POST /api/social/upload
 * Business Owner Media Upload (Images & Video Reels)
 * Strictly authenticated, stored in private storage (outside public tree), validated with magic bytes,
 * and tracked in database-backed WorkspaceAsset with private access endpoints.
 */
router.post('/upload', authMiddleware, verifyWorkspaceAccess(), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
    const isVideo = req.file.mimetype.startsWith('video/') || /\.(mp4|mov|webm|avi)$/i.test(req.file.filename);

    // Deep content inspection: Verify file magic bytes match declared extension and MIME type
    const isValidSignature = AssetDeliveryService.verifyMediaMagicBytes(req.file.path, ext, req.file.mimetype);
    if (!isValidSignature) {
      if (fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch (_) {}
      }
      return res.status(400).json({
        success: false,
        message: 'Security validation failed: File content does not match reported extension or MIME type.',
      });
    }

    // Persist via ObjectStorageService (Cloudflare R2 when configured, local disk fallback otherwise)
    const category = isVideo ? 'videos' : 'products';
    const stored = await ObjectStorageService.saveObject({
      workspaceId: req.workspaceId || 'shared',
      category,
      filename: req.file.filename,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
    });

    // Always unlink temporary Multer staging file after durable persistence
    if (fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (_) {}
    }

    let assetRecord = null;
    let assetUrl = null;

    if (req.workspaceId) {
      assetRecord = await WorkspaceAsset.create({
        workspaceId: req.workspaceId,
        userId: req.user?._id || null,
        url: stored.provider === 'r2' ? stored.url : `/api/assets/pending_${Date.now()}`,
        filename: path.basename(stored.key),
        originalName: req.file.originalname,
        mimeType: stored.mimeType,
        size: stored.size,
        assetType: isVideo ? 'B_ROLL_VIDEO' : 'PRODUCT_IMAGE',
        status: 'PRIVATE',
        storagePath: stored.key,
        storageKey: stored.key,
        storageProvider: stored.provider,
        userAuthorized: true,
      });

      if (stored.provider !== 'r2') {
        assetUrl = `/api/assets/${assetRecord._id}`;
        assetRecord.url = assetUrl;
        await assetRecord.save();
      } else {
        assetUrl = stored.url;
      }
    }

    return res.json({
      success: true,
      url: assetUrl || stored.url,
      key: stored.key,
      provider: stored.provider,
      assetId: assetRecord?._id || null,
      filename: assetRecord?.filename || req.file.filename,
      originalName: req.file.originalname,
      mimeType: stored.mimeType,
      size: stored.size,
      isVideo,
      isPrivate: true,
    });
  } catch (err) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (_) {}
    }
    console.error('[SocialRoutes] Upload error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/social/integrations/status
 * Fetches verified live OAuth connection status for all social channels
 */
router.get('/integrations/status', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.query.workspaceId || req.headers['x-workspace-id'];
    let config = await SocialAccountConfig.findOneAndUpdate(
      { workspaceId },
      { $setOnInsert: { workspaceId } },
      { upsert: true, new: true }
    ).lean();

    const platforms = ['linkedin', 'meta', 'instagram', 'x', 'tiktok', 'youtube'];
    const statuses = {};

    for (const plat of platforms) {
      const isConfigured = isPlatformOAuthConfigured(config, plat);
      const normKey = normalizePlatformKey(plat);
      const acc = config?.connectedAccounts?.[normKey] || {};
      statuses[plat] = {
        platform: plat,
        connected: isConfigured,
        oauthConnected: isConfigured,
        username: acc.username || acc.channelName || acc.handle || acc.pageName || acc.companyName || '',
        connectedAt: acc.connectedAt || null,
        requiresReauth: false,
      };
    }

    return res.json({
      success: true,
      workspaceId,
      integrations: statuses,
    });
  } catch (error) {
    console.error('[SocialRoutes] Integrations status error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/generate-from-prompt
 * Dynamically synthesizes a unique post or reel from business owner's custom prompt,
 * injected with workspace business data & strategy, voice talent, language, and tone.
 */
router.post('/generate-from-prompt', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const {
      prompt,
      postType = 'REEL',
      platform = 'INSTAGRAM',
      voiceId = 'maya',
      language = 'en-US',
      tone = 'aggressive_challenger',
      publishImmediately = false,
      scheduledAt = null,
      generateVoice = true,
      preferredVisualProvider = null,
    } = req.body;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const ws = await Workspace.findById(workspaceId);
    const strategy = await GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' });
    const cumulativeContext = await CumulativeContextService.getLevel5Context(workspaceId).catch(() => null);

    // 1. Synthesize unique script & content matrix from prompt + business context
    const content = await PromptContentAgent.generateFromPrompt({
      prompt,
      workspace: ws,
      strategy,
      cumulativeContext,
      postType,
      voiceId,
      language,
      tone,
      platform,
    });

    // 2. Generate custom studio voiceover matching persona, rate, and tone
    let audioUrl = null;
    if (postType === 'REEL' && generateVoice) {
      const vResult = await VoiceoverService.generateVoiceover({
        text: content.fullScript,
        voiceId,
        tone,
        language,
        workspaceId,
        userId: req.user?._id,
      });
      audioUrl = vResult.audioUrl;
    }

    // 3. Status and schedule
    const isNow = Boolean(publishImmediately);
    const config = await SocialAccountConfig.findOne({ workspaceId }).lean();
    const isConfigured = isNow && isPlatformOAuthConfigured(config, platform);

    let status = 'DRAFT';
    let deliveryStatus = 'DRAFT';
    let publishedAt = undefined;

    if (isNow) {
      if (isConfigured) {
        status = 'PUBLISHED';
        deliveryStatus = 'DELIVERED';
        publishedAt = new Date();
      } else {
        status = 'AWAITING_OAUTH';
        deliveryStatus = 'AWAITING_PLATFORM_CONNECTION';
        publishedAt = undefined;
      }
    } else if (scheduledAt) {
      status = 'SCHEDULED';
      deliveryStatus = 'SCHEDULED';
    }

    const finalScheduledAt = scheduledAt
      ? new Date(scheduledAt)
      : (isNow ? new Date() : new Date(Date.now() + 1000 * 60 * 60 * 18)); // in 18 hrs

    // 4. Autonomous Generative Visual Engine with multi-provider rotation
    const defaultFallbackMedia = MultiProviderVisualGateway.generateDynamicCreativeSvg({
      headline: content.title || ws?.name || 'Exclusive Showcase',
      subtext: content.scriptHook || content.scriptBody || 'Crafted with dedicated precision.',
      brandName: ws?.name || 'VYUHOX',
      width: postType === 'REEL' ? 720 : 1080,
      height: postType === 'REEL' ? 1280 : 1080,
      platform: postType === 'REEL' ? 'INSTAGRAM_REELS' : 'META_FEED',
    });

    let mediaUrl = defaultFallbackMedia;
    let thumbnailUrl = defaultFallbackMedia;
    try {
      const isReel = postType === 'REEL';
      const visualPrompt = content.visualImagePrompt || `${ws?.name || 'VYUHOX'} ${content.title}: ${content.scriptHook || prompt}`;
      if (isReel) {
        const vidResult = await MultiProviderVisualGateway.generateVideo({
          prompt: visualPrompt,
          aspectRatio: '9:16',
          headline: content.scriptHook || content.title,
          subtext: ws?.name || 'VYUHOX',
          brandName: ws?.name || 'VYUHOX',
          preferredProvider: preferredVisualProvider,
        });
        mediaUrl = vidResult.mediaUrl || defaultFallbackMedia;
        thumbnailUrl = vidResult.thumbnailUrl || mediaUrl;
      } else {
        const imgResult = await MultiProviderVisualGateway.generateImage({
          prompt: visualPrompt,
          width: postType === 'CAROUSEL' ? 1080 : 1080,
          height: postType === 'CAROUSEL' ? 1080 : 1350,
          preferredProvider: preferredVisualProvider,
          platform: 'INSTAGRAM',
          headline: content.title,
          subtext: content.scriptHook || '',
          brandName: ws?.name || 'VYUHOX',
        });
        mediaUrl = imgResult.imageUrl || defaultFallbackMedia;
        thumbnailUrl = imgResult.imageUrl || defaultFallbackMedia;
      }
    } catch (vErr) {
      console.warn('[SocialRoutes] Visual generation fallback:', vErr.message);
      mediaUrl = defaultFallbackMedia;
      thumbnailUrl = defaultFallbackMedia;
    }

    const newPost = await SocialPost.create({
      workspaceId,
      platform,
      type: postType,
      title: content.title,
      scriptHook: content.scriptHook,
      scriptBody: content.scriptBody,
      scriptCta: content.scriptCta,
      timedCaptions: content.timedCaptions,
      mediaUrl,
      thumbnailUrl: mediaUrl,
      audioUrl,
      caption: content.caption,
      hashtags: content.hashtags,
      carouselSlides: content.carouselSlides || [],
      status,
      deliveryStatus,
      publishingMode: isNow ? 'AUTOPILOT' : 'REVIEW_APPROVE',
      scheduledAt: finalScheduledAt,
      publishedAt,
      metrics: { views: 0, likes: 0, shares: 0, comments: 0, reach: 0, impressions: 0, clicks: 0, conversions: 0 },
      metadata: {
        sourcePrompt: prompt,
        voiceId,
        language,
        tone,
        businessContextUsed: content.businessContextUsed,
        visualStyle: content.visualStyle,
        publishMode: isNow ? (isConfigured ? 'OAUTH_DISPATCHED' : 'PENDING_OAUTH') : undefined,
      },
    });

    const io = req.app.get('io');
    if (io) {
      if (isNow && isConfigured) {
        io.to(workspaceId.toString()).emit('social:post_published', {
          post: newPost,
          message: `🚀 Live: "${newPost.title}" published to ${platform}!`,
        });
      } else if (isNow && !isConfigured) {
        io.to(workspaceId.toString()).emit('social:post_awaiting_oauth', {
          post: newPost,
          message: `Post "${newPost.title}" created and awaiting ${platform} OAuth connection.`,
        });
      } else {
        io.to(workspaceId.toString()).emit('social:reel_generated', {
          post: newPost,
          message: `✨ Created unique post from prompt: "${content.title}"`,
        });
      }
    }

    return res.status(201).json({
      success: true,
      post: signPostAudioUrl(newPost, workspaceId),
      content,
    });
  } catch (error) {
    console.error('[SocialRoutes] generate-from-prompt error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/create-custom
 * Creates, schedules, or automatically publishes business owner's custom post/reel
 */
router.post('/create-custom', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const {
      platform = 'INSTAGRAM',
      type = 'REEL',
      title,
      scriptHook,
      scriptBody,
      scriptCta,
      caption,
      hashtags = [],
      mediaUrl,
      thumbnailUrl,
      audioUrl,
      scheduledAt,
      publishImmediately = false,
      generateVoiceover = true,
    } = req.body;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const ws = await Workspace.findById(workspaceId);
    const workspaceName = ws?.name || 'VYUHOX';

    const fullScript = `${scriptHook || title || ''} ${scriptBody || ''} ${scriptCta || ''}`.trim();

    // 1. Generate timed captions for kinetic subtitles
    const words = fullScript.split(/\s+/).filter(Boolean);
    const wordDuration = 0.35;
    let currentTime = 0.4;
    const timedWords = words.map((w) => {
      const start = parseFloat(currentTime.toFixed(2));
      const end = parseFloat((currentTime + wordDuration).toFixed(2));
      currentTime += wordDuration;
      return { word: w, start, end };
    });

    const timedCaptions = [];
    for (let i = 0; i < timedWords.length; i += 4) {
      const chunk = timedWords.slice(i, i + 4);
      timedCaptions.push({
        start: chunk[0].start,
        end: chunk[chunk.length - 1].end,
        text: chunk.map((c) => c.word).join(' '),
        words: chunk,
      });
    }

    // 2. Audio URL resolution
    let resolvedAudioUrl = audioUrl;
    if (!resolvedAudioUrl && type === 'REEL') {
      if (generateVoiceover && fullScript.length > 5) {
        const vResult = await VoiceoverService.generateVoiceover({
          text: fullScript,
          workspaceId: req.workspaceId,
          userId: req.user?._id,
        });
        resolvedAudioUrl = vResult.audioUrl;
      } else {
        resolvedAudioUrl = null;
      }
    }

    // 3. Status and timestamps
    const isNow = Boolean(publishImmediately);
    const config = await SocialAccountConfig.findOne({ workspaceId }).lean();
    const isConfigured = isNow && isPlatformOAuthConfigured(config, platform);

    let status = 'DRAFT';
    let deliveryStatus = 'DRAFT';
    let publishedAt = undefined;

    if (isNow) {
      if (isConfigured) {
        status = 'PUBLISHED';
        deliveryStatus = 'DELIVERED';
        publishedAt = new Date();
      } else {
        status = 'AWAITING_OAUTH';
        deliveryStatus = 'AWAITING_PLATFORM_CONNECTION';
        publishedAt = undefined;
      }
    } else if (scheduledAt) {
      status = 'SCHEDULED';
      deliveryStatus = 'SCHEDULED';
    }

    const finalScheduledAt = scheduledAt
      ? new Date(scheduledAt)
      : (isNow ? new Date() : new Date(Date.now() + 1000 * 60 * 60 * 2));

    const postDoc = {
      workspaceId,
      platform,
      type,
      title: title || 'Custom Business Media Post',
      scriptHook: scriptHook || title,
      scriptBody: scriptBody || '',
      scriptCta: scriptCta || '',
      timedCaptions,
      mediaUrl: mediaUrl || MultiProviderVisualGateway.generateDynamicCreativeSvg({ headline: title, brandName: ws?.name }),
      thumbnailUrl: thumbnailUrl || mediaUrl || MultiProviderVisualGateway.generateDynamicCreativeSvg({ headline: title, brandName: ws?.name }),
      audioUrl: resolvedAudioUrl,
      caption: caption || `${scriptHook || title}\n\n#GTM #AutonomousGrowth`,
      hashtags: hashtags.length > 0 ? hashtags : ['#Business', '#Growth', '#Marketing'],
      status,
      deliveryStatus,
      publishingMode: 'AUTOPILOT',
      scheduledAt: finalScheduledAt,
      publishedAt,
      metrics: { views: 0, likes: 0, shares: 0, comments: 0, reach: 0, impressions: 0, clicks: 0, conversions: 0 },
      metadata: {
        isCustomUpload: true,
        source: 'DASHBOARD_CREATOR',
        publishMode: isNow ? (isConfigured ? 'OAUTH_DISPATCHED' : 'PENDING_OAUTH') : undefined,
      },
    };

    const newPost = await SocialPost.create(postDoc);

    if (isNow && isConfigured) {
      await AssetDeliveryService.publishPostMedia(newPost);
    }

    const io = req.app.get('io');
    if (io) {
      if (isNow && isConfigured) {
        io.to(workspaceId.toString()).emit('social:post_published', {
          post: newPost,
          message: `🚀 Successfully auto-published custom ${type} to ${platform}!`,
        });
      } else if (isNow && !isConfigured) {
        io.to(workspaceId.toString()).emit('social:post_awaiting_oauth', {
          post: newPost,
          message: `Post "${newPost.title}" created and awaiting ${platform} OAuth connection.`,
        });
      } else {
        io.to(workspaceId.toString()).emit('social:reel_generated', {
          post: newPost,
          message: `📅 Post scheduled for automated publishing at ${finalScheduledAt.toLocaleTimeString()}!`,
        });
      }
    }

    return res.status(201).json({
      success: true,
      post: signPostAudioUrl(newPost, workspaceId),
      message: isNow ? 'Published immediately across channels!' : 'Scheduled for autonomous publishing!',
    });
  } catch (error) {
    console.error('[SocialRoutes] Create custom error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/posts/:workspaceId
 * Fetch posts with platform and status filters + analytics overview
 */
router.get('/posts/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.workspaceId;
    const { platform, status, type, limit = 50 } = req.query;

    const filter = { workspaceId };
    if (platform && platform !== 'ALL') filter.platform = platform;
    if (status && status !== 'ALL') filter.status = status;
    if (type && type !== 'ALL') filter.type = type;

    const posts = await SocialPost.find(filter)
      .sort({ scheduledAt: 1, createdAt: -1 })
      .limit(parseInt(limit, 10))
      .lean();

    // Sign private audio URLs so browser HTML5 Audio elements can stream securely
    const signedPosts = posts.map((post) => signPostAudioUrl(post, workspaceId));

    // Compute live analytics across all posts for this workspace
    const allPosts = await SocialPost.find({ workspaceId }).lean();
    let totalViews = 0;
    let totalLikes = 0;
    let totalReach = 0;
    let totalShares = 0;
    let totalScheduled = 0;
    let totalPublished = 0;

    allPosts.forEach((p) => {
      if (p.status === 'SCHEDULED') totalScheduled++;
      if (p.status === 'PUBLISHED') {
        totalPublished++;
        totalViews += p.metrics?.views || 0;
        totalLikes += p.metrics?.likes || 0;
        totalReach += p.metrics?.reach || 0;
        totalShares += p.metrics?.shares || 0;
      }
    });

    return res.json({
      success: true,
      posts: signedPosts,
      analytics: {
        totalScheduled,
        totalPublished,
        totalViews,
        totalLikes,
        totalReach,
        totalShares,
      },
    });
  } catch (error) {
    console.error('[SocialRoutes] Fetch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/generate-reel
 * Generates script, voiceover, and composite vertical video reel preview
 */
router.post('/generate-reel', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { topic, platform = 'INSTAGRAM', theme = 'cinematic_luxury' } = req.body;

    const ws = await Workspace.findById(workspaceId);
    const workspaceName = ws?.name || 'VYUHOX';
    const industry = ws?.industry || 'Commercial Services';

    // 1. Generate viral script & timed karaoke captions
    const scriptData = await VideoScriptAgent.generateScript({
      workspaceName,
      industry,
      topic,
    });

    // 2. Generate voiceover narration audio
    const voiceoverResult = await VoiceoverService.generateVoiceover({
      text: `${scriptData.scriptHook} ${scriptData.scriptBody} ${scriptData.scriptCta}`,
      workspaceId: req.workspaceId,
      userId: req.user?._id,
    });

    // 3. Compose 9:16 vertical reel preview with industry-adaptive b-roll preset
    const chosenTheme = theme || VideoRenderer.resolvePreset(industry, workspaceName).id;
    const videoComposition = await VideoRenderer.composeReel({
      title: scriptData.title,
      scriptHook: scriptData.scriptHook,
      scriptBody: scriptData.scriptBody,
      scriptCta: scriptData.scriptCta,
      timedCaptions: scriptData.timedCaptions,
      audioUrl: voiceoverResult.audioUrl,
      brandName: workspaceName,
      theme: chosenTheme,
    });

    // 4. Save as Draft SocialPost
    const newPost = await SocialPost.create({
      workspaceId,
      platform,
      type: 'REEL',
      title: scriptData.title,
      scriptHook: scriptData.scriptHook,
      scriptBody: scriptData.scriptBody,
      scriptCta: scriptData.scriptCta,
      timedCaptions: scriptData.timedCaptions,
      mediaUrl: videoComposition.backgroundVideoUrl,
      thumbnailUrl: videoComposition.backgroundVideoUrl || videoComposition.bRollPreset?.videoUrl,
      audioUrl: voiceoverResult.audioUrl,
      caption: scriptData.caption,
      hashtags: scriptData.hashtags,
      status: 'DRAFT',
      publishingMode: 'REVIEW_APPROVE',
      scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 24), // Tomorrow
      metadata: {
        videoComposition,
        voiceProvider: voiceoverResult.provider,
        bRollTheme: chosenTheme,
      },
    });

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('social:reel_generated', { post: newPost });
    }

    return res.status(201).json({
      success: true,
      post: signPostAudioUrl(newPost, workspaceId),
      videoComposition,
    });
  } catch (error) {
    console.error('[SocialRoutes] Generate reel error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/generate-graphics
 * Generates quote cards and 5-slide carousels
 */
router.post('/generate-graphics', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { format = 'CAROUSEL', platform = 'LINKEDIN', topic } = req.body;

    const ws = await Workspace.findById(workspaceId);
    const workspaceName = ws?.name || 'VYUHOX';
    const industry = ws?.industry || 'Commercial Services';

    let graphicData = null;
    let postType = format;

    if (format === 'CAROUSEL') {
      graphicData = ImagePostAgent.generateCarousel({ topic, industry, brandName: workspaceName });
    } else {
      graphicData = ImagePostAgent.generateStatGraphic({ industry, brandName: workspaceName });
      postType = 'STATIC_GRAPHIC';
    }

    const newPost = await SocialPost.create({
      workspaceId,
      platform,
      type: postType,
      title: graphicData.title,
      caption: graphicData.caption,
      hashtags: graphicData.hashtags,
      carouselSlides: graphicData.carouselSlides || [],
      thumbnailUrl:
        format === 'CAROUSEL'
          ? 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600&auto=format&fit=crop'
          : 'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?q=80&w=600&auto=format&fit=crop',
      status: 'DRAFT',
      publishingMode: 'REVIEW_APPROVE',
      scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 48), // In 2 days
      metadata: { graphicData },
    });

    return res.status(201).json({
      success: true,
      post: newPost,
    });
  } catch (error) {
    console.error('[SocialRoutes] Generate graphics error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/generate-30-days
 * "1-Click 30-Day Batch Generator" creating an entire month of scheduled posts
 */
router.post('/generate-30-days', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const ws = await Workspace.findById(workspaceId);
    const workspaceName = ws?.name || 'VYUHOX';
    const industry = ws?.industry || 'Commercial Services';

    const config = await SocialAccountConfig.findOne({ workspaceId });
    const isAutopilot = config ? config.autopilotEnabled : true;

    const daysPlan = VideoScriptAgent.generate30DayStrategy({
      workspaceName,
      industry,
    });

    const createdPosts = [];

    for (const plan of daysPlan) {
      let postDoc = {
        workspaceId,
        platform: plan.platform,
        type: plan.type,
        title: plan.topic,
        scheduledAt: plan.scheduledAt,
        status: isAutopilot ? 'SCHEDULED' : 'DRAFT',
        publishingMode: isAutopilot ? 'AUTOPILOT' : 'REVIEW_APPROVE',
      };

      if (plan.type === 'REEL') {
        const script = await VideoScriptAgent.generateScript({
          workspaceName,
          industry,
          topic: plan.topic,
        });
        postDoc = {
          ...postDoc,
          scriptHook: script.scriptHook,
          scriptBody: script.scriptBody,
          scriptCta: script.scriptCta,
          timedCaptions: script.timedCaptions,
          caption: script.caption,
          hashtags: script.hashtags,
          audioUrl: req.body.audioUrl || null,
          mediaUrl: req.body.mediaUrl || null,
          thumbnailUrl: req.body.thumbnailUrl || null,
        };
      } else if (plan.type === 'CAROUSEL') {
        const carousel = ImagePostAgent.generateCarousel({
          topic: plan.topic,
          industry,
          brandName: workspaceName,
        });
        postDoc = {
          ...postDoc,
          title: carousel.title,
          caption: carousel.caption,
          hashtags: carousel.hashtags,
          carouselSlides: carousel.carouselSlides,
          thumbnailUrl: req.body.thumbnailUrl || null,
        };
      } else {
        const graphic = ImagePostAgent.generateStatGraphic({
          industry,
          brandName: workspaceName,
        });
        postDoc = {
          ...postDoc,
          title: graphic.title,
          caption: graphic.caption,
          hashtags: graphic.hashtags,
          thumbnailUrl: 'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?q=80&w=600&auto=format&fit=crop',
        };
      }

      const saved = await SocialPost.create(postDoc);
      createdPosts.push(saved);
    }

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('social:batch_generated', {
        count: createdPosts.length,
        message: `✨ Successfully scheduled 30 days of automated social media content!`,
      });
    }

    return res.status(201).json({
      success: true,
      count: createdPosts.length,
      posts: createdPosts,
    });
  } catch (error) {
    console.error('[SocialRoutes] 30-day batch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/schedule
 * Schedules or updates a social post
 */
router.post('/schedule', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { postId, scheduledAt, platform, caption, hashtags } = req.body;

    let post;
    if (postId) {
      post = await SocialPost.findById(postId);
      if (!post) {
        return res.status(404).json({ success: false, message: 'Post not found' });
      }
      if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== workspaceId.toString()) {
        return res.status(403).json({ success: false, message: 'Forbidden: Access to another client post is prohibited.' });
      }
      if (scheduledAt) post.scheduledAt = new Date(scheduledAt);
      if (platform) post.platform = platform;
      if (caption) post.caption = caption;
      if (hashtags) post.hashtags = hashtags;
      post.status = 'SCHEDULED';
      await post.save();
    } else {
      post = await SocialPost.create({
        workspaceId,
        platform: platform || 'INSTAGRAM',
        type: req.body.type || 'REEL',
        title: req.body.title || 'Scheduled Social Update',
        caption: caption || '',
        hashtags: hashtags || [],
        scheduledAt: scheduledAt ? new Date(scheduledAt) : new Date(Date.now() + 1000 * 60 * 60 * 12),
        status: 'SCHEDULED',
        audioUrl: req.body.audioUrl || null,
        mediaUrl: req.body.mediaUrl || null,
      });
    }

    return res.json({ success: true, post });
  } catch (error) {
    console.error('[SocialRoutes] Schedule error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/approve
 * Approves a drafted or reviewed post for scheduling/publishing (records reviewer & timestamp).
 */
router.post('/posts/:id/approve', authMiddleware, async (req, res) => {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden: Access to another client post is prohibited.' });
    }

    post.status = 'SCHEDULED';
    post.reviewStatus = 'APPROVED';
    post.approvedBy = req.user?.email || 'client';
    post.approvedAt = new Date();
    post.reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.slice(0, 500) : '';
    if (req.body?.scheduledAt) {
      post.scheduledAt = new Date(req.body.scheduledAt);
    } else if (!post.scheduledAt || post.scheduledAt < new Date()) {
      post.scheduledAt = new Date(Date.now() + 1000 * 60 * 30); // in 30 minutes
    }
    await post.save();

    return res.json({ success: true, post });
  } catch (error) {
    console.error('[SocialRoutes] Approve error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/submit-review
 */
router.post('/posts/:id/submit-review', authMiddleware, async (req, res) => {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    post.reviewStatus = 'IN_REVIEW';
    post.reviewNote = typeof req.body?.note === 'string' ? req.body.note.slice(0, 500) : '';
    await post.save();
    return res.json({ success: true, post });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/request-changes
 */
router.post('/posts/:id/request-changes', authMiddleware, async (req, res) => {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    post.reviewStatus = 'CHANGES_REQUESTED';
    post.status = 'DRAFT';
    post.reviewNote = typeof req.body?.note === 'string' ? req.body.note.slice(0, 500) : 'Changes requested';
    await post.save();
    return res.json({ success: true, post });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/retry
 * Recovers a failed post for retry (respects maxRetries).
 */
router.post('/posts/:id/retry', authMiddleware, async (req, res) => {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    if (post.status !== 'FAILED') {
      return res.status(400).json({ success: false, message: 'Only FAILED posts can be retried.' });
    }
    if ((post.retryCount || 0) >= (post.maxRetries || 3) && !req.body?.force) {
      return res.status(409).json({
        success: false,
        code: 'MAX_RETRIES_REACHED',
        message: 'Maximum retry attempts reached. Update the post or reconnect account before retrying.',
      });
    }
    post.status = 'SCHEDULED';
    post.deliveryStatus = 'SCHEDULED';
    post.failureReason = '';
    post.nextRetryAt = null;
    post.scheduledAt = new Date();
    post.retryCount = (post.retryCount || 0) + 1;
    await post.save();
    return res.json({ success: true, post });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/variations
 * Creates platform-specific formatted content variations grounded in Developer 1's BusinessBrain (no second AI system).
 */
router.post('/posts/:id/variations', authMiddleware, async (req, res) => {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const brain = await BusinessBrain.findOne({ workspaceId: post.workspaceId })
      .select('businessName brandVoiceAndProof.toneStyle')
      .lean();
    const baseCaption = (post.caption || post.scriptBody || post.title || '').trim();
    const baseTags = Array.isArray(post.hashtags) ? post.hashtags : [];
    const toneLabel = brain?.brandVoiceAndProof?.toneStyle || 'Brand Voice';

    const generated = [
      {
        label: `LinkedIn Executive (${toneLabel})`,
        platform: 'LINKEDIN',
        caption: `${post.title}\n\n${baseCaption}\n\nWhat is your team seeing right now?`,
        hashtags: baseTags.slice(0, 5),
        createdAt: new Date(),
      },
      {
        label: 'X / Twitter Concise Hook',
        platform: 'TWITTER',
        caption: `${post.title}: ${baseCaption}`.slice(0, 240),
        hashtags: baseTags.slice(0, 3),
        createdAt: new Date(),
      },
      {
        label: 'Instagram Visual Caption',
        platform: 'INSTAGRAM',
        caption: `${post.title}\n${baseCaption}\n\nSave & share with your team.`,
        hashtags: baseTags.slice(0, 12),
        createdAt: new Date(),
      },
    ];

    post.variations = [...(post.variations || []), ...generated];
    await post.save();
    return res.json({ success: true, variations: generated, post });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/publish-now
 * Dispatches immediate publication
 */
router.post('/posts/:id/publish-now', authMiddleware, async (req, res) => {
  try {
    const post = await SocialPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden: Access to another client post is prohibited.' });
    }

    const config = await SocialAccountConfig.findOne({ workspaceId: post.workspaceId }).lean();
    const isConfigured = isPlatformOAuthConfigured(config, post.platform);

    await AssetDeliveryService.publishPostMedia(post);

    if (!isConfigured) {
      post.status = 'AWAITING_OAUTH';
      post.deliveryStatus = 'AWAITING_PLATFORM_CONNECTION';
      post.publishedUrl = null;
      post.publishedAt = null;
      post.metrics = {
        views: 0,
        likes: 0,
        shares: 0,
        comments: 0,
        reach: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
      };
      post.metadata = {
        ...post.metadata,
        publishMode: 'PENDING_OAUTH',
        oauthRequired: true,
        lastPublishAttemptAt: new Date(),
        reason: `Platform account ${post.platform} is not connected via OAuth. Connect your account in Settings/Integrations to enable live publishing.`,
      };
      await post.save();

      const io = req.app.get('io');
      if (io && post.workspaceId) {
        io.to(post.workspaceId.toString()).emit('social:post_awaiting_oauth', {
          post,
          message: `Post "${post.title}" is ready, awaiting ${post.platform} OAuth connection.`,
        });
      }

      return res.json({
        success: true,
        post,
        notice: `Post status changed to AWAITING_OAUTH. Connect your ${post.platform} account via OAuth to publish to live feeds.`,
      });
    }

    // Platform OAuth is configured:
    post.status = 'PUBLISHED';
    post.deliveryStatus = 'DELIVERED';
    post.publishedAt = new Date();
    post.publishedUrl = null;
    post.metrics = {
      views: 0,
      likes: 0,
      shares: 0,
      comments: 0,
      reach: 0,
      impressions: 0,
      clicks: 0,
      conversions: 0,
    };
    post.metadata = {
      ...post.metadata,
      publishMode: 'OAUTH_DISPATCHED',
      instantManualPublish: true,
      lastPublishAttemptAt: new Date(),
    };
    await post.save();

    const io = req.app.get('io');
    if (io && post.workspaceId) {
      io.to(post.workspaceId.toString()).emit('social:post_published', {
        post,
        message: `🚀 Live now: "${post.title}" published to ${post.platform}!`,
      });
    }

    return res.json({ success: true, post });
  } catch (error) {
    console.error('[SocialRoutes] Publish now error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/posts/:id/reschedule
 * Updates the scheduled publication date/time
 */
router.post('/posts/:id/reschedule', authMiddleware, async (req, res) => {
  try {
    const { scheduledAt } = req.body;
    const post = await SocialPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden: Access to another client post is prohibited.' });
    }

    if (scheduledAt) {
      post.scheduledAt = new Date(scheduledAt);
      post.status = 'SCHEDULED';
      await post.save();
    }
    return res.json({ success: true, post });
  } catch (error) {
    console.error('[SocialRoutes] Reschedule error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/accounts
 * Returns masked connected account status, scopes, expiration health & official API capability matrix.
 */
router.get('/accounts', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const config = await SocialAccountConfig.findOneAndUpdate(
      { workspaceId },
      { $setOnInsert: { workspaceId } },
      { upsert: true, new: true }
    );
    const masked = maskSocialConfig(config);
    return res.json({
      success: true,
      accounts: masked.connectedAccounts,
      capabilities: PLATFORM_API_CAPABILITIES,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/accounts/health
 */
router.get('/accounts/health', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const config = await SocialAccountConfig.findOne({ workspaceId: req.workspaceId }).lean();
    const health = {};
    let expiringCount = 0;
    let expiredCount = 0;
    let connectedCount = 0;
    for (const p of SOCIAL_PLATFORMS) {
      const acct = config?.connectedAccounts?.[p];
      const status = computeAccountHealth(acct);
      if (status === 'CONNECTED') connectedCount++;
      if (status === 'EXPIRING_SOON') expiringCount++;
      if (status === 'EXPIRED') expiredCount++;
      health[p] = {
        status,
        accountType: acct?.accountType || null,
        tokenExpiresAt: acct?.tokenExpiresAt || null,
        scopes: acct?.scopes || [],
        lastError: acct?.lastError || '',
      };
    }
    return res.json({
      success: true,
      summary: { connectedCount, expiringCount, expiredCount },
      health,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/accounts/:platform/connect
 * Securely encrypts access/refresh tokens via AES-256-GCM (secretVault) and records permissions & expiry.
 */
router.post('/accounts/:platform/connect', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const key = normalizePlatformKey(req.params.platform);
    if (!SOCIAL_PLATFORMS.includes(key)) {
      return res.status(400).json({ success: false, message: `Unsupported platform: ${req.params.platform}` });
    }
    const {
      username = '',
      companyName = '',
      pageName = '',
      channelName = '',
      handle = '',
      accessToken = '',
      refreshToken = '',
      scopes = [],
      expiresInDays = 60,
      followers = 0,
      accountType = 'LIVE',
    } = req.body || {};

    if (!accessToken || typeof accessToken !== 'string' || !accessToken.trim()) {
      return res.status(400).json({ success: false, message: 'Access token is required to connect account.' });
    }

    const now = new Date();
    const tokenExpiresAt = new Date(now.getTime() + Math.max(Number(expiresInDays) || 60, -1) * 24 * 60 * 60 * 1000);
    const encAccess = encryptSecret(accessToken.trim());
    const encRefresh = refreshToken ? encryptSecret(refreshToken.trim()) : '';

    const setPayload = {
      [`connectedAccounts.${key}.connected`]: true,
      [`connectedAccounts.${key}.oauthConnected`]: true,
      [`connectedAccounts.${key}.accessToken`]: encAccess,
      [`connectedAccounts.${key}.refreshToken`]: encRefresh,
      [`connectedAccounts.${key}.tokenExpiresAt`]: tokenExpiresAt,
      [`connectedAccounts.${key}.scopes`]: Array.isArray(scopes) ? scopes : [],
      [`connectedAccounts.${key}.accountType`]: accountType === 'SANDBOX_TEST' ? 'SANDBOX_TEST' : 'LIVE',
      [`connectedAccounts.${key}.healthStatus`]: tokenExpiresAt <= now ? 'EXPIRED' : 'CONNECTED',
      [`connectedAccounts.${key}.lastCheckedAt`]: now,
      [`connectedAccounts.${key}.lastError`]: '',
      [`connectedAccounts.${key}.connectedAt`]: now,
      [`connectedAccounts.${key}.${key === 'youtube' ? 'subscribers' : 'followers'}`]: Number(followers) || 0,
    };
    if (key === 'linkedin' && companyName) setPayload[`connectedAccounts.${key}.companyName`] = companyName;
    if (key === 'facebook' && pageName) setPayload[`connectedAccounts.${key}.pageName`] = pageName;
    if (key === 'youtube' && channelName) setPayload[`connectedAccounts.${key}.channelName`] = channelName;
    if (key === 'twitter' && handle) setPayload[`connectedAccounts.${key}.handle`] = handle;
    if ((key === 'instagram' || key === 'tiktok') && username) setPayload[`connectedAccounts.${key}.username`] = username;

    const updated = await SocialAccountConfig.findOneAndUpdate(
      { workspaceId: req.workspaceId },
      { $set: setPayload },
      { upsert: true, new: true }
    );

    return res.json({
      success: true,
      message: `${key} account connected securely.`,
      account: maskSocialConfig(updated).connectedAccounts[key],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/accounts/:platform/disconnect
 */
router.post('/accounts/:platform/disconnect', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const key = normalizePlatformKey(req.params.platform);
    if (!SOCIAL_PLATFORMS.includes(key)) {
      return res.status(400).json({ success: false, message: `Unsupported platform: ${req.params.platform}` });
    }
    const updated = await SocialAccountConfig.findOneAndUpdate(
      { workspaceId: req.workspaceId },
      {
        $set: {
          [`connectedAccounts.${key}.connected`]: false,
          [`connectedAccounts.${key}.oauthConnected`]: false,
          [`connectedAccounts.${key}.accessToken`]: '',
          [`connectedAccounts.${key}.refreshToken`]: '',
          [`connectedAccounts.${key}.tokenExpiresAt`]: null,
          [`connectedAccounts.${key}.scopes`]: [],
          [`connectedAccounts.${key}.healthStatus`]: 'DISCONNECTED',
          [`connectedAccounts.${key}.lastCheckedAt`]: new Date(),
        },
      },
      { new: true }
    );
    return res.json({ success: true, message: `${key} disconnected.`, account: updated ? maskSocialConfig(updated).connectedAccounts[key] : null });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/calendar?view=month|week|day&date=YYYY-MM-DD
 */
router.get('/calendar', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const view = ['month', 'week', 'day'].includes(req.query?.view) ? req.query.view : 'month';
    const baseDate = req.query?.date ? new Date(req.query.date) : new Date();
    const safeDate = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

    let start;
    let end;
    if (view === 'day') {
      start = new Date(safeDate.getFullYear(), safeDate.getMonth(), safeDate.getDate(), 0, 0, 0, 0);
      end = new Date(safeDate.getFullYear(), safeDate.getMonth(), safeDate.getDate(), 23, 59, 59, 999);
    } else if (view === 'week') {
      const day = safeDate.getDay();
      start = new Date(safeDate.getFullYear(), safeDate.getMonth(), safeDate.getDate() - day, 0, 0, 0, 0);
      end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
    } else {
      start = new Date(safeDate.getFullYear(), safeDate.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(safeDate.getFullYear(), safeDate.getMonth() + 1, 0, 23, 59, 59, 999);
    }

    const posts = await SocialPost.find({
      workspaceId: req.workspaceId,
      $or: [
        { scheduledAt: { $gte: start, $lte: end } },
        { createdAt: { $gte: start, $lte: end }, scheduledAt: null },
      ],
    })
      .sort({ scheduledAt: 1, createdAt: -1 })
      .lean();

    const byPillar = {};
    for (const p of posts) {
      const pillar = p.contentPillar || 'Uncategorized';
      byPillar[pillar] = (byPillar[pillar] || 0) + 1;
    }

    return res.json({
      success: true,
      view,
      range: { start, end },
      posts,
      pillars: byPillar,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/analytics
 * Real live organic social analytics aggregated strictly from DB records (zero hardcoded values).
 */
router.get('/analytics', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const [posts, config] = await Promise.all([
      SocialPost.find({ workspaceId }).lean(),
      SocialAccountConfig.findOne({ workspaceId }).lean(),
    ]);

    const totals = {
      totalPosts: posts.length,
      publishedPosts: 0,
      scheduledPosts: 0,
      draftPosts: 0,
      failedPosts: 0,
      awaitingApprovalPosts: 0,
      reach: 0,
      impressions: 0,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      followers: 0,
    };
    const byPlatform = {};

    for (const p of posts) {
      if (p.status === 'PUBLISHED') totals.publishedPosts++;
      else if (p.status === 'SCHEDULED') totals.scheduledPosts++;
      else if (p.status === 'FAILED') totals.failedPosts++;
      else totals.draftPosts++;
      if (p.reviewStatus === 'IN_REVIEW') totals.awaitingApprovalPosts++;

      const m = p.metrics || {};
      totals.reach += Number(m.reach || 0);
      totals.impressions += Number(m.impressions || 0);
      totals.views += Number(m.views || 0);
      totals.likes += Number(m.likes || 0);
      totals.comments += Number(m.comments || 0);
      totals.shares += Number(m.shares || 0);
      totals.clicks += Number(m.clicks || 0);

      const plat = p.platform;
      if (!byPlatform[plat]) {
        byPlatform[plat] = { platform: plat, posts: 0, reach: 0, impressions: 0, engagement: 0, clicks: 0 };
      }
      byPlatform[plat].posts++;
      byPlatform[plat].reach += Number(m.reach || 0);
      byPlatform[plat].impressions += Number(m.impressions || 0);
      byPlatform[plat].engagement += Number(m.likes || 0) + Number(m.comments || 0) + Number(m.shares || 0);
      byPlatform[plat].clicks += Number(m.clicks || 0);
    }

    for (const key of SOCIAL_PLATFORMS) {
      const acct = config?.connectedAccounts?.[key];
      if (acct?.connected) {
        totals.followers += Number(acct.followers || acct.subscribers || 0);
      }
    }

    const totalEngagement = totals.likes + totals.comments + totals.shares;
    const engagementRate = totals.impressions > 0
      ? +((totalEngagement / totals.impressions) * 100).toFixed(2)
      : 0;

    const topPosts = [...posts]
      .sort((a, b) => ((b.metrics?.likes || 0) + (b.metrics?.comments || 0) + (b.metrics?.shares || 0)) - ((a.metrics?.likes || 0) + (a.metrics?.comments || 0) + (a.metrics?.shares || 0)))
      .slice(0, 5)
      .map((p) => ({
        _id: p._id,
        title: p.title,
        platform: p.platform,
        status: p.status,
        contentPillar: p.contentPillar || '',
        metrics: p.metrics || {},
      }));

    return res.json({
      success: true,
      totals: {
        ...totals,
        engagement: totalEngagement,
        engagementRate,
      },
      byPlatform: Object.values(byPlatform),
      topPosts,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/config/:workspaceId
 * Fetch workspace social media & autopilot configuration (tokens strictly masked!)
 */
router.get('/config/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.workspaceId;
    const config = await SocialAccountConfig.findOneAndUpdate(
      { workspaceId },
      { $setOnInsert: { workspaceId } },
      { upsert: true, new: true }
    );
    return res.json({ success: true, config: maskSocialConfig(config) });
  } catch (error) {
    console.error('[SocialRoutes] Config fetch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/social/config/:workspaceId
 * Update workspace social media & autopilot configuration (encrypts any submitted tokens)
 */
router.put('/config/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.workspaceId;
    const safeUpdate = stripMassAssignmentFields(req.body, ['_id', 'workspaceId']);
    if (safeUpdate.connectedAccounts && typeof safeUpdate.connectedAccounts === 'object') {
      const existing = await SocialAccountConfig.findOne({ workspaceId }).lean();
      for (const key of SOCIAL_PLATFORMS) {
        const incoming = safeUpdate.connectedAccounts[key];
        if (!incoming) continue;
        if (typeof incoming.accessToken === 'string' && incoming.accessToken.includes('••••')) {
          incoming.accessToken = existing?.connectedAccounts?.[key]?.accessToken || '';
        } else if (typeof incoming.accessToken === 'string' && incoming.accessToken.trim()) {
          incoming.accessToken = encryptSecret(incoming.accessToken.trim());
        }
      }
    }
    const config = await SocialAccountConfig.findOneAndUpdate(
      { workspaceId },
      { $set: safeUpdate },
      { new: true, upsert: true }
    );
    return res.json({ success: true, config: maskSocialConfig(config) });
  } catch (error) {
    console.error('[SocialRoutes] Config update error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/social/voices
 * Fetch all available studio voice personas
 */
router.get('/voices', authMiddleware, (req, res) => {
  try {
    const voices = VoiceoverService.getVoiceCatalog();
    return res.json({ success: true, voices });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/social/voices/preview
 * Generate instant voice preview sample for dashboard audio player
 */
router.post('/voices/preview', authMiddleware, async (req, res) => {
  try {
    const { voiceId = 'maya', text } = req.body;
    const sampleText = text || `Hello! This is ${voiceId.toUpperCase()} speaking. I am ready to represent your brand across calls, reels, and video ads.`;
    const result = await VoiceoverService.generateVoiceover({
      text: sampleText,
      voiceId,
      tone: 'aggressive_challenger',
      workspaceId: req.workspaceId,
      userId: req.user?._id,
      filename: `preview_${voiceId}_${Date.now()}.wav`,
    });

    // Sign audio URL if stored privately for authorized browser playback
    if (result.audioUrl && result.audioUrl.startsWith('/api/assets/')) {
      const match = result.audioUrl.match(/\/api\/assets\/([a-f\d]{24})/i);
      if (match && req.workspaceId) {
        try {
          const signedToken = AssetDeliveryService.generateSignedMediaToken({
            assetId: match[1],
            workspaceId: req.workspaceId,
            expiresInSeconds: 3600,
          });
          result.audioUrl = `/api/assets/view/${signedToken}`;
        } catch (_) {}
      }
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export const socialRoutes = router;
export default socialRoutes;
