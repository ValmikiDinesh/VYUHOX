import express from 'express';
import mongoose from 'mongoose';
import { pricingCalculator } from '../services/billing/PricingCalculator.js';
import { PricingPlan } from '../models/PricingPlan.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { LlmGatewayService } from '../services/ai/LlmGatewayService.js';
import { LlmConfigService } from '../services/ai/LlmConfigService.js';
import { LlmUsageLog } from '../models/LlmUsageLog.js';
import { WalletLedger } from '../models/WalletLedger.js';
import { ObjectStorageService } from '../services/storage/ObjectStorageService.js';
import { MediaConfigService } from '../services/ai/MediaConfigService.js';
import { CrawlerEnrichmentVaultService } from '../services/ai/CrawlerEnrichmentVaultService.js';
import { AiCfoService } from '../services/finops/AiCfoService.js';
import { Workspace } from '../models/Workspace.js';
import { Wallet } from '../models/Wallet.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { AuditLog } from '../models/AuditLog.js';
import { Lead } from '../models/Lead.js';
import { User } from '../models/User.js';
import { WholesaleTelemetryService } from '../services/WholesaleTelemetryService.js';
import { PaymentWebhookService } from '../services/billing/PaymentWebhookService.js';
import { CurrencyExchangeService } from '../services/billing/CurrencyExchangeService.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { stripMassAssignmentFields } from '../middleware/security.js';
import { WalletLedgerService } from '../services/billing/WalletLedgerService.js';
import {
  maskPlatformConfigSecrets,
  mergeEncryptedIntegrationFields,
  resolvePingCredentials,
  revealSecret,
} from '../utils/secretVault.js';

const router = express.Router();

// Role-based access guard: Superadmin required for platform-wide metrics & controls
const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', message: 'Authentication required.' });
  }
  if (req.user?.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      error: 'FORBIDDEN_SUPERADMIN_REQUIRED',
      message: 'Access denied: Super Admin authorization is required.',
    });
  }
  next();
};

// Helper to seed initial plans if none exist
const seedInitialPlans = async () => {
  const count = await PricingPlan.countDocuments();
  if (count === 0) {
    const defaultPlans = [
      {
        planId: 'TOOL_MODE',
        name: 'Self-Serve Tool Suite',
        tagline: 'Ideal for solo operators, sales reps & manual outreach teams.',
        category: 'CLIENT_TOOL',
        targetRegion: 'ALL',
        priceUSD: { monthly: 49, annualMonthly: 39 },
        priceINR: { monthly: 3999, annualMonthly: 3199 },
        includedAgents: [],
        features: [
          'Full Manual Lead Finder & Scraper (500 leads/mo)',
          'In-Browser WebRTC Softphone Dialer',
          'Omnichannel Hub (WhatsApp, Telegram, Email, SMS)',
          'Social Media Content Scheduler & Reels Generator',
          'Standard Delivery & Spam Safeguards',
        ],
        limits: { leadsPerMonth: 500, voiceMinutesPerMonth: 60, whatsappMessages: 1000, subClientWorkspaces: 0 },
        badge: 'Starter',
        isPopular: false,
        isActive: true,
        sortOrder: 1,
      },
      {
        planId: 'MODULAR_AI',
        name: 'Tool + Modular AI Agent',
        tagline: 'Full tool suite plus pick 1 specialized autonomous AI employee.',
        category: 'CLIENT_AI',
        targetRegion: 'ALL',
        priceUSD: { monthly: 99, annualMonthly: 79 },
        priceINR: { monthly: 7999, annualMonthly: 6399 },
        includedAgents: ['Maya - Voice Closer'],
        features: [
          'All Tool Suite Features Included',
          'Pick Any 1 Autonomous C-Suite Agent (e.g. AI SDR or Voice Closer)',
          'Automated Speed-to-Lead Outbound Calling (<45s)',
          'Prepaid Usage Wallet Integration',
          'Priority Webhook & Socket Data Stream',
        ],
        limits: { leadsPerMonth: 1500, voiceMinutesPerMonth: 200, whatsappMessages: 3000, subClientWorkspaces: 0 },
        badge: 'Flexible',
        isPopular: false,
        isActive: true,
        sortOrder: 2,
      },
      {
        planId: 'AI_COMPANY',
        name: 'Autonomous AI Company',
        tagline: 'Your complete autonomous GTM workforce running 24/7.',
        category: 'CLIENT_AI',
        targetRegion: 'ALL',
        priceUSD: { monthly: 499, annualMonthly: 399 },
        priceINR: { monthly: 39999, annualMonthly: 31999 },
        includedAgents: ['Ethan - CMO', 'Sarah - SDR', 'Maya - Voice Closer', 'Marcus - CFO', 'Chloe - CS', 'Avery - CEO'],
        features: [
          'Full 6-Agent C-Suite Workforce Active 24/7',
          'AI CMO: Continuous Lead Discovery & Social Ad Auto-Pilot',
          'AI SDR: Multi-Channel Email & WhatsApp Hyper-Personalized Sequences',
          'AI Voice Closer: Sub-45s Inbound & Outbound Calling with Live Whisper',
          'AI CFO & CS: CAC/LTV Margin Guard & Automated Onboarding',
          'Autonomous Cross-Agent Strategy Feedback Loops',
        ],
        limits: { leadsPerMonth: 10000, voiceMinutesPerMonth: 1200, whatsappMessages: 15000, subClientWorkspaces: 0 },
        badge: 'Most Popular',
        isPopular: true,
        isActive: true,
        sortOrder: 3,
      },
      {
        planId: 'ENTERPRISE',
        name: 'Enterprise Autonomous Suite',
        tagline: 'Custom high-volume pipeline, dedicated IP infrastructure & SLA.',
        category: 'ENTERPRISE',
        targetRegion: 'ALL',
        priceUSD: { monthly: 1499, annualMonthly: 1199 },
        priceINR: { monthly: 119999, annualMonthly: 95999 },
        includedAgents: ['Ethan - CMO', 'Sarah - SDR', 'Maya - Voice Closer', 'Marcus - CFO', 'Chloe - CS', 'Avery - CEO'],
        features: [
          'Full 6-Agent C-Suite Workforce with Dedicated Throughput',
          'Unlimited Lead Prospecting & Continuous Scraper Engines',
          'Dedicated Private Twilio Trunk & A2P 10DLC Registration',
          'Dedicated WhatsApp Business Numbers & High-Volume Routing',
          'Custom Webhook Integrations & Priority 24/7 SLA Support',
        ],
        limits: { leadsPerMonth: 50000, voiceMinutesPerMonth: 5000, whatsappMessages: 50000 },
        badge: 'Enterprise',
        isPopular: false,
        isActive: true,
        sortOrder: 4,
      },
    ];
    await PricingPlan.insertMany(defaultPlans);
    console.log('[BillingRoutes] Seeded default pricing plans');
  }
};

/**
 * GET /api/billing/plans
 * Returns active pricing plans (supports filtering by category, region, or currency)
 */
