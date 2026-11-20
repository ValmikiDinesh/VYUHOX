import express from 'express';
import mongoose from 'mongoose';
import { GtmStrategy } from '../models/GtmStrategy.js';
import { Workspace } from '../models/Workspace.js';
import { ScannerService } from '../services/ScannerService.js';
import { VisualAiService } from '../services/visual/VisualAiService.js';
import { DailyBriefingJob } from '../cron/dailyBriefingJob.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { BusinessBrain } from '../models/BusinessBrain.js';
import { MarketIntelligence } from '../models/MarketIntelligenceModel.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { vyuhoxMasterBrain } from '../services/ai/VyuhoxMasterBrainService.js';
import { WhatsAppTemplateService } from '../services/messaging/WhatsAppTemplateService.js';
import { CoFounderIntelligenceService } from '../services/ai/CoFounderIntelligenceService.js';

const router = express.Router();

// Helper to broadcast socket events to workspace room
const emitProgress = (req, workspaceId, step, message, progressPercent) => {
  const io = req.app.get('io');
  if (io && workspaceId) {
    io.to(workspaceId.toString()).emit('scan:progress', {
      step,
      message,
      progressPercent,
      timestamp: new Date().toISOString(),
    });
  }
};

// POST /api/strategy/scan - Deep Crawl Website & Generate Complete GTM Intelligence
router.post('/scan', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  const rawUrl = (typeof req.body?.url === 'object' && req.body.url !== null)
    ? (req.body.url.url || '')
    : (req.body?.url || '');
  const url = String(rawUrl || '').trim();
  const workspaceId = req.workspaceId;

  try {
    const {
      businessName: inputBusinessName,
      businessCategory: inputCategory,
      tagLine: inputTagLine,
      businessModelDescription: inputDescription,
      offeringType: inputOfferingType,
    } = req.body;

    if (!url) {
      return res.status(400).json({ success: false, message: 'Website URL or Google Maps business link is required.' });
    }

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const isGoogleMaps = url.includes('google.com/maps') || url.includes('maps.app.goo.gl') || url.includes('goo.gl/maps');

    let extractedData;
    if (isGoogleMaps) {
      emitProgress(req, workspaceId, 'MAPS_ANALYSIS', `Analyzing Google Maps business presence & local clientele...`, 25);
      const { NoWebsiteOnboardingService } = await import('../services/NoWebsiteOnboardingService.js');
      const mapsResult = await NoWebsiteOnboardingService.onboardWithoutWebsite({
        workspaceId,
        sourceType: 'GOOGLE_MAPS',
        sourceInput: url,
        tradeMode: 'STANDARD',
      });
      extractedData = mapsResult.strategy?.rawExtractedData || {
        url,
        domainName: 'google.com/maps',
        businessName: inputBusinessName || workspace.name,
        title: `${inputBusinessName || workspace.name} — Local Business Profile`,
        metaDescription: inputDescription || inputTagLine || 'Local business profile on Google Maps.',
        h1List: [inputBusinessName || workspace.name],
        h2List: [inputCategory || 'Local Business Services'],
        detectedFeatures: mapsResult.primaryOffers || [inputCategory || 'Commercial Services'],
        detectedPricing: ['Competitive Market Rates'],
        keyParagraphs: [inputDescription || 'Local provider offering top rated products and services.'],
        isLiveCrawl: true,
      };
    } else {
      // 1. Deep Multi-Page Crawl
      emitProgress(req, workspaceId, 'CRAWL_INIT', `Initiating deep end-to-end crawl for ${url}...`, 10);
      extractedData = await ScannerService.scanWebsite(url, (percent, msg) => {
        emitProgress(req, workspaceId, 'CRAWLING', msg, percent);
      });
    }

    // 2. Synthesizing Bespoke Strategy & Business Plan with client-provided custom inputs
    emitProgress(
      req,
      workspaceId,
      'AI_SYNTHESIS',
      `Synthesizing executive business plan, tailored ICP, AI agent team & 30-day launch roadmap...`,
      80
    );

    const finalBusinessName = (inputBusinessName || workspace.name || extractedData.businessName || 'Your Enterprise').trim();
    const finalCategory = (inputCategory || extractedData.category || workspace.businessCategory || 'B2B Services & Enterprise').trim();

    const strategyData = await ScannerService.synthesizeStrategy(extractedData, {
      workspaceName: finalBusinessName,
      industry: finalCategory,
      businessCategory: finalCategory,
      businessModelDescription: inputDescription || workspace.businessModelDescription,
      tagLine: inputTagLine || workspace.tagLine,
      offeringType: inputOfferingType || workspace.offeringType,
    });

    const synthesizedCategory = strategyData.category || finalCategory;

    // 2.5 Generate visual cover image and executive presentation deck
    const visualCoverUrl = VisualAiService.generateBusinessCoverImage(finalBusinessName, synthesizedCategory, strategyData.positioning?.coreValueProp);
    strategyData.visualCoverUrl = visualCoverUrl;

    const presentationDeck = VisualAiService.generatePitchDeck({
      businessName: finalBusinessName,
      category: synthesizedCategory,
      targetUrl: extractedData.url,
      analysisResult: strategyData,
      businessPlanDocument: strategyData.businessPlanDocument,
      stepByStepRoadmap: strategyData.stepByStepRoadmap,
    });

    // 3. Save to Database with full document and presentation deck
    const gtmStrategy = await GtmStrategy.create({
      workspaceId,
      targetUrl: extractedData.url,
      businessName: finalBusinessName,
      category: synthesizedCategory,
      growthEngine: strategyData.growthEngine || 'OUTBOUND_B2B',
      rawExtractedData: extractedData,
      analysisResult: strategyData,
      businessPlanDocument: strategyData.businessPlanDocument,
      presentationDeck,
      visualCoverUrl,
      stepByStepRoadmap: strategyData.stepByStepRoadmap,
      clientNotes: inputDescription ? `Client Directives: ${inputDescription}` : '',
      status: 'ACTIVE',
    });

    // Update workspace reference and permanently LOCK client onboarding (one client = one business)
    workspace.currentStrategyId = gtmStrategy._id;
    workspace.businessUrl = url;
    workspace.name = finalBusinessName;
    if (extractedData.url && !workspace.domain) {
      workspace.domain = extractedData.domainName || url.replace(/^https?:\/\//, '').split('/')[0];
    }
    workspace.industry = synthesizedCategory;
    workspace.businessCategory = synthesizedCategory;
    if (inputTagLine) workspace.tagLine = inputTagLine;
    if (inputDescription) workspace.businessModelDescription = inputDescription;
    if (inputOfferingType) workspace.offeringType = inputOfferingType;
    if (req.body.baseCountry) workspace.baseCountry = req.body.baseCountry;
    if (Array.isArray(req.body.targetCountries) && req.body.targetCountries.length > 0) {
      workspace.targetCountries = req.body.targetCountries;
    }
    workspace.onboardingCompleted = true; // Lock workspace setup
    if (workspace.branding) {
      workspace.branding.companyName = finalBusinessName;
    }
    await workspace.save();

    // 3.5 VYUHOX Master Brain supplies bespoke, noise-free Client Brain to this Workspace
    try {
      await vyuhoxMasterBrain.provisionClientBrain(workspaceId, {
        businessName: finalBusinessName,
        category: synthesizedCategory,
        categoryKey: strategyData.categoryKey,
        businessModel: strategyData.businessModel,
        operatingModelType: strategyData.businessModelType,
        extractedData,
        strategyData,
      });
    } catch (brainErr) {
      console.warn('[StrategyRoutes] Brain master provisioning notice:', brainErr.message);
    }

    // 3.6 Autonomous Meta Template Engine: Provision Universal 7-Pack WhatsApp Suite
    try {
      WhatsAppTemplateService.provisionWorkspaceStarterPack(workspaceId).catch((tmplErr) => {
        console.warn('[StrategyRoutes] WhatsApp Template Starter Pack provisioning notice:', tmplErr.message);
      });
    } catch (tmplCallErr) {
      console.warn('[StrategyRoutes] WhatsApp starter pack dispatch notice:', tmplCallErr.message);
    }

    // 4. Broadcast Completion
    emitProgress(req, workspaceId, 'COMPLETE', 'GTM Strategy & Business Plan synthesized!', 100);

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('scan:complete', {
        strategyId: gtmStrategy._id,
        businessName: gtmStrategy.businessName,
        category: gtmStrategy.category,
        strategy: gtmStrategy,
        workspace,
      });

      // Autonomously refresh Executive Briefing with real crawled business context
      DailyBriefingJob.generateWorkspaceBriefing(workspaceId, io).catch((bErr) => {
        console.warn('[StrategyRoutes] Briefing auto-refresh warning:', bErr.message);
      });
    }

    return res.status(201).json({
      success: true,
      strategy: gtmStrategy,
      workspace,
      message: 'GTM Strategy & Business Plan Document created successfully',
    });
  } catch (error) {
    console.error('[Strategy Scan Error]:', error);
    const isAiError = error.isAiUnavailable || error.message.includes('AI') || error.message.includes('Gemini');
    
    // Client-safe polite message
    const clientSafeMessage = isAiError
      ? 'The AI Growth Engine is currently experiencing peak demand. Our platform engineers have been notified and additional capacity is being provisioned. Please try again in 1-2 minutes.'
      : (error.message || 'Unable to complete website strategy analysis. Please check your URL and try again.');

    if (workspaceId) {
      emitProgress(req, workspaceId, 'ERROR', clientSafeMessage, 100);
    }

    // Notify Super Admin in real-time via Socket.IO
    const io = req.app.get('io');
    if (io) {
      const superAdminAlert = {
        type: 'AI_QUOTA_OUTAGE',
        severity: 'CRITICAL',
        workspaceId,
        url,
        diagnostic: error.adminDiagnostic || error.message,
        timestamp: new Date().toISOString(),
        instruction: 'Please check your Gemini API Key in Superadmin Dashboard -> Integrations or replenish API credits.',
      };
      // Broadcast strictly to platform superadmin administrative channels
      io.to('superadmin_feed').emit('superadmin:alert', superAdminAlert);
      io.to('superadmin_feed').emit('agent:telemetry', {
        agentRole: 'SUPERADMIN',
        actionTitle: 'AI Gateway Error Intercepted',
        description: superAdminAlert.diagnostic,
        category: 'SYSTEM_ALERT',
        status: 'FLAGGED',
      });
      if (workspaceId) {
        io.to(workspaceId.toString()).emit('agent:telemetry', {
          agentRole: 'STRATEGIST',
          actionTitle: 'Strategy Generation Failed',
          description: error.message,
          category: 'SYSTEM_ALERT',
          status: 'ERROR',
        });
      }
    }

    // Persist failure into PlatformConfig for Superadmin visibility
    PlatformConfig.findOneAndUpdate(
      { configKey: 'GLOBAL_CONFIG' },
      {
        $set: {
          'llmCascadeConfig.lastFailoverEvent': {
            timestamp: new Date(),
            failedProvider: 'gemini',
            switchedToProvider: 'NONE',
            reason: (error.adminDiagnostic || error.message).substring(0, 300),
          },
        },
      }
    ).catch(() => {});

    const statusCode = isAiError ? 503 : 500;
    return res.status(statusCode).json({
      success: false,
      message: clientSafeMessage,
      isAiUnavailable: isAiError,
    });
  }
});

