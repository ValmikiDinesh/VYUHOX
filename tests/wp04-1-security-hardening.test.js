/**
 * tests/wp04-1-security-hardening.test.js
 * 
 * Verification Test Suite for Milestone WP-04.1 (P0: Multi-Tenant Security & Route Hardening):
 * 1. Unauthenticated Mutation & Diagnostic Rejection (HTTP 401 Unauthorized)
 * 2. Cross-Tenant Data Access Rejection (HTTP 403 Forbidden)
 * 3. Super Admin RBAC Gatekeeping (HTTP 403 Forbidden for Regular Workspace Owners, HTTP 200 for Superadmins)
 * 4. Legitimate Single-Tenant Workflow Integrity (HTTP 200 / Expected Success)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdCreative } from '../src/models/AdCreative.js';
import { Conversation } from '../src/models/Conversation.js';
import { Lead } from '../src/models/Lead.js';
import { scraperJobs } from '../src/services/LeadScraperService.js';
import { signToken } from '../src/config/jwt.js';
import workspaceRoutes from '../src/routes/workspaceRoutes.js';
import scraperRoutes from '../src/routes/scraperRoutes.js';
import billingRoutes from '../src/routes/billingRoutes.js';
import adsRoutes from '../src/routes/adsRoutes.js';
import { messagingRoutes } from '../src/routes/messagingRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = null;
let serverInstance = null;
const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
process.env.TEST_MONGODB_URI = TEST_MONGODB_URI;

describe('WP-04.1: Multi-Tenant Security & Route Hardening', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let userSuperAdmin = null;

  let tokenAlpha = null;
  let tokenBeta = null;
  let tokenSuperAdmin = null;

  let headersAlpha = null;
  let headersBeta = null;
  let headersSuperAdmin = null;

  let betaJobId = null;
  let betaCreativeId = null;
  let betaConversationId = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    campaignIds: [],
    creativeIds: [],
    conversationIds: [],
    leadIds: [],
    jobIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const app = express();
    app.use(express.json());
    app.use('/api/workspaces', workspaceRoutes);
    app.use('/api/scraper', scraperRoutes);
    app.use('/api/billing', billingRoutes);
    app.use('/api/ads', adsRoutes);
    app.use('/api/messaging', messagingRoutes);

    serverInstance = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;

    const nonce = Date.now();
    const salt = await bcrypt.genSalt(10);
    const pwdHash = await bcrypt.hash('SecureTestPassword123!', salt);

    // 1. Create Workspace Alpha
    wsAlpha = await Workspace.create({
      name: `Workspace Alpha ${nonce}`,
      domain: `alpha-${nonce}.io`,
      slug: `alpha-${nonce}`,
      industry: 'Enterprise Software',
      businessCategory: 'Enterprise Software',
      businessUrl: 'https://alpha.io',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    userAlpha = await User.create({
      name: 'Owner Alpha',
      email: `alpha_${nonce}@test.com`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
      workspaces: [wsAlpha._id],
    });
    cleanup.userIds.push(userAlpha._id);
    wsAlpha.ownerId = userAlpha._id;
    await wsAlpha.save();

    await Wallet.create({
      workspaceId: wsAlpha._id,
      balanceUSD: 100.0,
      lifetimeCreditedUSD: 100.0,
    });

    // 2. Create Workspace Beta (Victim / Target Workspace)
    wsBeta = await Workspace.create({
      name: `Workspace Beta ${nonce}`,
      domain: `beta-${nonce}.io`,
      slug: `beta-${nonce}`,
      industry: 'Healthcare AI',
      businessCategory: 'Healthcare AI',
      businessUrl: 'https://beta.io',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    userBeta = await User.create({
      name: 'Owner Beta',
      email: `beta_${nonce}@test.com`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
      workspaces: [wsBeta._id],
    });
    cleanup.userIds.push(userBeta._id);
    wsBeta.ownerId = userBeta._id;
    await wsBeta.save();

    await Wallet.create({
      workspaceId: wsBeta._id,
      balanceUSD: 250.0,
      lifetimeCreditedUSD: 250.0,
    });

    // 3. Create Super Admin User
    userSuperAdmin = await User.create({
      name: 'Platform Superadmin',
      email: `superadmin_${nonce}@vyuhox.ai`,
      passwordHash: pwdHash,
      role: 'superadmin',
      workspaceId: wsAlpha._id,
      workspaces: [wsAlpha._id],
    });
    cleanup.userIds.push(userSuperAdmin._id);

    // 4. Generate Auth Tokens
    tokenAlpha = signToken({
      userId: userAlpha._id.toString(),
      email: userAlpha.email,
      role: userAlpha.role,
      workspaceId: wsAlpha._id.toString(),
    });

    tokenBeta = signToken({
      userId: userBeta._id.toString(),
      email: userBeta.email,
      role: userBeta.role,
      workspaceId: wsBeta._id.toString(),
    });

    tokenSuperAdmin = signToken({
      userId: userSuperAdmin._id.toString(),
      email: userSuperAdmin.email,
      role: userSuperAdmin.role,
      workspaceId: wsAlpha._id.toString(),
    });

    headersAlpha = {
      Authorization: `Bearer ${tokenAlpha}`,
      'Content-Type': 'application/json',
      'x-workspace-id': wsAlpha._id.toString(),
    };

    headersBeta = {
      Authorization: `Bearer ${tokenBeta}`,
      'Content-Type': 'application/json',
      'x-workspace-id': wsBeta._id.toString(),
    };

    headersSuperAdmin = {
      Authorization: `Bearer ${tokenSuperAdmin}`,
      'Content-Type': 'application/json',
      'x-workspace-id': wsAlpha._id.toString(),
    };

    // 5. Seed Beta Resources for Cross-Tenant Probing
    const startRes = await fetch(`${API_BASE}/api/scraper/start`, {
      method: 'POST',
      headers: headersBeta,
      body: JSON.stringify({
        workspaceId: wsBeta._id.toString(),
        location: 'Phoenix, AZ',
        limit: 5,
      }),
    });
    const startJson = await startRes.json();
    betaJobId = startJson.jobId || `job_beta_${nonce}`;

    const betaCampaign = await AdCampaign.create({
      workspaceId: wsBeta._id,
      campaignName: 'Beta Health Campaign',
      dailyBudget: 50,
      platform: 'META',
      status: 'ACTIVE',
    });
    cleanup.campaignIds.push(betaCampaign._id);

    const betaCreative = await AdCreative.create({
      workspaceId: wsBeta._id,
      campaignId: betaCampaign._id,
      headline: 'Beta Secret Promo',
      primaryText: 'Exclusive health clinic offers',
      status: 'DISAPPROVED',
    });
    betaCreativeId = betaCreative._id.toString();
    cleanup.creativeIds.push(betaCreative._id);

    const betaLead = await Lead.create({
      workspaceId: wsBeta._id,
      name: 'Private Patient Beta',
      email: 'patient@privatemail.com',
      company: 'Private Clinic',
    });
    cleanup.leadIds.push(betaLead._id);

    const betaConv = await Conversation.create({
      workspaceId: wsBeta._id,
      leadId: betaLead._id,
      channel: 'WHATSAPP',
      contactIdentifier: '+15559876543',
      lastMessageSnippet: 'Can you share pricing details?',
    });
    betaConversationId = betaConv._id.toString();
    cleanup.conversationIds.push(betaConv._id);
  });

  after(async () => {
    try {
      if (cleanup.workspaceIds.length) {
        await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
        await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      }
      if (cleanup.userIds.length) {
        await User.deleteMany({ _id: { $in: cleanup.userIds } });
      }
      if (cleanup.campaignIds.length) {
        await AdCampaign.deleteMany({ _id: { $in: cleanup.campaignIds } });
      }
      if (cleanup.creativeIds.length) {
        await AdCreative.deleteMany({ _id: { $in: cleanup.creativeIds } });
      }
      if (cleanup.conversationIds.length) {
        await Conversation.deleteMany({ _id: { $in: cleanup.conversationIds } });
      }
      if (cleanup.leadIds.length) {
        await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
      }
      for (const jId of cleanup.jobIds) {
        scraperJobs.delete(jId);
      }
    } catch (err) {
      console.warn('Cleanup error in after hook:', err.message);
    } finally {
      if (serverInstance) {
        await new Promise((resolve) => serverInstance.close(resolve));
      }
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  describe('1. Unauthenticated Access Hardening (HTTP 401 Unauthorized)', () => {
    const unauthCases = [
      { name: 'POST /api/scraper/start', method: 'POST', path: '/api/scraper/start', body: { workspaceId: 'dummy' } },
      { name: 'GET /api/scraper/status/:jobId', method: 'GET', path: '/api/scraper/status/job_mock' },
      { name: 'GET /api/workspaces/:id/stats', method: 'GET', path: '/api/workspaces/6afdcb6c8c53329a52a8798c/stats' },
      { name: 'GET /api/billing/summary', method: 'GET', path: '/api/billing/summary?workspaceId=6afdcb6c8c53329a52a8798c' },
      { name: 'POST /api/billing/switch-mode', method: 'POST', path: '/api/billing/switch-mode', body: { workspaceId: 'dummy', targetMode: 'TOOL' } },
      { name: 'POST /api/billing/hire-agent', method: 'POST', path: '/api/billing/hire-agent', body: { workspaceId: 'dummy', agentRole: 'MAYA' } },
      { name: 'POST /api/billing/estimate-team', method: 'POST', path: '/api/billing/estimate-team', body: { monthlyLeads: 100 } },
      { name: 'POST /api/ads/conversions/capi', method: 'POST', path: '/api/ads/conversions/capi', body: { workspaceId: 'dummy' } },
      { name: 'POST /api/ads/self-heal/trigger', method: 'POST', path: '/api/ads/self-heal/trigger', body: { creativeId: '6afdcb6c8c53329a52a8798c' } },
      { name: 'POST /api/ads/self-heal/simulate', method: 'POST', path: '/api/ads/self-heal/simulate', body: { workspaceId: 'dummy' } },
      { name: 'POST /api/ads/google/audit-store', method: 'POST', path: '/api/ads/google/audit-store', body: { storeUrl: 'https://test.com' } },
      { name: 'POST /api/messaging/simulate-inbound', method: 'POST', path: '/api/messaging/simulate-inbound', body: { workspaceId: 'dummy', content: 'Hi' } },
      { name: 'POST /api/messaging/ai-suggest', method: 'POST', path: '/api/messaging/ai-suggest', body: { workspaceId: 'dummy' } },
      { name: 'POST /api/messaging/preflight-check', method: 'POST', path: '/api/messaging/preflight-check', body: { phone: '+919876543210' } },
    ];

    for (const endpoint of unauthCases) {
      it(`blocks unauthenticated request to ${endpoint.name} with HTTP 401`, async () => {
        const fetchOptions = {
          method: endpoint.method,
          headers: { 'Content-Type': 'application/json' },
        };
        if (endpoint.body) fetchOptions.body = JSON.stringify(endpoint.body);

        const res = await fetch(`${API_BASE}${endpoint.path}`, fetchOptions);
        assert.strictEqual(
          res.status,
          401,
          `Expected HTTP 401 for unauthenticated ${endpoint.name}, got ${res.status}`
        );
      });
    }
  });

  describe('2. Cross-Tenant Data Isolation Hardening (HTTP 403 Forbidden)', () => {
    it('blocks User Alpha from reading Workspace Beta stats via GET /api/workspaces/:id/stats', async () => {
      const res = await fetch(`${API_BASE}/api/workspaces/${wsBeta._id}/stats`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from reading Workspace Beta details via GET /api/workspaces/:id', async () => {
      const res = await fetch(`${API_BASE}/api/workspaces/${wsBeta._id}`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from launching scraper in Workspace Beta via POST /api/scraper/start', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/start`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id.toString(),
          location: 'San Francisco, CA',
          limit: 10,
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from reading Workspace Beta scraped leads via GET /api/scraper/status/:jobId', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/status/${betaJobId}`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from reading Workspace Beta billing summary via GET /api/billing/summary', async () => {
      const res = await fetch(`${API_BASE}/api/billing/summary?workspaceId=${wsBeta._id}`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from mutating Workspace Beta mode via POST /api/billing/switch-mode', async () => {
      const res = await fetch(`${API_BASE}/api/billing/switch-mode`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id.toString(),
          targetMode: 'TOOL',
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from hiring agents in Workspace Beta via POST /api/billing/hire-agent', async () => {
      const res = await fetch(`${API_BASE}/api/billing/hire-agent`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id.toString(),
          agentRole: 'MAYA',
          action: 'HIRE',
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from tracking conversions in Workspace Beta via POST /api/ads/conversions/capi', async () => {
      const res = await fetch(`${API_BASE}/api/ads/conversions/capi`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id.toString(),
          eventName: 'Lead',
          email: 'test@example.com',
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from triggering self-heal on Workspace Beta creative via POST /api/ads/self-heal/trigger', async () => {
      const res = await fetch(`${API_BASE}/api/ads/self-heal/trigger`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          creativeId: betaCreativeId,
          rejectionCode: 'MISLEADING_CONTENT',
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from simulating rejections in Workspace Beta via POST /api/ads/self-heal/simulate', async () => {
      const res = await fetch(`${API_BASE}/api/ads/self-heal/simulate`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id.toString(),
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from simulating inbound messaging in Workspace Beta via POST /api/messaging/simulate-inbound', async () => {
      const res = await fetch(`${API_BASE}/api/messaging/simulate-inbound`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsBeta._id.toString(),
          content: 'Hello Beta',
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from requesting AI suggestion on Workspace Beta thread via POST /api/messaging/ai-suggest', async () => {
      const res = await fetch(`${API_BASE}/api/messaging/ai-suggest`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(), // Alpha WS in body
          conversationId: betaConversationId, // But Beta conversation!
        }),
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });
  });

  describe('3. Super Admin RBAC Gatekeeping (HTTP 403 for Non-Superadmin, HTTP 200 for Superadmin)', () => {
    it('blocks regular workspace owner from GET /api/billing/admin-metrics with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/billing/admin-metrics`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_SUPERADMIN_REQUIRED');
    });

    it('blocks regular workspace owner from GET /api/billing/tenants with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/billing/tenants`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_SUPERADMIN_REQUIRED');
    });

    it('blocks regular workspace owner from GET /api/billing/platform-config with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/billing/platform-config`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error, 'FORBIDDEN_SUPERADMIN_REQUIRED');
    });

    it('allows platform superadmin to access GET /api/billing/admin-metrics with HTTP 200', async () => {
      const res = await fetch(`${API_BASE}/api/billing/admin-metrics`, {
        headers: headersSuperAdmin,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(json.metrics !== undefined);
      assert.ok(typeof json.metrics.totalWorkspaces === 'number');
    });

    it('allows platform superadmin to access GET /api/billing/tenants with HTTP 200', async () => {
      const res = await fetch(`${API_BASE}/api/billing/tenants`, {
        headers: headersSuperAdmin,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(Array.isArray(json.tenants));
    });

    it('allows platform superadmin to access GET /api/billing/platform-config with HTTP 200', async () => {
      const res = await fetch(`${API_BASE}/api/billing/platform-config`, {
        headers: headersSuperAdmin,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(json.config !== undefined);
    });

    it('allows platform superadmin to inspect any tenant workspace details via GET /api/workspaces/:id', async () => {
      const res = await fetch(`${API_BASE}/api/workspaces/${wsBeta._id}`, {
        headers: headersSuperAdmin,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.workspace._id.toString(), wsBeta._id.toString());
    });
  });

  describe('4. Legitimate Single-Tenant Workflow Integrity (HTTP 200 / Expected Success)', () => {
    it('allows User Alpha to read their own workspace stats via GET /api/workspaces/:id/stats', async () => {
      const res = await fetch(`${API_BASE}/api/workspaces/${wsAlpha._id}/stats`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(json.stats !== undefined);
      assert.strictEqual(json.stats.walletBalance, 100);
    });

    it('allows User Beta to read their own workspace stats via GET /api/workspaces/:id/stats', async () => {
      const res = await fetch(`${API_BASE}/api/workspaces/${wsBeta._id}/stats`, {
        headers: headersBeta,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(json.stats !== undefined);
      assert.strictEqual(json.stats.walletBalance, 250);
    });

    it('allows User Alpha to read their own billing summary via GET /api/billing/summary', async () => {
      const res = await fetch(`${API_BASE}/api/billing/summary?workspaceId=${wsAlpha._id}`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(json.workspaceId !== undefined || json.planDetails !== undefined);
    });

    it('allows User Alpha to run preflight check via POST /api/messaging/preflight-check', async () => {
      const res = await fetch(`${API_BASE}/api/messaging/preflight-check`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({ phone: '+917989458743' }),
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.ok(json.lineType.includes('MOBILE'));
    });

    it('allows User Beta to read their own scraper status via GET /api/scraper/status/:jobId', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/status/${betaJobId}`, {
        headers: headersBeta,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.job.id, betaJobId);
      assert.ok(typeof json.job.count === 'number');
    });
  });
});
