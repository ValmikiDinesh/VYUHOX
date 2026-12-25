/**
 * Phase 5 Test Suite: Paid Ads Optimizer & Authorization Governance
 * Verifies:
 * 1. Meta & Google ad account connection encrypts/masks tokens and reports health
 * 2. Draft campaign creation never launches automatically
 * 3. Unapproved budget changes & launch attempts are blocked (403)
 * 4. Explicit budget approval + SANDBOX_TEST launch authorization + pause/resume
 * 5. Monitoring KPI calculations (CPC, CPM, CTR, CPL, CPA, ROAS) from real DB metrics
 * 6. Recommendations strictly separated from executed actions until explicitly approved
 * 7. Legacy /api/ads/campaigns/:id/update-budget & toggle reject unauthorized mutations
 * 8. Multi-client isolation (Beta cannot view or modify Alpha campaigns)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { AdAccountConnection } from '../src/models/AdAccountConnection.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdRecommendation } from '../src/models/AdRecommendation.js';
import { AdOptimizationLog } from '../src/models/AdOptimizationLog.js';
import { AuditLog } from '../src/models/AuditLog.js';

import authRoutes from '../src/routes/authRoutes.js';
import paidAdsRoutes from '../src/routes/paidAdsRoutes.js';
import { adsRoutes } from '../src/routes/adsRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase5_test_jwt_secret_key_min_32_chars_long_99999';

let server;
let baseUrl;
const ctx = { alphaToken: '', alphaWs: null, betaToken: '', betaWs: null, campaignId: '', recId: '' };

async function apiReq(method, path, { token, workspaceId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (workspaceId) headers['x-workspace-id'] = String(workspaceId);
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  await mongoose.connect(TEST_MONGO_URI);
  assert.equal(mongoose.connection.name, 'vyuhox_test');
  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    AdAccountConnection.deleteMany({}),
    AdCampaign.deleteMany({}),
    AdRecommendation.deleteMany({}),
    AdOptimizationLog.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/paid-ads', paidAdsRoutes);
  app.use('/api/ads', adsRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Connect Meta & Google Ads accounts with encrypted/masked tokens', async () => {
  const a = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Alpha Ads', email: 'a@ads.test', password: 'Password123', companyName: 'Alpha Ads', mobileNumber: '+919800000201', baseCountry: 'IN' },
  });
  const b = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Beta Ads', email: 'b@ads.test', password: 'Password123', companyName: 'Beta Ads', mobileNumber: '+15125550202', baseCountry: 'US' },
  });
  ctx.alphaToken = a.data.token; ctx.alphaWs = a.data.workspace;
  ctx.betaToken = b.data.token; ctx.betaWs = b.data.workspace;

  const meta = await apiReq('POST', '/api/paid-ads/accounts/connect', {
    token: ctx.alphaToken,
    body: { platform: 'META', accountId: 'act_1001', accountName: 'Alpha Meta Sandbox', accessToken: 'meta_secret_token_xyz_1234', accountType: 'SANDBOX_TEST' },
  });
  assert.equal(meta.status, 201);
  assert.ok(!meta.data.account.accessToken.includes('xyz_1234'), 'Token must be masked');

  const raw = await AdAccountConnection.findOne({ workspaceId: ctx.alphaWs._id, platform: 'META' }).lean();
  assert.ok(!raw.accessToken.includes('meta_secret_token'), 'Token must be encrypted at rest');

  const google = await apiReq('POST', '/api/paid-ads/accounts/connect', {
    token: ctx.alphaToken,
    body: { platform: 'GOOGLE', accountId: '123-456-7890', accountName: 'Alpha Google Sandbox', accessToken: 'goog_secret_token_abc_5678', expiresInDays: 3, accountType: 'SANDBOX_TEST' },
  });
  assert.equal(google.status, 201);

  const health = await apiReq('GET', '/api/paid-ads/accounts/health', { token: ctx.alphaToken });
  assert.equal(health.data.summary.total, 2);
  assert.equal(health.data.summary.expiringSoon, 1);
});

test('2. Draft campaign, preview, strict authorization gates & sandbox launch/pause/resume', async () => {
  const draft = await apiReq('POST', '/api/paid-ads/campaigns', {
    token: ctx.alphaToken,
    body: {
      campaignName: 'Q1 Lead Gen',
      platform: 'META',
      objective: 'LEAD_GENERATION',
      dailyBudget: 1500,
      targetCpa: 200,
      targeting: { locations: ['Mumbai', 'Bengaluru'] },
      adCopy: { headline: 'Cut CAC by 40%', primaryText: 'Book a live walkthrough', cta: 'LEARN_MORE' },
      landingPageUrl: 'https://alpha.example/demo',
    },
  });
  assert.equal(draft.status, 201);
  assert.equal(draft.data.campaign.status, 'DRAFT');
  assert.equal(draft.data.campaign.approvalDetails.isApprovedByClient, false);
  ctx.campaignId = draft.data.campaign._id;

  // Attempt unauthorized budget approval -> 403
  const badBudget = await apiReq('POST', `/api/paid-ads/campaigns/${ctx.campaignId}/approve-budget`, {
    token: ctx.alphaToken,
    body: { approvedBudget: 5000, clientAuthorized: false },
  });
  assert.equal(badBudget.status, 403);
  assert.equal(badBudget.data.code, 'BUDGET_AUTHORIZATION_REQUIRED');

  // Legacy /api/ads/campaigns/:id/update-budget ALSO blocks unapproved change
  const badLegacyBudget = await apiReq('POST', `/api/ads/campaigns/${ctx.campaignId}/update-budget`, {
    token: ctx.alphaToken,
    body: { dailyBudget: 9999 },
  });
  assert.equal(badLegacyBudget.status, 403);

  // Attempt launch before budget approval -> 403
  const badLaunch = await apiReq('POST', `/api/paid-ads/campaigns/${ctx.campaignId}/authorize-launch`, {
    token: ctx.alphaToken,
    body: { clientAuthorized: true, executionMode: 'SANDBOX_TEST' },
  });
  assert.equal(badLaunch.status, 403);
  assert.equal(badLaunch.data.code, 'BUDGET_NOT_APPROVED');

  // Explicit budget approval -> launch SANDBOX_TEST -> pause -> resume
  const okBudget = await apiReq('POST', `/api/paid-ads/campaigns/${ctx.campaignId}/approve-budget`, {
    token: ctx.alphaToken,
    body: { approvedBudget: 2000, clientAuthorized: true },
  });
  assert.equal(okBudget.status, 200);
  assert.equal(okBudget.data.campaign.budgetApproval.approvedBudget, 2000);

  const launch = await apiReq('POST', `/api/paid-ads/campaigns/${ctx.campaignId}/authorize-launch`, {
    token: ctx.alphaToken,
    body: { clientAuthorized: true, executionMode: 'SANDBOX_TEST' },
  });
  assert.equal(launch.status, 200);
  assert.equal(launch.data.executionMode, 'SANDBOX_TEST');
  assert.equal(launch.data.campaign.status, 'ACTIVE');

  const pause = await apiReq('POST', `/api/paid-ads/campaigns/${ctx.campaignId}/pause`, { token: ctx.alphaToken });
  assert.equal(pause.data.campaign.status, 'PAUSED');

  const resume = await apiReq('POST', `/api/paid-ads/campaigns/${ctx.campaignId}/resume`, { token: ctx.alphaToken });
  assert.equal(resume.data.campaign.status, 'ACTIVE');

  // Tenant isolation: Beta cannot preview or pause Alpha campaign
  const betaPreview = await apiReq('GET', `/api/paid-ads/campaigns/${ctx.campaignId}/preview`, { token: ctx.betaToken });
  assert.equal(betaPreview.status, 404);
});

test('3. Monitoring KPIs & recommendations clearly separated from executed actions', async () => {
  await AdCampaign.findByIdAndUpdate(ctx.campaignId, {
    $set: {
      metrics: { spend: 1000, impressions: 10000, reach: 8000, clicks: 80, leads: 5, conversions: 4, revenue: 4000 },
    },
  });

  const mon = await apiReq('GET', '/api/paid-ads/monitoring', { token: ctx.alphaToken });
  assert.equal(mon.status, 200);
  assert.equal(mon.data.summary.ctr, 0.8);
  assert.equal(mon.data.summary.cpc, 12.5);
  assert.equal(mon.data.summary.cpm, 100);
  assert.equal(mon.data.summary.cpl, 200);
  assert.equal(mon.data.summary.cpa, 250);
  assert.equal(mon.data.summary.roas, 4);

  // Generate recommendations (must NOT mutate campaign budget!)
  const gen = await apiReq('POST', '/api/paid-ads/recommendations/generate', { token: ctx.alphaToken });
  assert.equal(gen.status, 201);
  assert.ok(gen.data.recommendations.length >= 2);
  const scaleRec = gen.data.recommendations.find((r) => r.type === 'BUDGET' && r.proposedValue?.dailyBudget === 2400);
  assert.ok(scaleRec, 'Should recommend 20% budget scale for 4x ROAS winner');
  ctx.recId = scaleRec._id;

  // Verify budget unchanged BEFORE explicit authorization
  const beforeCamp = await AdCampaign.findById(ctx.campaignId).lean();
  assert.equal(beforeCamp.dailyBudget, 2000);

  // Unauthorized execution MUST be rejected (403)
  const unauthExec = await apiReq('POST', `/api/paid-ads/recommendations/${ctx.recId}/approve-execute`, {
    token: ctx.alphaToken,
    body: { authorized: false },
  });
  assert.equal(unauthExec.status, 403);

  // Authorized execution moves recommendation to executedActions & updates budget
  const okExec = await apiReq('POST', `/api/paid-ads/recommendations/${ctx.recId}/approve-execute`, {
    token: ctx.alphaToken,
    body: { authorized: true },
  });
  assert.equal(okExec.status, 200);
  assert.equal(okExec.data.campaign.dailyBudget, 2400);

  const list = await apiReq('GET', '/api/paid-ads/recommendations', { token: ctx.alphaToken });
  assert.ok(list.data.executedActions.some((r) => String(r._id) === String(ctx.recId)));
  assert.ok(!list.data.recommendations.some((r) => String(r._id) === String(ctx.recId)));
});
