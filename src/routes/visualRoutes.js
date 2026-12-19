import express from 'express';
import mongoose from 'mongoose';
import { VisualAiService } from '../services/visual/VisualAiService.js';
import { GtmStrategy } from '../models/GtmStrategy.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { MediaGatewayService } from '../services/media/MediaGatewayService.js';
import { AssetDeliveryService } from '../services/media/AssetDeliveryService.js';
import { CanvaConnectService } from '../services/media/CanvaConnectService.js';

const router = express.Router();

/**
 * POST /api/visual/generate-image
 * Generates durable, studio-quality visual creatives via MediaGatewayService
 * Protected by authMiddleware + verifyWorkspaceAccess
 */
router.post('/generate-image', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      prompt,
      taskType = 'imagePhotorealistic',
      aspectRatio = '1:1',
      quality = 'balanced',
      preferredProvider = null,
      referenceAssetIds = [],
      linkedModule = 'general',
      linkedEntityId = null,
      skipArtDirector = false,
    } = req.body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: 'Image prompt is required.' });
    }

    const result = await MediaGatewayService.generateImage({
      workspaceId,
      prompt: prompt.trim(),
      taskType,
      aspectRatio,
      quality,
      preferredProvider,
      referenceAssetIds,
      linkedModule,
      linkedEntityId,
      skipArtDirector,
    });

    if (!result.success) {
      return res.status(503).json({
        success: false,
        code: result.code || 'MEDIA_PROVIDER_UNAVAILABLE',
        error: result.error || 'Failed to generate image.',
        latencyMs: result.latencyMs || 0,
      });
    }

    const signedResult = AssetDeliveryService.signObjectMediaFields(result, workspaceId, ['url', 'audioUrl']);
    if (signedResult.asset) {
      signedResult.asset = AssetDeliveryService.signObjectMediaFields(signedResult.asset, workspaceId, ['url', 'thumbnailUrl']);
    }

    return res.json({
      success: true,
      ...signedResult,
    });
  } catch (error) {
    console.error('[VisualRoutes] Image generation failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/visual/generate-video
 * Directs and synthesizes vertical reels or commercial video
 */
router.post('/generate-video', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      prompt,
      brief,
      durationSeconds = 15,
      aspectRatio = '9:16',
      preferredProvider = null,
      linkedModule = 'social',
      linkedEntityId = null,
    } = req.body;

    const rawPrompt = prompt || brief;
    if (!rawPrompt || typeof rawPrompt !== 'string' || !rawPrompt.trim()) {
      return res.status(400).json({ success: false, message: 'Video prompt or brief is required.' });
    }

    const result = await MediaGatewayService.generateVideoReel({
      workspaceId,
      prompt: rawPrompt.trim(),
      brief: rawPrompt.trim(),
      durationSeconds: Number(durationSeconds) || 15,
      aspectRatio,
      preferredProvider,
      linkedModule,
      linkedEntityId,
    });

    if (!result.success) {
      return res.status(503).json({
        success: false,
        code: result.code || 'MEDIA_PROVIDER_UNAVAILABLE',
        error: result.error || 'Failed to generate video reel.',
      });
    }

    const signedResult = AssetDeliveryService.signObjectMediaFields(result, workspaceId, ['url', 'audioUrl']);
    if (signedResult.asset) {
      signedResult.asset = AssetDeliveryService.signObjectMediaFields(signedResult.asset, workspaceId, ['url', 'thumbnailUrl']);
    }

    return res.json({
      success: true,
      ...signedResult,
    });
  } catch (error) {
    console.error('[VisualRoutes] Video generation failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/visual/generate-voiceover
 * Generates natural studio voiceover audio via Gemini Native TTS or ElevenLabs
 */
router.post('/generate-voiceover', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      text,
      language = 'en',
      voice = 'maya',
      linkedModule = 'general',
      linkedEntityId = null,
    } = req.body;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Text for voiceover is required.' });
    }

    const result = await MediaGatewayService.generateVoiceover({
      workspaceId,
      text: text.trim(),
      language,
      voice,
      linkedModule,
      linkedEntityId,
    });

    if (!result.success) {
      return res.status(503).json({
        success: false,
        code: result.code || 'MEDIA_PROVIDER_UNAVAILABLE',
        error: result.error || 'Failed to generate voiceover.',
      });
    }

    const signedResult = AssetDeliveryService.signObjectMediaFields(result, workspaceId, ['url', 'audioUrl']);
    if (signedResult.asset) {
      signedResult.asset = AssetDeliveryService.signObjectMediaFields(signedResult.asset, workspaceId, ['url', 'thumbnailUrl']);
    }

    return res.json({
      success: true,
      ...signedResult,
    });
  } catch (error) {
    console.error('[VisualRoutes] Voiceover generation failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/visual/reroll
 * Re-rolls a visual creative with a fresh variation
 */
router.post('/reroll', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      prompt,
      taskType = 'imagePhotorealistic',
      aspectRatio = '1:1',
      linkedModule = 'general',
      linkedEntityId = null,
    } = req.body;

    if (!prompt) {
      return res.status(400).json({ success: false, message: 'Prompt is required for reroll.' });
    }

    const result = await MediaGatewayService.generateImage({
      workspaceId,
      prompt: `${prompt} (variation ${Date.now()})`,
      taskType,
      aspectRatio,
      linkedModule,
      linkedEntityId,
      skipArtDirector: false,
    });

    if (!result.success) {
      return res.status(503).json({
        success: false,
        code: result.code || 'MEDIA_PROVIDER_UNAVAILABLE',
        error: result.error,
      });
    }

    const signedResult = AssetDeliveryService.signObjectMediaFields(result, workspaceId, ['url', 'audioUrl']);
    if (signedResult.asset) {
      signedResult.asset = AssetDeliveryService.signObjectMediaFields(signedResult.asset, workspaceId, ['url', 'thumbnailUrl']);
    }

    return res.json({
      success: true,
      ...signedResult,
    });
  } catch (error) {
    console.error('[VisualRoutes] Reroll error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/visual/canva/templates
 * Lists Canva Brand Templates for workspace
 */
router.get('/canva/templates', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const result = await CanvaConnectService.listBrandTemplates(workspaceId);
    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('[VisualRoutes] Canva templates error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/visual/canva/autofill
 * Autofills a Brand Template and persists design to WorkspaceAsset
 */
router.post('/canva/autofill', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { templateId, title, data, exportFormat = 'png' } = req.body;

    if (!templateId) {
      return res.status(400).json({ success: false, message: 'templateId is required for Canva autofill.' });
    }

    const result = await CanvaConnectService.autofillBrandTemplate({
      workspaceId,
      templateId,
      title: title || 'VYUHOX Creative',
      data: data || {},
      exportFormat,
    });

    if (!result.success) {
      return res.status(result.code === 'AWAITING_CANVA_OAUTH' ? 200 : 500).json(result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[VisualRoutes] Canva autofill error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/visual/generate-deck
 * Generate an executive 6-slide Pitch Deck for GTM Strategy
 */
router.post('/generate-deck', authMiddleware, async (req, res) => {
  try {
    const { strategyId, strategy: directStrategy } = req.body;
    let strategyData = directStrategy;

    if (!strategyData && strategyId) {
      if (!mongoose.Types.ObjectId.isValid(strategyId)) {
        return res.status(400).json({ success: false, message: 'Invalid strategyId' });
      }
      const query = req.user.role === 'superadmin'
        ? { _id: strategyId }
        : { _id: strategyId, workspaceId: req.workspaceId };
      strategyData = await GtmStrategy.findOne(query).lean();
      if (!strategyData) {
        return res.status(404).json({ success: false, message: 'Strategy not found' });
      }
    }

    const deck = VisualAiService.generatePitchDeck(strategyData);
    return res.json(deck);
  } catch (error) {
    console.error('[VisualRoutes] Deck generation failed:', error);
    return res.status(500).json({ success: false, message: 'Deck generation failed' });
  }
});

/**
 * POST /api/visual/download-pptx
 */
router.post('/download-pptx', authMiddleware, async (req, res) => {
  try {
    const { strategyId, strategy: directStrategy } = req.body;
    let strategyData = directStrategy;

    if (!strategyData && strategyId) {
      if (!mongoose.Types.ObjectId.isValid(strategyId)) {
        return res.status(400).json({ success: false, message: 'Invalid strategyId' });
      }
      const query = req.user.role === 'superadmin'
        ? { _id: strategyId }
        : { _id: strategyId, workspaceId: req.workspaceId };
      strategyData = await GtmStrategy.findOne(query).lean();
      if (!strategyData) {
        return res.status(404).json({ success: false, message: 'Strategy not found' });
      }
    }

    const buffer = await VisualAiService.generatePptxBuffer(strategyData);
    const cleanName = (strategyData?.businessName || 'Business').replace(/[^a-zA-Z0-9_-]/g, '_');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${cleanName}_GTM_Strategy_Pitch_Deck.pptx"`);
    res.setHeader('Content-Length', buffer.length);
    return res.send(buffer);
  } catch (error) {
    console.error('[VisualRoutes] PPTX generation error:', error);
    return res.status(500).json({ success: false, message: 'PPTX generation failed' });
  }
});

/**
 * GET /api/visual/download-pptx
 */
router.get('/download-pptx', authMiddleware, async (req, res) => {
  try {
    const { strategyId } = req.query;
    let strategyData = null;

    if (strategyId) {
      if (!mongoose.Types.ObjectId.isValid(strategyId)) {
        return res.status(400).json({ success: false, message: 'Invalid strategyId' });
      }
      const query = req.user.role === 'superadmin'
        ? { _id: strategyId }
        : { _id: strategyId, workspaceId: req.workspaceId };
      strategyData = await GtmStrategy.findOne(query).lean();
      if (!strategyData) {
        return res.status(404).json({ success: false, message: 'Strategy not found' });
      }
    }

    const buffer = await VisualAiService.generatePptxBuffer(strategyData);
    const cleanName = (strategyData?.businessName || 'Business').replace(/[^a-zA-Z0-9_-]/g, '_');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${cleanName}_GTM_Strategy_Pitch_Deck.pptx"`);
    res.setHeader('Content-Length', buffer.length);
    return res.send(buffer);
  } catch (error) {
    console.error('[VisualRoutes] PPTX download error:', error);
    return res.status(500).send('Failed to generate presentation');
  }
});

/**
 * POST /api/visual/funnel-flow
 */
router.post('/funnel-flow', authMiddleware, async (req, res) => {
  try {
    const { strategyId, strategy: directStrategy } = req.body;
    let strategyData = directStrategy;

    if (!strategyData && strategyId) {
      if (!mongoose.Types.ObjectId.isValid(strategyId)) {
        return res.status(400).json({ success: false, message: 'Invalid strategyId' });
      }
      const query = req.user.role === 'superadmin'
        ? { _id: strategyId }
        : { _id: strategyId, workspaceId: req.workspaceId };
      strategyData = await GtmStrategy.findOne(query).lean();
      if (!strategyData) {
        return res.status(404).json({ success: false, message: 'Strategy not found' });
      }
    }

    const flow = VisualAiService.generateFunnelFlow(strategyData);
    return res.json({ success: true, flow });
  } catch (error) {
    console.error('[VisualRoutes] Funnel flow generation failed:', error);
    return res.status(500).json({ success: false, message: 'Funnel flow generation failed' });
  }
});

/**
 * GET /api/visual/tools-status
 */
router.get('/tools-status', async (req, res) => {
  try {
    const config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();

    const tools = [
      {
        id: 'pptx_engine',
        name: 'Autonomous PowerPoint (.PPTX) Presentation Engine',
        category: 'GTM Pitch Deck & PPT Builder',
        status: 'ACTIVE',
        cost: 'Included / Autonomous Compiler',
        capabilities: [
          'Direct .PPTX File Download',
          '6-Slide Executive Strategy Blueprint',
          'Full-Screen In-Dashboard Presenter',
          'Automated ICP, Channels & Team Mapping',
        ],
      },
      {
        id: 'media_gateway',
        name: 'VYUHOX Multi-Provider AI Media Engine',
        category: 'Ad Creatives, Photorealistic Graphics & Studio Assets',
        status: 'ACTIVE',
        cost: 'Included / Multi-Provider Gateway',
        capabilities: [
          'Ad Creatives (1:1, 16:9, 9:16, 4:5)',
          'High-Resolution Studio Rendering',
          'Commercial Visuals for Marketing',
          'Gemini Native 3.1 & Studio Pro',
          'fal.ai FLUX & Recraft Brand Vectors',
        ],
      },
      {
        id: 'short_video_engine',
        name: 'Vertical Short Video Compositor',
        category: 'Reels, Shorts & Video Ads',
        status: 'ACTIVE',
        cost: 'Included / Multi-Scene Motion Reel',
        capabilities: ['1080x1920 9:16 Video Ads', 'Kinetic Captions', 'Multi-Scene Motion Storyboards'],
      },
      {
        id: 'canva_connect',
        name: 'Canva Connect Brand Autofill',
        category: 'Enterprise Brand Templates & Automated Exports',
        status: config?.mediaConfig?.providers?.canva?.clientId ? 'CONFIGURED' : 'READY',
        cost: 'Canva Connect API',
        capabilities: ['Brand Template Autofill', 'Direct PNG/PDF Export', 'Workspace Asset Persistence'],
      },
    ];

    return res.json({ success: true, tools });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
