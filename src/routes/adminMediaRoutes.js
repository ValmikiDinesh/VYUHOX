import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { MediaConfigService } from '../services/ai/MediaConfigService.js';
import { CrawlerEnrichmentVaultService } from '../services/ai/CrawlerEnrichmentVaultService.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { Workspace } from '../models/Workspace.js';
import { AuditLog } from '../models/AuditLog.js';
import { PublicInquiry } from '../models/PublicInquiry.js';
import { DncRecord } from '../models/DncRecord.js';
import { ConsentLedger } from '../models/ConsentLedger.js';
import { ObjectStorageService } from '../services/storage/ObjectStorageService.js';
import fs from 'fs';
import path from 'path';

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

const validatePriceBook = (book, regionLabel) => {
  if (!book || typeof book !== 'object') return;
  if (book.gstRatePercent !== undefined) {
    const g = Number(book.gstRatePercent);
    if (!Number.isFinite(g) || g < 0 || g > 50) {
      throw new Error(`${regionLabel} gstRatePercent must be between 0 and 50.`);
    }
  }
  if (book.taxRatePercent !== undefined) {
    const t = Number(book.taxRatePercent);
    if (!Number.isFinite(t) || t < 0 || t > 50) {
      throw new Error(`${regionLabel} taxRatePercent must be between 0 and 50.`);
    }
  }
  if (Array.isArray(book.plans)) {
    for (const p of book.plans) {
      const pm = Number(p?.priceMonthly ?? 0);
      const pa = Number(p?.priceAnnualMonthly ?? 0);
      if (!Number.isFinite(pm) || pm < 0 || !Number.isFinite(pa) || pa < 0) {
        throw new Error(`${regionLabel} plan prices must be valid non-negative numbers.`);
      }
    }
  }
  if (Array.isArray(book.topUpPacks)) {
    for (const pack of book.topUpPacks) {
      const n = Number(pack);
      if (!Number.isFinite(n) || n <= 0) {
        throw new Error(`${regionLabel} topUpPacks entries must be positive numbers.`);
      }
    }
  }
  if (book.carrierRates && typeof book.carrierRates === 'object') {
    for (const [k, v] of Object.entries(book.carrierRates)) {
      const num = Number(v);
      if (!Number.isFinite(num) || num < 0) {
        throw new Error(`${regionLabel} carrierRates.${k} must be a non-negative number.`);
      }
    }
  }
};

const mergeRegionalBookPayload = (existingBook, incomingBook) => {
  const base = existingBook?.toObject?.() || existingBook || {};
  const result = {};
  if (incomingBook?.IN) {
    const mergedIn = {
      ...(base.IN?.toObject?.() || base.IN || {}),
      ...incomingBook.IN,
      currency: 'INR',
      symbol: '₹',
      paymentGateway: 'razorpay',
    };
    if (incomingBook.IN.isGstInclusive !== undefined) {
      mergedIn.isGstInclusive = Boolean(incomingBook.IN.isGstInclusive);
      mergedIn.gstExclusive = !mergedIn.isGstInclusive;
    } else if (incomingBook.IN.gstExclusive !== undefined) {
      mergedIn.gstExclusive = Boolean(incomingBook.IN.gstExclusive);
      mergedIn.isGstInclusive = !mergedIn.gstExclusive;
    }
    result.IN = mergedIn;
  } else if (base.IN) {
    result.IN = base.IN;
  }

  if (incomingBook?.GLOBAL) {
    result.GLOBAL = {
      ...(base.GLOBAL?.toObject?.() || base.GLOBAL || {}),
      ...incomingBook.GLOBAL,
      currency: 'USD',
      symbol: '$',
      paymentGateway: 'stripe',
    };
  } else if (base.GLOBAL) {
    result.GLOBAL = base.GLOBAL;
  }
  return result;
};

/**
 * GET /api/admin/regional-pricing
 * Super Admin: Get independent regional price books (IN and GLOBAL) + draft status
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
      draftRegionalPricing: config.draftRegionalPricing || null,
      draftPricingMeta: config.draftPricingMeta || null,
    });
  } catch (error) {
    console.error('[AdminMediaRoutes] GET regional-pricing error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/admin/regional-pricing
 * Super Admin: Directly update live regional price books
 */
