import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { MediaConfigService } from '../services/ai/MediaConfigService.js';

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

export default router;
export { router as adminMediaRoutes };
