import express from 'express';
import { secondaryDomainWarmupService } from '../services/compliance/SecondaryDomainWarmupService.js';
import { a2p10DLCComplianceService } from '../services/compliance/A2P10DLCComplianceService.js';
import { dncComplianceService } from '../services/compliance/DNCComplianceService.js';
import { GLOBAL_COUNTRIES, getCountryByIso } from '../config/GlobalCountryCompliance.js';
import { DomainWarmup } from '../models/DomainWarmup.js';
import { DncRecord } from '../models/DncRecord.js';
import { ConsentLedger } from '../models/ConsentLedger.js';
import { Lead } from '../models/Lead.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

/* ==========================================================================
   1. DELIVERABILITY & SECONDARY DOMAIN WARMUP
   ========================================================================== */

/**
 * GET /api/compliance/warmup/domains
 */
router.get('/warmup/domains', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId is required' });

    const result = await secondaryDomainWarmupService.getWarmupDomains(workspaceId);
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error fetching warmup domains:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/warmup/domains
 */
router.post('/warmup/domains', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { domain, senderEmail, provider, dailyTargetLimit } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId || !domain) {
      return res.status(400).json({ success: false, message: 'workspaceId and domain are required' });
    }

    const newDomain = await secondaryDomainWarmupService.addDomain({
      workspaceId,
      domain,
      senderEmail,
      provider,
      dailyTargetLimit,
    });

    return res.status(201).json({ success: true, domain: newDomain });
  } catch (error) {
    console.error('[ComplianceRoutes] Error adding domain:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/warmup/audit/:id
 * Instant DNS re-check
 */
router.post('/warmup/audit/:id', authMiddleware, async (req, res) => {
  try {
    const domainDoc = await DomainWarmup.findById(req.params.id);
    if (!domainDoc) {
      return res.status(404).json({ success: false, message: 'Domain not found' });
    }
    if (req.user.role !== 'superadmin' && domainDoc.workspaceId.toString() !== req.workspaceId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
      });
    }

    const result = await secondaryDomainWarmupService.auditDomain(req.params.id);
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error auditing domain:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/warmup/simulate-step/:id
 */
router.post('/warmup/simulate-step/:id', authMiddleware, async (req, res) => {
  try {
    const domainDoc = await DomainWarmup.findById(req.params.id);
    if (!domainDoc) {
      return res.status(404).json({ success: false, message: 'Domain not found' });
    }
    if (req.user.role !== 'superadmin' && domainDoc.workspaceId.toString() !== req.workspaceId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
      });
    }

    const result = await secondaryDomainWarmupService.progressWarmupRamp(req.params.id);
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error progressing warmup:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/compliance/warmup/domains/:id
 */
router.delete('/warmup/domains/:id', authMiddleware, async (req, res) => {
  try {
    const domainDoc = await DomainWarmup.findById(req.params.id);
    if (!domainDoc) {
      return res.status(404).json({ success: false, message: 'Domain not found' });
    }
    if (req.user.role !== 'superadmin' && domainDoc.workspaceId.toString() !== req.workspaceId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
      });
    }

    const result = await secondaryDomainWarmupService.removeDomain(req.params.id);
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error removing domain:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/* ==========================================================================
   2. US A2P 10DLC COMPLIANCE & TWILIO TRUST HUB
   ========================================================================== */

/**
 * GET /api/compliance/a2p
 */
router.get('/a2p', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId is required' });

    const result = await a2p10DLCComplianceService.getRegistration(workspaceId);
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error fetching A2P registration:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/a2p/submit
 */
router.post('/a2p/submit', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { registrationData } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId || !registrationData) {
      return res.status(400).json({ success: false, message: 'workspaceId and registrationData are required' });
    }

    const result = await a2p10DLCComplianceService.submitRegistration({
      workspaceId,
      registrationData,
    });

    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error submitting A2P registration:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/* ==========================================================================
   3. UNIVERSAL DO-NOT-CALL (DNC) & UNSUBSCRIBE REGISTRY
   ========================================================================== */

/**
 * GET /api/compliance/dnc
 */
router.get('/dnc', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { search, page, limit } = req.query;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId is required' });

    const result = await dncComplianceService.getDncList({
      workspaceId,
      search,
      page,
      limit,
    });

    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error fetching DNC list:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/dnc/add
 * Manually register DNC opt-out
 */
router.post('/dnc/add', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const io = req.app.get('io');
    const { phone, email, reason, channel, leadName } = req.body;
    const workspaceId = req.workspaceId;

    if (!workspaceId || (!phone && !email)) {
      return res.status(400).json({ success: false, message: 'workspaceId and phone or email are required' });
    }

    const result = await dncComplianceService.registerOptOut({
      workspaceId,
      phone,
      email,
      reason: reason || 'Manual blacklist entry by compliance administrator',
      channel: channel || 'MANUAL',
      leadName: leadName || '',
      io,
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error adding to DNC:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/dnc/check
 * Instant pre-flight gate check
 */
router.post('/dnc/check', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { phone, email } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId is required' });

    const result = await dncComplianceService.isBlacklisted({ workspaceId, phone, email });
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error('[ComplianceRoutes] Error checking DNC status:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/dnc/scrub
 * Batch scrub list of prospective leads
 */
router.post('/dnc/scrub', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { contacts } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId || !Array.isArray(contacts)) {
      return res.status(400).json({ success: false, message: 'workspaceId and array of contacts are required' });
    }

    const result = await dncComplianceService.scrubBatch({ workspaceId, contacts });
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error scrubbing contacts:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/compliance/dnc/:id
 * Remove / unblock contact
 */
router.delete('/dnc/:id', authMiddleware, async (req, res) => {
  try {
    const dncDoc = await DncRecord.findById(req.params.id);
    if (!dncDoc) {
      return res.status(404).json({ success: false, message: 'DNC record not found' });
    }
    if (req.user.role !== 'superadmin' && dncDoc.workspaceId.toString() !== req.workspaceId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
      });
    }

    const io = req.app.get('io');
    const result = await dncComplianceService.removeDncEntry(req.params.id, io, dncDoc.workspaceId);
    return res.json(result);
  } catch (error) {
    console.error('[ComplianceRoutes] Error removing from DNC:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/compliance/countries
 * Returns complete 195-country directory with calling codes, flags, and regulatory compliance rules
 */
router.get('/countries', (req, res) => {
  return res.json({
    success: true,
    count: GLOBAL_COUNTRIES.length,
    countries: GLOBAL_COUNTRIES,
  });
});

/**
 * GET /api/compliance/country/:iso
 */
router.get('/country/:iso', (req, res) => {
  const country = getCountryByIso(req.params.iso);
  return res.json({ success: true, country });
});

/* ==========================================================================
   4. DPDP 2023 / TRAI DLT CONSENT PROVENANCE LEDGER & SENSITIVE GUARD
   ========================================================================== */

/**
 * GET /api/compliance/consent-ledger
 * Retrieve workspace consent & suppression provenance entries
 */
router.get('/consent-ledger', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { category, status, limit = 100 } = req.query;
    const query = { workspaceId };
    if (category) query.category = String(category).toUpperCase();
    if (status) query.status = String(status).toUpperCase();

    const entries = await ConsentLedger.find(query)
      .sort({ recordedAt: -1 })
      .limit(Math.min(Number(limit) || 100, 250))
      .lean();

    return res.json({ success: true, count: entries.length, entries });
  } catch (error) {
    console.error('[ComplianceRoutes] Consent ledger error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/compliance/consent
 * Record explicit DPDP 2023 / TRAI DLT opt-in grant or revocation
 */
router.post('/consent', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const {
      leadId = null,
      contactPhone = '',
      contactEmail = '',
      channel = 'ALL',
      category = 'MARKETING',
      status = 'GRANTED',
      source = 'API',
      dltTemplateId = '',
      note = '',
    } = req.body;

    let leadDoc = null;
    if (leadId) {
      leadDoc = await Lead.findOne({ _id: leadId, workspaceId });
      if (!leadDoc) {
        return res.status(404).json({ success: false, message: 'Lead not found in workspace.' });
      }
    }

    const entry = await dncComplianceService.recordConsentEvent({
      workspaceId,
      leadId: leadDoc?._id || null,
      contactPhone: contactPhone || leadDoc?.phone || '',
      contactEmail: contactEmail || leadDoc?.email || '',
      channel,
      category,
      status,
      source,
      evidence: {
        ip: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
        dltTemplateId,
        note,
      },
      recordedBy: req.user?.email || 'OPERATOR',
    });

    return res.status(201).json({ success: true, entry });
  } catch (error) {
    console.error('[ComplianceRoutes] Record consent error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