router.put('/regional-pricing', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { regionalPricing } = req.body;
    if (!regionalPricing || typeof regionalPricing !== 'object') {
      return res.status(400).json({ success: false, message: 'regionalPricing payload is required' });
    }

    try {
      validatePriceBook(regionalPricing.IN, 'IN');
      validatePriceBook(regionalPricing.GLOBAL, 'GLOBAL');
    } catch (valErr) {
      return res.status(400).json({ success: false, message: valErr.message });
    }

    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) {
      config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });
    }

    config.regionalPricing = mergeRegionalBookPayload(config.regionalPricing, regionalPricing);
    config.markModified('regionalPricing');
    await config.save();

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: req.user?.email || 'superadmin@vyuhox.ai',
      adminName: req.user?.name || 'Super Admin',
      actionType: 'REGIONAL_PRICING_UPDATED',
      details: `Updated Dual Regional Price Books (${[regionalPricing.IN && 'IN/INR', regionalPricing.GLOBAL && 'GLOBAL/USD'].filter(Boolean).join(', ')})`,
      metadata: {
        inGstRate: config.regionalPricing?.IN?.gstRatePercent,
        inGstExclusive: config.regionalPricing?.IN?.gstExclusive,
        globalTaxRate: config.regionalPricing?.GLOBAL?.taxRatePercent,
      },
      ipAddress: req.ip || '127.0.0.1',
    }).catch(() => {});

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
 * PUT /api/admin/regional-pricing/draft
 * Super Admin: Save unpublished pricing draft without mutating live public pricing
 */
