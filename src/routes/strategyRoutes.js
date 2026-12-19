import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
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
import { PdfTextExtractor } from '../utils/PdfTextExtractor.js';
import { BoardroomFlywheelService } from '../services/ai/BoardroomFlywheelService.js';
import { WorkspaceAsset } from '../models/WorkspaceAsset.js';
import { ObjectStorageService } from '../services/storage/ObjectStorageService.js';

const router = express.Router();

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || (file.originalname && file.originalname.toLowerCase().endsWith('.pdf'))) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF brochure documents are allowed.'));
    }
  },
});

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

// Stage 3 & 4 Live Socket.IO Assembly Theater progress emitter
const emitStage = (req, workspaceId, stageNumber, stageName, percent, details = {}) => {
  const io = req.app.get('io');
  if (io && workspaceId) {
    io.to(workspaceId.toString()).emit('onboarding:stage', {
      workspaceId: workspaceId.toString(),
      stage: stageNumber,
      label: stageName,
      progress: percent,
      stageNumber,
      stageName,
      percent,
      details,
      ...details,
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
    let provisionedBrain = null;
    try {
      const brainRes = await vyuhoxMasterBrain.provisionClientBrain(workspaceId, {
        businessName: finalBusinessName,
        category: synthesizedCategory,
        categoryKey: strategyData.categoryKey,
        businessModel: strategyData.businessModel,
        operatingModelType: strategyData.businessModelType,
        extractedData,
        strategyData,
      });
      provisionedBrain = brainRes?.clientBrain || null;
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
      brain: provisionedBrain,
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

/**
 * POST /api/strategy/onboard-brochure
 * WP-08A: Upload company PDF brochure / pitch deck
 * Server-side PDF text extraction, 4-Pass Strategy Brain, strictly updates single workspace in place.
 */
router.post('/onboard-brochure', authMiddleware, verifyWorkspaceAccess('workspaceId'), (req, res, next) => {
  pdfUpload.fields([
    { name: 'brochure', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    req.file = req.files?.brochure?.[0] || req.files?.file?.[0] || null;
    next();
  });
}, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: 'Brochure PDF document is required.' });
    }

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    emitStage(req, workspaceId, 1, 'Mapping Site & Extracting Pages', 25, { filename: req.file.originalname });

    // 1. Extract text cleanly from PDF buffer
    const extractedText = PdfTextExtractor.extractTextFromBuffer(req.file.buffer);
    if (!extractedText || extractedText.length < 50) {
      return res.status(422).json({
        success: false,
        message: 'Could not extract readable text from PDF brochure. Please upload a text-readable PDF.',
      });
    }

    const lines = extractedText.split('\n').map((l) => l.trim()).filter(Boolean);
    const businessName = req.body.businessName || workspace.name || lines[0] || 'Enterprise Client';
    const clientIndustry = req.body.businessCategory || workspace.businessCategory || workspace.industry || 'B2B Commercial Services';

    emitStage(req, workspaceId, 2, 'Extracting Visual Brand Kit', 45);

    // 2. Synthesize 4-Pass Strategy
    emitStage(req, workspaceId, 3, 'Pass 1-4 Executive Strategy Synthesis', 70);

    const syntheticExtractedData = {
      url: workspace.businessUrl || `https://${businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      domainName: `${businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      businessName,
      title: `${businessName} Corporate Brochure`,
      metaDescription: lines.slice(0, 3).join(' ').slice(0, 250),
      h1List: [businessName, lines[0] || businessName],
      h2List: lines.filter((l) => l.length > 5 && l.length < 60).slice(0, 8),
      detectedFeatures: lines.filter((l) => l.length > 20 && l.length < 180).slice(0, 10),
      detectedPricing: [workspace.currency === 'INR' ? 'Competitive INR ₹ Rates' : 'Competitive USD $ Rates'],
      keyParagraphs: lines.filter((l) => l.length > 50).slice(0, 6),
      isLiveCrawl: true,
      visualBrandKit: {
        logoUrl: workspace.logo || '',
        primaryColor: workspace.branding?.primaryColor || '#DAAE62',
        secondaryColor: '#0369A1',
        accentColor: '#22C58B',
      },
    };

    const strategyData = await ScannerService.synthesizeStrategy(syntheticExtractedData, {
      workspaceName: businessName,
      industry: clientIndustry,
      businessCategory: clientIndustry,
      currency: workspace.currency || 'INR',
    });

    emitStage(req, workspaceId, 4, 'Staging First Creative & Prospect Search', 90);

    // Update client's existing single workspace IN PLACE (Strict 1:1 Workspace Invariant)
    workspace.name = businessName;
    workspace.industry = clientIndustry;
    workspace.businessCategory = clientIndustry;
    workspace.onboardingCompleted = true;
    await workspace.save();

    // Create GtmStrategy
    const gtmStrategy = await GtmStrategy.create({
      workspaceId,
      targetUrl: syntheticExtractedData.url,
      businessName,
      category: clientIndustry,
      growthEngine: strategyData.growthEngine || 'OUTBOUND_B2B',
      rawExtractedData: syntheticExtractedData,
      analysisResult: strategyData,
      businessPlanDocument: strategyData.businessPlanDocument,
      status: 'ACTIVE',
    });

    workspace.currentStrategyId = gtmStrategy._id;
    await workspace.save();

    // Persist uploaded brochure PDF in permanent ObjectStorageService + WorkspaceAsset
    let brochureAsset = null;
    try {
      const storedPdf = await ObjectStorageService.saveObject({
        workspaceId,
        category: 'brochures',
        filename: req.file.originalname || 'company-brochure.pdf',
        buffer: req.file.buffer,
        mimeType: 'application/pdf',
      });
      brochureAsset = await WorkspaceAsset.create({
        workspaceId,
        userId: req.user?._id || null,
        url: storedPdf.provider === 'r2' ? storedPdf.url : `/api/assets/pending_${Date.now()}`,
        filename: storedPdf.key.split('/').pop(),
        originalName: req.file.originalname || 'company-brochure.pdf',
        mimeType: 'application/pdf',
        size: storedPdf.size,
        assetType: 'DOCUMENT',
        status: 'PRIVATE',
        storagePath: storedPdf.key,
        storageKey: storedPdf.key,
        storageProvider: storedPdf.provider,
        linkedModule: 'strategy',
        linkedEntityId: gtmStrategy._id,
        userAuthorized: true,
      });
      if (storedPdf.provider !== 'r2') {
        brochureAsset.url = `/api/assets/${brochureAsset._id}`;
        await brochureAsset.save();
      }
    } catch (storageErr) {
      console.warn('[StrategyRoutes] Brochure object persistence warning:', storageErr.message);
    }

    // Provision full BusinessBrain + save 4-Pass Strategy (upsert safe)
    await vyuhoxMasterBrain.provisionClientBrain(workspaceId, {
      businessName,
      category: clientIndustry,
      categoryKey: strategyData.categoryKey,
      businessModel: strategyData.businessModel,
      operatingModelType: strategyData.businessModelType,
      extractedData: syntheticExtractedData,
      strategyData,
    }).catch(() => {});

    const brain = await BusinessBrain.findOneAndUpdate(
      { workspaceId },
      {
        $set: {
          strategyPasses: strategyData.strategyPasses,
          visualBrandKit: strategyData.visualBrandKit || syntheticExtractedData.visualBrandKit,
          crawlEngineUsed: 'BROCHURE_PDF_EXTRACTION',
          pagesCrawledCount: 1,
        },
      },
      { upsert: true, new: true }
    );

    emitStage(req, workspaceId, 5, 'Ready', 100, { visualBrandKit: brain?.visualBrandKit });

    return res.status(201).json({
      success: true,
      workspace,
      strategy: gtmStrategy,
      brain,
      message: 'Brochure onboarding completed successfully. Business Brain calibrated.',
    });
  } catch (err) {
    console.error('[OnboardBrochure Error]:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/strategy/onboard-interview
 * WP-08A: 4-Question Sanjaya Interview Onboarding
 * Strictly updates existing single workspace in place.
 */
router.post('/onboard-interview', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const q1OfferingPrice = req.body.q1OfferingPrice || req.body.productsAndPricing;
    const q2IdealBuyerRegion = req.body.q2IdealBuyerRegion || req.body.idealBuyerAndCity;
    const q3CompetitiveMoat = req.body.q3CompetitiveMoat || req.body.competitiveEdge;
    const q4Goal90Day = req.body.q4Goal90Day || req.body.goal90Days;
    const inputName = req.body.businessName;

    if (!q1OfferingPrice || !q2IdealBuyerRegion) {
      return res.status(400).json({
        success: false,
        message: 'Questions 1 and 2 (Offering & Ideal Buyer) are mandatory for interview onboarding.',
      });
    }

    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const businessName = (inputName || workspace.name || 'Local Enterprise').trim();
    const isIndia = workspace.currency === 'INR' || workspace.billingRegion === 'IN';
    const currency = isIndia ? 'INR' : 'USD';

    emitStage(req, workspaceId, 1, 'Mapping Site & Extracting Pages', 25, { mode: 'SANJAYA_INTERVIEW' });
    emitStage(req, workspaceId, 2, 'Extracting Visual Brand Kit', 45);
    emitStage(req, workspaceId, 3, 'Pass 1-4 Executive Strategy Synthesis', 70);

    const syntheticExtractedData = {
      url: workspace.businessUrl || `https://${businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.local`,
      domainName: `${businessName.toLowerCase().replace(/[^a-z0-9]/g, '')}.local`,
      businessName,
      title: `${businessName} Founder Dossier`,
      metaDescription: `${businessName} specializing in ${q1OfferingPrice}. Target: ${q2IdealBuyerRegion}.`,
      h1List: [businessName, String(q1OfferingPrice).slice(0, 80)],
      h2List: ['Core Commercial Offering', 'Ideal Buyer Target', 'Competitive Advantage', '90-Day Execution Goal'],
      detectedFeatures: [
        String(q1OfferingPrice),
        `Moat: ${q3CompetitiveMoat || 'Tailored high-touch execution'}`,
        `90-Day Goal: ${q4Goal90Day || 'Scale revenue and customer acquisition'}`,
      ],
      detectedPricing: [String(q1OfferingPrice).match(/(\$\s*\d+|₹\s*[\d,]+)/)?.[0] || (isIndia ? '₹25,000' : '$1,000')],
      keyParagraphs: [
        `Core Offer: ${q1OfferingPrice}`,
        `Target Market: ${q2IdealBuyerRegion}`,
        `Moat: ${q3CompetitiveMoat || 'Proprietary domain expertise and verified client delivery.'}`,
      ],
      isLiveCrawl: true,
      visualBrandKit: {
        logoUrl: workspace.logo || '',
        primaryColor: workspace.branding?.primaryColor || '#DAAE62',
        secondaryColor: '#0369A1',
        accentColor: '#22C58B',
      },
    };

    const strategyData = await ScannerService.synthesizeStrategy(syntheticExtractedData, {
      workspaceName: businessName,
      industry: workspace.industry || 'Commercial Services',
      businessCategory: workspace.businessCategory || 'Commercial Services',
      businessModelDescription: String(q1OfferingPrice),
      currency,
    });

    emitStage(req, workspaceId, 4, 'Staging First Creative & Prospect Search', 90);

    // Update client's existing single workspace IN PLACE (Strict 1:1 Workspace Invariant)
    workspace.name = businessName;
    workspace.onboardingCompleted = true;
    await workspace.save();

    // Create GtmStrategy
    const gtmStrategy = await GtmStrategy.create({
      workspaceId,
      targetUrl: syntheticExtractedData.url,
      businessName,
      category: workspace.industry || 'Commercial Services',
      growthEngine: strategyData.growthEngine || (isIndia ? 'OUTBOUND_B2B' : 'HYBRID'),
      rawExtractedData: syntheticExtractedData,
      analysisResult: strategyData,
      businessPlanDocument: strategyData.businessPlanDocument,
      status: 'ACTIVE',
    });

    workspace.currentStrategyId = gtmStrategy._id;
    await workspace.save();

    // Provision full BusinessBrain + save 4-Pass Strategy
    await vyuhoxMasterBrain.provisionClientBrain(workspaceId, {
      businessName,
      category: workspace.industry || 'Commercial Services',
      categoryKey: strategyData.categoryKey,
      businessModel: strategyData.businessModel,
      operatingModelType: strategyData.businessModelType,
      extractedData: syntheticExtractedData,
      strategyData,
    }).catch(() => {});

    const brain = await BusinessBrain.findOneAndUpdate(
      { workspaceId },
      {
        $set: {
          strategyPasses: strategyData.strategyPasses,
          visualBrandKit: strategyData.visualBrandKit || syntheticExtractedData.visualBrandKit,
          crawlEngineUsed: 'SANJAYA_4Q_INTERVIEW',
          pagesCrawledCount: 1,
        },
      },
      { upsert: true, new: true }
    );

    emitStage(req, workspaceId, 5, 'Ready', 100, { visualBrandKit: brain?.visualBrandKit });

    return res.status(200).json({
      success: true,
      workspace,
      strategy: gtmStrategy,
      brain,
      message: 'Founder interview onboarding completed. Business Brain calibrated.',
    });
  } catch (err) {
    console.error('[OnboardInterview Error]:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/strategy/calibrate
 * WP-08A: 60-Second Founder Calibration
 * Locks ground truth overrides for all 6 agents.
 */
router.put('/calibrate', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId required' });
    }

    const targetLocations = req.body.targetLocations || req.body.targetCities || [];
    const averageDealValue = Number(req.body.averageDealValue ?? req.body.averageDealSize) || 0;
    const targetIcpTitle = String(req.body.targetIcpTitle || req.body.targetIcpRole || '').trim();
    const primaryValueProposition = req.body.primaryValueProposition || '';
    const icpKeywords = Array.isArray(req.body.icpKeywords) ? req.body.icpKeywords : [];

    const calibration = {
      targetCities: Array.isArray(targetLocations) ? targetLocations : [],
      targetLocations: Array.isArray(targetLocations) ? targetLocations : [],
      averageDealSize: averageDealValue,
      averageDealValue,
      targetIcpRole: targetIcpTitle,
      targetIcpTitle,
      primaryValueProposition,
      icpKeywords,
      calibratedAt: new Date(),
      calibratedBy: req.user?.email || 'FOUNDER',
    };

    const brain = await BusinessBrain.findOneAndUpdate(
      { workspaceId },
      { $set: { founderCalibration: calibration } },
      { new: true, upsert: true }
    );

    return res.json({
      success: true,
      calibration: brain.founderCalibration,
      founderCalibration: brain.founderCalibration,
      message: 'Founder calibration locked for all 6 agents.',
    });
  } catch (err) {
    console.error('[Calibrate Error]:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/strategy/weekly-brief
 * WP-08A: Self-Learning Weekly Boardroom Brief
 * Strictly honors workspace.currency ('INR' vs 'USD').
 */
router.get('/weekly-brief', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId required' });
    }

    const brief = await BoardroomFlywheelService.generateWeeklyBrief(workspaceId);
    return res.json({
      success: true,
      brief,
    });
  } catch (err) {
    console.error('[WeeklyBrief Error]:', err);
    return res.status(err.code === 'NOT_FOUND' ? 404 : 500).json({ success: false, message: err.message });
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

    const brain = await BusinessBrain.findOneAndUpdate(
      { workspaceId },
      {
        $setOnInsert: {
          workspaceId,
          businessName: (await Workspace.findById(workspaceId).select('name').lean())?.name || 'Enterprise Workspace',
          brandVoiceAndProof: defaultBrandVoice,
        },
      },
      { upsert: true, new: true }
    ).lean();

    return res.json({
      success: true,
      brandVoiceAndProof: brain?.brandVoiceAndProof || defaultBrandVoice,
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

    const brain = await BusinessBrain.findOneAndUpdate(
      { workspaceId },
      {
        $setOnInsert: {
          workspaceId,
          businessName: (await Workspace.findById(workspaceId).select('name').lean())?.name || 'Workspace Enterprise',
        },
      },
      { upsert: true, new: true }
    );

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

    const brain = await BusinessBrain.findOneAndUpdate(
      { workspaceId },
      {
        $setOnInsert: {
          workspaceId,
          businessName: (await Workspace.findById(workspaceId).select('name').lean())?.name || 'Workspace Enterprise',
        },
      },
      { upsert: true, new: true }
    );

    const updates = req.body || {};
    const current = brain.visualBrandKit || {};
    const nestedColors = updates.colors && typeof updates.colors === 'object' ? updates.colors : {};
    const nestedTypo = updates.typography && typeof updates.typography === 'object' ? updates.typography : {};

    const resolvedPrimary = typeof updates.primaryColor === 'string'
      ? updates.primaryColor.trim()
      : (typeof nestedColors.primary === 'string' ? nestedColors.primary.trim() : (current.primaryColor || '#06080D'));
    const resolvedSecondary = typeof updates.secondaryColor === 'string'
      ? updates.secondaryColor.trim()
      : (typeof nestedColors.secondary === 'string' ? nestedColors.secondary.trim() : (current.secondaryColor || '#3B82F6'));
    const resolvedAccent = typeof updates.accentColor === 'string'
      ? updates.accentColor.trim()
      : (typeof nestedColors.accent === 'string' ? nestedColors.accent.trim() : (current.accentColor || '#10B981'));
    const resolvedTypography = typeof updates.typographyStyle === 'string'
      ? updates.typographyStyle.trim()
      : (typeof nestedTypo.headings === 'string' ? nestedTypo.headings.trim() : (current.typographyStyle || 'modern_geometric'));
    const resolvedMood = typeof updates.visualMood === 'string'
      ? updates.visualMood.trim()
      : (typeof updates.imageryMood === 'string' ? updates.imageryMood.trim() : (current.visualMood || 'premium_executive'));

    brain.visualBrandKit = {
      logoAssetId: updates.logoAssetId !== undefined ? updates.logoAssetId : current.logoAssetId,
      logoUrl: typeof updates.logoUrl === 'string' ? updates.logoUrl.trim() : (current.logoUrl || ''),
      primaryColor: resolvedPrimary,
      secondaryColor: resolvedSecondary,
      accentColor: resolvedAccent,
      backgroundStyle: typeof updates.backgroundStyle === 'string' ? updates.backgroundStyle.trim() : (current.backgroundStyle || 'dark_obsidian'),
      typographyStyle: resolvedTypography,
      visualMood: resolvedMood,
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

// Static / Fixed GET endpoints must be registered BEFORE parametric /:workspaceId route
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
        aiAgentMapping: { name: 'Alexander', role: 'Autonomous Chief Revenue & Strategy Executive' },
      },
      {
        id: 'CHIEF_FINANCIAL_OFFICER',
        title: 'Chief Financial Officer (CFO)',
        echelon: 'EXECUTIVE_LEADERSHIP',
        coreResponsibilities: ['Pipeline orchestration', 'Margin guardrails', 'Monetization structures'],
        aiAgentMapping: { name: 'Marcus', role: 'Autonomous Chief Financial Officer & Margin Guardian' },
      },
      {
        id: 'INBOUND_PHONE_CLOSER',
        title: 'Inbound Speed-to-Lead Phone Closer',
        echelon: 'SALES_REVENUE',
        coreResponsibilities: ['Sub-45 second call speed-to-lead', 'Budget and timeline qualification', 'Securing consultations'],
        aiAgentMapping: { name: 'Maya', role: 'Sub-800ms Conversational AI Voice Closer' },
      },
      {
        id: 'OUTBOUND_ENTERPRISE_SDR',
        title: 'Outbound Sales Development Representative (SDR)',
        echelon: 'SALES_REVENUE',
        coreResponsibilities: ['Target buyer account verification', 'Multi-touch outbound email/social sequences', 'Delivering qualified executive meetings'],
        aiAgentMapping: { name: 'Sarah', role: 'Autonomous Outbound Prospecting SDR' },
      },
      {
        id: 'CHIEF_MARKETING_OFFICER',
        title: 'Chief Marketing & Content Officer (CMO)',
        echelon: 'MARKETING_CREATIVE',
        coreResponsibilities: ['Multi-platform ad creative', 'High-converting landing page copy', 'Omnichannel nurturing'],
        aiAgentMapping: { name: 'Ethan', role: 'Autonomous Chief Marketing & Growth Architect' },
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

// =========================================================================
// FACT CONFIDENCE, APPROVAL GATES & STALENESS POLICY + DYNAMIC GOALS CRUD
// =========================================================================

// GET /api/strategy/facts/:workspaceId - Inspect BusinessBrain facts with confidence & staleness status
router.get('/facts/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const brain = await BusinessBrain.findOne({ workspaceId }).lean();
    if (!brain) {
      return res.json({ success: true, facts: [], stalenessPolicy: { maxAgeDays: 90, minFactConfidence: 0.6, blockStaleGeneration: false } });
    }
    const policy = brain.stalenessPolicy || { maxAgeDays: 90, minFactConfidence: 0.6, blockStaleGeneration: false };
    const nowMs = Date.now();
    const facts = (brain.factLedger || []).map((f) => {
      const verifiedMs = f.verifiedAt ? new Date(f.verifiedAt).getTime() : new Date(brain.updatedAt || nowMs).getTime();
      const staleDays = Number(f.staleAfterDays ?? policy.maxAgeDays ?? 90);
      const isStale = (nowMs - verifiedMs) > staleDays * 86400000;
      const isEligibleForAi = f.approvalStatus === 'APPROVED' && Number(f.confidenceScore ?? 0) >= Number(policy.minFactConfidence ?? 0.6) && !isStale;
      return { ...f, isStale, isEligibleForAi };
    });
    return res.json({ success: true, facts, stalenessPolicy: policy });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/strategy/facts/:workspaceId - Add fact or update BusinessBrain staleness policy
router.post('/facts/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { claim, category = 'OFFERING', sourceUrl = '', sourceType = 'FOUNDER_VERIFIED', confidenceScore = 0.85, approvalStatus, staleAfterDays = 90, stalenessPolicy } = req.body;

    let brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) {
      const ws = await Workspace.findById(workspaceId).select('name').lean();
      brain = new BusinessBrain({ workspaceId, businessName: ws?.name || 'Workspace' });
    }

    if (stalenessPolicy && typeof stalenessPolicy === 'object') {
      brain.stalenessPolicy = {
        ...(brain.stalenessPolicy?.toObject?.() || brain.stalenessPolicy || {}),
        ...(stalenessPolicy.maxAgeDays !== undefined ? { maxAgeDays: Number(stalenessPolicy.maxAgeDays) } : {}),
        ...(stalenessPolicy.minFactConfidence !== undefined ? { minFactConfidence: Number(stalenessPolicy.minFactConfidence) } : {}),
        ...(stalenessPolicy.blockStaleGeneration !== undefined ? { blockStaleGeneration: Boolean(stalenessPolicy.blockStaleGeneration) } : {}),
        ...(stalenessPolicy.lastRefreshedAt !== undefined ? { lastRefreshedAt: new Date(stalenessPolicy.lastRefreshedAt) } : { lastRefreshedAt: new Date() }),
      };
    }

    let addedFact = null;
    if (claim && String(claim).trim()) {
      const score = Math.min(1, Math.max(0, Number(confidenceScore) || 0));
      const minConf = Number(brain.stalenessPolicy?.minFactConfidence ?? 0.6);
      const resolvedStatus = approvalStatus || (score >= minConf ? 'APPROVED' : 'PENDING_REVIEW');
      brain.factLedger.push({
        claim: String(claim).trim(),
        category,
        sourceUrl,
        sourceType,
        confidenceScore: score,
        approvalStatus: resolvedStatus,
        verifiedAt: new Date(),
        staleAfterDays: Number(staleAfterDays) || 90,
        approvedBy: resolvedStatus === 'APPROVED' ? (req.user?.email || 'OPERATOR') : '',
        approvedAt: resolvedStatus === 'APPROVED' ? new Date() : null,
      });
      addedFact = brain.factLedger[brain.factLedger.length - 1];
    }

    await brain.save();
    return res.status(201).json({ success: true, fact: addedFact, stalenessPolicy: brain.stalenessPolicy });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/strategy/facts/:workspaceId/:factId - Approve, reject, or refresh a BusinessBrain fact
router.patch('/facts/:workspaceId/:factId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { factId } = req.params;
    const { approvalStatus, confidenceScore, refreshFreshness = true } = req.body;
    const brain = await BusinessBrain.findOne({ workspaceId });
    if (!brain) return res.status(404).json({ success: false, message: 'BusinessBrain not found' });

    const fact = brain.factLedger.id(factId);
    if (!fact) return res.status(404).json({ success: false, message: 'Fact not found' });

    if (approvalStatus && ['APPROVED', 'PENDING_REVIEW', 'REJECTED'].includes(approvalStatus)) {
      fact.approvalStatus = approvalStatus;
      if (approvalStatus === 'APPROVED') {
        fact.approvedBy = req.user?.email || 'OPERATOR';
        fact.approvedAt = new Date();
      }
    }
    if (confidenceScore !== undefined) {
      fact.confidenceScore = Math.min(1, Math.max(0, Number(confidenceScore) || 0));
    }
    if (refreshFreshness) {
      fact.verifiedAt = new Date();
      if (brain.stalenessPolicy) brain.stalenessPolicy.lastRefreshedAt = new Date();
    }

    await brain.save();
    return res.json({ success: true, fact });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/strategy/goals/:workspaceId - Retrieve versioned dynamic goals (auto-discover if missing)
router.get('/goals/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const strategy = await GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' }).sort({ createdAt: -1 });
    if (!strategy) {
      return res.json({ success: true, goals: [], currentGoalVersion: 1, goalVersions: [] });
    }
    if ((!strategy.goals || strategy.goals.length === 0) && req.query.discover === 'true') {
      const ws = await Workspace.findById(workspaceId).select('currency billingRegion industry').lean();
      const curr = ws?.currency === 'INR' || ws?.billingRegion === 'IN' ? 'INR' : 'USD';
      strategy.goals = [
        { title: 'Qualified Monthly Pipeline Leads', metric: 'LEADS', targetValue: 50, currentValue: 0, unit: 'leads', status: 'ACTIVE', source: 'AI_DISCOVERED' },
        { title: `Attributed Monthly Revenue (${curr})`, metric: 'REVENUE', targetValue: curr === 'INR' ? 500000 : 10000, currentValue: 0, unit: curr, status: 'ACTIVE', source: 'AI_DISCOVERED' },
        { title: 'Blended Paid ROAS Benchmark', metric: 'ROAS', targetValue: 3.5, currentValue: 0, unit: 'x', status: 'ACTIVE', source: 'AI_DISCOVERED' },
      ];
      strategy.goalVersions.push({
        version: strategy.currentGoalVersion || 1,
        snapshot: strategy.goals.map((g) => g.toObject()),
        editedBy: 'AI_GOAL_DISCOVERY',
        rationale: 'Auto-discovered initial commercial GTM goals from BusinessBrain & regional currency',
      });
      await strategy.save();
    }
    return res.json({
      success: true,
      goals: strategy.goals || [],
      currentGoalVersion: strategy.currentGoalVersion || 1,
      goalVersions: strategy.goalVersions || [],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/strategy/goals/:workspaceId - Edit goals and append immutable version snapshot
router.put('/goals/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { goals, rationale = 'Founder goal update' } = req.body;
    if (!Array.isArray(goals)) {
      return res.status(400).json({ success: false, message: 'goals array is required' });
    }
    const strategy = await GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' }).sort({ createdAt: -1 });
    if (!strategy) {
      return res.status(404).json({ success: false, message: 'No active strategy found for workspace' });
    }

    const nextVersion = (strategy.currentGoalVersion || 1) + 1;
    strategy.goals = goals.map((g) => ({
      title: String(g.title || 'GTM Goal').trim(),
      metric: g.metric || 'LEADS',
      targetValue: Number(g.targetValue) || 0,
      currentValue: Number(g.currentValue) || 0,
      unit: g.unit || 'count',
      deadline: g.deadline || '',
      status: ['ACTIVE', 'COMPLETED', 'PAUSED'].includes(g.status) ? g.status : 'ACTIVE',
      source: 'FOUNDER_EDITED',
    }));
    strategy.currentGoalVersion = nextVersion;
    strategy.goalVersions.push({
      version: nextVersion,
      snapshot: strategy.goals.map((g) => (g.toObject ? g.toObject() : g)),
      editedBy: req.user?.email || 'FOUNDER',
      rationale,
      editedAt: new Date(),
    });

    await strategy.save();
    return res.json({
      success: true,
      goals: strategy.goals,
      currentGoalVersion: strategy.currentGoalVersion,
      goalVersions: strategy.goalVersions,
    });
  } catch (error) {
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
      { role: 'CMO', name: 'Ethan', monthlyFee: 49, purpose: 'Iterates high-performing Meta/Google hooks and optimizes ROAS 24/7.' },
      { role: 'SDR', name: 'Sarah', monthlyFee: 39, purpose: 'Dispatches personalized multi-channel cold emails and WhatsApp introductions.' },
      { role: 'VOICE_CLOSER', name: 'Maya', monthlyFee: 49, purpose: 'Dials inbound leads in under 45 seconds with sub-800ms speech synthesis.' },
      { role: 'CFO', name: 'Marcus', monthlyFee: 39, purpose: 'Tracks CAC/LTV unit economics and prevents budget leakage.' },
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

// Note: GET /market-radar registered cleanly above /:workspaceId to avoid parametric route shadowing.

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

export default router;
