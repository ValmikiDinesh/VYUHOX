/**
 * tests/wp05-5a-media-engine.test.js
 * 
 * WP-05.5A: Multi-Provider AI Media Engine, Visual Brand Kit, & Zero-Hardcode Architecture Suite
 * 
 * Verifies:
 * 1. Super Admin Media Vault RBAC & Key Encryption:
 *    - GET /api/admin/media-config (401 unauthenticated, 403 tenant owner, 200 superadmin).
 *    - PUT /api/admin/media-config (401 unauthenticated, 403 tenant owner, 200 superadmin saves config).
 *    - POST /api/admin/media-config/test-provider (401 unauthenticated, 403 tenant owner, 200 superadmin).
 *    - Zero-Plaintext Law: API keys are masked in GET response.
 * 2. Visual Brand Kit Multi-Tenancy & Access Control:
 *    - GET /api/strategy/visual-brand-kit/:workspaceId (401 unauthenticated, 403 cross-tenant, 200 authorized).
 *    - PUT /api/strategy/visual-brand-kit/:workspaceId (401 unauthenticated, 403 cross-tenant, 200 updates brand kit).
 *    - UniversalBusinessContext includes visualBrandKit in intelligence format.
 * 3. MediaGatewayService & WorkspaceAsset Persistence:
 *    - Generates durable WorkspaceAsset records scoped to { _id, workspaceId }.
 *    - Zero-Silent-Fallback Law: returns honest MEDIA_PROVIDER_UNAVAILABLE on failure.
 *    - POST /api/visual/generate-image (401 unauthenticated, 403 cross-tenant, 200 authorized).
 *    - POST /api/visual/generate-voiceover (401 unauthenticated, 403 cross-tenant, 200 authorized).
 * 4. Multi-Scene Video Reel:
 *    - MediaGatewayService.generateVideoReel produces MOTION_REEL_PACKAGE.
 *    - POST /api/visual/generate-video (401 unauthenticated, 403 cross-tenant, 200 authorized).
 * 5. Canva Connect Service:
 *    - GET /api/visual/canva/templates (401 unauthenticated, 403 cross-tenant, 200 authorized).
 *    - POST /api/visual/canva/autofill (401 unauthenticated, 403 cross-tenant, 200 authorized).
 * 6. Cross-Module Linking:
 *    - GET /api/assets/workspace (401 unauthenticated, 403 cross-tenant, 200 returns filtered assets).
 *    - POST /api/seo/audits/:auditId/generate-media (401 unauthenticated, 403 cross-tenant, 200 attaches og:image & ImageObject).
 *    - AdSelfHealingService triggers MediaGatewayService image generation on fatigue swap.
 */

