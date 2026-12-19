import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import path from 'path';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { escapeRegExp } from '../middleware/security.js';
import { WorkspaceAsset } from '../models/WorkspaceAsset.js';
import { Workspace } from '../models/Workspace.js';
import { SocialPost } from '../models/SocialPost.js';
import { AdCreative } from '../models/AdCreative.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { AssetDeliveryService } from '../services/media/AssetDeliveryService.js';
import { ObjectStorageService } from '../services/storage/ObjectStorageService.js';

const router = express.Router();

const assetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

/**
 * GET /api/assets/workspace
 * Retrieves workspace-scoped media assets with optional filtering and pagination.
 */
router.get('/workspace', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const { assetType, linkedModule, page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const filter = {
      workspaceId,
      status: { $ne: 'ARCHIVED' },
    };

    if (assetType && typeof assetType === 'string' && assetType.trim()) {
      const cleanType = assetType.trim();
      filter.$or = [
        { assetType: cleanType.toUpperCase() },
        { mimeType: new RegExp(escapeRegExp(cleanType), 'i') },
      ];
    }

    if (linkedModule && typeof linkedModule === 'string' && linkedModule.trim()) {
      filter.linkedModule = linkedModule.trim();
    }

    const total = await WorkspaceAsset.countDocuments(filter);
    const rawAssets = await WorkspaceAsset.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean();

    const assets = rawAssets.map((a) => {
      const signedUrl = AssetDeliveryService.signAssetUrl(a.url, workspaceId);
      const signedThumb = a.thumbnailUrl ? AssetDeliveryService.signAssetUrl(a.thumbnailUrl, workspaceId) : null;
      return {
        ...a,
        canonicalUrl: a.url,
        signedUrl,
        url: signedUrl,
        ...(signedThumb ? { thumbnailUrl: signedThumb } : {}),
      };
    });

    return res.json({
      success: true,
      assets,
      total,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('[AssetRoutes] GET /workspace error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve workspace assets.' });
  }
});

/**
 * POST /api/assets/upload
 * Authenticated multi-category asset upload (logos, product photos, brochures, media)
 * Persists via ObjectStorageService (Cloudflare R2 when configured, local disk fallback otherwise).
 */
router.post('/upload', authMiddleware, verifyWorkspaceAccess(), assetUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const rawCategory = String(req.body?.category || req.query?.category || 'general').trim().toLowerCase();
    const allowedCategories = new Set(['logos', 'products', 'brochures', 'images', 'audio', 'videos', 'general']);
    const category = allowedCategories.has(rawCategory) ? rawCategory : 'general';

    const stored = await ObjectStorageService.saveObject({
      workspaceId: req.workspaceId,
      category,
      filename: req.file.originalname,
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });

    const requestedType = String(req.body?.assetType || '').trim().toUpperCase();
    let assetType = 'GENERAL';
    if (requestedType) {
      assetType = requestedType;
    } else if (category === 'logos') {
      assetType = 'LOGO';
    } else if (category === 'brochures' || req.file.mimetype === 'application/pdf') {
      assetType = 'DOCUMENT';
    } else if (req.file.mimetype.startsWith('video/')) {
      assetType = 'VIDEO';
    } else if (req.file.mimetype.startsWith('audio/')) {
      assetType = 'AUDIO';
    } else if (category === 'products') {
      assetType = 'PRODUCT_IMAGE';
    } else if (req.file.mimetype.startsWith('image/')) {
      assetType = 'IMAGE';
    }

    const assetRecord = await WorkspaceAsset.create({
      workspaceId: req.workspaceId,
      userId: req.user?._id || null,
      url: stored.provider === 'r2' ? stored.url : `/api/assets/pending_${Date.now()}`,
      filename: path.basename(stored.key),
      originalName: req.file.originalname,
      mimeType: stored.mimeType,
      size: stored.size,
      assetType,
      status: 'PRIVATE',
      storagePath: stored.key,
      storageKey: stored.key,
      storageProvider: stored.provider,
      userAuthorized: true,
    });

    if (stored.provider !== 'r2') {
      assetRecord.url = `/api/assets/${assetRecord._id}`;
      await assetRecord.save();
    }

    if (assetType === 'LOGO') {
      await Workspace.updateOne(
        { _id: req.workspaceId },
        { $set: { logo: assetRecord.url } }
      );
    }

    return res.status(201).json({
      success: true,
      url: assetRecord.url,
      key: stored.key,
      provider: stored.provider,
      size: stored.size,
      mimeType: stored.mimeType,
      assetId: assetRecord._id,
      asset: assetRecord,
    });
  } catch (err) {
    const status = err.message && /Invalid|Unsupported|DISALLOWED|INVALID_|FILE_TOO_LARGE|EMPTY_FILE|exceeds|forbidden/i.test(err.message) ? 400 : 500;
    return res.status(status).json({ success: false, message: err.message || 'Asset upload failed.' });
  }
});

