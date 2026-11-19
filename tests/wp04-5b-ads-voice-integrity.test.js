/**
 * tests/wp04-5b-ads-voice-integrity.test.js
 * 
 * Verification Test Suite for Milestone WP-04.5B:
 * Paid Ads & Maya Voice Closer Integrity + 100% Zero-Key LLM Intelligence
 * 
 * Coverage:
 * 1. Paid Ads Metrics: Honest Zero ROAS and CPL on Zero Spend (zero 3.65 hardcodes)
 * 2. Paid Ads Metrics: Exact MongoDB-calculated ROAS and CPL from spend & attributed leads
 * 3. Paid Ads Lead Sync: Authentication & Cross-Tenant Access Control (401 & 403)
 * 4. Paid Ads Lead Sync: Honest AWAITING_META_OAUTH status when unconfigured
 * 5. Paid Ads Lead Sync: Workspace-scoped deduplication
 * 6. Creative Fatigue Self-Healing: Tenancy enforcement & autonomous LLM copy regeneration
 * 7. Voice Tenancy & Security: Cross-tenant call isolation on detail, takeover, whisper, end, analyze
 * 8. Voice Dispatch & Webhook Integrity: Zero fabricated transcripts or fake durations
 * 9. Voice Call Analysis: HTTP 400 NO_TRANSCRIPT_AVAILABLE rejection on empty transcripts
 * 10. Voice Call Analysis: Autonomous LLM analysis on real speech transcript
 * 11. Voice Script Generation: Dynamic sales script grounded in business context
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
import { Lead } from '../src/models/Lead.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdCreative } from '../src/models/AdCreative.js';
import { AdOptimizationLog } from '../src/models/AdOptimizationLog.js';
import { CallLog } from '../src/models/CallLog.js';
import { signToken } from '../src/config/jwt.js';
import adsRoutes from '../src/routes/adsRoutes.js';
import { voiceRoutes } from '../src/routes/voiceRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = null;
let serverInstance = null;
const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('WP-04.5B: Paid Ads & Maya Voice Closer Integrity', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let tokenAlpha = null;
  let tokenBeta = null;
  let headersAlpha = null;
  let headersBeta = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    leadIds: [],
    campaignIds: [],
    creativeIds: [],
    optimizationLogIds: [],
    callLogIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const nonce = Date.now();
    const salt = await bcrypt.genSalt(10);
    const pwdHash = await bcrypt.hash('SecurePassword123!', salt);

    // 1. Create Workspace Alpha
    wsAlpha = await Workspace.create({
      name: `AdsVoice Alpha ${nonce}`,
      domain: `adsvoice-alpha-${nonce}.com`,
      slug: `adsvoice-alpha-${nonce}`,
      industry: 'Enterprise B2B',
      businessCategory: 'Autonomous Software',
      businessUrl: `https://adsvoice-alpha-${nonce}.com`,
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    userAlpha = await User.create({
      name: 'Alpha Founder',
      email: `founder_${nonce}@alpha.com`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
      workspaces: [wsAlpha._id],
    });
    cleanup.userIds.push(userAlpha._id);

    await Wallet.create({
      workspaceId: wsAlpha._id,
      balanceUSD: 1000.0,
      lifetimeCreditedUSD: 1000.0,
    });

    // 2. Create Workspace Beta (Cross-tenant testing)
    wsBeta = await Workspace.create({
      name: `AdsVoice Beta ${nonce}`,
      domain: `adsvoice-beta-${nonce}.com`,
      slug: `adsvoice-beta-${nonce}`,
      industry: 'Healthcare Tech',
      businessCategory: 'Medical Devices',
      businessUrl: `https://adsvoice-beta-${nonce}.com`,
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    userBeta = await User.create({
      name: 'Beta Founder',
      email: `founder_${nonce}@beta.com`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
      workspaces: [wsBeta._id],
    });
    cleanup.userIds.push(userBeta._id);

    await Wallet.create({
      workspaceId: wsBeta._id,
      balanceUSD: 500.0,
      lifetimeCreditedUSD: 500.0,
    });

    // 3. Tokens & Headers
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

    // 4. Mount ephemeral Express server
    const app = express();
    app.use(express.json());
    app.use('/api/ads', adsRoutes);
    app.use('/api/voice', voiceRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
    await AdCampaign.deleteMany({ _id: { $in: cleanup.campaignIds } });
    await AdCreative.deleteMany({ _id: { $in: cleanup.creativeIds } });
    await AdOptimizationLog.deleteMany({ _id: { $in: cleanup.optimizationLogIds } });
    await CallLog.deleteMany({ _id: { $in: cleanup.callLogIds } });
    await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    await User.deleteMany({ _id: { $in: cleanup.userIds } });
    await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    await mongoose.disconnect();
  });

  // -------------------------------------------------------------------------
  // 1. PAID ADS METRICS INTEGRITY & ROAS MATH
  // -------------------------------------------------------------------------

  it('1. Returns honest zero ROAS and CPA on workspace with zero spend (never 3.65)', async () => {
    const res = await fetch(`${API_BASE}/api/ads/metrics/${wsAlpha._id}`, {
      method: 'GET',
      headers: headersAlpha,
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.metrics.totalSpend, 0);
    assert.equal(data.metrics.attributedRevenue, 0);
    assert.equal(data.metrics.blendedRoas, 0);
    assert.equal(data.metrics.roas, 0);
    assert.equal(data.metrics.blendedCpa, 0);
    assert.equal(data.metrics.cpl, 0);
    assert.notEqual(data.metrics.blendedRoas, 3.65);
  });

  it('2. Accurately calculates ROAS and CPL from MongoDB spend and attributed deal revenue', async () => {
    // Create campaign with $500 spend
    const campaign = await AdCampaign.create({
      workspaceId: wsAlpha._id,
      campaignName: 'Q4 High-Intent Lead Gen',
      platform: 'META',
      objective: 'LEAD_GENERATION',
      status: 'ACTIVE',
      dailyBudget: 100,
      totalSpend: 500,
      metrics: {
        spend: 500,
        impressions: 12000,
        clicks: 450,
        conversions: 10,
        roas: 0,
        cpa: 50,
        ctr: 3.75,
      },
    });
    cleanup.campaignIds.push(campaign._id);

    // Create 2 attributed leads with deal values ($1200 + $800 = $2000)
    const lead1 = await Lead.create({
      workspaceId: wsAlpha._id,
      name: 'Deal Lead 1',
      email: `deal1_${Date.now()}@example.com`,
      source: 'META_ADS',
      dealValue: 1200,
      stage: 'Qualified',
    });
    cleanup.leadIds.push(lead1._id);

    const lead2 = await Lead.create({
      workspaceId: wsAlpha._id,
      name: 'Deal Lead 2',
      email: `deal2_${Date.now()}@example.com`,
      source: 'META_ADS',
      dealValue: 800,
      stage: 'Demo_Booked',
    });
    cleanup.leadIds.push(lead2._id);

    const res = await fetch(`${API_BASE}/api/ads/metrics/${wsAlpha._id}`, {
      method: 'GET',
      headers: headersAlpha,
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.metrics.totalSpend, 500);
    assert.equal(data.metrics.attributedRevenue, 2000);
    assert.equal(data.metrics.blendedRoas, 4.0); // 2000 / 500 = 4.00
    assert.equal(data.metrics.roas, 4.0);
    assert.equal(data.metrics.adLeadsCount, 2);
    assert.equal(data.metrics.cpl, 250); // 500 / 2 = 250
  });

  // -------------------------------------------------------------------------
  // 2. PAID ADS LEAD FORM SYNC (POST /api/ads/sync-leads)
  // -------------------------------------------------------------------------

  it('3. Rejects unauthenticated sync-leads calls with HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ads/sync-leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: wsAlpha._id }),
    });

    assert.equal(res.status, 401);
  });

  it('4. Rejects cross-tenant sync-leads calls with HTTP 403', async () => {
    const res = await fetch(`${API_BASE}/api/ads/sync-leads`, {
      method: 'POST',
      headers: headersBeta,
      body: JSON.stringify({ workspaceId: wsAlpha._id }),
    });

    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(data.code, 'FORBIDDEN_WORKSPACE_ACCESS');
  });

  it('5. Returns honest AWAITING_META_OAUTH status when Meta credentials are not connected', async () => {
    const res = await fetch(`${API_BASE}/api/ads/sync-leads`, {
      method: 'POST',
      headers: headersAlpha,
      body: JSON.stringify({ workspaceId: wsAlpha._id }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.status, 'AWAITING_META_OAUTH');
    assert.equal(data.syncedCount, 0);
    assert.equal(data.deduplicatedCount, 0);
  });

  it('6. Ingests leads and performs workspace-scoped deduplication correctly', async () => {
    const uniqueEmail = `metasnyc_${Date.now()}@tenantalpha.com`;
    const payload = {
      workspaceId: wsAlpha._id,
      leads: [
        {
          name: 'Sarah Connor',
          email: uniqueEmail,
          phone: '+15550198273',
          company: 'Cyberdyne Resistance',
        },
        {
          name: 'Kyle Reese',
          email: `kyle_${Date.now()}@tenantalpha.com`,
          phone: '+15550198274',
          company: 'Tech Noir',
        },
      ],
    };

    // First ingestion: 2 leads should sync
    const res1 = await fetch(`${API_BASE}/api/ads/sync-leads`, {
      method: 'POST',
      headers: headersAlpha,
      body: JSON.stringify(payload),
    });

    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.success, true);
    assert.equal(data1.status, 'SYNCED');
    assert.equal(data1.syncedCount, 2);
    assert.equal(data1.deduplicatedCount, 0);

    if (data1.leads) {
      data1.leads.forEach((l) => cleanup.leadIds.push(l._id));
    }

    // Second ingestion: Identical payload should be 100% deduplicated
    const res2 = await fetch(`${API_BASE}/api/ads/sync-leads`, {
      method: 'POST',
      headers: headersAlpha,
      body: JSON.stringify(payload),
    });

    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.syncedCount, 0);
    assert.equal(data2.deduplicatedCount, 2);

    // Cross-tenant independence: Same email in Beta workspace is allowed
    const resBeta = await fetch(`${API_BASE}/api/ads/sync-leads`, {
      method: 'POST',
      headers: headersBeta,
      body: JSON.stringify({
        workspaceId: wsBeta._id,
        leads: [
          {
            name: 'Sarah Connor Beta',
            email: uniqueEmail,
            phone: '+15550198273',
            company: 'Independent Beta Co',
          },
        ],
      }),
    });

    assert.equal(resBeta.status, 200);
    const dataBeta = await resBeta.json();
    assert.equal(dataBeta.syncedCount, 1);
    assert.equal(dataBeta.deduplicatedCount, 0);
    if (dataBeta.leads) {
      dataBeta.leads.forEach((l) => cleanup.leadIds.push(l._id));
    }
  });

  // -------------------------------------------------------------------------
  // 3. CREATIVE FATIGUE SELF-HEALING (POST /api/ads/creatives/:id/fatigue-heal)
  // -------------------------------------------------------------------------

  it('7. Enforces tenancy on creative fatigue healing (cross-tenant returns HTTP 403)', async () => {
    const campaign = await AdCampaign.create({
      workspaceId: wsAlpha._id,
      campaignName: 'Fatigue Test Camp 1',
      platform: 'META',
      objective: 'LEAD_GENERATION',
      dailyBudget: 100,
    });
    cleanup.campaignIds.push(campaign._id);

    const creative = await AdCreative.create({
      workspaceId: wsAlpha._id,
      campaignId: campaign._id,
      headline: 'Old Fatigued Headline',
      primaryText: 'Old fatigued body copy that has stopped converting.',
      ctaText: 'Learn More',
      platformFormat: 'META_FEED',
      isFatigued: true,
      ctrScore: 0.9,
    });
    cleanup.creativeIds.push(creative._id);

    const res = await fetch(`${API_BASE}/api/ads/creatives/${creative._id}/fatigue-heal`, {
      method: 'POST',
      headers: headersBeta, // Beta user trying to heal Alpha creative
    });

    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(data.error, 'FORBIDDEN_WORKSPACE_ACCESS');
  });

  it('8. Autonomously regenerates fatigued copy using LlmGatewayService and updates audit logs', async () => {
    const campaign = await AdCampaign.create({
      workspaceId: wsAlpha._id,
      campaignName: 'Fatigue Test Camp 2',
      platform: 'META',
      objective: 'LEAD_GENERATION',
      dailyBudget: 100,
    });
    cleanup.campaignIds.push(campaign._id);

    const creative = await AdCreative.create({
      workspaceId: wsAlpha._id,
      campaignId: campaign._id,
      headline: 'Tired Banner Hook',
      primaryText: 'This copy has declining impressions and high CPA.',
      ctaText: 'Book Call',
      platformFormat: 'META_FEED',
      isFatigued: true,
      ctrScore: 0.8,
    });
    cleanup.creativeIds.push(creative._id);

    const res = await fetch(`${API_BASE}/api/ads/creatives/${creative._id}/fatigue-heal`, {
      method: 'POST',
      headers: headersAlpha,
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.result);
    assert.notEqual(data.result.healedHeadline, 'Tired Banner Hook');

    // Verify DB state
    const updated = await AdCreative.findById(creative._id);
    assert.equal(updated.isFatigued, false);
    assert.ok(updated.healingHistory.length > 0);
    assert.equal(updated.healingHistory[0].previousHeadline, 'Tired Banner Hook');

    if (data.result.optimizationLogId) {
      cleanup.optimizationLogIds.push(data.result.optimizationLogId);
    }
  });

  // -------------------------------------------------------------------------
  // 4. MAYA VOICE CLOSER TENANCY & TRANSCRIPT INTEGRITY
  // -------------------------------------------------------------------------

  it('9. Rejects unauthenticated and cross-tenant access to voice call endpoints', async () => {
    const callLogAlpha = await CallLog.create({
      workspaceId: wsAlpha._id,
      callId: `call_tenancy_${Date.now()}`,
      direction: 'OUTBOUND',
      fromNumber: '+1 (800) 555-0199',
      toNumber: '+14155552671',
      status: 'completed',
      durationSeconds: 45,
      transcript: [{ role: 'assistant', content: 'Hello' }],
    });
    cleanup.callLogIds.push(callLogAlpha._id);

    // 1. Unauthenticated detail query -> 401
    const resNoAuth = await fetch(`${API_BASE}/api/voice/calls/detail/${callLogAlpha.callId}`, {
      method: 'GET',
    });
    assert.equal(resNoAuth.status, 401);

    // 2. Cross-tenant detail query -> 403
    const resCrossDetail = await fetch(`${API_BASE}/api/voice/calls/detail/${callLogAlpha.callId}`, {
      method: 'GET',
      headers: headersBeta,
    });
    assert.equal(resCrossDetail.status, 403);
    const dataCross = await resCrossDetail.json();
    assert.equal(dataCross.code, 'FORBIDDEN_WORKSPACE_ACCESS');

    // 3. Cross-tenant takeover -> 403
    const resCrossTakeover = await fetch(`${API_BASE}/api/voice/calls/${callLogAlpha.callId}/takeover`, {
      method: 'POST',
      headers: headersBeta,
      body: JSON.stringify({ repName: 'Malicious Intruder' }),
    });
    assert.equal(resCrossTakeover.status, 403);

    // 4. Cross-tenant whisper -> 403
    const resCrossWhisper = await fetch(`${API_BASE}/api/voice/calls/${callLogAlpha.callId}/whisper`, {
      method: 'POST',
      headers: headersBeta,
      body: JSON.stringify({ whisperMessage: 'Should be blocked' }),
    });
    assert.equal(resCrossWhisper.status, 403);

    // 5. Cross-tenant end -> 403
    const resCrossEnd = await fetch(`${API_BASE}/api/voice/calls/${callLogAlpha.callId}/end`, {
      method: 'POST',
      headers: headersBeta,
    });
    assert.equal(resCrossEnd.status, 403);
  });

  it('10. Never generates fake pre-populated transcripts on live call initiation', async () => {
    const res = await fetch(`${API_BASE}/api/voice/simulate-live-call`, {
      method: 'POST',
      headers: headersAlpha,
      body: JSON.stringify({ workspaceId: wsAlpha._id }),
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.callLog.durationSeconds, 0);
    assert.deepEqual(data.callLog.transcript, []); // Must be clean empty array
    cleanup.callLogIds.push(data.callLog._id);
  });

  // -------------------------------------------------------------------------
  // 5. MAYA VOICE CALL ANALYSIS (POST /api/voice/calls/:id/analyze)
  // -------------------------------------------------------------------------

  it('11. Rejects call analysis with HTTP 400 when call has no speech transcript', async () => {
    const emptyCall = await CallLog.create({
      workspaceId: wsAlpha._id,
      callId: `call_empty_${Date.now()}`,
      direction: 'OUTBOUND',
      fromNumber: '+1 (800) 555-0199',
      toNumber: '+14155552672',
      status: 'in-progress',
      durationSeconds: 0,
      transcript: [],
    });
    cleanup.callLogIds.push(emptyCall._id);

    const res = await fetch(`${API_BASE}/api/voice/calls/${emptyCall.callId}/analyze`, {
      method: 'POST',
      headers: headersAlpha,
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(data.code, 'NO_TRANSCRIPT_AVAILABLE');
  });

  it('12. Rejects call analysis with HTTP 403 on cross-tenant call', async () => {
    const callLogAlpha = await CallLog.create({
      workspaceId: wsAlpha._id,
      callId: `call_alpha_${Date.now()}`,
      direction: 'OUTBOUND',
      fromNumber: '+1 (800) 555-0199',
      toNumber: '+14155552673',
      status: 'completed',
      durationSeconds: 65,
      transcript: [
        { role: 'assistant', content: 'Hi, Maya here.' },
        { role: 'user', content: 'Hello, looking forward to our call.' },
      ],
    });
    cleanup.callLogIds.push(callLogAlpha._id);

    const res = await fetch(`${API_BASE}/api/voice/calls/${callLogAlpha.callId}/analyze`, {
      method: 'POST',
      headers: headersBeta,
    });

    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.code, 'FORBIDDEN_WORKSPACE_ACCESS');
  });

  it('13. Autonomously analyzes call transcript via LlmGatewayService and updates CallLog', async () => {
    const realCall = await CallLog.create({
      workspaceId: wsAlpha._id,
      callId: `call_real_${Date.now()}`,
      direction: 'OUTBOUND',
      fromNumber: '+1 (800) 555-0199',
      toNumber: '+14155552674',
      status: 'completed',
      durationSeconds: 95,
      transcript: [
        { role: 'assistant', content: 'Hi, this is Maya with VYUHOX. How is your team currently scaling pipeline?' },
        { role: 'user', content: 'We are struggling with manual outbound SDR productivity. Budget is around $5,000 monthly.' },
        { role: 'assistant', content: 'Our autonomous agents can replace manual cold calling with sub-second response times. Can we schedule a demo Friday at 2pm?' },
        { role: 'user', content: 'Friday 2pm works great. Please send the invite.' },
      ],
    });
    cleanup.callLogIds.push(realCall._id);

    const res = await fetch(`${API_BASE}/api/voice/calls/${realCall.callId}/analyze`, {
      method: 'POST',
      headers: headersAlpha,
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.analysis);
    assert.ok(data.analysis.summary);
    assert.ok(data.analysis.qualificationScore >= 0);

    // Verify DB persistence
    const updated = await CallLog.findById(realCall._id);
    assert.ok(updated.aiSummary);
    assert.ok(updated.metadata?.analysis);
  });

  // -------------------------------------------------------------------------
  // 6. MAYA VOICE SCRIPT GENERATION (POST /api/voice/generate-script)
  // -------------------------------------------------------------------------

  it('14. Formulates dynamic Maya sales script grounded in business context', async () => {
    const res = await fetch(`${API_BASE}/api/voice/generate-script`, {
      method: 'POST',
      headers: headersAlpha,
      body: JSON.stringify({
        workspaceId: wsAlpha._id,
        targetAudience: 'Chief Revenue Officers',
        objective: 'QUALIFY_ENTERPRISE_PIPELINE',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.script);
    assert.ok(data.script.openingHook);
    assert.ok(Array.isArray(data.script.qualifyingQuestions));
    assert.ok(data.script.qualifyingQuestions.length > 0);
  });
});