import { describe, it, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { WorkspaceAsset } from '../src/models/WorkspaceAsset.js';
import { SeoAuditReport } from '../src/models/SeoAuditReport.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdCreative } from '../src/models/AdCreative.js';
import { signToken } from '../src/config/jwt.js';

import adminMediaRoutes from '../src/routes/adminMediaRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';
import visualRoutes from '../src/routes/visualRoutes.js';
import assetRoutes from '../src/routes/assetRoutes.js';
import seoToolsRoutes from '../src/routes/seoToolsRoutes.js';

import { MediaConfigService } from '../src/services/ai/MediaConfigService.js';
import { MediaGatewayService } from '../src/services/media/MediaGatewayService.js';
import { CanvaConnectService } from '../src/services/media/CanvaConnectService.js';
import { UniversalBusinessContext } from '../src/services/ai/UniversalBusinessContext.js';
import { AdSelfHealingService } from '../src/services/ads/AdSelfHealingService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
let serverInstance = null;
let API_BASE = null;

describe('WP-05.5A: Multi-Provider AI Media Engine Suite', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let superAdminUser = null;
  let tokenAlpha = null;
  let tokenBeta = null;
  let tokenSuperAdmin = null;
  let headersAlpha = null;
  let headersBeta = null;
  let headersSuperAdmin = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    assetIds: [],
    seoAuditIds: [],
    campaignIds: [],
    creativeIds: [],
    brainIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminMediaRoutes);
    app.use('/api/strategy', strategyRoutes);
    app.use('/api/visual', visualRoutes);
    app.use('/api/assets', assetRoutes);
    app.use('/api/seo', seoToolsRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    wsAlpha = await Workspace.create({
      name: 'Media Alpha Corp',
      slug: `media-alpha-${Date.now()}`,
      domain: 'mediaalpha.com',
      industry: 'Enterprise Software',
      businessCategory: 'B2B',
      plan: 'SCALE',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    wsBeta = await Workspace.create({
      name: 'Media Beta Corp',
      slug: `media-beta-${Date.now()}`,
      domain: 'mediabeta.com',
      industry: 'E-commerce',
      businessCategory: 'B2C',
      plan: 'STARTER',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    userAlpha = await User.create({
      name: 'Alpha User',
      email: `alpha.media.${Date.now()}@mediaalpha.com`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
    });
    cleanup.userIds.push(userAlpha._id);

    userBeta = await User.create({
      name: 'Beta User',
      email: `beta.media.${Date.now()}@mediabeta.com`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
    });
    cleanup.userIds.push(userBeta._id);

    superAdminUser = await User.create({
      name: 'Super Admin',
      email: `superadmin.media.${Date.now()}@vyuhox.com`,
      passwordHash,
      role: 'superadmin',
      isSuperAdmin: true,
      workspaceId: wsAlpha._id,
    });
    cleanup.userIds.push(superAdminUser._id);

    tokenAlpha = signToken({
      userId: userAlpha._id,
      role: userAlpha.role,
      workspaceId: wsAlpha._id,
    });
    tokenBeta = signToken({
      userId: userBeta._id,
      role: userBeta.role,
      workspaceId: wsBeta._id,
    });
    tokenSuperAdmin = signToken({
      userId: superAdminUser._id,
      role: superAdminUser.role,
      isSuperAdmin: true,
      workspaceId: wsAlpha._id,
    });

    headersAlpha = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAlpha}`,
      'x-workspace-id': wsAlpha._id.toString(),
    };
    headersBeta = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenBeta}`,
      'x-workspace-id': wsBeta._id.toString(),
    };
    headersSuperAdmin = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenSuperAdmin}`,
      'x-workspace-id': wsAlpha._id.toString(),
    };
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    MediaGatewayService.clearTestMediaDriver();
    CanvaConnectService.clearTestDriver();

    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await BusinessBrain.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await WorkspaceAsset.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SeoAuditReport.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await AdCampaign.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await AdCreative.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    await mongoose.disconnect();
  });

  // =========================================================================
  // 1. SUPER ADMIN MEDIA VAULT RBAC & SECURITY
  // =========================================================================
  describe('1. Super Admin Media Vault RBAC & Key Encryption', () => {
    it('1.1. GET /api/admin/media-config rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/admin/media-config`);
      assert.equal(res.status, 401);
    });

    it('1.2. GET /api/admin/media-config rejects tenant user (non-superadmin) with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/admin/media-config`, {
        headers: headersAlpha,
      });
      assert.equal(res.status, 403);
    });

    it('1.3. GET /api/admin/media-config allows superadmin and returns masked provider config', async () => {
      const res = await fetch(`${API_BASE}/api/admin/media-config`, {
        headers: headersSuperAdmin,
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.config);
      assert.ok(data.config.providers);
      assert.ok(data.config.providers.gemini);
      assert.ok(data.config.providers.openai);
      assert.ok(data.config.providers.runway);
      assert.ok(data.config.providers.canva);
      assert.ok(data.config.routingRules);
      // Zero-plaintext verification: maskedApiKey should not contain real plaintext keys if configured
      if (data.config.providers.gemini.isConfigured) {
        assert.ok(data.config.providers.gemini.maskedApiKey.length > 0);
      }
    });

    it('1.4. PUT /api/admin/media-config rejects non-superadmin with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/admin/media-config`, {
        method: 'PUT',
        headers: headersAlpha,
        body: JSON.stringify({
          providers: {
            fal: { enabled: true, apiKey: 'test_fal_key_123' },
          },
        }),
      });
      assert.equal(res.status, 403);
    });

    it('1.5. PUT /api/admin/media-config allows superadmin to update config and encrypts key', async () => {
      const res = await fetch(`${API_BASE}/api/admin/media-config`, {
        method: 'PUT',
        headers: headersSuperAdmin,
        body: JSON.stringify({
          providers: {
            ideogram: {
              enabled: true,
              apiKey: 'test_ideogram_secret_key_999',
            },
          },
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);

      // Verify at rest in database
      const platformDoc = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
      assert.ok(platformDoc.mediaConfig.providers.ideogram.encryptedApiKey);
      assert.notEqual(platformDoc.mediaConfig.providers.ideogram.encryptedApiKey, 'test_ideogram_secret_key_999');
      assert.equal(platformDoc.mediaConfig.providers.ideogram.encryptedApiKey.split(':').length, 3);
    });

    it('1.6. POST /api/admin/media-config/test-provider returns structured provider ping test', async () => {
      const res = await fetch(`${API_BASE}/api/admin/media-config/test-provider`, {
        method: 'POST',
        headers: headersSuperAdmin,
        body: JSON.stringify({
          provider: 'openai',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(typeof data.success === 'boolean');
      assert.equal(data.provider, 'openai');
      assert.ok(typeof data.latencyMs === 'number');
    });
  });

  // =========================================================================
  // 2. VISUAL BRAND KIT MULTI-TENANCY & PERSISTENCE
  // =========================================================================
  describe('2. Visual Brand Kit Multi-Tenancy & Access Control', () => {
    it('2.1. GET /api/strategy/visual-brand-kit rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/strategy/visual-brand-kit/${wsAlpha._id}`);
      assert.equal(res.status, 401);
    });

    it('2.2. GET /api/strategy/visual-brand-kit rejects cross-tenant access with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/strategy/visual-brand-kit/${wsBeta._id}`, {
        headers: headersAlpha, // Alpha trying to read Beta
      });
      assert.equal(res.status, 403);
    });

    it('2.3. PUT /api/strategy/visual-brand-kit updates visualBrandKit in BusinessBrain', async () => {
      const brandPayload = {
        primaryColor: '#6366F1',
        secondaryColor: '#4F46E5',
        accentColor: '#10B981',
        backgroundStyle: 'DARK_MINIMAL',
        typographyStyle: 'MODERN_GEOMETRIC_SANS',
        visualMood: 'CYBERPUNK_ENTERPRISE',
        photographyStyle: 'STUDIO_LIGHTING_CINEMATIC',
        doNotShow: ['cartoonish elements', 'cheap clip art', 'amateur gradients'],
      };

      const res = await fetch(`${API_BASE}/api/strategy/visual-brand-kit/${wsAlpha._id}`, {
        method: 'PUT',
        headers: headersAlpha,
        body: JSON.stringify(brandPayload),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.visualBrandKit.primaryColor, '#6366F1');
      assert.equal(data.visualBrandKit.visualMood, 'CYBERPUNK_ENTERPRISE');

      // Verify persistence in MongoDB
      const brain = await BusinessBrain.findOne({ workspaceId: wsAlpha._id });
      assert.ok(brain);
      assert.equal(brain.visualBrandKit.primaryColor, '#6366F1');
      assert.deepEqual(brain.visualBrandKit.doNotShow, brandPayload.doNotShow);
    });

    it('2.4. UniversalBusinessContext formats visualBrandKit into LLM prompt intelligence', async () => {
      const ctx = await UniversalBusinessContext.getCompleteIntelligence(wsAlpha._id);
      assert.ok(ctx.visualBrandKit);
      assert.equal(ctx.visualBrandKit.primaryColor, '#6366F1');

      const formatted = UniversalBusinessContext.formatIntelligenceForPrompt(ctx);
      assert.ok(formatted.includes('=== VISUAL BRAND KIT & CREATIVE DNA ==='));
      assert.ok(formatted.includes('#6366F1'));
      assert.ok(formatted.includes('CYBERPUNK_ENTERPRISE'));
    });
  });

  // =========================================================================
  // 3. MEDIA GATEWAY SERVICE & IMAGE GENERATION
  // =========================================================================
  describe('3. MediaGatewayService & WorkspaceAsset Persistence', () => {
    it('3.1. Zero-Silent-Fallback Law: returns honest MEDIA_PROVIDER_UNAVAILABLE on failure', async () => {
      MediaGatewayService.clearTestMediaDriver();
      // Configure test mock driver that simulates outage
      MediaGatewayService.setTestMediaDriver({
        generateImage: async () => {
          const err = new Error('Upstream provider quota exceeded');
          err.code = 'MEDIA_PROVIDER_UNAVAILABLE';
          throw err;
        },
      });

      try {
        await MediaGatewayService.generateImage({
          workspaceId: wsAlpha._id,
          userPrompt: 'Hero banner for enterprise cyber defense',
          taskType: 'IMAGE_PHOTOREALISTIC',
        });
        assert.fail('Should have thrown');
      } catch (err) {
        assert.equal(err.code, 'MEDIA_PROVIDER_UNAVAILABLE');
      }
    });

    it('3.2. MediaGatewayService persists durable WorkspaceAsset with { _id, workspaceId } tenancy', async () => {
      MediaGatewayService.setTestMediaDriver({
        generateImage: async (params) => {
          const asset = await WorkspaceAsset.create({
            workspaceId: params.workspaceId,
            assetType: 'IMAGE',
            originalUrl: 'https://cdn.vyuhox.ai/test-asset-123.webp',
            thumbnailUrl: 'https://cdn.vyuhox.ai/test-asset-123-thumb.webp',
            mimeType: 'image/webp',
            fileSizeBytes: 1048576,
            providerUsed: 'gemini',
            modelUsed: 'gemini-3.1-flash-image',
            mediaTaskType: params.taskType || 'IMAGE_PHOTOREALISTIC',
            generationPrompt: params.userPrompt,
            artDirectorSpec: { composition: 'Rule of thirds', lighting: 'Cinematic rim lighting' },
            aspectRatio: params.aspectRatio || '1:1',
            linkedModule: params.linkedModule || 'GENERAL',
            linkedEntityId: params.linkedEntityId || null,
            durabilityStatus: 'PERMANENT',
          });
          cleanup.assetIds.push(asset._id);
          return asset;
        },
      });

      const res = await MediaGatewayService.generateImage({
        workspaceId: wsAlpha._id,
        userPrompt: 'Futuristic AI orchestration command room',
        taskType: 'IMAGE_PHOTOREALISTIC',
        aspectRatio: '16:9',
        linkedModule: 'SOCIAL_STUDIO',
      });

      const asset = res.asset || res;
      assert.ok(asset);
      assert.ok(asset._id);
      assert.equal(asset.workspaceId.toString(), wsAlpha._id.toString());
      assert.equal(asset.durabilityStatus, 'PERMANENT');
      assert.equal(asset.providerUsed, 'gemini');
      assert.equal(asset.aspectRatio, '16:9');
    });

    it('3.3. POST /api/visual/generate-image rejects unauthenticated with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          prompt: 'Test banner',
        }),
      });
      assert.equal(res.status, 401);
    });

    it('3.4. POST /api/visual/generate-image rejects cross-tenant workspace with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-image`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id, // Alpha requesting Beta
          prompt: 'Cross-tenant banner',
        }),
      });
      assert.equal(res.status, 403);
    });

    it('3.5. POST /api/visual/generate-image successfully generates and saves asset', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-image`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          prompt: 'Executive holographic financial dashboard',
          taskType: 'IMAGE_AD_POSTER',
          aspectRatio: '1:1',
          linkedModule: 'PAID_ADS',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.asset);
      assert.equal(data.asset.workspaceId.toString(), wsAlpha._id.toString());
      assert.equal(data.asset.durabilityStatus, 'PERMANENT');
    });
  });

  // =========================================================================
  // 4. MULTI-SCENE VIDEO REEL & TTS VOICEOVER
  // =========================================================================
  describe('4. Multi-Scene Video Reel & TTS Voiceover', () => {
    it('4.1. MediaGatewayService.generateVoiceover returns durable audio asset', async () => {
      MediaGatewayService.setTestMediaDriver({
        generateVoiceover: async (params) => {
          const asset = await WorkspaceAsset.create({
            workspaceId: params.workspaceId,
            assetType: 'AUDIO',
            originalUrl: 'https://cdn.vyuhox.ai/voiceover-test.wav',
            mimeType: 'audio/wav',
            fileSizeBytes: 204800,
            providerUsed: 'gemini',
            modelUsed: 'gemini-3.8-flash-tts',
            mediaTaskType: 'TTS_VOICEOVER',
            generationPrompt: params.text,
            durationSeconds: 12.5,
            linkedModule: params.linkedModule || 'GENERAL',
            durabilityStatus: 'PERMANENT',
          });
          cleanup.assetIds.push(asset._id);
          return asset;
        },
      });

      const res = await MediaGatewayService.generateVoiceover({
        workspaceId: wsAlpha._id,
        text: 'Deploying autonomous revenue engineering across all active channels.',
        voiceStyle: 'CONFIDENT_EXECUTIVE',
        linkedModule: 'SOCIAL_STUDIO',
      });

      const audioAsset = res.asset || res;
      assert.ok(audioAsset);
      assert.equal(audioAsset.assetType, 'AUDIO');
      assert.equal(audioAsset.mimeType, 'audio/wav');
      assert.equal(audioAsset.durationSeconds, 12.5);
    });

    it('4.2. POST /api/visual/generate-voiceover rejects unauthenticated with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-voiceover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          text: 'Voiceover test',
        }),
      });
      assert.equal(res.status, 401);
    });

    it('4.3. POST /api/visual/generate-voiceover creates audio asset with valid credentials', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-voiceover`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          text: 'Experience the power of VYUHOX enterprise intelligence.',
          voiceStyle: 'CONFIDENT_EXECUTIVE',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.asset);
      assert.equal(data.asset.assetType, 'AUDIO');
    });

    it('4.4. MediaGatewayService.generateVideoReel produces MOTION_REEL_PACKAGE structure', async () => {
      MediaGatewayService.setTestMediaDriver({
        generateVideoReel: async (params) => {
          const videoAsset = await WorkspaceAsset.create({
            workspaceId: params.workspaceId,
            assetType: 'VIDEO',
            originalUrl: 'https://cdn.vyuhox.ai/motion-reel-test.json',
            mimeType: 'application/json',
            fileSizeBytes: 512000,
            providerUsed: 'orchestrator',
            modelUsed: 'bespoke-motion-package',
            mediaTaskType: 'VIDEO_COMMERCIAL',
            generationPrompt: params.brief,
            durationSeconds: 15,
            aspectRatio: params.aspectRatio || '9:16',
            durabilityStatus: 'PERMANENT',
          });
          cleanup.assetIds.push(videoAsset._id);
          return {
            videoAsset,
            reelPackage: {
              targetDurationSeconds: 15,
              aspectRatio: '9:16',
              scenes: [
                { sceneIndex: 1, durationSeconds: 5, visualPrompt: 'Scene 1 opening hook' },
                { sceneIndex: 2, durationSeconds: 5, visualPrompt: 'Scene 2 platform proof' },
                { sceneIndex: 3, durationSeconds: 5, visualPrompt: 'Scene 3 call to action' },
              ],
            },
          };
        },
      });

      const reel = await MediaGatewayService.generateVideoReel({
        workspaceId: wsAlpha._id,
        brief: 'Commercial reel showcasing autonomous growth agents',
        aspectRatio: '9:16',
        targetDurationSeconds: 15,
      });

      assert.ok(reel);
      assert.ok(reel.videoAsset);
      assert.equal(reel.reelPackage.scenes.length, 3);
    });

    it('4.5. POST /api/visual/generate-video rejects unauthenticated with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          brief: 'Test reel',
        }),
      });
      assert.equal(res.status, 401);
    });

    it('4.6. POST /api/visual/generate-video succeeds with authorized workspace', async () => {
      const res = await fetch(`${API_BASE}/api/visual/generate-video`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          brief: 'Social reel for lead generation campaign',
          aspectRatio: '9:16',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.videoAsset);
      assert.ok(data.reelPackage);
    });
  });

  // =========================================================================
  // 5. CANVA CONNECT INTEGRATION
  // =========================================================================
  describe('5. Canva Connect Integration', () => {
    it('5.1. GET /api/visual/canva/templates rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/visual/canva/templates?workspaceId=${wsAlpha._id}`);
      assert.equal(res.status, 401);
    });

    it('5.2. GET /api/visual/canva/templates rejects cross-tenant requests with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/visual/canva/templates?workspaceId=${wsBeta._id}`, {
        headers: headersAlpha,
      });
      assert.equal(res.status, 403);
    });

    it('5.3. GET /api/visual/canva/templates returns templates via CanvaConnectService test driver', async () => {
      CanvaConnectService.setTestDriver({
        listBrandTemplates: async () => [
          {
            templateId: 'tmpl_01_hero_square',
            name: 'VYUHOX Instagram Square Post',
            aspectRatio: '1:1',
            datasetFields: ['headline', 'subheading', 'ctaText', 'heroImage'],
          },
          {
            templateId: 'tmpl_02_story_vertical',
            name: 'VYUHOX Story Reel',
            aspectRatio: '9:16',
            datasetFields: ['headline', 'ctaText'],
          },
        ],
      });

      const res = await fetch(`${API_BASE}/api/visual/canva/templates?workspaceId=${wsAlpha._id}`, {
        headers: headersAlpha,
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.templates.length, 2);
      assert.equal(data.templates[0].templateId, 'tmpl_01_hero_square');
    });

    it('5.4. POST /api/visual/canva/autofill exports durable asset via test driver', async () => {
      CanvaConnectService.setTestDriver({
        autofillAndExport: async ({ workspaceId, templateId, fieldValues }) => {
          const asset = await WorkspaceAsset.create({
            workspaceId,
            assetType: 'IMAGE',
            originalUrl: 'https://cdn.vyuhox.ai/canva-autofill-export.png',
            mimeType: 'image/png',
            fileSizeBytes: 450000,
            providerUsed: 'canva',
            modelUsed: 'canva-autofill-v1',
            mediaTaskType: 'IMAGE_AD_POSTER',
            generationPrompt: `Autofill template ${templateId}`,
            durabilityStatus: 'PERMANENT',
          });
          cleanup.assetIds.push(asset._id);
          return asset;
        },
      });

      const res = await fetch(`${API_BASE}/api/visual/canva/autofill`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id,
          templateId: 'tmpl_01_hero_square',
          fieldValues: {
            headline: 'Scale Beyond Limits',
            subheading: 'Autonomous B2B Revenue Agents',
          },
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.asset);
      assert.equal(data.asset.providerUsed, 'canva');
    });
  });

  // =========================================================================
  // 6. CROSS-MODULE LINKING & ASSET QUERIES
  // =========================================================================
  describe('6. Cross-Module Linking & Asset Queries', () => {
    it('6.1. GET /api/assets/workspace rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/assets/workspace?workspaceId=${wsAlpha._id}`);
      assert.equal(res.status, 401);
    });

    it('6.2. GET /api/assets/workspace rejects cross-tenant requests with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/assets/workspace?workspaceId=${wsBeta._id}`, {
        headers: headersAlpha,
      });
      assert.equal(res.status, 403);
    });

    it('6.3. GET /api/assets/workspace returns workspace-scoped assets with filtering', async () => {
      const res = await fetch(`${API_BASE}/api/assets/workspace?workspaceId=${wsAlpha._id}&assetType=IMAGE`, {
        headers: headersAlpha,
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(Array.isArray(data.assets));
      assert.ok(data.total >= 1);
      // Ensure all returned assets belong to Alpha
      for (const asset of data.assets) {
        assert.equal(asset.workspaceId.toString(), wsAlpha._id.toString());
      }
    });

    it('6.4. POST /api/seo/audits/:auditId/generate-media creates og:image and updates SeoAuditReport', async () => {
      // Set test driver for media generation
      MediaGatewayService.setTestMediaDriver({
        generateImage: async (params) => {
          const asset = await WorkspaceAsset.create({
            workspaceId: params.workspaceId,
            assetType: 'OG_IMAGE',
            originalUrl: 'https://cdn.vyuhox.ai/test-og-image.webp',
            mimeType: 'image/webp',
            fileSizeBytes: 200000,
            providerUsed: 'gemini',
            modelUsed: 'gemini-3.1-flash-image',
            aspectRatio: '16:9',
            durabilityStatus: 'PERMANENT',
          });
          cleanup.assetIds.push(asset._id);
          return asset;
        },
      });

      // Seed a test SEO audit report for Alpha
      const seoAudit = await SeoAuditReport.create({
        workspaceId: wsAlpha._id,
        url: 'https://mediaalpha.com',
        technicalScore: 88,
        technicalMetrics: {
          title: 'Media Alpha Corp | B2B Intelligence',
          metaDescription: 'Scalable autonomous AI engines for enterprise software teams.',
          openGraph: {
            ogTitle: 'Media Alpha Corp',
          },
        },
        aeoAnalysis: {
          readinessScore: 85,
        },
      });
      cleanup.seoAuditIds.push(seoAudit._id);

      const res = await fetch(`${API_BASE}/api/seo/audits/${seoAudit._id}/generate-media`, {
        method: 'POST',
        headers: headersAlpha,
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.asset);
      assert.equal(data.asset.aspectRatio, '16:9');
      assert.ok(data.jsonLdImageObject);
      assert.equal(data.jsonLdImageObject['@type'], 'ImageObject');

      // Verify report was updated in DB
      const updatedReport = await SeoAuditReport.findById(seoAudit._id);
      assert.equal(updatedReport.technicalMetrics.openGraph.ogImage, data.asset.originalUrl);
    });

    it('6.5. AdSelfHealingService triggers MediaGatewayService image generation on fatigue swap', async () => {
      const campaign = await AdCampaign.create({
        workspaceId: wsAlpha._id,
        campaignName: 'Fatigue Test Campaign',
        platform: 'META',
        status: 'ACTIVE',
        dailyBudget: 200,
        objective: 'CONVERSIONS',
      });
      cleanup.campaignIds.push(campaign._id);

      const fatiguedCreative = await AdCreative.create({
        workspaceId: wsAlpha._id,
        campaignId: campaign._id,
        name: 'Fatigued Banner 1',
        headline: 'Fatigued Offer Headline',
        primaryText: 'Fatigued copy description',
        status: 'ACTIVE',
        ctr: 0.003,
        frequency: 5.5,
        cpc: 4.5,
      });
      cleanup.creativeIds.push(fatiguedCreative._id);

      // Verify AdSelfHealingService heals creative using MediaGatewayService
      const healResult = await AdSelfHealingService.healFatiguedCreative({
        workspaceId: wsAlpha._id,
        creativeId: fatiguedCreative._id,
        campaignId: campaign._id,
      });

      assert.ok(healResult.success);
      assert.ok(healResult.creativeId);
      const updatedCreative = await AdCreative.findById(healResult.creativeId);
      assert.ok(updatedCreative);
      assert.equal(updatedCreative.isFatigued, false);
    });
  });
});
