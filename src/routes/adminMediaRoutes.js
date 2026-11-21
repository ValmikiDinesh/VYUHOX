import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { MediaConfigService } from '../services/ai/MediaConfigService.js';
import { CrawlerEnrichmentVaultService } from '../services/ai/CrawlerEnrichmentVaultService.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { Workspace } from '../models/Workspace.js';

const router = express.Router();

// Role-based access guard: Superadmin required
const requireSuperAdmin = (req, res, next) => {
  if (req.user?.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN_SUPERADMIN_REQUIRED',
      error: 'Access denied: Super Admin authorization is required.',
      message: 'Access denied: Super Admin authorization is required.',
    });
  }
  next();
};

/**
 * GET /api/admin/media-config
 * Returns sanitized Super Admin Media AI configuration (zero plaintext keys)
 */
router.get('/media-config', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const config = await MediaConfigService.getSanitizedConfig();
    return res.json({
      success: true,
      config,
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] GET media-config error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/admin/media-config
 * Updates media providers, encrypted API keys, models, and task routing cascades
 */
router.put('/media-config', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const updated = await MediaConfigService.updateConfig(req.body, req.user?.email || 'SUPER_ADMIN');
    return res.json({
      success: true,
      config: updated,
      message: 'Media AI control plane configuration updated successfully.',
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] PUT media-config error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/admin/media-config/test-provider
 * Tests/pings a configured media provider
 */
router.post('/media-config/test-provider', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { provider, model } = req.body;
    if (!provider) {
      return res.status(400).json({ success: false, message: 'Provider is required' });
    }
    const result = await MediaConfigService.testProvider(provider, model);
    return res.json({
      success: result.ok,
      ...result,
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] test-provider error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/admin/crawler-vault
 * Super Admin: Get sanitized Crawler & Lead Enrichment Vault configuration (zero plaintext keys)
 */
router.get('/crawler-vault', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const config = await CrawlerEnrichmentVaultService.getSanitizedConfig();
    return res.json({
      success: true,
      vault: config,
      config,
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] GET crawler-vault error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/admin/crawler-vault
 * Super Admin: Update crawler & enrichment provider credentials (AES-256-GCM encrypted)
 */
router.put('/crawler-vault', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const updated = await CrawlerEnrichmentVaultService.updateConfig(req.body, req.user?.email || 'SUPER_ADMIN');
    return res.json({
      success: true,
      vault: updated,
      config: updated,
      message: 'Crawler & Lead Enrichment Vault updated successfully.',
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] PUT crawler-vault error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/admin/crawler-vault/test-provider
 * Super Admin: Test ping crawler or enrichment provider
 */
router.post('/crawler-vault/test-provider', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { provider } = req.body;
    if (!provider) {
      return res.status(400).json({ success: false, message: 'Provider is required' });
    }
    const result = await CrawlerEnrichmentVaultService.testProvider(provider);
    return res.json({
      success: result.ok,
      ...result,
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] test crawler provider error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/admin/regional-pricing
 * Super Admin: Get independent regional price books (IN and GLOBAL)
 */
router.get('/regional-pricing', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
    }
    return res.json({
      success: true,
      regionalPricing: config.regionalPricing,
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] GET regional-pricing error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/admin/regional-pricing
 * Super Admin: Update independent regional price books (IN and GLOBAL)
 */
router.put('/regional-pricing', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { regionalPricing } = req.body;
    if (!regionalPricing || typeof regionalPricing !== 'object') {
      return res.status(400).json({ success: false, message: 'regionalPricing payload is required' });
    }

    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });
    }

    if (regionalPricing.IN) {
      config.regionalPricing = config.regionalPricing || {};
      config.regionalPricing.IN = {
        ...(config.regionalPricing.IN?.toObject?.() || config.regionalPricing.IN || {}),
        ...regionalPricing.IN,
      };
    }
    if (regionalPricing.GLOBAL) {
      config.regionalPricing = config.regionalPricing || {};
      config.regionalPricing.GLOBAL = {
        ...(config.regionalPricing.GLOBAL?.toObject?.() || config.regionalPricing.GLOBAL || {}),
        ...regionalPricing.GLOBAL,
      };
    }

    config.markModified('regionalPricing');
    await config.save();

    return res.json({
      success: true,
      regionalPricing: config.regionalPricing,
      message: 'Dual regional price books updated successfully.',
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] PUT regional-pricing error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/admin/workspaces/:id/billing-region
 * Super Admin: Override tenant billing region and currency
 */
router.put('/workspaces/:id/billing-region', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { billingCountry, billingRegion, currency, paymentGateway } = req.body;
    const targetCountry = (billingCountry || (billingRegion === 'IN' ? 'IN' : 'US')).toUpperCase();
    const targetRegion = billingRegion || (targetCountry === 'IN' ? 'IN' : 'GLOBAL');
    const targetCurrency = currency || (targetRegion === 'IN' ? 'INR' : 'USD');
    const targetGateway = paymentGateway || (targetRegion === 'IN' ? 'razorpay' : 'stripe');

    const workspace = await Workspace.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          billingCountry: targetCountry,
          billingRegion: targetRegion,
          currency: targetCurrency,
          paymentGateway: targetGateway,
          baseCountry: targetCountry,
        },
      },
      { new: true }
    );

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    return res.json({
      success: true,
      workspace,
      message: 'Workspace billing region overridden by Super Admin.',
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] override billing-region error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
export { router as adminMediaRoutes };