// GET /api/strategy/brain-status - Retrieve VYUHOX Business Brain Training Status & Multi-Dimensional Intelligence
router.get('/brain-status', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId required' });
    
    // Validate ObjectId to prevent CastError 500s when workspace is initializing or invalid
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.json({
        success: true,
        brain: null,
        strategy: null,
        isTrained: false,
        operatingModelType: 'ONLINE',
        masterBrainSyncStatus: 'CONNECTED_TO_VYUHOX_MASTER',
        filteredNoiseList: [],
        identifiedServices: [],
        buyerTargeting: {},
        targets: {},
        workflows: {},
        swot: {},
        googleAds: {},
        metaAds: {},
        seoAeo: {},
      });
    }

    // Safely query or create fallback
    let brain = null;
    let strategy = null;
    try {
      brain = await BusinessBrain.findOne({ workspaceId }).lean();
      strategy = await GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' }).sort({ createdAt: -1 }).lean()
        || await GtmStrategy.findOne({ workspaceId }).sort({ createdAt: -1 }).lean();
    } catch (dbErr) {
      console.warn('[StrategyRoutes] Brain DB query warning:', dbErr.message);
    }

    const operatingModelType = brain?.operatingModelType || strategy?.analysisResult?.businessModelType || 'ONLINE';
    const isTrained = !!(brain?.brainTrainingStatus || strategy);

    return res.json({
      success: true,
      brain,
      strategy,
      isTrained,
      operatingModelType,
      masterBrainSyncStatus: brain?.masterBrainSyncStatus || 'CONNECTED_TO_VYUHOX_MASTER',
      filteredNoiseList: brain?.filteredNoiseList && brain.filteredNoiseList.length > 0 
        ? brain.filteredNoiseList 
        : operatingModelType === 'ONLINE'
        ? ['Local Store Footfall SOPs (Suppressed)', 'Storefront Physical POS (Suppressed)']
        : operatingModelType === 'OFFLINE'
        ? ['SaaS PLG Free Trials (Suppressed)', 'Developer API Webhooks (Suppressed)']
        : [],
      identifiedServices: brain?.identifiedServices && brain.identifiedServices.length > 0
        ? brain.identifiedServices
        : strategy?.analysisResult?.identifiedServices && strategy.analysisResult.identifiedServices.length > 0
        ? strategy.analysisResult.identifiedServices
        : (brain?.trainedProfile?.coreOfferings || strategy?.analysisResult?.coreOfferings || []).map((s) => ({
            name: typeof s === 'string' ? s : s.name || 'Solution',
            description: typeof s === 'object' && s.description ? s.description : `Verified ${typeof s === 'string' ? s : s.name} offering.`,
            category: typeof s === 'object' && s.category ? s.category : 'Core Offering',
            deliverable: typeof s === 'object' && s.deliverable ? s.deliverable : 'Complete operational fulfillment',
          })),
      buyerTargeting: brain?.buyerTargeting && brain.buyerTargeting.whoWillBuy
        ? brain.buyerTargeting
        : strategy?.analysisResult?.buyerTargeting || {
            whoWillBuy: strategy?.analysisResult?.targetAudience?.primaryPersona || 'Key commercial decision makers with active need',
            whoCanBuy: `${strategy?.category || 'Specialized'} enterprises with operational capacity & budget`,
            toWhomToSell: strategy?.analysisResult?.targetAudience?.decisionMakers || ['Managing Director', 'Chief Executive Officer', 'Head of Procurement'],
            whoWillBeInterested: 'Technical architects, compliance managers, and operations leaders',
            buyingTriggers: strategy?.analysisResult?.targetAudience?.buyingTriggers || ['Quarterly efficiency mandate', 'Regulatory compliance audit'],
          },
      lastTelemetryPushedAt: brain?.lastTelemetryPushedAt || brain?.lastEvolvedAt || new Date(),
      category: strategy?.category || brain?.trainedProfile?.category || 'Specialized Enterprise',
      targets: brain?.businessTargets || strategy?.analysisResult?.businessTargets || {},
      workflows: brain?.businessWorkflows || strategy?.analysisResult?.businessWorkflow || {},
      swot: brain?.swotAnalysis || strategy?.analysisResult?.swotAnalysis || {},
      googleAds: brain?.googleAdsPlan || strategy?.analysisResult?.googleAdsCampaigns || {},
      metaAds: brain?.metaAdsPlan || strategy?.analysisResult?.metaAdsCampaigns || {},
      seoAeo: brain?.seoAeoPlan || {
        seo: strategy?.analysisResult?.seoStrategy,
        aeo: strategy?.analysisResult?.aeoStrategy,
      },
    });
  } catch (error) {
    console.error('[StrategyRoutes] brain-status error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ---------------------------------------------------------------------------
// WP-05: Brand Voice & Proof Library Endpoints
// ---------------------------------------------------------------------------

// GET /api/strategy/brand-voice/:workspaceId - Retrieve Brand Voice & Proof Library
router.get('/brand-voice/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID format' });
    }

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      const ws = await Workspace.findById(workspaceId).lean();
      brain = await BusinessBrain.create({
        workspaceId,
        businessName: ws?.name || 'Our Enterprise',
        brandVoiceAndProof: {
          toneStyle: 'Concise, authoritative B2B executive with warm human touch',
          doRules: [
            'Speak with authoritative confidence grounded in measurable commercial outcomes',
            'Keep communication concise and low-friction for decision makers',
          ],
          bannedWords: ['synergy', 'revolutionary', 'game-changer', 'rockstar', 'guru'],
          proofPoints: [],
          coreOffersAndPricing: [],
          commonObjections: [],
          updatedAt: new Date(),
        },
      });
    }

    const defaultBrandVoice = {
      toneStyle: 'Concise, authoritative B2B executive with warm human touch',
      doRules: [
        'Speak with authoritative confidence grounded in measurable commercial outcomes',
        'Keep communication concise and low-friction for decision makers',
      ],
      bannedWords: ['synergy', 'revolutionary', 'game-changer', 'rockstar', 'guru'],
      proofPoints: [],
      coreOffersAndPricing: [],
      commonObjections: [],
      updatedAt: new Date(),
    };

    return res.json({
      success: true,
      brandVoiceAndProof: brain.brandVoiceAndProof || defaultBrandVoice,
    });
  } catch (error) {
    console.error('[StrategyRoutes] GET brand-voice error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/strategy/brand-voice/:workspaceId - Update Brand Voice & Proof Library
router.put('/brand-voice/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID format' });
    }

    const {
      toneStyle,
      doRules,
      bannedWords,
      proofPoints,
      coreOffersAndPricing,
      commonObjections,
    } = req.body;

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      const ws = await Workspace.findById(workspaceId).lean();
      brain = new BusinessBrain({
        workspaceId,
        businessName: ws?.name || 'Our Enterprise',
      });
    }

    const currentVoice = brain.brandVoiceAndProof || {};
    brain.brandVoiceAndProof = {
      toneStyle: toneStyle !== undefined ? toneStyle : currentVoice.toneStyle || 'Concise executive',
      doRules: Array.isArray(doRules) ? doRules : currentVoice.doRules || [],
      bannedWords: Array.isArray(bannedWords) ? bannedWords : currentVoice.bannedWords || [],
      proofPoints: Array.isArray(proofPoints) ? proofPoints : currentVoice.proofPoints || [],
      coreOffersAndPricing: Array.isArray(coreOffersAndPricing) ? coreOffersAndPricing : currentVoice.coreOffersAndPricing || [],
      commonObjections: Array.isArray(commonObjections) ? commonObjections : currentVoice.commonObjections || [],
      updatedAt: new Date(),
    };

    brain.markModified('brandVoiceAndProof');
    await brain.save();

    return res.json({
      success: true,
      brandVoiceAndProof: brain.brandVoiceAndProof,
      message: 'Brand Voice & Proof Library successfully updated.',
    });
  } catch (error) {
    console.error('[StrategyRoutes] PUT brand-voice error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/strategy/visual-brand-kit/:workspaceId - Retrieve Visual Brand Kit
router.get('/visual-brand-kit/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID format' });
    }

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      const ws = await Workspace.findById(workspaceId);
      brain = await BusinessBrain.create({
        workspaceId,
        businessName: ws?.name || 'Workspace Enterprise',
      });
    }

    const defaultBrandKit = {
      logoAssetId: null,
      logoUrl: '',
      primaryColor: '#06080D',
      secondaryColor: '#3B82F6',
      accentColor: '#10B981',
      backgroundStyle: 'dark_obsidian',
      typographyStyle: 'modern_geometric',
      visualMood: 'premium_executive',
      photographyStyle: 'editorial_studio',
      referenceAssetIds: [],
      doNotShow: [],
      updatedAt: new Date(),
    };

    return res.json({
      success: true,
      visualBrandKit: brain.visualBrandKit || defaultBrandKit,
    });
  } catch (error) {
    console.error('[StrategyRoutes] GET visual-brand-kit error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/strategy/visual-brand-kit/:workspaceId - Update Visual Brand Kit
router.put('/visual-brand-kit/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID format' });
    }

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      const ws = await Workspace.findById(workspaceId);
      brain = await BusinessBrain.create({
        workspaceId,
        businessName: ws?.name || 'Workspace Enterprise',
      });
    }

    const updates = req.body || {};
    const current = brain.visualBrandKit || {};

    brain.visualBrandKit = {
      logoAssetId: updates.logoAssetId !== undefined ? updates.logoAssetId : current.logoAssetId,
      logoUrl: typeof updates.logoUrl === 'string' ? updates.logoUrl.trim() : (current.logoUrl || ''),
      primaryColor: typeof updates.primaryColor === 'string' ? updates.primaryColor.trim() : (current.primaryColor || '#06080D'),
      secondaryColor: typeof updates.secondaryColor === 'string' ? updates.secondaryColor.trim() : (current.secondaryColor || '#3B82F6'),
      accentColor: typeof updates.accentColor === 'string' ? updates.accentColor.trim() : (current.accentColor || '#10B981'),
      backgroundStyle: typeof updates.backgroundStyle === 'string' ? updates.backgroundStyle.trim() : (current.backgroundStyle || 'dark_obsidian'),
      typographyStyle: typeof updates.typographyStyle === 'string' ? updates.typographyStyle.trim() : (current.typographyStyle || 'modern_geometric'),
      visualMood: typeof updates.visualMood === 'string' ? updates.visualMood.trim() : (current.visualMood || 'premium_executive'),
      photographyStyle: typeof updates.photographyStyle === 'string' ? updates.photographyStyle.trim() : (current.photographyStyle || 'editorial_studio'),
      referenceAssetIds: Array.isArray(updates.referenceAssetIds) ? updates.referenceAssetIds : (current.referenceAssetIds || []),
      doNotShow: Array.isArray(updates.doNotShow) ? updates.doNotShow.map(s => String(s).trim()) : (current.doNotShow || []),
      updatedAt: new Date(),
    };

    brain.markModified('visualBrandKit');
    await brain.save();

    return res.json({
      success: true,
      visualBrandKit: brain.visualBrandKit,
      message: 'Visual Brand Kit successfully updated.',
    });
  } catch (error) {
    console.error('[StrategyRoutes] PUT visual-brand-kit error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/strategy/:workspaceId - Retrieve active GTM strategy & business plan document
router.get('/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID format' });
    }
    let strategy = await GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' }).sort({ createdAt: -1 });

    if (!strategy) {
      return res.json({ success: true, strategy: null, message: 'No active strategy found for this workspace' });
    }

    return res.json({ success: true, strategy: strategy || null });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/strategy/:strategyId - Edit and update Strategy, Business Plan, ICP, or Notes