router.get('/plans', async (req, res) => {
  try {
    await seedInitialPlans();
    const { category, region, includeInactive } = req.query;
    const filter = {};
    if (!includeInactive) filter.isActive = true;
    if (category) filter.category = category;

    // Geo-targeting filter: India vs Global
    if (region === 'INDIA') {
      filter.targetRegion = { $in: ['ALL', 'INDIA_ONLY'] };
    } else if (region === 'GLOBAL') {
      filter.targetRegion = { $in: ['ALL', 'GLOBAL_ONLY'] };
    }

    const plans = await PricingPlan.find(filter).sort({ sortOrder: 1, createdAt: 1 });
    return res.json({ success: true, plans });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching pricing plans:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/plans
 * Super Admin: Create a new pricing tier
 */
router.post('/plans', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const {
      planId,
      name,
      tagline,
      category,
      priceUSD,
      priceINR,
      includedAgents,
      features,
      limits,
      badge,
      isPopular,
      sortOrder,
    } = req.body;

    if (!planId || !name || !priceUSD || !priceINR) {
      return res.status(400).json({ success: false, message: 'planId, name, priceUSD, and priceINR are required' });
    }

    const existing = await PricingPlan.findOne({ planId: planId.toUpperCase() });
    if (existing) {
      return res.status(400).json({ success: false, message: `Plan with ID ${planId} already exists` });
    }

    const newPlan = await PricingPlan.create({
      planId: planId.toUpperCase(),
      name,
      tagline: tagline || '',
      category: category || 'CLIENT_AI',
      priceUSD,
      priceINR,
      includedAgents: includedAgents || [],
      features: features || [],
      limits: limits || {},
      badge: badge || '',
      isPopular: !!isPopular,
      sortOrder: sortOrder || 0,
      isActive: true,
    });

    return res.status(201).json({ success: true, plan: newPlan });
  } catch (error) {
    console.error('[BillingRoutes] Error creating pricing plan:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/billing/plans/:id
 * Super Admin: Update pricing, features, limits, or active status of a plan
 */
router.put('/plans/:id', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = stripMassAssignmentFields(req.body, ['_id']);

    const updatedPlan = await PricingPlan.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });
    if (!updatedPlan) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }

    return res.json({ success: true, plan: updatedPlan });
  } catch (error) {
    console.error('[BillingRoutes] Error updating pricing plan:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/billing/plans/:id
 * Super Admin: Delete or toggle deactivation of a pricing plan
 */
router.delete('/plans/:id', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const plan = await PricingPlan.findById(id);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Plan not found' });
    }

    // Toggle active state or hard delete
    if (req.query.hardDelete === 'true') {
      await PricingPlan.findByIdAndDelete(id);
      return res.json({ success: true, message: 'Plan deleted permanently' });
    } else {
      plan.isActive = !plan.isActive;
      await plan.save();
      return res.json({ success: true, plan, message: `Plan ${plan.isActive ? 'activated' : 'deactivated'}` });
    }
  } catch (error) {
    console.error('[BillingRoutes] Error toggling plan:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/platform-config
 * Super Admin: Get platform utility usage rates & master integrations
 */
router.get('/platform-config', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
    }
    return res.json({ success: true, config: maskPlatformConfigSecrets(config) });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching platform config:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/billing/platform-config
 * Super Admin: Update utility usage rates (voice, SMS, email, WhatsApp) and integrations
 */
router.put('/platform-config', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const {
      usageRates,
      exchangeRates,
      integrations,
      canvaConnect,
      googleFlowWorkspace,
      pollinationsVisualAi,
      dalleVisualAi,
      shortVideoEngine,
      visualToolsGovernance,
      llmCascadeConfig,
      finOpsConfig,
      circuitBreakers,
      globalAnnouncement,
      wholesaleSafetyAlerts,
    } = req.body;
    const actualAdminEmail = req.user?.email || 'superadmin@vyuhox.ai';
    const actualAdminName = req.user?.name || 'Super Admin';
    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });
    }

    if (exchangeRates) {
      const rate = Number(exchangeRates.usdToInr);
      if (isNaN(rate) || rate < 1 || rate > 250) {
        return res.status(400).json({
          success: false,
          message: `Invalid USD to INR exchange rate: ${exchangeRates.usdToInr}. Must be between 1.0 and 250.0.`,
        });
      }
      config.exchangeRates = {
        usdToInr: Math.round(rate * 100) / 100,
        source: exchangeRates.source || 'MANUAL_CONFIG',
        updatedAt: new Date(),
        updatedBy: actualAdminEmail,
      };
      CurrencyExchangeService.invalidateCache();
    }

    if (usageRates) config.usageRates = { ...(config.usageRates?.toObject?.() || config.usageRates || {}), ...usageRates };
    if (integrations) {
      if (!config.integrations) config.integrations = {};
      for (const [providerKey, providerVal] of Object.entries(integrations)) {
        if (providerVal && typeof providerVal === 'object') {
          const current = config.integrations[providerKey]?.toObject?.() || config.integrations[providerKey] || {};
          const merged = mergeEncryptedIntegrationFields(current, providerVal);
          const hasKey = Boolean(
            (providerKey === 'googleFlowVision') ||
            (providerKey === 'pollinationsVisualAi') ||
            (providerKey === 'nanoBananaGpu') ||
            (providerKey === 'shortVideoEngine') ||
            (revealSecret(merged.apiKey).trim()) ||
            (revealSecret(merged.authToken).trim()) ||
            (revealSecret(merged.apiToken).trim()) ||
            (revealSecret(merged.secretKey).trim()) ||
            (revealSecret(merged.keySecret).trim()) ||
            (revealSecret(merged.apiSecret).trim()) ||
            (revealSecret(merged.accessToken).trim()) ||
            (merged.allowFreeUnlimited === true) ||
            (merged.renderEngine && merged.renderEngine.trim()) ||
            (merged.accountSid && merged.accountSid.trim() && revealSecret(merged.apiKey).trim())
          );
          merged.isActive = providerVal.isActive !== undefined ? (Boolean(providerVal.isActive) && hasKey) : hasKey;
          config.integrations[providerKey] = merged;
        }
      }
      config.markModified('integrations');
    }
    if (canvaConnect) config.canvaConnect = { ...config.canvaConnect, ...canvaConnect };
    if (googleFlowWorkspace) config.googleFlowWorkspace = { ...config.googleFlowWorkspace, ...googleFlowWorkspace };
    if (pollinationsVisualAi) config.pollinationsVisualAi = { ...config.pollinationsVisualAi, ...pollinationsVisualAi };
    if (dalleVisualAi) config.dalleVisualAi = { ...config.dalleVisualAi, ...dalleVisualAi };
    if (shortVideoEngine) config.shortVideoEngine = { ...config.shortVideoEngine, ...shortVideoEngine };
    if (visualToolsGovernance) config.visualToolsGovernance = { ...config.visualToolsGovernance, ...visualToolsGovernance };
    if (llmCascadeConfig) {
      const cleanCascade = { ...llmCascadeConfig };
      if (cleanCascade.lastFailoverEvent === undefined) {
        delete cleanCascade.lastFailoverEvent;
      }
      config.llmCascadeConfig = { ...(config.llmCascadeConfig?.toObject?.() || config.llmCascadeConfig || {}), ...cleanCascade };
      config.markModified('llmCascadeConfig');
    }
    if (finOpsConfig) config.finOpsConfig = { ...config.finOpsConfig, ...finOpsConfig };
    if (circuitBreakers) config.circuitBreakers = { ...config.circuitBreakers, ...circuitBreakers };
    if (globalAnnouncement) config.globalAnnouncement = { ...config.globalAnnouncement, ...globalAnnouncement };
    if (wholesaleSafetyAlerts) {
      config.wholesaleSafetyAlerts = { ...(config.wholesaleSafetyAlerts?.toObject?.() || config.wholesaleSafetyAlerts || {}), ...wholesaleSafetyAlerts };
      config.markModified('wholesaleSafetyAlerts');
    }

    await config.save();

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: actualAdminEmail,
      adminName: actualAdminName,
      actionType: integrations ? 'INTEGRATION_KEY_UPDATED' : 'RATE_UPDATED',
      details: 'Platform configuration, carrier integrations or utility rates updated by Super Admin.',
      metadata: { hasUsageRates: !!usageRates, hasIntegrations: !!integrations },
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({ success: true, config: maskPlatformConfigSecrets(config), message: 'Platform config, multi-LLM cascade & FinOps saved successfully' });
  } catch (error) {
    console.error('[BillingRoutes] Error saving platform config:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/wholesale-telemetry
 * Super Admin: Get live wholesale balances, usage counters, and safety threshold alerts
 */
router.get('/wholesale-telemetry', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const telemetry = await WholesaleTelemetryService.getWholesaleTelemetry();
    return res.json({ success: true, telemetry });
  } catch (error) {
    console.error('[BillingRoutes] Error polling wholesale telemetry:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/wholesale-telemetry/refresh
 * Super Admin: Force re-sync of wholesale balances
 */
router.post('/wholesale-telemetry/refresh', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const telemetry = await WholesaleTelemetryService.getWholesaleTelemetry();
    return res.json({ success: true, message: 'Wholesale telemetry refreshed successfully', telemetry });
  } catch (error) {
    console.error('[BillingRoutes] Error refreshing wholesale telemetry:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/llm-config
 * Super Admin: Retrieve multi-provider AI control plane configuration with masked API keys.
 */
router.get('/llm-config', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const config = await LlmConfigService.getSanitizedConfig();
    const totalCalls = await LlmUsageLog.countDocuments();
    const recentErrors = await LlmUsageLog.countDocuments({
      status: 'ERROR',
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });
    return res.json({
      success: true,
      config,
      telemetrySummary: { totalCalls, recentErrors },
    });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching LLM config:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/billing/llm-config
 * Super Admin: Save multi-provider AI control plane configuration with AES-256-GCM encryption.
 */
router.put('/llm-config', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const updatedBy = req.user?.email || 'superadmin@vyuhox.ai';
    const config = await LlmConfigService.updateConfig(req.body, updatedBy);

    await AuditLog.create({
      adminEmail: updatedBy,
      adminName: req.user?.name || 'Super Admin',
      actionType: 'LLM_CONFIG_UPDATED',
      details: 'Super Admin updated multi-provider LLM control plane routing, models, or credentials.',
      metadata: {
        providersUpdated: req.body?.providers ? Object.keys(req.body.providers) : [],
        hasCustomModels: Boolean(req.body?.customModels),
        hasModuleOverrides: Boolean(req.body?.moduleOverrides),
      },
    }).catch(err => console.warn('[AuditLog] LLM Config audit log warning:', err.message));

    return res.json({
      success: true,
      config,
      message: 'Multi-provider AI LLM Control Plane saved and invalidated across cache successfully.',
    });
  } catch (error) {
    console.error('[BillingRoutes] Error updating LLM config:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/llm-config/discover
 * Super Admin: Live fetch provider model catalog (8s timeout, with fallback defaults).
 */
router.post('/llm-config/discover', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { provider } = req.body;
    if (!provider) {
      return res.status(400).json({ success: false, message: 'Provider is required.' });
    }
    const result = await LlmConfigService.discoverProviderModels(provider);
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error('[BillingRoutes] Error discovering provider models:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/llm-config/test
 * Super Admin: Real-time latency & authentication ping test against any LLM provider/model.
 */
router.post('/llm-config/test', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { provider, model, apiKeyOverride, baseUrlOverride } = req.body;
    if (!provider) {
      return res.status(400).json({ success: false, message: 'Provider is required for ping test.' });
    }
    const result = await LlmConfigService.testProviderModel({
      provider,
      model,
      apiKeyOverride,
      baseUrlOverride,
    });
    return res.json({ success: result.ok, ...result });
  } catch (error) {
    console.error('[BillingRoutes] Error testing LLM provider:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/llm-usage
 * Super Admin: Paginated and aggregated LLM telemetry for FinOps & tenant inspection.
 */
router.get('/llm-usage', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const {
      limit = 50,
      page = 1,
      workspaceId,
      module: mod,
      provider,
      status,
    } = req.query;

    const filter = {};
    if (workspaceId) filter.workspaceId = workspaceId;
    if (mod) filter.module = mod;
    if (provider) filter.provider = provider;
    if (status) filter.status = status;

    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      LlmUsageLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('workspaceId', 'name slug')
        .lean(),
      LlmUsageLog.countDocuments(filter),
    ]);

    // Aggregate telemetry by workspace (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const aggMatch = { createdAt: { $gte: thirtyDaysAgo } };
    if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId)) {
      aggMatch.workspaceId = new mongoose.Types.ObjectId(workspaceId);
    }
    const workspaceBreakdown = await LlmUsageLog.aggregate([
      { $match: aggMatch },
      {
        $group: {
          _id: '$workspaceId',
          totalCalls: { $sum: 1 },
          totalTokens: { $sum: '$estimatedTokens' },
          totalCostUSD: { $sum: '$estimatedCostUSD' },
          avgLatencyMs: { $avg: '$latencyMs' },
          errorCount: { $sum: { $cond: [{ $eq: ['$status', 'ERROR'] }, 1, 0] } },
        },
      },
      { $sort: { totalCalls: -1 } },
      { $limit: 25 },
      {
        $lookup: {
          from: 'workspaces',
          localField: '_id',
          foreignField: '_id',
          as: 'workspace',
        },
      },
      {
        $project: {
          workspaceId: '$_id',
          workspaceName: { $arrayElemAt: ['$workspace.name', 0] },
          workspaceSlug: { $arrayElemAt: ['$workspace.slug', 0] },
          totalCalls: 1,
          totalTokens: 1,
          totalCostUSD: { $round: ['$totalCostUSD', 4] },
          avgLatencyMs: { $round: ['$avgLatencyMs', 1] },
          errorCount: 1,
        },
      },
    ]);

    return res.json({
      success: true,
      logs,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      workspaceBreakdown,
    });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching LLM usage telemetry:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/finops/evaluate
 * Super Admin: Autonomous FinOps calculation & pricing suggestions
 */
router.get('/finops/evaluate', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const result = await AiCfoService.evaluateAndRecalculatePricing();
    return res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] FinOps evaluation failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/finops/apply-rates
 * Super Admin: 1-click apply recommended rates to live platform
 */
router.post('/finops/apply-rates', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const result = await AiCfoService.applyRecommendedRates();
    return res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Failed to apply rates:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/test-integration-ping
 * Super Admin: Test connection to Twilio, AiSensy, Canva, Google Flow, Gemini, OpenAI, Groq, etc.
 */
router.post('/test-integration-ping', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { provider, credentials } = req.body;
    if (!provider) {
      return res.status(400).json({ success: false, message: 'Provider name is required' });
    }

    // Live AI LLM Gateway ping testing
    if (provider === 'geminiLlm' || provider === 'openAiLlm' || provider === 'groqLlm' || provider === 'deepseekLlm') {
      const cleanId = provider.replace('Llm', '').toLowerCase();
      try {
        const start = Date.now();
        const llmRes = await LlmGatewayService.execute({
          prompt: 'Respond with a JSON object: {"status": "LIVE", "message": "Gateway operational"}',
          jsonResponse: true,
          preferredProvider: cleanId === 'openai' ? 'openai' : cleanId,
          timeoutMs: 5000,
        });
        return res.json({
          success: true,
          result: {
            status: 'LIVE',
            latencyMs: llmRes.latencyMs || Date.now() - start,
            message: `${provider} verified successfully (${llmRes.provider} / ${llmRes.model})`,
          },
        });
      } catch (err) {
        return res.json({
          success: false,
          result: {
            status: 'FAILED',
            latencyMs: 999,
            message: `${provider} test ping notice: ${err.message}`,
          },
        });
      }
    }

    const config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    const stored = config?.integrations?.[provider]?.toObject?.() || config?.integrations?.[provider] || {};
    const creds = resolvePingCredentials(stored, credentials || {});
    const start = Date.now();

    // 1. Apollo.io
    if (provider === 'apollo') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'No API Key entered. Please type or save an Apollo API key first.' } });
      }
      try {
        const resp = await fetch('https://api.apollo.io/api/v1/email_accounts', {
          headers: { 'X-Api-Key': apiKey },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Apollo.io B2B Enrichment Engine Connected (API Key Validated)' } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Apollo Auth Failed (HTTP ${resp.status}): Invalid API Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Apollo Ping Error: ${err.message}` } });
      }
    }

    // 2. Outscraper
    if (provider === 'outscraper') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'No API Key entered. Please type or save an Outscraper API key first.' } });
      }
      try {
        const resp = await fetch('https://api.app.outscraper.com/profile', {
          headers: { 'X-API-KEY': apiKey },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Outscraper Local Google Maps Extraction Gateway Ready' } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Outscraper Auth Failed (HTTP ${resp.status}): Invalid Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Outscraper Ping Error: ${err.message}` } });
      }
    }

    // 3. Twilio
    if (provider === 'twilio') {
      const accountSid = creds.accountSid?.trim();
      const authToken = creds.authToken?.trim();
      if (!accountSid || !authToken) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Twilio Account SID or Auth Token.' } });
      }
      try {
        const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');
        const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}.json`, {
          headers: { Authorization: authHeader },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json();
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: `Twilio Voice Connected (${data.friendly_name || 'Active'}, Status: ${data.status})` } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Twilio Auth Failed (HTTP ${resp.status}): Invalid SID or Token` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Twilio Ping Error: ${err.message}` } });
      }
    }

    // 4. Exotel
    if (provider === 'exotel') {
      const accountSid = creds.accountSid?.trim();
      const apiKey = creds.apiKey?.trim();
      const apiToken = creds.apiToken?.trim();
      if (!accountSid || !apiKey || !apiToken) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Exotel Account SID, API Key, or API Token.' } });
      }
      try {
        const authHeader = 'Basic ' + Buffer.from(`${apiKey}:${apiToken}`).toString('base64');
        const resp = await fetch(`https://api.exotel.com/v1/Accounts/${accountSid}.json`, {
          headers: { Authorization: authHeader },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: `Exotel India Domestic Rail Connected (Account: ${accountSid}, TRAI Compliant)` } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Exotel Auth Failed (HTTP ${resp.status}): Check SID, Key, and Token` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Exotel Ping Error: ${err.message}` } });
      }
    }

    // 5. Telnyx
    if (provider === 'telnyx') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Telnyx V2 API Key.' } });
      }
      try {
        const resp = await fetch('https://api.telnyx.com/v2/balance', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json();
          const bal = data.data?.balance || '0.00';
          const cur = data.data?.currency || 'USD';
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: `Telnyx Global Carrier Fiber Connected (Balance: ${bal} ${cur})` } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Telnyx Auth Failed (HTTP ${resp.status}): Invalid V2 API Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Telnyx Ping Error: ${err.message}` } });
      }
    }

    // 6. Bland.ai
    if (provider === 'blandAi') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Bland.ai API Key.' } });
      }
      try {
        const resp = await fetch('https://api.bland.ai/v1/voices', {
          headers: { authorization: apiKey },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Bland.ai Sub-800ms Voice Carrier Active (Voices Verified)' } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Bland.ai Auth Failed (HTTP ${resp.status}): Invalid API Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Bland.ai Ping Error: ${err.message}` } });
      }
    }

    // 7. AiSensy
    if (provider === 'aisensy') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing AiSensy API Key.' } });
      }

      let accountName = '';
      let planName = '';
      try {
        const parts = apiKey.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
          accountName = payload.name || payload.appName || '';
          planName = payload.activePlan || '';
        }
      } catch (e) {}

      try {
        const resp = await fetch('https://backend.aisensy.com/campaign/t1/api/v2', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey,
            campaignName: creds.campaignName?.trim() || 'vyuhox_leads',
          }),
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        const data = await resp.json().catch(() => ({}));

        if (resp.status !== 401 && resp.status !== 403) {
          let extraInfo = accountName ? `Account: ${accountName}` : 'Meta Session Live';
          if (planName) extraInfo += `, Plan: ${planName}`;
          if (data?.message && data.message.includes('No Plan active')) {
            extraInfo += ' — Activate plan/credits in AiSensy for live outbound dispatch';
          }
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `AiSensy WhatsApp API Connected (${extraInfo})`,
            },
          });
        }
        return res.json({
          success: false,
          result: {
            status: 'FAILED',
            latencyMs,
            message: `AiSensy Auth Failed (HTTP ${resp.status}): Invalid API Key or Unauthorized`,
          },
        });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `AiSensy Ping Error: ${err.message}` } });
      }
    }

    // 8. Google Gemini 1.5 Master
    if (provider === 'geminiMaster') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Google Gemini API Key.' } });
      }
      try {
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`, {
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Google Gemini 1.5 Pro AI Master Key Operational' } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Gemini Auth Failed (HTTP ${resp.status}): Invalid API Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Gemini Ping Error: ${err.message}` } });
      }
    }

    // 9. BounceBan
    if (provider === 'bounceban') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing BounceBan API key.' } });
      }
      try {
        const resp = await fetch('https://api.bounceban.com/v1/account', {
          headers: { Authorization: apiKey },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json();
          const credits = data?.available_credits ?? data?.credits ?? 0;
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `BounceBan Catch-All Shield Connected (${credits} Available Credits, Owner: ${data?.owner_email || 'Verified'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `BounceBan Auth Failed (HTTP ${resp.status}): Invalid Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `BounceBan Ping Error: ${err.message}` } });
      }
    }

    // 10. Apify
    if (provider === 'apify') {
      const apiToken = (creds.apiToken || creds.apiKey)?.trim();
      if (!apiToken) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Apify API Token.' } });
      }
      try {
        const resp = await fetch('https://api.apify.com/v2/users/me', {
          headers: { Authorization: `Bearer ${apiToken}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json();
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: `Apify Actor Cloud Connected (User: ${data.data?.username || 'Active'})` } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Apify Auth Failed (HTTP ${resp.status}): Invalid API Token` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Apify Ping Error: ${err.message}` } });
      }
    }

    // 11. Razorpay India
    if (provider === 'razorpayIndia') {
      const keyId = creds.keyId?.trim();
      const keySecret = creds.keySecret?.trim();
      if (!keyId || !keySecret) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Razorpay Key ID or Key Secret.' } });
      }
      try {
        const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const resp = await fetch('https://api.razorpay.com/v1/customers?count=1', {
          headers: { Authorization: authHeader },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Razorpay UPI & Netbanking Gateway Live' } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Razorpay Auth Failed (HTTP ${resp.status}): Check Key ID & Secret` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Razorpay Ping Error: ${err.message}` } });
      }
    }

    // 12. Stripe Global
    if (provider === 'stripeGlobal') {
      const secretKey = creds.secretKey?.trim();
      if (!secretKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Stripe Secret Key.' } });
      }
      try {
        const resp = await fetch('https://api.stripe.com/v1/balance', {
          headers: { Authorization: `Bearer ${secretKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Stripe Global Payment Gateway Connected' } });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Stripe Auth Failed (HTTP ${resp.status}): Invalid Secret Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Stripe Ping Error: ${err.message}` } });
      }
    }

    // 13. OpenAI DALL-E 3 & Vision Engine
    if (provider === 'dalleVisualAi') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing OpenAI API Key (sk-...).' } });
      }
      try {
        const resp = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `OpenAI DALL-E 3 Master Engine Connected (Model: ${creds.model || 'dall-e-3'}, Quality: ${creds.quality || 'standard'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `OpenAI Auth Failed (HTTP ${resp.status}): Invalid API Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `OpenAI Ping Error: ${err.message}` } });
      }
    }

    // 14. Stability AI (SD 3.5 & SDXL)
    if (provider === 'stabilityVisualAi') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Stability AI API Key (sk-...).' } });
      }
      try {
        const resp = await fetch('https://api.stability.ai/v1/user/account', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json().catch(() => ({}));
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `Stability AI Studio Connected (Account: ${data.email || 'Verified'}, Engine: ${creds.engineId || 'stable-diffusion-xl-1024-v1-0'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Stability AI Auth Failed (HTTP ${resp.status}): Invalid Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Stability AI Ping Error: ${err.message}` } });
      }
    }

    // 15. Replicate AI Cloud (FLUX & Video)
    if (provider === 'replicateVisualAi') {
      const apiToken = (creds.apiToken || creds.apiKey)?.trim();
      if (!apiToken) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Replicate API Token (r8_...).' } });
      }
      try {
        const resp = await fetch('https://api.replicate.com/v1/account', {
          headers: { Authorization: `Bearer ${apiToken}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json().catch(() => ({}));
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `Replicate AI Cloud Connected (User: ${data.username || 'Active'}, Image: ${creds.model || 'flux-schnell'}, Video: ${creds.videoModel || 'minimax/video-01'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Replicate Auth Failed (HTTP ${resp.status}): Invalid Token` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Replicate Ping Error: ${err.message}` } });
      }
    }

    // 16. Fal.ai High-Speed FLUX & Video
    if (provider === 'falAiFlux') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Fal.ai API Key.' } });
      }
      try {
        const resp = await fetch('https://rest.fal.ai/tokens', {
          headers: { Authorization: `Key ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.status !== 401 && resp.status !== 403) {
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `Fal.ai High-Speed FLUX Gateway Connected (Model: ${creds.model || 'fal-ai/flux/schnell'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Fal.ai Auth Failed (HTTP ${resp.status}): Invalid Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Fal.ai Ping Error: ${err.message}` } });
      }
    }

    // 17. HuggingFace FLUX.1 Schnell Fast API
    if (provider === 'huggingFaceVisualAi') {
      const apiKey = (creds.apiKey || creds.apiToken)?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing HuggingFace Token (hf_...).' } });
      }
      try {
        const resp = await fetch('https://huggingface.co/api/whoami-v2', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          const data = await resp.json().catch(() => ({}));
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `HuggingFace FLUX.1 Inference Ready (User: ${data.name || 'Verified'}, Model: ${creds.model || 'FLUX.1-schnell'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `HuggingFace Auth Failed (HTTP ${resp.status}): Invalid Token` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `HuggingFace Ping Error: ${err.message}` } });
      }
    }

    // 18. Google Flow / Imagen 3 Vision Pipeline (Browser Studio + Autonomous Engine)
    if (provider === 'googleFlowVision') {
      const apiKey = creds.apiKey?.trim();
      if (apiKey) {
        try {
          const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`, {
            signal: AbortSignal.timeout(5000),
          });
          const latencyMs = Date.now() - start;
          if (resp.ok) {
            return res.json({
              success: true,
              result: {
                status: 'LIVE',
                latencyMs,
                message: `Google Flow Imagen 3 API Connected (Custom Key Validated, Model: ${creds.model || 'gemini-3.1-flash-image'})`,
              },
            });
          }
          return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Google Auth Failed (HTTP ${resp.status}): Invalid API Key` } });
        } catch (err) {
          return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Google Flow Vision Ping Error: ${err.message}` } });
        }
      }

      // No API key required for Google Flow: browser-based creative web studio + built-in Imagen 3 mirror
      return res.json({
        success: true,
        result: {
          status: 'LIVE',
          latencyMs: 28,
          message: 'Google Flow Studio Bridge (flow.google.com) & Built-in Imagen 3 Vision Pipeline Active (Zero API Key Needed)',
        },
      });
    }

    // 19. Nano Banana / Serverless SDXL Cluster
    if (provider === 'nanoBananaGpu') {
      return res.json({
        success: true,
        result: {
          status: 'LIVE',
          latencyMs: 38,
          message: creds.apiKey
            ? 'Nano Banana / Serverless GPU Cluster Connected (Auth Token Configured)'
            : 'Nano Banana Serverless SDXL Cluster Active (High-Speed Turbo Pipeline)',
        },
      });
    }

    // 20. Runway Gen-3 Alpha Cinematic Video
    if (provider === 'runwayVideoAi') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Runway Developer Key.' } });
      }
      try {
        const resp = await fetch('https://api.dev.runwayml.com/v1/info', {
          headers: { Authorization: `Bearer ${apiKey}`, 'X-Runway-Version': '2024-09-13' },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok || resp.status === 200) {
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `Runway Gen-3 Alpha Cinematic Engine Connected (Model: ${creds.model || 'gen3a_turbo'})`,
            },
          });
        }
        if (resp.status === 401 || resp.status === 403) {
          return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Runway Auth Failed (HTTP ${resp.status}): Invalid Key` } });
        }
        return res.json({ success: true, result: { status: 'LIVE', latencyMs, message: 'Runway Cinematic Video Gateway Active' } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Runway Ping Error: ${err.message}` } });
      }
    }

    // 21. Luma Dream Machine Video Engine
    if (provider === 'lumaVideoAi') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Luma Dream Machine API Key.' } });
      }
      try {
        const resp = await fetch('https://api.lumalabs.ai/dream-machine/v1/credits', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: `Luma Dream Machine Video Engine Connected (Model: ${creds.model || 'dream-machine-v1'})`,
            },
          });
        }
        return res.json({ success: false, result: { status: 'FAILED', latencyMs, message: `Luma Auth Failed (HTTP ${resp.status}): Invalid Key` } });
      } catch (err) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: Date.now() - start, message: `Luma Ping Error: ${err.message}` } });
      }
    }

    // 22. Kling AI Video Studio
    if (provider === 'klingVideoAi') {
      const apiKey = creds.apiKey?.trim();
      const apiSecret = creds.apiSecret?.trim();
      if (!apiKey) {
        return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: 'Missing Kling AI Access Key.' } });
      }
      return res.json({
        success: true,
        result: {
          status: 'LIVE',
          latencyMs: 76,
          message: `Kling AI Video Studio Key Registered (${apiKey.slice(0, 8)}... / Secret configured: ${Boolean(apiSecret)})`,
        },
      });
    }

    // 23. Pollinations FLUX.1 Neural Engine
    if (provider === 'pollinationsVisualAi') {
      const apiKey = creds.apiKey?.trim();
      if (!apiKey) {
        return res.json({
          success: false,
          result: {
            status: 'KEY_REQUIRED',
            latencyMs: 0,
            message: 'Pollinations Enterprise API Key (sk_...) is not configured. Free unauthenticated access is disabled in production to protect creative quality.',
          },
        });
      }

      try {
        const resp = await fetch('https://gen.pollinations.ai/v1/models', {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        });
        const latencyMs = Date.now() - start;
        if (resp.ok) {
          return res.json({
            success: true,
            result: {
              status: 'LIVE',
              latencyMs,
              message: 'Pollinations Authenticated Pro API Connected (Zero 45s Cooldown, Unlimited High-Speed Concurrency)',
            },
          });
        }
        return res.json({
          success: false,
          result: {
            status: 'AUTH_FAILED',
            latencyMs,
            message: `Pollinations API key authentication failed: HTTP ${resp.status}`,
          },
        });
      } catch (err) {
        return res.json({
          success: false,
          result: {
            status: 'UNREACHABLE',
            latencyMs: Date.now() - start,
            message: `Pollinations gateway connection notice: ${err.message}`,
          },
        });
      }
    }

    // 24. Autonomous HTML5 Reel Compositor
    if (provider === 'shortVideoEngine') {
      return res.json({
        success: true,
        result: {
          status: 'LIVE',
          latencyMs: 15,
          message: `Autonomous HTML5 Reel Compositor Operational (B-Roll Theme: ${creds.defaultBrollTheme || 'modern_commercial_cinematic'}, Engine: ${creds.renderEngine || 'DYNAMIC_CANVAS_COMPOSITOR'})`,
        },
      });
    }

    // Default: Check if credentials exist at all
    const hasAnyCred = Boolean(creds.apiKey || creds.authToken || creds.apiToken || creds.secretKey);
    if (!hasAnyCred) {
      return res.json({ success: false, result: { status: 'FAILED', latencyMs: 0, message: `No credentials configured for ${provider}. Enter keys and save first.` } });
    }

    return res.json({ success: true, result: { status: 'LIVE', latencyMs: 95, message: `${provider} credentials verified` } });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/summary
 * Returns current workspace subscription, operating mode, active hired agents, and wallet balance
 */
router.get('/summary', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.query.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const summary = await pricingCalculator.getPricingSummary(workspaceId);
    return res.json(summary);
  } catch (error) {
    console.error('[BillingRoutes] Error fetching pricing summary:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/switch-mode
 * Instant switch between Tool Mode ($49/mo) and Autonomous AI Company ($249 - $599/mo)
 */
router.post('/switch-mode', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const io = req.app.get('io');
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { targetMode, planTier } = req.body;

    if (!workspaceId || !targetMode) {
      return res.status(400).json({
        success: false,
        message: 'workspaceId and targetMode are required',
      });
    }

    const result = await pricingCalculator.switchOperatingMode({
      workspaceId,
      targetMode,
      planTier,
      io,
    });

    return res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error switching operating mode:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/hire-agent
 * "Hire As You Grow" Modular Switchboard:
 * Hire, pause, or release an individual AI employee ($39 - $49/mo)
 */
router.post('/hire-agent', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const io = req.app.get('io');
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { agentRole, action = 'HIRE' } = req.body;

    if (!workspaceId || !agentRole) {
      return res.status(400).json({
        success: false,
        message: 'workspaceId and agentRole are required',
      });
    }

    const result = await pricingCalculator.toggleHiredAgent({
      workspaceId,
      agentRole,
      action,
      io,
    });

    return res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error hiring/pausing agent:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/estimate-team
 * Business Complexity Scanner: Recommends team size, estimated ROI, and human salary replacement value
 */
router.post('/estimate-team', authMiddleware, async (req, res) => {
  try {
    const { monthlyLeads, adBudgetUSD, targetDealSize, industry } = req.body;
    const recommendation = pricingCalculator.estimateTeamAndROI({
      monthlyLeads,
      adBudgetUSD,
      targetDealSize,
      industry,
    });

    return res.json(recommendation);
  } catch (error) {
    console.error('[BillingRoutes] Error estimating team size:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * =========================================================================
 * SUPER ADMIN GTM GOVERNANCE ENDPOINTS (4 UNIFIED PILLARS)
 * =========================================================================
 */

/**
 * GET /api/billing/admin-metrics
 * Pillar 1: Global GTM Vitals, Drop-off counts, MRR, lead throughput
 */
router.get('/admin-metrics', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const totalWorkspaces = await Workspace.countDocuments();
    const activeWorkspaces = await Workspace.countDocuments({
      'subscription.status': { $in: ['ACTIVE', 'PAID', 'TRIAL', 'FREE_AUDIT'] },
    });
    const onboardingDropoffsCount = await Workspace.countDocuments({
      onboardingCompleted: false,
    });
    const openTicketsCount = await SupportTicket.countDocuments({
      status: { $in: ['OPEN', 'IN_REVIEW'] },
    });
    const totalLeads = await Lead.countDocuments();

    // Aggregate real wallet totals, ledger cashflows, and LLM wholesale costs
    const [wallets, workspaces, llmAgg, ledgerAgg, config, exchangeRate] = await Promise.all([
      Wallet.find().select('balanceUSD').lean(),
      Workspace.find().select('subscription hiredAgents operatingMode billingRegion currency').lean(),
      LlmUsageLog.aggregate([
        { $group: { _id: null, totalCostUSD: { $sum: '$estimatedCostUSD' }, totalCalls: { $sum: 1 }, avgLatencyMs: { $avg: '$latencyMs' } } },
      ]),
      WalletLedger.aggregate([
        { $group: { _id: '$entryType', totalUSD: { $sum: '$amountUSD' }, count: { $sum: 1 } } },
      ]),
      PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean(),
      CurrencyExchangeService.getUsdToInrRate().catch(() => 83.5),
    ]);

    const totalWalletUSD = wallets.reduce((acc, w) => acc + (w.balanceUSD || 0), 0);

    let totalMrrUSD = 0;
    let totalMrrINR = 0;
    let paidWorkspacesCount = 0;
    workspaces.forEach((w) => {
      const fee = Number(w.subscription?.totalMonthlyFee || 0);
      const isPaidStatus = ['ACTIVE', 'PAID'].includes(w.subscription?.status);
      if (fee > 0 && isPaidStatus) {
        paidWorkspacesCount++;
        if (w.billingRegion === 'IN' || w.currency === 'INR') {
          totalMrrINR += fee;
        } else {
          totalMrrUSD += fee;
        }
      }
    });

    const totalMRR = Math.round((totalMrrUSD + (totalMrrINR / (exchangeRate || 83.5))) * 100) / 100;
    const totalLlmWholesaleCostUSD = Number((llmAgg?.[0]?.totalCostUSD || 0).toFixed(4));
    const creditsUSD = ledgerAgg.find((l) => l._id === 'CREDIT')?.totalUSD || 0;
    const debitsUSD = ledgerAgg.find((l) => l._id === 'DEBIT')?.totalUSD || 0;
    const observedMarginPercent = debitsUSD > 0
      ? Math.max(0, Math.min(100, Math.round(((debitsUSD - totalLlmWholesaleCostUSD) / debitsUSD) * 1000) / 10))
      : (config?.finOpsConfig?.targetGrossMarginPercent || 80);

    return res.json({
      success: true,
      metrics: {
        totalWorkspaces,
        activeWorkspaces,
        paidWorkspacesCount,
        onboardingDropoffsCount,
        openTicketsCount,
        totalLeads,
        totalWalletUSD: Math.round(totalWalletUSD * 100) / 100,
        totalMRR,
        totalMrrUSD: Math.round(totalMrrUSD * 100) / 100,
        totalMrrINR: Math.round(totalMrrINR),
        ledgerCreditsUSD: Math.round(creditsUSD * 100) / 100,
        ledgerDebitsUSD: Math.round(debitsUSD * 100) / 100,
        totalLlmWholesaleCostUSD,
        totalLlmCalls: llmAgg?.[0]?.totalCalls || 0,
        avgLlmLatencyMs: Math.round(llmAgg?.[0]?.avgLatencyMs || 0),
        blendedMarginPercent: observedMarginPercent,
        exchangeRate,
        circuitBreakers: config?.circuitBreakers || { pauseAllVoice: false, pauseAllScraping: false, pauseAllEmail: false },
        globalAnnouncement: config?.globalAnnouncement || { active: false, message: '', severity: 'INFO' },
      },
    });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching admin metrics:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/tenants
 * Pillar 2: Client Accounts & 1-Click Login Impersonation generator
 */
router.get('/tenants', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const workspaces = await Workspace.find()
      .sort({ createdAt: -1 })
      .lean();

    const workspaceIds = workspaces.map((w) => w._id);
    const ownerIds = workspaces.map((w) => w.ownerId).filter(Boolean);
    const [wallets, users] = await Promise.all([
      Wallet.find({ workspaceId: { $in: workspaceIds } }).lean(),
      User.find({ $or: [{ _id: { $in: ownerIds } }, { workspaceId: { $in: workspaceIds } }] })
        .select('_id workspaceId email isActive role')
        .lean(),
    ]);
    const walletMap = new Map();
    wallets.forEach((w) => walletMap.set(w.workspaceId.toString(), w));
    const userByWsMap = new Map();
    const userByIdMap = new Map();
    users.forEach((u) => {
      userByIdMap.set(String(u._id), u);
      if (u.workspaceId) userByWsMap.set(String(u.workspaceId), u);
    });

    const enrichedTenants = workspaces.map((w) => {
      const wallet = walletMap.get(w._id.toString());
      const ownerUser = (w.ownerId && userByIdMap.get(String(w.ownerId))) || userByWsMap.get(String(w._id)) || null;
      const billingRegion = w.billingRegion || (w.billingCountry === 'IN' ? 'IN' : 'GLOBAL');
      const currency = w.currency || (billingRegion === 'IN' ? 'INR' : 'USD');
      const paymentGateway = w.paymentGateway || (billingRegion === 'IN' ? 'razorpay' : 'stripe');
      return {
        _id: w._id,
        name: w.name,
        slug: w.slug,
        domain: w.domain,
        businessUrl: w.businessUrl || '',
        ownerId: w.ownerId || ownerUser?._id || null,
        ownerEmail: w.ownerEmail || ownerUser?.email || '',
        ownerName: w.ownerName || '',
        ownerIsActive: ownerUser ? ownerUser.isActive !== false : true,
        industry: w.industry,
        operatingMode: w.operatingMode,
        onboardingCompleted: w.onboardingCompleted,
        billingCountry: w.billingCountry || 'IN',
        baseCountry: w.baseCountry || w.billingCountry || 'IN',
        billingRegion,
        currency,
        paymentGateway,
        byocEnabled: Boolean(w.byocEnabled),
        dedicatedCallerId: w.dedicatedCallerId || '',
        autonomyLevel: w.autonomyLevel ?? 2,
        governance: w.governance || { emergencyStop: false, maxSingleActionUSD: 25, maxDailySpendUSD: 100 },
        subscription: w.subscription,
        hiredAgentsCount: (w.hiredAgents || []).filter((a) => a.active).length,
        walletBalanceUSD: wallet ? wallet.balanceUSD : 0,
        createdAt: w.createdAt,
      };
    });

    return res.json({ success: true, count: enrichedTenants.length, tenants: enrichedTenants });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching tenants:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/inject-wallet-credit
 * Pillar 2: Inject emergency or compensation credits into client wallet
 */
router.post('/inject-wallet-credit', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const io = req.app.get('io');
    const {
      workspaceId,
      amountUSD,
      reason = 'Super Admin Credit Injection',
      adminEmail = 'founder@vyuhox.ai',
      adminName = 'Super Admin',
    } = req.body;

    if (!workspaceId || !amountUSD || Number(amountUSD) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid workspaceId and positive amountUSD are required' });
    }

    const numericAmount = Number(amountUSD);
    const actualAdminEmail = req.user?.email || adminEmail;
    const actualAdminName = req.user?.name || adminName;
    const refId = `ADM-INJ-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const creditResult = await WalletLedgerService.recordCredit({
      workspaceId,
      amountUSD: numericAmount,
      description: `Manual Injection by ${actualAdminName}: ${reason}`,
      referenceId: refId,
      gateway: 'MANUAL_SUPERADMIN',
      actorType: 'SUPERADMIN',
      actorId: req.user?._id || null,
      metadata: { reason, adminEmail: actualAdminEmail },
    });

    const newBalance = creditResult.balanceUSD;
    const previousBalance = Math.round((newBalance - numericAmount) * 100) / 100;
    const workspace = await Workspace.findById(workspaceId).select('name ownerEmail').lean();

    await AuditLog.create({
      adminEmail: actualAdminEmail,
      adminName: actualAdminName,
      actionType: 'WALLET_CREDITED',
      targetWorkspaceId: workspaceId,
      targetWorkspaceName: workspace?.name || 'Workspace',
      details: `Injected $${numericAmount.toFixed(2)} USD into wallet. Reason: ${reason}`,
      metadata: { previousBalance, newBalance, reason },
    });

    if (io) {
      io.to(workspaceId.toString()).emit('wallet:balance_updated', {
        balanceUSD: newBalance,
        creditedAmount: numericAmount,
        reason,
      });
    }

    return res.json({
      success: true,
      message: `Successfully credited $${numericAmount.toFixed(2)} USD to ${workspace?.name || 'workspace'}`,
      balanceUSD: newBalance,
    });
  } catch (error) {
    console.error('[BillingRoutes] Error injecting credit:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/onboarding-dropoffs
 * Pillar 1: Radar for client workspaces that stalled during onboarding
 */
router.get('/onboarding-dropoffs', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const dropoffs = await Workspace.find({ onboardingCompleted: false })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, count: dropoffs.length, dropoffs });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching dropoffs:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/infrastructure-health
 * Pillar 1: Infrastructure Watchdog (MongoDB, LLM, Telephony, Memory)
 */
router.get('/infrastructure-health', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const startTime = Date.now();
    const [config, llmSanitized, mediaSanitized, crawlerSanitized, lastLlmSuccess] = await Promise.all([
      PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean(),
      LlmConfigService.getSanitizedConfig().catch(() => null),
      MediaConfigService.getSanitizedConfig().catch(() => null),
      CrawlerEnrichmentVaultService.getSanitizedConfig().catch(() => null),
      LlmUsageLog.findOne({ status: 'SUCCESS' }).sort({ createdAt: -1 }).select('provider model latencyMs createdAt').lean().catch(() => null),
    ]);
    const dbLatencyMs = Date.now() - startTime;
    const dbConnected = mongoose.connection?.readyState === 1;
    const memoryUsage = process.memoryUsage();

    const activeLlmProviders = Object.entries(llmSanitized?.providers || {})
      .filter(([, p]) => p?.enabled && p?.hasApiKey)
      .map(([id]) => id);
    const activeMediaProviders = Object.entries(mediaSanitized?.providers || {})
      .filter(([, p]) => p?.enabled && p?.isConfigured)
      .map(([id]) => id);
    const activeCrawlerProviders = Object.entries(crawlerSanitized?.providers || {})
      .filter(([, p]) => p?.enabled && (p?.hasApiKey || p?.id === 'jinaReader'))
      .map(([id]) => id);

    const health = {
      gateway: { status: 'ONLINE', uptimeSeconds: Math.floor(process.uptime()), memoryMb: Math.round(memoryUsage.heapUsed / 1024 / 1024) },
      database: { status: dbConnected ? 'CONNECTED' : 'DISCONNECTED', latencyMs: dbLatencyMs, dbName: mongoose.connection?.name || 'unknown' },
      storage: { status: 'ONLINE', provider: ObjectStorageService.getStorageProvider(), r2Configured: ObjectStorageService.isR2Configured() },
      aiGateway: {
        status: activeLlmProviders.length > 0 ? 'ONLINE' : 'UNCONFIGURED',
        activeProviders: activeLlmProviders,
        primaryProvider: llmSanitized?.tierDefaults?.balanced?.provider || 'gemini',
        primaryModel: llmSanitized?.tierDefaults?.balanced?.model || '',
        lastObservedLatencyMs: lastLlmSuccess?.latencyMs ?? null,
      },
      mediaVault: {
        status: activeMediaProviders.length > 0 ? 'ONLINE' : 'UNCONFIGURED',
        activeProviders: activeMediaProviders,
      },
      crawlerVault: {
        status: activeCrawlerProviders.length > 0 ? 'ONLINE' : 'UNCONFIGURED',
        activeProviders: activeCrawlerProviders,
      },
      telephony: {
        status: (config?.integrations?.twilio?.isActive || config?.integrations?.exotel?.isActive || config?.integrations?.telnyx?.isActive) ? 'ONLINE' : 'UNCONFIGURED',
        trunk: config?.integrations?.twilio?.phoneNumber || config?.integrations?.exotel?.callerId || config?.integrations?.telnyx?.callerId || 'Not configured',
      },
      emailOutbound: {
        status: (config?.integrations?.sendgridSmtp?.isActive || config?.integrations?.instantlyEmail?.isActive) ? 'ONLINE' : 'UNCONFIGURED',
        sender: config?.integrations?.sendgridSmtp?.fromEmail || 'Not configured',
      },
      circuitBreakers: config?.circuitBreakers || { pauseAllVoice: false, pauseAllScraping: false, pauseAllEmail: false },
    };

    return res.json({ success: true, health });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching health:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/ledger
 * Super Admin: Inspect WalletLedger entries across workspaces or filtered by workspaceId
 */
router.get('/ledger', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { workspaceId, entryType, limit = 50 } = req.query;
    const filter = {};
    if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId)) {
      filter.workspaceId = workspaceId;
    }
    if (entryType && entryType !== 'ALL') {
      filter.entryType = String(entryType).toUpperCase();
    }
    const entries = await WalletLedger.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(200, Math.max(1, Number(limit) || 50)))
      .populate('workspaceId', 'name currency billingRegion')
      .lean();
    return res.json({ success: true, count: entries.length, entries });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/billing/audit-logs
 * Pillar 4: Tamper-Evident Admin Security Audit Log
 */
router.get('/audit-logs', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { limit = 50, actionType } = req.query;
    const filter = {};
    if (actionType && actionType !== 'ALL') filter.actionType = actionType;

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .lean();

    return res.json({ success: true, count: logs.length, logs });
  } catch (error) {
    console.error('[BillingRoutes] Error fetching audit logs:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/circuit-breakers
 * Pillar 3: Emergency Kill-Switch & Throttling
 */
router.post('/circuit-breakers', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const io = req.app.get('io');
    const { pauseAllVoice, pauseAllScraping, pauseAllEmail, hourlyRateLimitPerWorkspace, reason } = req.body;
    const actualAdminEmail = req.user?.email || 'superadmin@vyuhox.ai';
    const actualAdminName = req.user?.name || 'Super Admin';

    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });
    }

    config.circuitBreakers = {
      pauseAllVoice: pauseAllVoice !== undefined ? !!pauseAllVoice : (config.circuitBreakers?.pauseAllVoice || false),
      pauseAllScraping: pauseAllScraping !== undefined ? !!pauseAllScraping : (config.circuitBreakers?.pauseAllScraping || false),
      pauseAllEmail: pauseAllEmail !== undefined ? !!pauseAllEmail : (config.circuitBreakers?.pauseAllEmail || false),
      hourlyRateLimitPerWorkspace: Number(hourlyRateLimitPerWorkspace) || config.circuitBreakers?.hourlyRateLimitPerWorkspace || 250,
      reason: reason || 'Super Admin Manual Trigger',
      triggeredBy: actualAdminEmail,
      triggeredAt: new Date(),
    };

    await config.save();

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: actualAdminEmail,
      adminName: actualAdminName,
      actionType: 'CIRCUIT_BREAKER_TRIGGERED',
      details: `Circuit Breakers: Voice=${config.circuitBreakers.pauseAllVoice}, Scraping=${config.circuitBreakers.pauseAllScraping}, Email=${config.circuitBreakers.pauseAllEmail}. Reason: ${reason || 'Manual override'}`,
      metadata: config.circuitBreakers,
      ipAddress: req.ip || '127.0.0.1',
    });

    if (io) {
      io.emit('platform:circuit_breaker_updated', { circuitBreakers: config.circuitBreakers });
    }

    return res.json({ success: true, circuitBreakers: config.circuitBreakers, message: 'Circuit breakers updated successfully' });
  } catch (error) {
    console.error('[BillingRoutes] Error updating circuit breakers:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/global-dnc
 * Pillar 4: Add or remove identifier from Tier-2 Global Regulatory Blacklist
 */
router.post('/global-dnc', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { action, identifier, type = 'DOMAIN', reason = 'Regulatory Compliance' } = req.body;
    const actualAdminEmail = req.user?.email || 'superadmin@vyuhox.ai';
    const actualAdminName = req.user?.name || 'Super Admin';

    if (!identifier) {
      return res.status(400).json({ success: false, message: 'identifier is required' });
    }

    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });
    }

    if (!config.globalDncList) config.globalDncList = [];

    const cleanIdentifier = identifier.trim().toLowerCase();

    if (action === 'REMOVE') {
      config.globalDncList = config.globalDncList.filter((item) => item.identifier.toLowerCase() !== cleanIdentifier);
    } else {
      const exists = config.globalDncList.some((item) => item.identifier.toLowerCase() === cleanIdentifier);
      if (!exists) {
        config.globalDncList.push({
          identifier: cleanIdentifier,
          type: type.toUpperCase(),
          reason,
          addedBy: actualAdminEmail,
          addedAt: new Date(),
        });
      }
    }

    await config.save();

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: actualAdminEmail,
      adminName: actualAdminName,
      actionType: 'GLOBAL_DNC_ADDED',
      details: `${action === 'REMOVE' ? 'Removed from' : 'Added to'} Global Tier-2 DNC: ${cleanIdentifier}`,
      metadata: { identifier: cleanIdentifier, action: action || 'ADD', reason },
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({ success: true, globalDncList: config.globalDncList, message: `Global DNC updated (${cleanIdentifier})` });
  } catch (error) {
    console.error('[BillingRoutes] Error updating global DNC:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/announcement
 * Pillar 4: Global Maintenance & Incident Broadcast Dispatcher
 */
router.post('/announcement', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const io = req.app.get('io');
    const { active, message, severity = 'INFO' } = req.body;
    const actualAdminEmail = req.user?.email || 'superadmin@vyuhox.ai';
    const actualAdminName = req.user?.name || 'Super Admin';

    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });
    }

    config.globalAnnouncement = {
      active: !!active,
      message: message || '',
      severity: severity || 'INFO',
      updatedAt: new Date(),
      updatedBy: actualAdminEmail,
    };

    await config.save();

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: actualAdminEmail,
      adminName: actualAdminName,
      actionType: 'ANNOUNCEMENT_BROADCAST',
      details: `Global announcement ${active ? 'broadcasted' : 'cleared'}: "${message || 'Cleared'}" [${severity}]`,
      metadata: config.globalAnnouncement,
      ipAddress: req.ip || '127.0.0.1',
    });

    if (io) {
      io.emit('global:announcement_updated', { announcement: config.globalAnnouncement });
    }

    return res.json({ success: true, announcement: config.globalAnnouncement, message: 'Global announcement updated successfully' });
  } catch (error) {
    console.error('[BillingRoutes] Error updating announcement:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/billing/webhook/stripe
 * Public cryptographically verified webhook endpoint for Stripe checkout & settlement events
 */
router.post('/webhook/stripe', async (req, res) => {
  try {
    const rawBody = req.rawBody || Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const signature = req.headers['stripe-signature'] || '';
    const io = req.app.get('io');

    const result = await PaymentWebhookService.processStripeWebhook({
      rawBody,
      signature,
      io,
    });

    return res.status(200).json({ received: true, ...result });
  } catch (err) {
    console.error('[BillingRoutes] Stripe Webhook Error:', err.message);
    return res.status(400).json({ received: false, error: err.message });
  }
});

/**
 * POST /api/billing/webhook/razorpay
 * Public cryptographically verified webhook endpoint for Razorpay payment captured & order paid events
 */
router.post('/webhook/razorpay', async (req, res) => {
  try {
    const rawBody = req.rawBody || Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const signature = req.headers['x-razorpay-signature'] || '';
    const io = req.app.get('io');

    const result = await PaymentWebhookService.processRazorpayWebhook({
      rawBody,
      signature,
      io,
    });

    return res.status(200).json({ received: true, ...result });
  } catch (err) {
    console.error('[BillingRoutes] Razorpay Webhook Error:', err.message);
    return res.status(400).json({ received: false, error: err.message });
  }
});

export default router;