/**
 * GET /api/assets/object/*
 * Streams a workspace-owned object directly from ObjectStorageService (local or R2).
 * Enforces strict tenant prefix verification to block cross-tenant reads.
 */
router.get('/object/*', authMiddleware, async (req, res) => {
  try {
    const rawKey = decodeURIComponent(req.params[0] || '').replace(/^\/+/, '');
    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!rawKey || (!isSuperAdmin && (!userWsId || !rawKey.startsWith(`workspaces/${userWsId}/`)))) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const mediaRes = await ObjectStorageService.getObjectStream({
      key: rawKey,
      workspaceId: isSuperAdmin ? null : userWsId,
    });

    if (!mediaRes) {
      return res.status(404).json({ success: false, message: 'Media object not found.' });
    }

    res.setHeader('Content-Type', mediaRes.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    if (mediaRes.size) {
      res.setHeader('Content-Length', mediaRes.size);
    }

    return AssetDeliveryService.pipeMediaStream(mediaRes, res, req);
  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to retrieve object.' });
    }
    res.destroy();
  }
});

/**
 * GET /api/assets/view/:signedToken
 * Registered BEFORE parametric GET /:id to prevent route shadowing.
 * Dedicated endpoint for rendering signed media.
 * Verifies asset-specific HMAC token; strictly cannot authenticate any other API route.
 */
