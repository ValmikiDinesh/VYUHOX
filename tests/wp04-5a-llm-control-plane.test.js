/**
 * tests/wp04-5a-llm-control-plane.test.js
 * 
 * Verification Test Suite for WP-04.5A:
 * Dynamic Super Admin AI LLM Control Plane with 100% Zero-Key Client LLM Inheritance
 * 
 * 1. Super Admin RBAC Protection (401 unauthenticated, 403 non-superadmin)
 * 2. Super Admin Read Sanitized Config (Zero plaintext key leakage, masked format)
 * 3. Super Admin AES-256-GCM Key Encryption in DB & Instant Cache Invalidation
 * 4. 100% Zero-Key Client AI Inheritance across Modules with Workspace Telemetry Logging
 * 5. Automatic Multi-Provider Failover Cascade Resilience
 * 6. Model Discovery & Test Ping Endpoints
 * 7. FinOps Per-Tenant AI Usage Telemetry Aggregation
 */

import { describe, it, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';
import billingRoutes from '../src/routes/billingRoutes.js';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { LlmUsageLog } from '../src/models/LlmUsageLog.js';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import { signToken } from '../src/config/jwt.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
process.env.TEST_MONGODB_URI = TEST_MONGODB_URI;

describe('WP-04.5A: Dynamic Super Admin AI LLM Control Plane & Zero-Key Inheritance', () => {
  let serverInstance = null;
  let API_BASE = null;

  let superAdminUser = null;
  let superAdminToken = null;
  let clientUser = null;
  let clientToken = null;
  let clientWorkspace = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    // In-process Express app on ephemeral port to avoid port collision
    const app = express();
    app.use(express.json());
    app.use('/api/billing', billingRoutes);

    serverInstance = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;

    const nonce = Date.now();
    const salt = await bcrypt.genSalt(10);
    const pwdHash = await bcrypt.hash('TestPassword123!', salt);

    // 1. Create Super Admin User
    superAdminUser = await User.create({
      name: 'Executive Super Admin',
      email: `superadmin_${nonce}@vyuhox.ai`,
      passwordHash: pwdHash,
      role: 'superadmin',
    });
    cleanup.userIds.push(superAdminUser._id);
    superAdminToken = signToken({
      userId: superAdminUser._id.toString(),
      email: superAdminUser.email,
      role: 'superadmin',
    });

    // 2. Create Client Workspace & Client User (Zero Keys)
    clientWorkspace = await Workspace.create({
      name: 'Zero Key Client Labs',
      slug: `zero-key-${nonce}`,
      domain: 'zerokey.io',
      industry: 'Enterprise Technology',
      businessCategory: 'Enterprise Technology',
      operatingMode: 'AI_COMPANY',
      autonomyLevel: 3,
    });
    cleanup.workspaceIds.push(clientWorkspace._id);

    clientUser = await User.create({
      name: 'Client Founder',
      email: `client_${nonce}@zerokey.io`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: clientWorkspace._id,
      workspaces: [clientWorkspace._id],
    });
    cleanup.userIds.push(clientUser._id);
    clientToken = signToken({
      userId: clientUser._id.toString(),
      email: clientUser.email,
      role: 'workspace_owner',
      workspaceId: clientWorkspace._id.toString(),
    });
  });

  after(async () => {
    LlmGatewayService.clearTestDriver();
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await LlmUsageLog.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    await mongoose.disconnect();
  });

  describe('1. Super Admin RBAC & Access Control', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config`);
      assert.equal(res.status, 401, 'Expected 401 Unauthorized for missing auth');
    });

    it('rejects client workspace_owner with 403 Forbidden for GET /llm-config', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config`, {
        headers: { Authorization: `Bearer ${clientToken}` },
      });
      assert.equal(res.status, 403, 'Client workspace must be blocked from reading platform LLM config');
      const data = await res.json();
      assert.equal(data.error, 'FORBIDDEN_SUPERADMIN_REQUIRED');
    });

    it('rejects client workspace_owner with 403 Forbidden for PUT /llm-config', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${clientToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ providers: { gemini: { apiKey: 'fake_key' } } }),
      });
      assert.equal(res.status, 403, 'Client workspace must be blocked from modifying platform LLM keys');
    });

    it('rejects client workspace_owner with 403 for /discover, /test, and /llm-usage', async () => {
      const [resDiscover, resTest, resUsage] = await Promise.all([
        fetch(`${API_BASE}/api/billing/llm-config/discover`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${clientToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: 'gemini' }),
        }),
        fetch(`${API_BASE}/api/billing/llm-config/test`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${clientToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: 'gemini' }),
        }),
        fetch(`${API_BASE}/api/billing/llm-usage`, {
          headers: { Authorization: `Bearer ${clientToken}` },
        }),
      ]);

      assert.equal(resDiscover.status, 403);
      assert.equal(resTest.status, 403);
      assert.equal(resUsage.status, 403);
    });
  });

  describe('2. Sanitized Config Read & Zero Plaintext Key Leakage', () => {
    it('allows Super Admin to read sanitized config without plaintext keys', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config`, {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.config, 'Config should be present');
      assert.ok(data.config.providers, 'Providers should be present');

      // Check all providers: no raw apiKey should be exposed
      for (const [pKey, pVal] of Object.entries(data.config.providers)) {
        assert.equal(pVal.apiKey, undefined, `Provider ${pKey} must not leak plaintext apiKey`);
        assert.ok('isConfigured' in pVal, `Provider ${pKey} should indicate isConfigured`);
        assert.ok('keySource' in pVal, `Provider ${pKey} should indicate keySource`);
      }
    });
  });

  describe('3. AES-256-GCM Key Encryption in DB & Atomic Cache Invalidation', () => {
    const rawGeminiKey = 'AIzaSyTest_SuperAdminSecretKey_9876543210';
    const rawOpenAiKey = 'sk-proj-testSuperAdminOpenAiKey_123456789';

    it('encrypts API keys using AES-256-GCM before saving to PlatformConfig document', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${superAdminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          providers: {
            gemini: { apiKey: rawGeminiKey, defaultModel: 'gemini-2.5-flash', isActive: true },
            openai: { apiKey: rawOpenAiKey, defaultModel: 'gpt-4o', isActive: true },
          },
          failoverOrder: ['gemini', 'openai', 'anthropic'],
          tierDefaults: {
            fast: 'gemini-2.5-flash',
            balanced: 'gpt-4o',
            deep: 'gemini-2.5-pro',
          },
          customModels: [
            { id: 'cm_test', provider: 'gemini', modelId: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
          ],
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);

      // Verify DB record directly: keys must be encrypted as iv:authTag:encryptedHex
      const dbConfig = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
      const storedGeminiKey = dbConfig.llmConfig.providers.gemini.encryptedApiKey;
      assert.notEqual(storedGeminiKey, rawGeminiKey, 'Stored key in DB must NOT be plaintext');
      
      const parts = storedGeminiKey.split(':');
      assert.equal(parts.length, 3, 'Encrypted key must have 3 segments: iv:authTag:encryptedHex');
      assert.equal(parts[0].length, 32, 'IV should be 16 bytes (32 hex characters)');
      assert.equal(parts[1].length, 32, 'AuthTag should be 16 bytes (32 hex characters)');

      // Verify LlmConfigService can correctly decrypt it
      const decrypted = LlmConfigService.decryptKey(storedGeminiKey);
      assert.equal(decrypted, rawGeminiKey, 'Decrypted key must match original');
    });

    it('invalidates cache immediately so getActiveConfig reflects updates without delay', async () => {
      const active = await LlmConfigService.getActiveConfig();
      assert.equal(active.providers.gemini.enabled, true);
      const decrypted = await LlmConfigService.getDecryptedKey('gemini');
      assert.equal(decrypted, rawGeminiKey);
      assert.equal(active.routing.tierDefaults.fast.model, 'gemini-2.5-flash');
      assert.equal(active.routing.tierDefaults.balanced.model, 'gpt-4o');
      assert.equal(active.customModels.length, 1);
      assert.equal(active.customModels[0].modelId, 'gemini-3.5-flash-lite');
    });

    it('retains existing encrypted keys when Super Admin leaves key blank on update', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${superAdminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          providers: {
            gemini: { apiKey: '', defaultModel: 'gemini-2.5-pro', isActive: true }, // Empty key!
          },
        }),
      });

      assert.equal(res.status, 200);
      const active = await LlmConfigService.getActiveConfig();
      // Gemini key should NOT be erased!
      const decrypted = await LlmConfigService.getDecryptedKey('gemini');
      assert.equal(decrypted, rawGeminiKey, 'Blank key update must retain existing encrypted key');
      assert.equal(active.providers.gemini.defaultModels.balanced, 'gemini-2.5-pro');
    });
  });

  describe('4. 100% Zero-Key Client AI Inheritance & Telemetry Logging', () => {
    it('executes client module tasks using centrally managed gateway with zero client keys', async () => {
      // Configure test driver to simulate successful live inference
      LlmGatewayService.setTestDriver(async ({ provider, model, prompt, workspaceId, module: mod }) => {
        return {
          text: JSON.stringify({ result: 'Autonomous intelligence generated successfully', topic: 'B2B Growth' }),
          parsedJson: { result: 'Autonomous intelligence generated successfully', topic: 'B2B Growth' },
          provider,
          model,
          latencyMs: 85,
        };
      });

      const initialLogCount = await LlmUsageLog.countDocuments({ workspaceId: clientWorkspace._id });

      // Run task for client workspace across 3 different modules
      const resSanjaya = await LlmGatewayService.execute({
        workspaceId: clientWorkspace._id,
        module: 'sanjaya',
        tier: 'fast',
        prompt: 'Check battlefield status and available leads',
      });
      assert.ok(resSanjaya.text);
      assert.equal(resSanjaya.provider, 'gemini');

      const resOutreach = await LlmGatewayService.execute({
        workspaceId: clientWorkspace._id,
        module: 'crmOutreach',
        tier: 'balanced',
        prompt: 'Draft B2B cold outreach email to CTO',
      });
      assert.ok(resOutreach.text);

      const resStrategy = await LlmGatewayService.execute({
        workspaceId: clientWorkspace._id,
        module: 'onboardingStrategy',
        tier: 'deep',
        prompt: 'Synthesize complete ICP and value proposition',
      });
      assert.ok(resStrategy.text);

      // Verify telemetry logs in DB tagged with clientWorkspace._id
      const finalLogs = await LlmUsageLog.find({ workspaceId: clientWorkspace._id }).sort({ createdAt: -1 });
      assert.equal(finalLogs.length - initialLogCount, 3, 'Should have logged 3 separate module inferences for client');

      const loggedModules = finalLogs.slice(0, 3).map((l) => l.module);
      assert.ok(loggedModules.includes('sanjaya'), 'Should record sanjaya module');
      assert.ok(loggedModules.includes('crmOutreach'), 'Should record crmOutreach module');
      assert.ok(loggedModules.includes('onboardingStrategy'), 'Should record onboardingStrategy module');

      for (const log of finalLogs.slice(0, 3)) {
        assert.equal(log.status, 'SUCCESS');
        assert.ok(log.latencyMs >= 0);
        assert.ok(log.promptChars > 0);
      }
    });
  });

  describe('5. Automatic Multi-Provider Failover Cascade', () => {
    it('automatically cascades to second provider when primary provider fails', async () => {
      let callCount = 0;
      // Setup test driver: fail on gemini (primary), succeed on openai (secondary)
      LlmGatewayService.setTestDriver(async ({ provider, model, prompt }) => {
        callCount++;
        if (provider === 'gemini') {
          throw new Error('Google Gemini Upstream 503 Overloaded Rate Limit');
        }
        return {
          text: JSON.stringify({ failoverSuccess: true, handledBy: provider }),
          parsedJson: { failoverSuccess: true, handledBy: provider },
          provider,
          model,
          latencyMs: 140,
        };
      });

      const res = await LlmGatewayService.execute({
        workspaceId: clientWorkspace._id,
        module: 'paidAds',
        tier: 'balanced',
        prompt: 'Generate Meta ad copy variations',
      });

      assert.ok(res, 'Failover should yield successful result');
      assert.equal(res.provider, 'openai', 'Should failover from gemini to openai');
      assert.equal(res.parsedJson.failoverSuccess, true);
      assert.equal(callCount, 2, 'Should have attempted primary then secondary provider');
    });
  });

  describe('6. Discovery & Ping Test Endpoints', () => {
    it('discovers provider models via POST /api/billing/llm-config/discover', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config/discover`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${superAdminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ provider: 'gemini' }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(Array.isArray(data.models), 'Models list must be an array');
      assert.ok(data.models.length > 0, 'Should return known/discovered models');
    });

    it('performs live ping test via POST /api/billing/llm-config/test', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-config/test`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${superAdminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: 'groq',
          model: 'llama-3.3-70b-versatile',
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok('ok' in data);
      assert.equal(data.provider, 'groq');
      assert.ok('latencyMs' in data);
    });
  });

  describe('7. FinOps AI Telemetry Query & Aggregation', () => {
    it('returns paginated usage logs and workspace breakdown to Super Admin', async () => {
      const res = await fetch(`${API_BASE}/api/billing/llm-usage?workspaceId=${clientWorkspace._id}`, {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(Array.isArray(data.logs), 'Logs must be an array');
      assert.ok(data.total >= 3, 'Total logs count should be at least 3');
      assert.ok(Array.isArray(data.workspaceBreakdown), 'Workspace breakdown must be an array');
      
      const clientEntry = data.workspaceBreakdown.find(
        (b) => b.workspaceId?.toString() === clientWorkspace._id.toString()
      );
      assert.ok(clientEntry, 'Client workspace must be present in FinOps breakdown');
      assert.ok(clientEntry.totalCalls >= 3);
    });
  });
});
