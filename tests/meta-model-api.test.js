/**
 * tests/meta-model-api.test.js
 *
 * Verifies Meta Model API (api.meta.ai/v1 - Muse Text, Image & Video) integration
 * across LlmConfigService, LlmGatewayService, MediaConfigService, and MediaGatewayService.
 * Uses local isolated vyuhox_test replica set and deterministic fetch interception.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import { Workspace } from '../src/models/Workspace.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { WorkspaceAsset } from '../src/models/WorkspaceAsset.js';
import { LlmUsageLog } from '../src/models/LlmUsageLog.js';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import { MediaConfigService } from '../src/services/ai/MediaConfigService.js';
import { MediaGatewayService } from '../src/services/media/MediaGatewayService.js';
import { ObjectStorageService } from '../src/services/storage/ObjectStorageService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
const FAKE_TEST_META_KEY = 'LLM_test_0000000000_unit_key_1234';

// Minimal valid RIFF WEBP header bytes
const FAKE_WEBP_BYTES = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x18, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.from('VP8 ', 'ascii'),
  Buffer.alloc(16, 0x42),
]);

// Minimal MP4 ftyp header bytes
const FAKE_MP4_BYTES = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from('ftypisom', 'ascii'),
  Buffer.alloc(32, 0x11),
]);

describe('Meta Model API Integration (Muse Text, Image & Video)', () => {
  let ws;
  let originalGlobalConfig = null;
  const createdAssetIds = [];
  const originalFetch = globalThis.fetch;

  before(async () => {
    await mongoose.connect(TEST_MONGODB_URI);
    originalGlobalConfig = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
    LlmConfigService.invalidateCache();
    MediaConfigService.invalidateCache();

    const nonce = Date.now();
    ws = await Workspace.create({
      name: `Meta Muse Ads Brand ${nonce}`,
      slug: `meta-muse-${nonce}`,
      domain: 'metamuse.example.in',
      businessUrl: 'https://metamuse.example.in',
      industry: 'D2C Apparel',
      billingCountry: 'IN',
      billingRegion: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
    });
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    delete process.env.ALLOW_EXTERNAL_AI_IN_TESTS;
    LlmConfigService.invalidateCache();
    MediaConfigService.invalidateCache();

    if (createdAssetIds.length > 0) {
      const assets = await WorkspaceAsset.find({ _id: { $in: createdAssetIds } }).lean();
      for (const a of assets) {
        if (a.storageKey) {
          await ObjectStorageService.deleteObject(a.storageKey).catch(() => {});
        }
      }
      await WorkspaceAsset.deleteMany({ _id: { $in: createdAssetIds } });
    }
    if (ws) {
      await LlmUsageLog.deleteMany({ workspaceId: ws._id });
      await Workspace.deleteOne({ _id: ws._id });
    }

    if (originalGlobalConfig) {
      await PlatformConfig.replaceOne({ configKey: 'GLOBAL_CONFIG' }, originalGlobalConfig, { upsert: true });
    } else {
      await PlatformConfig.deleteOne({ configKey: 'GLOBAL_CONFIG' });
    }

    await mongoose.disconnect();
  });

  it('1. Encrypts Meta key in LLM + Media vaults and discovers models from api.meta.ai/v1/models', async () => {
    const llmSanitized = await LlmConfigService.updateConfig({
      providers: {
        meta: {
          enabled: true,
          apiKey: FAKE_TEST_META_KEY,
          baseUrl: 'https://api.meta.ai/v1',
        },
      },
      moduleOverrides: {
        paidAds: { tier: 'balanced', provider: 'meta', model: 'muse-spark-1.3' },
      },
    });
    assert.equal(llmSanitized.providers.meta.isConfigured, true);
    assert.equal(llmSanitized.providers.meta.keySource, 'DB');
    assert.equal(llmSanitized.providers.meta.maskedKey, 'LLM_...1234');

    const mediaSanitized = await MediaConfigService.updateConfig({
      providers: {
        meta: {
          enabled: true,
          apiKey: FAKE_TEST_META_KEY,
          baseUrl: 'https://api.meta.ai/v1',
        },
      },
    });
    assert.equal(mediaSanitized.providers.meta.isConfigured, true);
    assert.equal(mediaSanitized.providers.meta.status, 'Configured • DB');

    globalThis.fetch = async (url, opts) => {
      assert.equal(url, 'https://api.meta.ai/v1/models');
      assert.equal(opts.headers.Authorization, `Bearer ${FAKE_TEST_META_KEY}`);
      return new Response(
        JSON.stringify({
          object: 'list',
          data: [
            { id: 'muse-image-2.0' },
            { id: 'muse-video-2.0' },
            { id: 'muse-spark-1.3' },
            { id: 'muse-ember-1.1' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const disc = await LlmConfigService.discoverProviderModels('meta');
    assert.equal(disc.source, 'LIVE_DISCOVERY');
    assert.ok(disc.models.includes('muse-image-2.0'));
    assert.ok(disc.models.includes('muse-video-2.0'));
    assert.ok(disc.models.includes('muse-spark-1.3'));
  });

  it('2. Uses Meta Muse LLM for Google & Meta Ads descriptions and Muse Image 2.0 + Video 2.0 for creative assets', async () => {
    process.env.ALLOW_EXTERNAL_AI_IN_TESTS = 'true';
    const seenRequests = [];

    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      const body = opts.body ? JSON.parse(opts.body) : null;
      seenRequests.push({ url: u, method: opts.method || 'GET', body });

      if (u === 'https://api.meta.ai/v1/chat/completions') {
        return new Response(
          JSON.stringify({
            id: 'chatcmpl-test-meta',
            model: body.model || 'muse-spark-1.3',
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    metaPrimaryText: 'Breathable organic essentials built for Indian humidity.',
                    metaHeadline: 'Upgrade Daily Comfort',
                    googleHeadlines: ['Organic Modal Tees', 'Zero-Sweat Daily Fit'],
                    googleDescriptions: ['Engineered bamboo-modal weave for all-day airflow.'],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (u === 'https://api.meta.ai/v1/images/generations') {
        assert.equal(body.model, 'muse-image-2.0');
        assert.equal(body.size, '1024x1024');
        return new Response(
          JSON.stringify({
            created: 1797654000,
            data: [{ b64_json: FAKE_WEBP_BYTES.toString('base64') }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (u === 'https://api.meta.ai/v1/videos' && (opts.method || 'GET') === 'POST') {
        assert.equal(body.model, 'muse-video-2.0');
        assert.equal(body.ratio, '9:16');
        assert.equal(body.duration, 15);
        return new Response(
          JSON.stringify({ id: 'vid_muse_test_001', status: 'queued' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (u === 'https://api.meta.ai/v1/videos/vid_muse_test_001') {
        return new Response(
          JSON.stringify({ id: 'vid_muse_test_001', status: 'completed' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (u === 'https://api.meta.ai/v1/videos/vid_muse_test_001/content') {
        return new Response(FAKE_MP4_BYTES, { status: 200, headers: { 'Content-Type': 'video/mp4' } });
      }

      throw new Error(`Unexpected fetch URL in Meta test: ${u}`);
    };

    // 2a. Generate ad copy/descriptions for Meta & Google Ads using module: 'paidAds'
    const copyRes = await LlmGatewayService.execute({
      workspaceId: ws._id,
      module: 'paidAds',
      tier: 'balanced',
      prompt: 'Write Meta and Google Ads headlines and descriptions',
      jsonResponse: true,
    });
    assert.equal(copyRes.provider, 'meta');
    assert.equal(copyRes.model, 'muse-spark-1.3');
    assert.equal(copyRes.parsedJson.metaHeadline, 'Upgrade Daily Comfort');
    assert.equal(copyRes.parsedJson.googleDescriptions.length, 1);

    // 2b. Generate ad creative image via Meta Muse Image 2.0
    const imgRes = await MediaGatewayService.generateImage({
      workspaceId: ws._id,
      prompt: 'Minimal studio apparel product showcase',
      taskType: 'imageAdPoster',
      aspectRatio: '1:1',
      linkedModule: 'paidAds',
      skipArtDirector: true,
    });
    assert.equal(imgRes.success, true);
    assert.equal(imgRes.provider, 'meta');
    assert.equal(imgRes.model, 'muse-image-2.0');
    assert.equal(imgRes.asset.mimeType, 'image/webp');
    createdAssetIds.push(imgRes.asset._id);

    // 2c. Generate Reels/Shorts video via Meta Muse Video 2.0
    const vidRes = await MediaGatewayService.generateVideoReel({
      workspaceId: ws._id,
      prompt: 'Dynamic vertical apparel fabric showcase reel',
      durationSeconds: 15,
      aspectRatio: '9:16',
      linkedModule: 'paidAds',
    });
    assert.equal(vidRes.success, true);
    assert.equal(vidRes.mode, 'CLOUD_MP4_VIDEO');
    assert.equal(vidRes.provider, 'meta');
    assert.equal(vidRes.model, 'muse-video-2.0');
    assert.equal(vidRes.asset.mimeType, 'video/mp4');
    createdAssetIds.push(vidRes.asset._id);

    assert.ok(seenRequests.some((r) => r.url === 'https://api.meta.ai/v1/chat/completions'));
    assert.ok(seenRequests.some((r) => r.url === 'https://api.meta.ai/v1/images/generations'));
    assert.ok(seenRequests.some((r) => r.url === 'https://api.meta.ai/v1/videos'));
  });
});
