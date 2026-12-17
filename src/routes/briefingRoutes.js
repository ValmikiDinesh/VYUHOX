/**
 * briefingRoutes.js
 * Endpoints for Autonomous Daily Executive Briefings & 1-Click Action Cards (Phase 5)
 */

import express from 'express';
import { AiBriefing } from '../models/AiBriefing.js';
import { DailyBriefingJob } from '../cron/dailyBriefingJob.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/briefings/latest/:workspaceId
 * Returns the most recent daily executive briefing for a client workspace
 */
router.get('/latest/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    let briefing = await AiBriefing.findOne({ workspaceId, briefingScope: 'CLIENT_WORKSPACE' })
      .sort({ generatedAt: -1, createdAt: -1 });

    if (!briefing) {
      const io = req.app.get('io');
      // Kick off initial briefing synthesis asynchronously so empty-workspace dashboard load never stalls
      DailyBriefingJob.generateWorkspaceBriefing(workspaceId, io).catch(() => {});
      return res.json({
        success: true,
        briefing: null,
        generating: true,
        message: 'Initial executive briefing synthesis queued.',
      });
    }

    return res.json({
      success: true,
      briefing,
    });
  } catch (error) {
    console.error('[BriefingRoutes] Fetch latest error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/briefings/generate
 * On-demand generation or refresh of morning briefing
 */
router.post('/generate', authMiddleware, async (req, res) => {
  try {
    const { workspaceId: bodyWsId, scope = 'CLIENT_WORKSPACE' } = req.body;
    const io = req.app.get('io');

    let briefing = null;
    if (scope === 'SUPERADMIN_GLOBAL') {
      if (req.user.role !== 'superadmin') {
        return res.status(403).json({
          success: false,
          message: 'Security & Privacy Policy Violation: Super Admin role required to generate global briefings.',
        });
      }
      briefing = await DailyBriefingJob.generateSuperAdminGlobalBriefing(io);
    } else {
      const workspaceId = bodyWsId || req.workspaceId;
      if (!workspaceId) {
        return res.status(400).json({ success: false, message: 'workspaceId is required' });
      }
      if (req.user.role !== 'superadmin' && workspaceId.toString() !== req.workspaceId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
        });
      }
      briefing = await DailyBriefingJob.generateWorkspaceBriefing(workspaceId, io);
    }

    if (briefing && briefing.success === false && briefing.code === 'LLM_UNAVAILABLE') {
      return res.status(503).json({
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        message: briefing.error || 'Central AI LLM synthesis unavailable for daily executive briefing.',
      });
    }

    return res.json({
      success: true,
      message: 'Autonomous briefing synthesized successfully!',
      briefing,
    });
  } catch (error) {
    console.error('[BriefingRoutes] Generate error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/briefings/global
 * Fetches the Super Admin Global Platform Intelligence Feed
 */
router.get('/global', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Super Admin role required for global platform intelligence.',
      });
    }

    let globalBriefing = await AiBriefing.findOne({ briefingScope: 'SUPERADMIN_GLOBAL' })
      .sort({ generatedAt: -1, createdAt: -1 });

    if (!globalBriefing) {
      const io = req.app.get('io');
      globalBriefing = await DailyBriefingJob.generateSuperAdminGlobalBriefing(io);
    }

    return res.json({
      success: true,
      globalBriefing,
    });
  } catch (error) {
    console.error('[BriefingRoutes] Global fetch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/briefings/actions/execute
 * 1-Click Action Card Execution Handler
 */
router.post('/actions/execute', authMiddleware, async (req, res) => {
  try {
    const { briefingId, actionId, workspaceId: bodyWsId } = req.body;

    if (!briefingId || !actionId) {
      return res.status(400).json({ success: false, message: 'briefingId and actionId are required' });
    }

    const briefing = await AiBriefing.findById(briefingId);
    if (!briefing) {
      return res.status(404).json({ success: false, message: 'Briefing not found' });
    }

    if (briefing.briefingScope === 'CLIENT_WORKSPACE' && req.user.role !== 'superadmin') {
      if (briefing.workspaceId && briefing.workspaceId.toString() !== req.workspaceId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
        });
      }
    }

    const workspaceId = req.user.role === 'superadmin' ? (bodyWsId || briefing.workspaceId) : req.workspaceId;

    const io = req.app.get('io');
    const result = await DailyBriefingJob.executeActionCard({
      briefingId,
      actionId,
      workspaceId,
      io,
    });

    return res.json(result);
  } catch (error) {
    console.error('[BriefingRoutes] Action execution error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export const briefingRoutes = router;
export default briefingRoutes;
