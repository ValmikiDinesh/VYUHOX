import express from 'express';
import { SanjayaVoiceCommander } from '../services/ai/SanjayaVoiceCommander.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

/**
 * POST /api/sanjaya/command
 * Processes voice and text commands through SANJAYA's celestial intelligence matrix
 */
router.post('/command', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { commandText, confirmed, customParams, actionId } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;
    const workspaceId = req.workspaceId;
    const userName = req.user?.name || 'Commander';
    const io = req.app.get('io');

    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'Workspace context is required for Sanjaya to process directives.',
      });
    }

    if (!commandText || !commandText.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Command text is required for Sanjaya to process.',
      });
    }

    const result = await SanjayaVoiceCommander.processCommand({
      commandText: commandText.trim(),
      workspaceId,
      userName,
      userId: req.user?._id,
      sessionId: req.body?.sessionId || customParams?.sessionId,
      io,
      confirmed: !!confirmed,
      customParams,
      actionId: actionId || customParams?.actionId,
      idempotencyKey,
    });

    if (result && result.error === 'INSUFFICIENT_FUNDS') {
      return res.status(402).json(result);
    }
    if (result && (result.error === 'IDEMPOTENCY_PAYLOAD_MISMATCH' || result.error === 'ACTION_IN_PROGRESS')) {
      return res.status(409).json(result);
    }
    if (result && (result.error === 'WORKSPACE_NOT_FOUND' || result.error === 'ACTION_NOT_FOUND')) {
      return res.status(404).json(result);
    }
    if (result && (result.error === 'WORKSPACE_CONTEXT_REQUIRED' || result.error === 'DEBIT_FAILED')) {
      return res.status(400).json(result);
    }

    // Broadcast to workspace room so all screens update in real-time
    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('sanjaya:executed', result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Route Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Sanjaya encountered an execution obstacle.',
    });
  }
});

/**
 * POST /api/sanjaya/authorize-action
 * Physical 1-click confirmation endpoint for financial transactions
 */
router.post('/authorize-action', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { commandText, parameters, actionId } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;
    const workspaceId = req.workspaceId;
    const userName = req.user?.name || 'Commander';
    const io = req.app.get('io');

    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'Workspace context is required to authorize actions.',
      });
    }

    // Tenant Isolation Check on nested action parameters
    if (parameters?.workspaceId && parameters.workspaceId.toString() !== workspaceId.toString() && req.user?.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant action authorization is strictly forbidden.',
      });
    }

    const result = await SanjayaVoiceCommander.processCommand({
      commandText: commandText || 'Execute confirmed batch',
      workspaceId,
      userName,
      userId: req.user?._id,
      sessionId: req.body?.sessionId || parameters?.sessionId,
      io,
      confirmed: true,
      customParams: parameters,
      actionId: actionId || parameters?.actionId,
      idempotencyKey,
    });

    if (result && result.error === 'INSUFFICIENT_FUNDS') {
      return res.status(402).json(result);
    }
    if (result && (result.error === 'IDEMPOTENCY_PAYLOAD_MISMATCH' || result.error === 'ACTION_IN_PROGRESS')) {
      return res.status(409).json(result);
    }
    if (result && (result.error === 'WORKSPACE_NOT_FOUND' || result.error === 'ACTION_NOT_FOUND')) {
      return res.status(404).json(result);
    }
    if (result && (result.error === 'WORKSPACE_CONTEXT_REQUIRED' || result.error === 'DEBIT_FAILED')) {
      return res.status(400).json(result);
    }

    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('sanjaya:executed', result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Authorize Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Action authorization failed.',
    });
  }
});

/**
 * GET /api/sanjaya/suggestions
 * Returns tailored voice commands based on current business context & Jarvis briefing
 */
router.get('/suggestions', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const briefingData = await SanjayaVoiceCommander.getSuggestionsAndBriefing(req.workspaceId);
    return res.json({
      success: true,
      agentName: 'SANJAYA (सञ्जय)',
      title: 'Autonomous Voice Commander & Strategist',
      origin: 'Indian Puranas • Divya-Drishti Celestial Vision',
      ...briefingData,
    });
  } catch (err) {
    console.warn('[GET /api/sanjaya/suggestions Error]:', err.message);
    const defaultSuggestions = [
      { label: 'Find 50 verified buyers in my target market', category: 'SCRAPE' },
      { label: 'Have Maya call our highest intent lead', category: 'CALL' },
      { label: 'Show my revenue and pipeline stats', category: 'METRICS' },
      { label: 'Dispatch WhatsApp outreach sequence', category: 'OUTREACH' },
      { label: 'Give me Alexander Rivers CEO briefing', category: 'BRIEFING' },
      { label: 'Switch to Autonomous AI Company mode', category: 'MODE' },
      { label: 'Open Google & Meta Ads Manager', category: 'NAVIGATE' },
      { label: 'Top up compute wallet with ₹2500', category: 'WALLET' },
    ];
    return res.json({
      success: true,
      agentName: 'SANJAYA (सञ्जय)',
      title: 'Autonomous Voice Commander & Strategist',
      origin: 'Indian Puranas • Divya-Drishti Celestial Vision',
      suggestions: defaultSuggestions,
    });
  }
});

/**
 * POST /api/sanjaya/heartbeat
 * Heartbeat renewal for actively executing actions
 */
router.post('/heartbeat', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { actionId, fencingToken, leaseDurationMs } = req.body;
    const workspaceId = req.workspaceId;

    if (!actionId || fencingToken === undefined) {
      return res.status(400).json({
        success: false,
        message: 'actionId and fencingToken are required for heartbeat renewal.',
      });
    }

    const result = await SanjayaVoiceCommander.heartbeat({
      actionId,
      fencingToken: Number(fencingToken),
      leaseDurationMs: leaseDurationMs ? Number(leaseDurationMs) : undefined,
      workspaceId,
    });

    if (!result.success) {
      return res.status(409).json(result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Heartbeat Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to renew action heartbeat.',
    });
  }
});

/**
 * POST /api/sanjaya/recover-stranded
 * Worker/Admin trigger to inspect and recover stranded directives with expired leases
 */
router.post('/recover-stranded', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.user?.role === 'superadmin' && !req.body?.workspaceId ? null : req.workspaceId;
    const results = await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId });
    return res.json({
      success: true,
      message: `Recovery cycle complete: ${results.recoveredCount} actions evaluated.`,
      ...results,
    });
  } catch (error) {
    console.error('[Sanjaya Recover Stranded Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to recover stranded actions.',
    });
  }
});

/**
 * POST /api/sanjaya/resolve-reconciliation
 * Admin resolution endpoint for actions held in RECONCILIATION_REQUIRED
 */
router.post('/resolve-reconciliation', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { actionId, resolution, deliveredCount, reason } = req.body;
    const workspaceId = req.workspaceId;
    const adminId = req.user?._id?.toString() || req.user?.email || 'ADMIN';

    if (!actionId || !resolution) {
      return res.status(400).json({
        success: false,
        message: 'actionId and resolution are required.',
      });
    }

    const result = await SanjayaVoiceCommander.resolveReconciliationAction({
      actionId,
      workspaceId,
      resolution,
      deliveredCount: deliveredCount !== undefined ? Number(deliveredCount) : 0,
      adminId,
      reason,
    });

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Resolve Reconciliation Error]:', error);
    const status = error.message?.includes('not found') ? 404 : 400;
    return res.status(status).json({
      success: false,
      message: error.message || 'Failed to resolve reconciliation action.',
    });
  }
});

export default router;