router.put('/:strategyId', authMiddleware, async (req, res) => {
  try {
    const { strategyId } = req.params;
    const {
      businessName,
      category,
      analysisResult,
      businessPlanDocument,
      stepByStepRoadmap,
      clientNotes,
    } = req.body;

    const query = { _id: strategyId };
    if (req.user.role !== 'superadmin') {
      query.workspaceId = req.workspaceId;
    }
    const strategy = await GtmStrategy.findOne(query);
    if (!strategy) {
      return res.status(404).json({ success: false, message: 'Strategy not found' });
    }

    if (businessName) strategy.businessName = businessName;
    if (category) strategy.category = category;
    if (analysisResult) {
      strategy.analysisResult = { ...strategy.analysisResult, ...analysisResult };
      strategy.markModified('analysisResult');
    }
    if (businessPlanDocument) {
      strategy.businessPlanDocument = { ...strategy.businessPlanDocument, ...businessPlanDocument };
      strategy.markModified('businessPlanDocument');
    }
    if (stepByStepRoadmap) {
      strategy.stepByStepRoadmap = stepByStepRoadmap;
      strategy.markModified('stepByStepRoadmap');
    }
    if (clientNotes !== undefined) {
      strategy.clientNotes = clientNotes;
    }
    if (req.body.growthEngine) {
      strategy.growthEngine = req.body.growthEngine;
    }

    await strategy.save();

    // Broadcast update to workspace
    const io = req.app.get('io');
    if (io && strategy.workspaceId) {
      io.to(strategy.workspaceId.toString()).emit('strategy:updated', {
        strategyId: strategy._id,
        businessName: strategy.businessName,
      });
    }

    return res.json({
      success: true,
      strategy,
      message: 'Business Plan & GTM Strategy saved successfully',
    });
  } catch (error) {
    console.error('[Strategy Update Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/strategy/:strategyId/step - Update status of a launch roadmap phase
router.patch('/:strategyId/step', authMiddleware, async (req, res) => {
  try {
    const { strategyId } = req.params;
    const { phaseIndex, status } = req.body;

    const query = { _id: strategyId };
    if (req.user.role !== 'superadmin') {
      query.workspaceId = req.workspaceId;
    }
    const strategy = await GtmStrategy.findOne(query);
    if (!strategy) {
      return res.status(404).json({ success: false, message: 'Strategy not found' });
    }

    if (strategy.stepByStepRoadmap && strategy.stepByStepRoadmap[phaseIndex]) {
      strategy.stepByStepRoadmap[phaseIndex].status = status || 'COMPLETED';
      strategy.markModified('stepByStepRoadmap');

      // Sync into businessPlanDocument if present
      if (strategy.businessPlanDocument?.stepByStepLaunchRoadmap?.[phaseIndex]) {
        strategy.businessPlanDocument.stepByStepLaunchRoadmap[phaseIndex].status = status || 'COMPLETED';
        strategy.markModified('businessPlanDocument');
      }

      await strategy.save();
    }

    return res.json({
      success: true,
      stepByStepRoadmap: strategy.stepByStepRoadmap,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/strategy/:strategyId/channels - Toggle acquisition channels
router.put('/:strategyId/channels', authMiddleware, async (req, res) => {
  try {
    const { strategyId } = req.params;
    const { channelName, enabled } = req.body;

    const query = { _id: strategyId };
    if (req.user.role !== 'superadmin') {
      query.workspaceId = req.workspaceId;
    }
    const strategy = await GtmStrategy.findOne(query);
    if (!strategy) {
      return res.status(404).json({ success: false, message: 'Strategy not found' });
    }

    if (strategy.analysisResult?.recommendedChannels) {
      strategy.analysisResult.recommendedChannels = strategy.analysisResult.recommendedChannels.map((ch) => {
        if (ch.channel === channelName) {
          return { ...ch, enabled: Boolean(enabled) };
        }
        return ch;
      });
      strategy.markModified('analysisResult');

      if (strategy.businessPlanDocument?.acquisitionStrategy?.channels) {
        strategy.businessPlanDocument.acquisitionStrategy.channels = strategy.analysisResult.recommendedChannels;
        strategy.markModified('businessPlanDocument');
      }

      await strategy.save();
    }

    return res.json({
      success: true,
      recommendedChannels: strategy.analysisResult.recommendedChannels,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/scan-public - Instant live deep scan for public landing page
router.post('/scan-public', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, message: 'Website URL is required' });
    }

    const extractedData = await ScannerService.scanWebsite(url);
    const strategyData = await ScannerService.synthesizeStrategy(extractedData, {
      workspaceName: extractedData.businessName || 'Discovered Enterprise',
      industry: 'B2B',
    });

    const recommendedTeam = [
      { role: 'CMO', name: 'Sophia Sterling', monthlyFee: 49, purpose: 'Iterates high-performing Meta/Google hooks and optimizes ROAS 24/7.' },
      { role: 'SDR', name: 'Sarah Cole', monthlyFee: 39, purpose: 'Dispatches personalized multi-channel cold emails and WhatsApp introductions.' },
      { role: 'VOICE_CLOSER', name: 'Maya Vance', monthlyFee: 49, purpose: 'Dials inbound leads in under 45 seconds with sub-800ms speech synthesis.' },
      { role: 'CFO', name: 'Julian Vance', monthlyFee: 39, purpose: 'Tracks CAC/LTV unit economics and prevents budget leakage.' },
    ];

    return res.json({
      success: true,
      businessName: extractedData.businessName,
      category: extractedData.category,
      analysis: strategyData,
      recommendedTeam,
      rawExtractedData: extractedData,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/onboard-no-website - Onboard via Google Maps, Instagram, or 60s Voice Prompt
router.post('/onboard-no-website', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { sourceType, sourceInput, tradeMode = 'STANDARD', hsCodes = [] } = req.body;
    const workspaceId = req.workspaceId;

    if (!sourceType || !sourceInput) {
      return res.status(400).json({ success: false, message: 'sourceType and sourceInput are required' });
    }

    const { NoWebsiteOnboardingService } = await import('../services/NoWebsiteOnboardingService.js');
    const result = await NoWebsiteOnboardingService.onboardWithoutWebsite({
      workspaceId,
      sourceType,
      sourceInput,
      tradeMode,
      hsCodes,
    });

    const io = req.app.get('io');
    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('strategy:created', {
        strategy: result,
        message: `🚀 Micro-Site & ${tradeMode === 'TWO_SIDED_TRADE' ? 'Two-Sided Trade Engine' : 'GTM Strategy'} initialized from ${sourceType}!`,
      });
    }

    return res.json(result);
  } catch (error) {
    console.error('[StrategyRoutes] No-website onboarding error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/strategy/market-radar - Universal Business Taxonomy & Market Intelligence Radar from MongoDB
router.get('/market-radar', authMiddleware, async (req, res) => {
  try {
    const marketIntelligence = await MarketIntelligence.find().sort({ lastStudiedAt: -1 }).lean();
    return res.json({
      success: true,
      count: marketIntelligence.length,
      categories: marketIntelligence,
      lastSwept: new Date(),
    });
  } catch (error) {
    console.error('[StrategyRoutes] Market radar error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/market-radar/sweep - Query live Market Intelligence state
router.post('/market-radar/sweep', authMiddleware, async (req, res) => {
  try {
    const updated = await MarketIntelligence.find().sort({ lastStudiedAt: -1 }).lean();
    return res.json({
      success: true,
      message: 'Autonomous Market Radar intelligence retrieved.',
      categories: updated,
    });
  } catch (error) {
    console.error('[StrategyRoutes] Market radar sweep error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/recrawl - Daily Single-Recrawl Site & Synchronize Offerings
router.post('/recrawl', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace ID required' });
    }

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const targetUrl = workspace.businessUrl || (workspace.domain ? `https://${workspace.domain}` : '');
    if (!targetUrl) {
      return res.status(400).json({ success: false, message: 'No registered website URL found for this business' });
    }

    // Daily Limit Enforcement: Check if recrawled within the last 24 hours
    const now = new Date();
    if (workspace.lastRecrawledAt) {
      const msDiff = now.getTime() - new Date(workspace.lastRecrawledAt).getTime();
      const hoursRemaining = 24 - (msDiff / (1000 * 60 * 60));
      if (hoursRemaining > 0) {
        const hours = Math.floor(hoursRemaining);
        const minutes = Math.ceil((hoursRemaining - hours) * 60);
        return res.status(429).json({
          success: false,
          dailyLimitReached: true,
          message: `Daily re-crawl limit reached. Your website was already refreshed recently. You can re-crawl again in ${hours}h ${minutes}m (Limit: 1 re-crawl per 24 hours).`,
          hoursRemaining,
          lastRecrawledAt: workspace.lastRecrawledAt,
        });
      }
    }

    emitProgress(req, workspaceId, 'RECRAWL_INIT', `Initiating 24h single re-crawl for ${targetUrl}...`, 15);

    // 1. Re-scan Website
    const extractedData = await ScannerService.scanWebsite(targetUrl, (percent, msg) => {
      emitProgress(req, workspaceId, 'RECRAWLING', msg, percent);
    });

    emitProgress(req, workspaceId, 'AI_EVOLUTION', 'Analyzing new offerings & synchronizing BusinessBrain...', 75);

    // 2. Synthesize updated strategy
    const finalBusinessName = workspace.name;
    const finalCategory = workspace.businessCategory || workspace.industry || 'Specialized Enterprise';

    const strategyData = await ScannerService.synthesizeStrategy(extractedData, {
      workspaceName: finalBusinessName,
      industry: finalCategory,
      businessCategory: finalCategory,
      businessModelDescription: workspace.businessModelDescription,
      tagLine: workspace.tagLine,
      offeringType: workspace.offeringType,
    });

    const synthesizedCategory = strategyData.category || finalCategory;

    // 3. Update Visual Cover & Presentation Deck
    const visualCoverUrl = VisualAiService.generateBusinessCoverImage(finalBusinessName, synthesizedCategory, strategyData.positioning?.coreValueProp);
    strategyData.visualCoverUrl = visualCoverUrl;

    const presentationDeck = VisualAiService.generatePitchDeck({
      businessName: finalBusinessName,
      category: synthesizedCategory,
      targetUrl: extractedData.url,
      analysisResult: strategyData,
      businessPlanDocument: strategyData.businessPlanDocument,
      stepByStepRoadmap: strategyData.stepByStepRoadmap,
    });

    // 4. Update or Create GTM Strategy
    let gtmStrategy = await GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' }).sort({ createdAt: -1 });
    if (gtmStrategy) {
      gtmStrategy.targetUrl = extractedData.url;
      gtmStrategy.businessName = finalBusinessName;
      gtmStrategy.category = synthesizedCategory;
      gtmStrategy.rawExtractedData = extractedData;
      gtmStrategy.analysisResult = strategyData;
      gtmStrategy.businessPlanDocument = strategyData.businessPlanDocument;
      gtmStrategy.presentationDeck = presentationDeck;
      gtmStrategy.visualCoverUrl = visualCoverUrl;
      gtmStrategy.stepByStepRoadmap = strategyData.stepByStepRoadmap;
      await gtmStrategy.save();
    } else {
      gtmStrategy = await GtmStrategy.create({
        workspaceId,
        targetUrl: extractedData.url,
        businessName: finalBusinessName,
        category: synthesizedCategory,
        growthEngine: strategyData.growthEngine || 'OUTBOUND_B2B',
        rawExtractedData: extractedData,
        analysisResult: strategyData,
        businessPlanDocument: strategyData.businessPlanDocument,
        presentationDeck,
        visualCoverUrl,
        stepByStepRoadmap: strategyData.stepByStepRoadmap,
        status: 'ACTIVE',
      });
      workspace.currentStrategyId = gtmStrategy._id;
    }

    // 5. Update Workspace Timestamp
    workspace.lastRecrawledAt = now;
    await workspace.save();

    // 6. Evolve BusinessBrain
    try {
      await vyuhoxMasterBrain.provisionClientBrain(workspaceId, {
        businessName: finalBusinessName,
        category: synthesizedCategory,
        categoryKey: strategyData.categoryKey,
        businessModel: strategyData.businessModel,
        operatingModelType: strategyData.businessModelType,
        extractedData,
        strategyData,
      });
    } catch (e) {
      console.warn('[StrategyRoutes] Recrawl brain provisioning notice:', e.message);
    }

    // 7. Auto-train / refresh Co-Founder Living Business Dossier
    try {
      CoFounderIntelligenceService.ensureBusinessDossier(workspaceId, { forceRefresh: true }).catch((cErr) => {
        console.warn('[StrategyRoutes] Background Co-Founder dossier training notice:', cErr.message);
      });
    } catch (dErr) {}

    emitProgress(req, workspaceId, 'COMPLETE', 'Website re-crawled and BusinessBrain successfully synchronized!', 100);

    return res.json({
      success: true,
      message: 'Website re-crawled and strategy synchronized! Your AI agent team is now aligned with latest website offerings.',
      strategy: gtmStrategy,
      lastRecrawledAt: workspace.lastRecrawledAt,
      newOfferingsCount: strategyData.coreOfferings?.length || 0,
    });
  } catch (error) {
    console.error('[StrategyRoutes] Recrawl error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/update-services - Add, Edit, or Remove Business Services/Products
router.post('/update-services', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { services = [], buyerTargeting } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId required' });

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      brain = new BusinessBrain({ workspaceId, businessName: 'Our Enterprise' });
    }

    if (Array.isArray(services)) {
      brain.identifiedServices = services;
      if (!brain.trainedProfile) brain.trainedProfile = {};
      brain.trainedProfile.coreOfferings = services.map(s => typeof s === 'string' ? s : s.name);
    }
    if (buyerTargeting && Object.keys(buyerTargeting).length > 0) {
      brain.buyerTargeting = { ...brain.buyerTargeting, ...buyerTargeting };
    }
    brain.brainTrainingStatus = 'TRAINED_SERVICES_UPDATED';
    brain.lastEvolvedAt = new Date();
    await brain.save();

    // Telemetry to VYUHOX Master Brain
    vyuhoxMasterBrain.assimilateClientTelemetry(workspaceId, {
      eventType: 'SERVICES_EDITED',
      businessName: brain.businessName,
      categoryKey: brain.trainedProfile?.categoryKey,
      payload: { updatedServicesCount: services.length },
    }).catch(() => null);

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('brain:services-updated', {
        brain,
        services: brain.identifiedServices,
        buyerTargeting: brain.buyerTargeting,
        message: 'Identified products & services updated successfully!',
      });
    }

    return res.json({
      success: true,
      message: 'Services and buyer targeting updated successfully',
      brain,
      services: brain.identifiedServices,
      buyerTargeting: brain.buyerTargeting,
    });
  } catch (error) {
    console.error('[StrategyRoutes] update-services error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/train-brain - Interactively Train / Tune the VYUHOX Business Brain
router.post('/train-brain', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const {
      customServices = [],
      targetAudience = {},
      businessTargets = {},
      operatingModelType = 'ONLINE',
      customGuidelines = '',
      swotAnalysis = {},
    } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId required' });

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      brain = new BusinessBrain({ workspaceId, businessName: 'Our Enterprise' });
    }

    if (operatingModelType) brain.operatingModelType = operatingModelType;
    if (businessTargets && Object.keys(businessTargets).length > 0) {
      brain.businessTargets = { ...brain.businessTargets, ...businessTargets };
    }
    if (swotAnalysis && Object.keys(swotAnalysis).length > 0) {
      brain.swotAnalysis = { ...brain.swotAnalysis, ...swotAnalysis };
    }
    if (!brain.trainedProfile) brain.trainedProfile = {};
    if (Array.isArray(customServices) && customServices.length > 0) {
      brain.trainedProfile.coreOfferings = customServices;
    }
    if (targetAudience && Object.keys(targetAudience).length > 0) {
      brain.trainedProfile.targetAudience = { ...brain.trainedProfile.targetAudience, ...targetAudience };
    }
    if (customGuidelines) {
      brain.trainedProfile.customGuidelines = customGuidelines;
      brain.cumulativeMemoryText = `${brain.cumulativeMemoryText || ''}\n[Client Custom Guidelines]: ${customGuidelines}`;
    }
    brain.brainTrainingStatus = 'TRAINED_TUNED';
    brain.lastEvolvedAt = new Date();
    await brain.save();

    // Bidirectional Learning: Send client training telemetry back to VYUHOX Master Brain
    vyuhoxMasterBrain.assimilateClientTelemetry(workspaceId, {
      eventType: 'BRAIN_TUNED',
      businessName: brain.businessName,
      categoryKey: brain.trainedProfile?.categoryKey,
      payload: { customServices, targetAudience, customGuidelines },
    }).catch(() => null);

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('brain:trained', {
        brain,
        message: '🧠 VYUHOX Brain successfully trained & tuned with bespoke business intelligence!',
      });
    }

    return res.json({
      success: true,
      message: 'Business Brain successfully trained and tuned. Telemetry synced with VYUHOX Master Brain.',
      brain,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/strategy/master-brain/status - Global VYUHOX Master Multi-Intelligence Brain Telemetry
router.get('/master-brain/status', authMiddleware, async (req, res) => {
  try {
    const overview = await vyuhoxMasterBrain.getMasterBrainOverview();
    return res.json(overview);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/strategy/employee-roles - Universal Corporate Roles Framework
router.get('/employee-roles', authMiddleware, (req, res) => {
  try {
    const roles = [
      {
        id: 'FOUNDER_CEO',
        title: 'Founder & Chief Executive Officer (CEO)',
        echelon: 'EXECUTIVE_LEADERSHIP',
        coreResponsibilities: ['Company vision', 'Capital allocation', 'Go-to-market direction'],
        aiAgentMapping: { name: 'Horizon', role: 'Autonomous Executive AI Strategist' },
      },
      {
        id: 'CHIEF_REVENUE_OFFICER',
        title: 'Chief Revenue Officer (CRO)',
        echelon: 'EXECUTIVE_LEADERSHIP',
        coreResponsibilities: ['Pipeline orchestration', 'Margin guardrails', 'Monetization structures'],
        aiAgentMapping: { name: 'Julian Vance', role: 'Autonomous Revenue Operations & Margin Guardian' },
      },
      {
        id: 'INBOUND_PHONE_CLOSER',
        title: 'Inbound Speed-to-Lead Phone Closer',
        echelon: 'SALES_REVENUE',
        coreResponsibilities: ['Sub-45 second call speed-to-lead', 'Budget and timeline qualification', 'Securing consultations'],
        aiAgentMapping: { name: 'Maya Vance', role: 'Sub-800ms Conversational AI Voice Closer' },
      },
      {
        id: 'OUTBOUND_ENTERPRISE_SDR',
        title: 'Outbound Sales Development Representative (SDR)',
        echelon: 'SALES_REVENUE',
        coreResponsibilities: ['Target buyer account verification', 'Multi-touch outbound email/social sequences', 'Delivering qualified executive meetings'],
        aiAgentMapping: { name: 'Sarah Cole', role: 'Autonomous Outbound Prospecting SDR' },
      },
      {
        id: 'DIRECT_RESPONSE_COPYWRITER',
        title: 'Direct-Response Advertising Copywriter',
        echelon: 'MARKETING_CREATIVE',
        coreResponsibilities: ['Psychological ad headlines', 'High-converting landing page copy', 'Email nurturing sequences'],
        aiAgentMapping: { name: 'CopyPulse', role: 'Psychological Copy & Conversion Hook Specialist' },
      },
    ];
    return res.json({
      success: true,
      count: roles.length,
      roles,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
