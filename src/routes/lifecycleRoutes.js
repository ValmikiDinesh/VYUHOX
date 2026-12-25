import express from 'express';
import mongoose from 'mongoose';
import { LifecycleEvent } from '../models/LifecycleEvent.js';
import { LifecycleIntegrationService, LIFECYCLE_CONTRACTS } from '../services/lifecycle/LifecycleIntegrationService.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

router.use(authMiddleware, verifyWorkspaceAccess('workspaceId'));

router.get('/contracts', (req, res) => {
  return res.json({ success: true, contracts: LIFECYCLE_CONTRACTS });
});

router.get('/status', async (req, res) => {
  try {
    const status = await LifecycleIntegrationService.getIntegrationStatus(req.workspaceId);
    return res.json({ success: true, ...status });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/events', async (req, res) => {
  try {
    const filter = { workspaceId: req.workspaceId };
    if (req.query?.eventName) filter.eventName = String(req.query.eventName);
    if (req.query?.status) filter.status = String(req.query.status);
    if (req.query?.correlationId) filter.correlationId = String(req.query.correlationId);
    const events = await LifecycleEvent.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    return res.json({ success: true, events, total: events.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/events/emit', async (req, res) => {
  try {
    const { eventName, payload = {}, idempotencyKey = null, correlationId = '' } = req.body || {};
    const outcome = await LifecycleIntegrationService.emitEvent({
      workspaceId: req.workspaceId,
      eventName,
      payload,
      idempotencyKey,
      correlationId,
      actor: req.user?.email || 'client',
    });
    return res.status(outcome.success ? (outcome.duplicate ? 200 : 201) : 502).json(outcome);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/events/:id/retry', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event ID.' });
    }
    const outcome = await LifecycleIntegrationService.retryEvent({
      eventId: req.params.id,
      workspaceId: req.workspaceId,
      actor: req.user?.email || 'client',
      overridePayload: req.body?.payload || null,
    });
    return res.status(outcome.success ? 200 : 502).json(outcome);
  } catch (err) {
    const status = err.message === 'LIFECYCLE_EVENT_NOT_FOUND' ? 404 : 400;
    return res.status(status).json({ success: false, message: err.message });
  }
});

export default router;