router.get('/view/:signedToken', async (req, res) => {
  try {
    const { signedToken } = req.params;
    const verification = AssetDeliveryService.verifySignedMediaToken(signedToken);

    if (!verification.valid) {
      if (verification.error === 'EXPIRED') {
        return res.status(401).json({
          success: false,
          code: 'TOKEN_EXPIRED',
          message: 'Media token has expired. Request a fresh signed URL.',
        });
      }
      return res.status(401).json({
        success: false,
        code: 'INVALID_SIGNATURE',
        message: 'Invalid or tampered media signature.',
      });
    }

    const { assetId, wsId } = verification.payload;
    const asset = await WorkspaceAsset.findOne({ _id: assetId, workspaceId: wsId });

    if (!asset || asset.status === 'ARCHIVED' || asset.status === 'DELETED') {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    let mediaRes = null;
    if (asset.storageKey) {
      mediaRes = await ObjectStorageService.getObjectStream({
        key: asset.storageKey,
        workspaceId: asset.workspaceId,
      });
    }
    if (!mediaRes) {
      mediaRes = await AssetDeliveryService.resolvePrivateMediaStream(asset.workspaceId, asset.filename);
    }
    if (!mediaRes) {
      return res.status(404).json({ success: false, message: 'Media file not found on disk.' });
    }

    res.setHeader('Content-Type', asset.mimeType || mediaRes.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    if (mediaRes.size) {
      res.setHeader('Content-Length', mediaRes.size);
    }

    return AssetDeliveryService.pipeMediaStream(mediaRes, res, req);
  } catch (error) {
    console.error('[AssetRoutes] View signed media error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to deliver signed media asset.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * GET /api/assets/meta/:id
 * Registered BEFORE parametric GET /:id to prevent route shadowing.
 * Retrieve metadata for a specific private asset (Anti-enumeration: 404 for foreign assets)
 */
router.get('/meta/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!isSuperAdmin && !userWsId) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const query = isSuperAdmin ? { _id: id } : { _id: id, workspaceId: userWsId };
    const asset = await WorkspaceAsset.findOne(query);

    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    return res.json({ success: true, asset });
  } catch (error) {
    console.error('[AssetRoutes] Metadata error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to retrieve asset metadata.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * GET /api/assets/raw/:workspaceId/:filename
 * Registered BEFORE parametric GET /:id for clear route precedence.
 */
router.get('/raw/:workspaceId/:filename', authMiddleware, async (req, res) => {
  try {
    const { workspaceId, filename } = req.params;
    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!isSuperAdmin && (!userWsId || workspaceId.toString() !== userWsId)) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const mediaRes = await AssetDeliveryService.resolvePrivateMediaStream(workspaceId, filename);
    if (!mediaRes) {
      return res.status(404).json({ success: false, message: 'Media file not found on disk.' });
    }

    const ext = path.extname(filename).toLowerCase().replace('.', '');
    const mimeMap = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      mp4: 'video/mp4',
      mov: 'video/quicktime',
      webm: 'video/webm',
    };
    const mimeType = mimeMap[ext] || mediaRes.mimeType || 'application/octet-stream';

    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    if (mediaRes.size) {
      res.setHeader('Content-Length', mediaRes.size);
    }

    return AssetDeliveryService.pipeMediaStream(mediaRes, res, req);
  } catch (error) {
    console.error('[AssetRoutes] Raw retrieval error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to retrieve media asset.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * GET /api/assets/:id
 * Secure authenticated retrieval of private workspace media.
 * Scoped strictly to the caller's workspace (returns uniform 404 on missing or foreign assets to prevent enumeration).
 */
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!isSuperAdmin && !userWsId) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    // Anti-enumeration query: only find asset if owned by this workspace (or superadmin)
    const query = isSuperAdmin ? { _id: id } : { _id: id, workspaceId: userWsId };
    const asset = await WorkspaceAsset.findOne(query);

    if (!asset) {
      // Uniform 404 response regardless of whether asset is nonexistent or belongs to another workspace
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    // Resolve private media stream from ObjectStorageService first, then legacy AssetDeliveryService
    let mediaRes = null;
    if (asset.storageKey) {
      mediaRes = await ObjectStorageService.getObjectStream({
        key: asset.storageKey,
        workspaceId: asset.workspaceId,
      });
    }
    if (!mediaRes) {
      mediaRes = await AssetDeliveryService.resolvePrivateMediaStream(asset.workspaceId, asset.filename);
    }
    if (!mediaRes) {
      return res.status(404).json({ success: false, message: 'Media file not found on disk.' });
    }

    // Set secure response headers
    res.setHeader('Content-Type', asset.mimeType || mediaRes.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    if (mediaRes.size) {
      res.setHeader('Content-Length', mediaRes.size);
    }

    return AssetDeliveryService.pipeMediaStream(mediaRes, res, req);
  } catch (error) {
    console.error('[AssetRoutes] Retrieval error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to retrieve media asset.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * GET /api/assets/:id/sign-url
 * Generates an asset-specific, short-lived (5 min) signed media URL for rendering.
 * Caller must be authenticated and authorized for this workspace asset.
 */
router.get('/:id/sign-url', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!isSuperAdmin && !userWsId) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const query = isSuperAdmin ? { _id: id } : { _id: id, workspaceId: userWsId };
    const asset = await WorkspaceAsset.findOne(query);

    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const signedToken = AssetDeliveryService.generateSignedMediaToken({
      assetId: asset._id,
      workspaceId: asset.workspaceId,
      expiresInSeconds: 300,
    });

    const expiresAt = new Date(Date.now() + 300 * 1000).toISOString();
    return res.json({
      success: true,
      signedUrl: `/api/assets/view/${signedToken}`,
      expiresAt,
    });
  } catch (error) {
    console.error('[AssetRoutes] Sign-url error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to generate signed URL.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * POST /api/assets/:id/publish
 * Explicitly publish an asset for external delivery.
 * Requires:
 * 1. Caller is superadmin or workspace_owner (members rejected with 403).
 * 2. Asset belongs to caller's workspace.
 * 3. Asset is associated with an approved social post or client-approved ad creative.
 */
router.post('/:id/publish', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!userWsId && !isSuperAdmin) {
      return res.status(403).json({ success: false, message: 'No active workspace bound to session.' });
    }

    // Role check: Only workspace_owner and superadmin may publish assets
    if (!isSuperAdmin && req.user?.role !== 'workspace_owner') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: Only workspace owners and administrators can publish assets.',
      });
    }

    // Asset ownership check
    const query = isSuperAdmin ? { _id: id } : { _id: id, workspaceId: userWsId };
    const asset = await WorkspaceAsset.findOne(query);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    // Approval association check: verify asset is attached to an approved post or creative
    let isApprovedWorkflow = isSuperAdmin;

    if (!isApprovedWorkflow) {
      const targetWs = userWsId || asset.workspaceId.toString();

      // Check social post reference
      const safeAssetFilenameRegex = new RegExp(escapeRegExp(asset.filename));
      const postRef = await SocialPost.findOne({
        workspaceId: targetWs,
        status: { $in: ['PUBLISHED', 'SCHEDULED'] },
        $or: [
          { mediaUrl: asset.url },
          { mediaUrls: asset.url },
          { mediaUrl: safeAssetFilenameRegex },
          { mediaUrls: safeAssetFilenameRegex },
        ],
      });
      if (postRef) isApprovedWorkflow = true;

      if (!isApprovedWorkflow) {
        // Check ad creative reference with active approved parent campaign
        // An AdCreative alone must NOT authorize publishing without a verified active approved parent campaign
        const matchingCreatives = await AdCreative.find({
          workspaceId: targetWs,
          approvalStatus: 'CLIENT_APPROVED',
          status: 'ACTIVE',
          $or: [
            { mediaUrl: asset.url },
            { mediaUrl: safeAssetFilenameRegex },
          ],
        }).lean();

        for (const creative of matchingCreatives) {
          if (creative.campaignId) {
            const parentCampaign = await AdCampaign.findOne({
              _id: creative.campaignId,
              workspaceId: targetWs,
              status: 'ACTIVE',
              reviewStatus: { $in: ['APPROVED_BY_CLIENT', 'PUBLISHED'] },
            });
            if (parentCampaign) {
              isApprovedWorkflow = true;
              break;
            }
          }
        }
      }
    }

    if (!isApprovedWorkflow) {
      return res.status(403).json({
        success: false,
        message: 'Publishing forbidden: Asset must be associated with an approved campaign or scheduled social post before publication.',
      });
    }

    const result = await AssetDeliveryService.publishAsset(asset._id, asset.workspaceId);
    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[AssetRoutes] Publish error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to publish asset.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * POST /api/assets/:id/revoke
 * Safely unpublishes an asset and removes it from public delivery.
 * Checks whether media is still referenced by an active post or campaign before removal.
 */
router.post('/:id/revoke', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';

    if (!userWsId && !isSuperAdmin) {
      return res.status(403).json({ success: false, message: 'No active workspace bound to session.' });
    }

    // Role check: Only workspace_owner and superadmin may revoke assets
    if (!isSuperAdmin && req.user?.role !== 'workspace_owner') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: Only workspace owners and administrators can revoke assets.',
      });
    }

    const query = isSuperAdmin ? { _id: id } : { _id: id, workspaceId: userWsId };
    const asset = await WorkspaceAsset.findOne(query);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const result = await AssetDeliveryService.revokePublishedAsset(asset._id, asset.workspaceId, req.body?.options || {});

    if (!result.success) {
      if (result.conflict) {
        return res.status(409).json(result);
      }
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[AssetRoutes] Revoke error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Failed to revoke asset.' });
    } else {
      res.destroy();
    }
  }
});

/**
 * DELETE /api/assets/:id
 * Permanently deletes an authenticated workspace-owned asset from storage (R2/local) and MongoDB.
 */
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const userWsId = req.workspaceId ? req.workspaceId.toString() : null;
    const isSuperAdmin = req.user?.role === 'superadmin';
    if (!isSuperAdmin && !userWsId) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    const query = isSuperAdmin ? { _id: id } : { _id: id, workspaceId: userWsId };
    const asset = await WorkspaceAsset.findOne(query);
    if (!asset) {
      return res.status(404).json({ success: false, message: 'Asset not found.' });
    }

    let storageResult = { deleted: false, provider: asset.storageProvider || 'local', key: asset.storageKey || null };
    if (asset.storageKey) {
      storageResult = await ObjectStorageService.deleteObject({
        key: asset.storageKey,
        workspaceId: asset.workspaceId,
      });
    }

    await WorkspaceAsset.deleteOne({ _id: asset._id, workspaceId: asset.workspaceId });

    return res.json({
      success: true,
      deleted: true,
      id: asset._id,
      storageDeleted: storageResult.deleted,
      provider: storageResult.provider,
    });
  } catch (error) {
    console.error('[AssetRoutes] Delete error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete asset.' });
  }
});

export default router;
export { router as assetRoutes };
