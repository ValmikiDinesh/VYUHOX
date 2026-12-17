import express from 'express';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { RevenuePlaybookConfig } from '../models/RevenuePlaybookConfig.js';
import { PlaybookExecutionLog } from '../models/PlaybookExecutionLog.js';
import { Quote } from '../models/Quote.js';
import { Lead } from '../models/Lead.js';
import { VerifiedReview } from '../models/VerifiedReview.js';
import { AutonomousPlaybookEngine } from '../services/playbooks/AutonomousPlaybookEngine.js';
import { QuotePaymentBridgeService } from '../services/playbooks/QuotePaymentBridgeService.js';
import { InboundVoiceReceptionistService } from '../services/playbooks/InboundVoiceReceptionistService.js';

const router = express.Router();

/**
 * All routes under /api/playbooks require authentication and active workspace access
 */
router.use(authMiddleware);
router.use(verifyWorkspaceAccess('workspaceId'));

// =========================================================================
// Configuration Endpoints
// =========================================================================

// GET /api/playbooks/config
router.get('/config', async (req, res) => {
  try {
    const config = await AutonomousPlaybookEngine.getOrCreateConfig(req.workspaceId);
    return res.json({ success: true, config });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/playbooks/config
router.put('/config', async (req, res) => {
  try {
    const allowedUpdates = [
      'killSwitchActive',
      'dailyMessageCap',
      'autonomyDefault',
      'speedToLead',
      'missedCallTextBack',
      'quoteFollowUp',
      'customerReEngagement',
      'reviewAutomation',
      'inboundVoiceReceptionist',
    ];

    const updateData = {};
    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        updateData[key] = req.body[key];
      }
    }

    const config = await RevenuePlaybookConfig.findOneAndUpdate(
      { workspaceId: req.workspaceId },
      { $set: updateData },
      { new: true, upsert: true }
    );

    return res.json({ success: true, config });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// =========================================================================
// Execution Logs & Approvals
// =========================================================================

// GET /api/playbooks/logs
router.get('/logs', async (req, res) => {
  try {
    const { playbookKey, status, limit = 50, skip = 0 } = req.query;
    const query = { workspaceId: req.workspaceId };

    if (playbookKey) query.playbookKey = playbookKey;
    if (status) query.status = status;

    const [logs, total] = await Promise.all([
      PlaybookExecutionLog.find(query)
        .sort({ createdAt: -1 })
        .skip(Number(skip))
        .limit(Number(limit))
        .populate('leadId', 'name company phone email')
        .populate('quoteId', 'quoteNumber title totalAmount currency')
        .lean(),
      PlaybookExecutionLog.countDocuments(query),
    ]);

    return res.json({ success: true, logs, total });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/logs/:logId/approve
router.post('/logs/:logId/approve', async (req, res) => {
  try {
    const log = await AutonomousPlaybookEngine.approveAndDispatchLog(
      req.workspaceId,
      req.params.logId,
      req.user._id
    );
    return res.json({ success: true, log });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
});

// =========================================================================
// Playbook Triggers & Sweeps
// =========================================================================

// POST /api/playbooks/trigger/speed-to-lead
router.post('/trigger/speed-to-lead', async (req, res) => {
  try {
    const { leadId } = req.body;
    if (!leadId) {
      return res.status(400).json({ success: false, message: 'leadId is required' });
    }

    const result = await AutonomousPlaybookEngine.triggerSpeedToLead(req.workspaceId, leadId);
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/trigger/missed-call
router.post('/trigger/missed-call', async (req, res) => {
  try {
    const { callerPhone, callerName, externalCallId, leadId } = req.body;
    if (!callerPhone && !externalCallId) {
      return res.status(400).json({ success: false, message: 'callerPhone or externalCallId is required' });
    }

    const result = await AutonomousPlaybookEngine.handleMissedCallTextBack(req.workspaceId, {
      callerPhone,
      callerName,
      externalCallId,
      leadId,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/run-due-sweeps
router.post('/run-due-sweeps', async (req, res) => {
  try {
    const [quoteSweeps, reEngagementSweeps] = await Promise.all([
      AutonomousPlaybookEngine.processDueQuoteFollowUps(req.workspaceId),
      AutonomousPlaybookEngine.processCustomerReEngagement(req.workspaceId),
    ]);

    return res.json({
      success: true,
      quoteSweeps,
      reEngagementSweeps,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// =========================================================================
// Regional Quotes & Payment-Link Bridge
// =========================================================================

// GET /api/playbooks/quotes
router.get('/quotes', async (req, res) => {
  try {
    const { status, limit = 50, skip = 0 } = req.query;
    const query = { workspaceId: req.workspaceId };
    if (status) query.status = status;

    const [quotes, total] = await Promise.all([
      Quote.find(query)
        .sort({ createdAt: -1 })
        .skip(Number(skip))
        .limit(Number(limit))
        .populate('leadId', 'name company phone email')
        .populate('attachedAssetIds', 'url originalName mediaType')
        .lean(),
      Quote.countDocuments(query),
    ]);

    return res.json({ success: true, quotes, total });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/quotes
router.post('/quotes', async (req, res) => {
  try {
    const quote = await QuotePaymentBridgeService.createQuote(req.workspaceId, req.body);
    return res.status(201).json({ success: true, quote });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/quotes/:quoteId/send
router.post('/quotes/:quoteId/send', async (req, res) => {
  try {
    const quote = await Quote.findOne({
      _id: req.params.quoteId,
      workspaceId: req.workspaceId,
    });

    if (!quote) {
      return res.status(404).json({ success: false, message: 'Quote not found' });
    }

    quote.status = 'SENT';
    quote.sentAt = new Date();
    await quote.save();

    const lead = quote.leadId ? await Lead.findOne({ _id: quote.leadId, workspaceId: req.workspaceId }) : null;
    const currencySymbol = quote.currency === 'INR' ? '₹' : '$';
    const sendChannel = lead?.phone ? 'WHATSAPP' : 'EMAIL';
    const quoteMsg = `Proposal #${quote.quoteNumber} (${quote.title}) for ${currencySymbol}${quote.totalAmount} ${quote.currency} is ready. Complete payment securely here: ${quote.paymentLinkUrl}`;

    const delivery = await AutonomousPlaybookEngine.dispatchPlaybookDelivery(req.workspaceId, {
      lead,
      channel: sendChannel,
      message: quoteMsg,
      subject: `Proposal #${quote.quoteNumber}: ${quote.title}`,
    }).catch(() => ({ dispatched: false }));

    return res.json({ success: true, quote, delivery });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/quotes/:quoteId/mark-paid
router.post('/quotes/:quoteId/mark-paid', async (req, res) => {
  try {
    const result = await QuotePaymentBridgeService.markQuotePaid(
      req.workspaceId,
      req.params.quoteId,
      req.body
    );
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// =========================================================================
// Verified Reviews & Authority Bridge
// =========================================================================

// GET /api/playbooks/reviews
router.get('/reviews', async (req, res) => {
  try {
    const reviews = await VerifiedReview.find({ workspaceId: req.workspaceId })
      .sort({ submittedAt: -1 })
      .populate('leadId', 'name company')
      .populate('quoteId', 'quoteNumber totalAmount currency')
      .lean();

    return res.json({ success: true, reviews, count: reviews.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/playbooks/reviews
router.post('/reviews', async (req, res) => {
  try {
    const result = await AutonomousPlaybookEngine.recordVerifiedReview(req.workspaceId, req.body);
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// =========================================================================
// 24/7 Inbound Voice Receptionist & Calendar Booking
// =========================================================================

// POST /api/playbooks/receptionist/turn
router.post('/receptionist/turn', async (req, res) => {
  try {
    const result = await InboundVoiceReceptionistService.handleInboundVoiceTurn(
      req.workspaceId,
      req.body
    );
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