router.put('/regional-pricing/draft', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { regionalPricing } = req.body;
    if (!regionalPricing || typeof regionalPricing !== 'object') {
      return res.status(400).json({ success: false, message: 'regionalPricing draft payload is required' });
    }
    try {
      validatePriceBook(regionalPricing.IN, 'IN');
      validatePriceBook(regionalPricing.GLOBAL, 'GLOBAL');
    } catch (valErr) {
      return res.status(400).json({ success: false, message: valErr.message });
    }

    let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config) config = new PlatformConfig({ configKey: 'GLOBAL_CONFIG' });

    const draftSource = config.draftRegionalPricing || config.regionalPricing;
    config.draftRegionalPricing = mergeRegionalBookPayload(draftSource, regionalPricing);
    config.draftPricingMeta = {
      updatedAt: new Date(),
      updatedBy: req.user?.email || 'SUPER_ADMIN',
    };
    config.markModified('draftRegionalPricing');
    await config.save();

    return res.json({
      success: true,
      draftRegionalPricing: config.draftRegionalPricing,
      draftPricingMeta: config.draftPricingMeta,
      message: 'Pricing draft saved cleanly. Live public pricing remains unchanged until published.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/admin/regional-pricing/publish
 * Super Admin: Promote staged draftRegionalPricing to live regionalPricing
 */
router.post('/regional-pricing/publish', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!config || !config.draftRegionalPricing) {
      return res.status(400).json({ success: false, message: 'No unpublished regional pricing draft found.' });
    }
    validatePriceBook(config.draftRegionalPricing.IN, 'IN');
    validatePriceBook(config.draftRegionalPricing.GLOBAL, 'GLOBAL');

    config.regionalPricing = mergeRegionalBookPayload(config.regionalPricing, config.draftRegionalPricing);
    config.draftRegionalPricing = null;
    config.draftPricingMeta = { updatedAt: null, updatedBy: '' };
    config.markModified('regionalPricing');
    await config.save();

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: req.user?.email || 'superadmin@vyuhox.ai',
      adminName: req.user?.name || 'Super Admin',
      actionType: 'REGIONAL_PRICING_UPDATED',
      details: 'Published staged regional pricing draft to live price books.',
      ipAddress: req.ip || '127.0.0.1',
    }).catch(() => {});

    return res.json({
      success: true,
      regionalPricing: config.regionalPricing,
      message: 'Draft regional price book published to live checkout & pricing API.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/admin/regional-pricing/draft
 */
router.delete('/regional-pricing/draft', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    await PlatformConfig.updateOne(
      { configKey: 'GLOBAL_CONFIG' },
      { $set: { draftRegionalPricing: null, draftPricingMeta: { updatedAt: null, updatedBy: '' } } }
    );
    return res.json({ success: true, message: 'Draft regional pricing discarded.' });
  } catch (error) {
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

    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: req.user?.email || 'superadmin@vyuhox.ai',
      adminName: req.user?.name || 'Super Admin',
      actionType: 'BILLING_REGION_OVERRIDE',
      targetWorkspaceId: workspace._id,
      targetWorkspaceName: workspace.name,
      details: `Super Admin overrode billing region to ${targetRegion} (${targetCountry}, ${targetCurrency}, ${targetGateway})`,
      metadata: { targetCountry, targetRegion, targetCurrency, targetGateway },
      ipAddress: req.ip || '127.0.0.1',
    }).catch(() => {});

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

/**
 * GET /api/admin/storage-health
 * Super Admin: Live Object Storage diagnostics (Cloudflare R2 vs Local Disk)
 */
router.get('/storage-health', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const provider = ObjectStorageService.getStorageProvider();
    const r2Configured = ObjectStorageService.isR2Configured();
    const localRoot = path.resolve(process.cwd(), 'storage', 'uploads');
    const localExists = fs.existsSync(localRoot);
    let localWritable = false;
    if (localExists) {
      try {
        fs.accessSync(localRoot, fs.constants.W_OK);
        localWritable = true;
      } catch {
        localWritable = false;
      }
    }

    return res.json({
      success: true,
      storage: {
        activeProvider: provider,
        r2Configured,
        r2AccountIdConfigured: Boolean(process.env.R2_ACCOUNT_ID),
        r2BucketConfigured: Boolean(process.env.R2_BUCKET_NAME || process.env.R2_PRIVATE_BUCKET),
        r2PublicUrlConfigured: Boolean(process.env.R2_PUBLIC_URL),
        localRootExists: localExists,
        localWritable,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/admin/inquiries
 * Super Admin: List public contact/demo/newsletter inquiries
 */
router.get('/inquiries', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { status, type, limit = 100 } = req.query;
    const filter = {};
    if (status && status !== 'ALL') filter.status = String(status).toUpperCase();
    if (type && type !== 'ALL') filter.inquiryType = String(type).toUpperCase();

    const inquiries = await PublicInquiry.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 100, 250))
      .lean();

    return res.json({ success: true, count: inquiries.length, inquiries });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PATCH /api/admin/inquiries/:id
 * Super Admin: Triage or update public inquiry status & notes
 */
router.patch('/inquiries/:id', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { status, adminNotes } = req.body;
    const update = {};
    if (status && ['NEW', 'REVIEWED', 'CONVERTED', 'UNSUBSCRIBED'].includes(String(status).toUpperCase())) {
      update.status = String(status).toUpperCase();
    }
    if (adminNotes !== undefined) update.adminNotes = String(adminNotes).slice(0, 2000);

    const updated = await PublicInquiry.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Inquiry not found' });

    return res.json({ success: true, inquiry: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/admin/compliance-overview
 * Super Admin: Platform-wide DNC, DPDP 2023 ConsentLedger & Mobile Store readiness overview
 */
router.get('/compliance-overview', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const [dncTotal, consentTotal, grantedCount, revokedCount, blockedCount, recentConsentEvents] = await Promise.all([
      DncRecord.countDocuments({ active: true }),
      ConsentLedger.countDocuments(),
      ConsentLedger.countDocuments({ status: 'GRANTED' }),
      ConsentLedger.countDocuments({ status: 'REVOKED' }),
      ConsentLedger.countDocuments({ status: 'BLOCKED' }),
      ConsentLedger.find().sort({ recordedAt: -1 }).limit(25).lean(),
    ]);

    return res.json({
      success: true,
      overview: {
        activeDncEntries: dncTotal,
        consentLedgerTotal: consentTotal,
        grantedCount,
        revokedCount,
        blockedCount,
        mobileDistribution: {
          pwaWebShell: 'READY',
          playStoreSigning: process.env.ANDROID_KEYSTORE_SHA256 ? 'CONFIGURED' : 'SETUP_REQUIRED',
          appStoreConnect: process.env.APPLE_TEAM_ID ? 'CONFIGURED' : 'SETUP_REQUIRED',
        },
        recentConsentEvents,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
export { router as adminMediaRoutes };
