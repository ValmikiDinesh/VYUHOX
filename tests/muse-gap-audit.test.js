/**
 * tests/muse-gap-audit.test.js
 *
 * Targeted Muse Gap-Only Addendum Test Suite.
 * Runs exclusively against local isolated `vyuhox_test` replica set with full teardown.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Lead } from '../src/models/Lead.js';
import { Quote } from '../src/models/Quote.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { ConsentLedger } from '../src/models/ConsentLedger.js';
import { DripSequence } from '../src/models/DripSequence.js';
import { PlaybookExecutionLog } from '../src/models/PlaybookExecutionLog.js';
import { Message } from '../src/models/Message.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdOptimizationLog } from '../src/models/AdOptimizationLog.js';
import { Appointment } from '../src/models/Appointment.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { PublicInquiry } from '../src/models/PublicInquiry.js';
import { SupportTicket } from '../src/models/SupportTicket.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { signToken } from '../src/config/jwt.js';

import publicRoutes from '../src/routes/publicRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';
import complianceRoutes from '../src/routes/complianceRoutes.js';
import adminMediaRoutes from '../src/routes/adminMediaRoutes.js';

import { UniversalBusinessContext } from '../src/services/ai/UniversalBusinessContext.js';
import { CreativeDirectorAgent } from '../src/services/ads/CreativeDirectorAgent.js';
import { AdOptimizerEngine } from '../src/cron/adOptimizer.js';
import { dncComplianceService } from '../src/services/compliance/DNCComplianceService.js';
import { SpeedToLeadEngine } from '../src/services/voice/SpeedToLeadEngine.js';
import { AutonomousPlaybookEngine } from '../src/services/playbooks/AutonomousPlaybookEngine.js';
import { QuotePaymentBridgeService } from '../src/services/playbooks/QuotePaymentBridgeService.js';
import { processActiveDripSequences } from '../src/cron/dripSequenceCron.js';
import { calendarService } from '../src/services/calendar/CalendarService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';
process.env.DISABLE_EXTERNAL_NOTIFICATIONS = 'true';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

let serverInstance = null;
let API_BASE = null;

describe('Muse Gap-Only Addendum Verification Suite', () => {
  const created = {
    wsIds: [],
    userIds: [],
    inquiryIds: [],
    ticketIds: [],
  };

  let ws;
  let owner;
  let admin;
  let headersOwner;
  let headersAdmin;
  let originalGlobalConfig = null;

  before(async () => {
    await mongoose.connect(TEST_MONGODB_URI);

    originalGlobalConfig = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();

    const app = express();
    app.use(express.json());
    app.use('/api/public', publicRoutes);
    app.use('/api/strategy', strategyRoutes);
    app.use('/api/compliance', complianceRoutes);
    app.use('/api/admin', adminMediaRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        const addr = serverInstance.address();
        API_BASE = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const nonce = Date.now();
    const passwordHash = await bcrypt.hash('MuseGapPass#2026', 10);

    ws = await Workspace.create({
      name: `Muse Gap Brand ${nonce}`,
      slug: `muse-gap-${nonce}`,
      domain: 'musegap.example.in',
      businessUrl: 'https://musegap.example.in',
      industry: 'D2C Apparel',
      billingCountry: 'IN',
      billingRegion: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
    });
    created.wsIds.push(ws._id);

    owner = await User.create({
      name: 'Muse Owner',
      email: `muse-owner-${nonce}@vyuhox.test`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: ws._id,
      isActive: true,
    });
    admin = await User.create({
      name: 'Muse SuperAdmin',
      email: `muse-admin-${nonce}@vyuhox.test`,
      passwordHash,
      role: 'superadmin',
      workspaceId: ws._id,
      isActive: true,
    });
    created.userIds.push(owner._id, admin._id);

    const tokOwner = signToken({ userId: owner._id, role: owner.role, tokenVersion: 0 });
    const tokAdmin = signToken({ userId: admin._id, role: admin.role, tokenVersion: 0 });
    headersOwner = {
      Authorization: `Bearer ${tokOwner}`,
      'x-workspace-id': String(ws._id),
      'Content-Type': 'application/json',
    };
    headersAdmin = {
      Authorization: `Bearer ${tokAdmin}`,
      'Content-Type': 'application/json',
    };
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }

    if (created.wsIds.length > 0) {
      await Promise.all([
        Workspace.deleteMany({ _id: { $in: created.wsIds } }),
        BusinessBrain.deleteMany({ workspaceId: { $in: created.wsIds } }),
        GtmStrategy.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Lead.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Quote.deleteMany({ workspaceId: { $in: created.wsIds } }),
        ConsentLedger.deleteMany({ workspaceId: { $in: created.wsIds } }),
        DripSequence.deleteMany({ workspaceId: { $in: created.wsIds } }),
        PlaybookExecutionLog.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Message.deleteMany({ workspaceId: { $in: created.wsIds } }),
        AdCampaign.deleteMany({ workspaceId: { $in: created.wsIds } }),
        AdOptimizationLog.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Appointment.deleteMany({ workspaceId: { $in: created.wsIds } }),
      ]);
    }
    if (created.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: created.userIds } });
    }
    if (created.inquiryIds.length > 0) {
      await PublicInquiry.deleteMany({ _id: { $in: created.inquiryIds } });
    }
    if (created.ticketIds.length > 0) {
      await SupportTicket.deleteMany({ _id: { $in: created.ticketIds } });
    }
    await AuditLog.deleteMany({ actionType: 'REGIONAL_PRICING_UPDATED' });

    if (originalGlobalConfig) {
      await PlatformConfig.replaceOne({ configKey: 'GLOBAL_CONFIG' }, originalGlobalConfig, { upsert: true });
    } else {
      await PlatformConfig.deleteOne({ configKey: 'GLOBAL_CONFIG' });
    }

    await mongoose.disconnect();
  });

  it('1. Business Brain fact confidence, manual approval gate, and STALE_BUSINESS_BRAIN generation block', async () => {
    // Seed a low-confidence fact (auto-staged PENDING_REVIEW) + strict staleness policy
    const lowRes = await fetch(`${API_BASE}/api/strategy/facts/${ws._id}`, {
      method: 'POST',
      headers: headersOwner,
      body: JSON.stringify({
        claim: 'Free lifetime garment replacement warranty',
        category: 'POLICY',
        confidenceScore: 0.45,
        stalenessPolicy: {
          maxAgeDays: 30,
          minFactConfidence: 0.7,
          blockStaleGeneration: true,
        },
      }),
    });
    assert.equal(lowRes.status, 201);
    const lowBody = await lowRes.json();
    assert.equal(lowBody.fact.approvalStatus, 'PENDING_REVIEW');

    // Seed a high-confidence verified fact (auto APPROVED)
    const highRes = await fetch(`${API_BASE}/api/strategy/facts/${ws._id}`, {
      method: 'POST',
      headers: headersOwner,
      body: JSON.stringify({
        claim: 'OEKO-TEX certified bamboo-modal breathable fabric',
        category: 'OFFERING',
        confidenceScore: 0.94,
      }),
    });
    assert.equal(highRes.status, 201);
    const highBody = await highRes.json();
    assert.equal(highBody.fact.approvalStatus, 'APPROVED');

    // GET facts verifies confidence gating before manual override
    const listRes = await fetch(`${API_BASE}/api/strategy/facts/${ws._id}`, { headers: headersOwner });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    const lowEntry = listBody.facts.find((f) => String(f._id) === String(lowBody.fact._id));
    const highEntry = listBody.facts.find((f) => String(f._id) === String(highBody.fact._id));
    assert.equal(lowEntry.isEligibleForAi, false);
    assert.equal(highEntry.isEligibleForAi, true);

    // Manually approve & raise confidence on the pending fact
    const patchRes = await fetch(`${API_BASE}/api/strategy/facts/${ws._id}/${lowBody.fact._id}`, {
      method: 'PATCH',
      headers: headersOwner,
      body: JSON.stringify({ approvalStatus: 'APPROVED', confidenceScore: 0.88 }),
    });
    assert.equal(patchRes.status, 200);

    // Fresh intelligence succeeds and includes approvedFacts
    const freshCtx = await UniversalBusinessContext.getCompleteIntelligence(ws._id);
    assert.equal(freshCtx.isBrainStale, false);
    assert.equal(freshCtx.approvedFacts.length, 2);

    // Age brain 60 days past 30-day maxAgeDays and confirm CreativeDirectorAgent throws STALE_BUSINESS_BRAIN
    const staleDate = new Date(Date.now() - 60 * 86400000);
    await BusinessBrain.updateOne(
      { workspaceId: ws._id },
      { $set: { 'stalenessPolicy.lastRefreshedAt': staleDate } }
    );

    const staleCtx = await UniversalBusinessContext.getCompleteIntelligence(ws._id);
    assert.equal(staleCtx.isBrainStale, true);
    assert.equal(staleCtx.blockStaleGeneration, true);

    await assert.rejects(
      () => CreativeDirectorAgent.planAndDraftCampaign({ workspaceId: ws._id, platform: 'META_FEED' }),
      (err) => err && err.code === 'STALE_BUSINESS_BRAIN'
    );

    // Restore fresh timestamp so downstream tests remain unaffected
    await BusinessBrain.updateOne(
      { workspaceId: ws._id },
      { $set: { 'stalenessPolicy.lastRefreshedAt': new Date(), 'stalenessPolicy.blockStaleGeneration': false } }
    );
  });

  it('2. Dynamic Goal Discovery, immutable Goal Versioning & AdOptimizer minimum statistical / cooldown gates', async () => {
    await GtmStrategy.create({
      workspaceId: ws._id,
      status: 'ACTIVE',
      businessName: 'Muse Gap Brand',
      targetUrl: 'https://musegap.example.in',
      analysisResult: { executiveSummary: 'D2C Retention & Acquisition Strategy' },
      executiveSummary: 'D2C Retention & Acquisition Strategy',
    });

    const discRes = await fetch(`${API_BASE}/api/strategy/goals/${ws._id}?discover=true`, { headers: headersOwner });
    assert.equal(discRes.status, 200);
    const discBody = await discRes.json();
    assert.equal(discBody.goals.length, 3);
    assert.equal(discBody.currentGoalVersion, 1);
    assert.equal(discBody.goalVersions.length, 1);

    // Edit goals -> increments currentGoalVersion & keeps v1 immutable snapshot
    const putRes = await fetch(`${API_BASE}/api/strategy/goals/${ws._id}`, {
      method: 'PUT',
      headers: headersOwner,
      body: JSON.stringify({
        rationale: 'Raise monthly lead target for festive campaign',
        goals: [
          { title: 'Qualified Festive Leads', metric: 'LEADS', targetValue: 120, unit: 'leads', status: 'ACTIVE' },
        ],
      }),
    });
    assert.equal(putRes.status, 200);
    const putBody = await putRes.json();
    assert.equal(putBody.currentGoalVersion, 2);
    assert.equal(putBody.goalVersions.length, 2);
    assert.equal(putBody.goalVersions[0].version, 1);
    assert.equal(putBody.goalVersions[0].snapshot.length, 3);
    assert.equal(putBody.goalVersions[1].version, 2);
    assert.equal(putBody.goalVersions[1].snapshot[0].targetValue, 120);

    // AdOptimizer statistical gates:
    // (a) Low-sample underperformer (50 impressions, 2 clicks) MUST NOT be killed yet
    const lowSampleLoser = await AdCampaign.create({
      workspaceId: ws._id,
      campaignName: 'Early Learning Loser',
      platform: 'META',
      objective: 'CONVERSIONS',
      status: 'ACTIVE',
      dailyBudget: 1000,
      targetCpa: 200,
      metrics: { spend: 600, conversions: 0, impressions: 50, clicks: 2, roas: 0, ctr: 4.0 },
    });

    // (b) High-sample underperformer (600 impressions, 25 clicks, spend > 2*targetCpa, 0 conv) MUST be killed
    const highSampleLoser = await AdCampaign.create({
      workspaceId: ws._id,
      campaignName: 'Proven Burn Campaign',
      platform: 'META',
      objective: 'CONVERSIONS',
      status: 'ACTIVE',
      dailyBudget: 1000,
      targetCpa: 200,
      metrics: { spend: 550, conversions: 0, impressions: 600, clicks: 25, roas: 0, ctr: 4.1 },
    });

    // (c) Recent winner (< 12h cooldown) MUST NOT scale yet
    const recentWinner = await AdCampaign.create({
      workspaceId: ws._id,
      campaignName: 'Cooldown Winner',
      platform: 'META',
      objective: 'CONVERSIONS',
      status: 'ACTIVE',
      dailyBudget: 1000,
      targetCpa: 200,
      lastOptimizedAt: new Date(Date.now() - 2 * 3600 * 1000),
      metrics: { spend: 1200, conversions: 7, impressions: 2500, clicks: 80, roas: 4.1, ctr: 3.2 },
    });

    // (d) Eligible winner (> 12h cooldown, spend >= dailyBudget, ROAS >= 3.0, conv >= 5) MUST scale +15%
    const readyWinner = await AdCampaign.create({
      workspaceId: ws._id,
      campaignName: 'Proven Winner Ready To Scale',
      platform: 'META',
      objective: 'CONVERSIONS',
      status: 'ACTIVE',
      dailyBudget: 1000,
      targetCpa: 200,
      lastOptimizedAt: new Date(Date.now() - 24 * 3600 * 1000),
      metrics: { spend: 1400, conversions: 8, impressions: 3200, clicks: 95, roas: 4.4, ctr: 3.0 },
    });

    await AdOptimizerEngine.runOptimizationCycle(ws._id, null);

    const [aRef, bRef, cRef, dRef] = await Promise.all([
      AdCampaign.findById(lowSampleLoser._id).lean(),
      AdCampaign.findById(highSampleLoser._id).lean(),
      AdCampaign.findById(recentWinner._id).lean(),
      AdCampaign.findById(readyWinner._id).lean(),
    ]);

    assert.equal(aRef.status, 'ACTIVE', 'Low-sample campaign must remain active until statistical threshold is met');
    assert.equal(bRef.status, 'PAUSED', 'High-sample zero-conversion loser must be paused');
    assert.equal(cRef.dailyBudget, 1000, 'Winner within 12h cooldown must not scale again');
    assert.equal(dRef.dailyBudget, 1150, 'Eligible winner must scale +15%');
  });

  it('3. ConsentLedger provenance, MARKETING vs UTILITY enforcement, sensitive-recipient blocks, quote-paid drip stop & booking overlap', async () => {
    // 3a. Adult lead with NO marketing opt-in: UTILITY permitted, MARKETING blocked with audit row
    const adultLead = await Lead.create({
      workspaceId: ws._id,
      name: 'Rohan Mehta',
      email: 'rohan@example.in',
      phone: '+919876543210',
      stage: 'Prospect',
      score: 82,
    });

    const utilCheck = await dncComplianceService.evaluateOutboundCompliance({
      workspaceId: ws._id,
      lead: adultLead,
      channel: 'WHATSAPP',
      category: 'UTILITY',
    });
    assert.equal(utilCheck.allowed, true);

    const mktBlocked = await dncComplianceService.evaluateOutboundCompliance({
      workspaceId: ws._id,
      lead: adultLead,
      channel: 'WHATSAPP',
      category: 'MARKETING',
    });
    assert.equal(mktBlocked.allowed, false);
    assert.equal(mktBlocked.code, 'NO_MARKETING_CONSENT');

    // Grant explicit MARKETING consent via compliance endpoint -> logged in ConsentLedger & allows marketing
    const grantRes = await fetch(`${API_BASE}/api/compliance/consent`, {
      method: 'POST',
      headers: headersOwner,
      body: JSON.stringify({
        leadId: adultLead._id,
        channel: 'WHATSAPP',
        category: 'MARKETING',
        status: 'GRANTED',
        source: 'WEB_FORM',
        dltTemplateId: 'DLT-110716999',
        note: 'Checkout opt-in checked',
      }),
    });
    assert.equal(grantRes.status, 201);

    const refreshedAdult = await Lead.findById(adultLead._id);
    const mktAllowed = await dncComplianceService.evaluateOutboundCompliance({
      workspaceId: ws._id,
      lead: refreshedAdult,
      channel: 'WHATSAPP',
      category: 'MARKETING',
    });
    assert.equal(mktAllowed.allowed, true);

    const ledgerRes = await fetch(`${API_BASE}/api/compliance/consent-ledger`, { headers: headersOwner });
    assert.equal(ledgerRes.status, 200);
    const ledgerBody = await ledgerRes.json();
    assert.ok(ledgerBody.entries.some((e) => e.status === 'BLOCKED' && e.category === 'MARKETING'));
    assert.ok(ledgerBody.entries.some((e) => e.status === 'GRANTED' && e.category === 'MARKETING'));

    // 3b. Sensitive recipient (minor / medical PHI) blocked across SpeedToLeadEngine & AutonomousPlaybookEngine & DripCron
    const minorLead = await Lead.create({
      workspaceId: ws._id,
      name: 'Minor Contact',
      email: 'minor@example.in',
      phone: '+919876543299',
      stage: 'Qualified',
      score: 90,
      tags: ['UNDER_18'],
    });

    const stlRes = await SpeedToLeadEngine.executeSpeedToLead({
      leadId: minorLead._id,
      workspaceId: ws._id,
      bypassCallingHours: true,
    });
    assert.equal(stlRes.success, false);
    assert.equal(stlRes.code, 'SENSITIVE_RECIPIENT_BLOCKED');

    const playbookDnc = await AutonomousPlaybookEngine.checkContactDnc(ws._id, minorLead, {
      channel: 'SMS',
      category: 'UTILITY',
    });
    assert.equal(playbookDnc.blacklisted, true);
    assert.equal(playbookDnc.code, 'SENSITIVE_RECIPIENT_BLOCKED');

    // 3c. QuotePaymentBridgeService.markQuotePaid pulls lead from active DripSequence + processActiveDripSequences skips paid/sensitive leads
    const dripSeq = await DripSequence.create({
      workspaceId: ws._id,
      name: 'Post-Quote Followup',
      channel: 'EMAIL',
      category: 'UTILITY',
      status: 'ACTIVE',
      steps: [{ stepNumber: 1, delayDays: 0, subject: 'Following up', bodyTemplate: 'Hi {{name}}' }],
      activeLeadIds: [adultLead._id, minorLead._id],
    });

    const quote = await Quote.create({
      workspaceId: ws._id,
      leadId: adultLead._id,
      quoteNumber: `QT-MUSE-${Date.now()}`,
      title: 'Annual Bundle',
      lineItems: [{ description: 'Apparel Pack', quantity: 1, unitPrice: 1000, amount: 1000 }],
      subtotal: 1000,
      taxRatePercent: 18,
      taxAmount: 180,
      totalAmount: 1180,
      currency: 'INR',
      paymentGateway: 'razorpay',
      status: 'SENT',
    });

    await PlaybookExecutionLog.create({
      workspaceId: ws._id,
      playbookKey: 'quoteFollowUp',
      leadId: adultLead._id,
      quoteId: quote._id,
      channel: 'WHATSAPP',
      status: 'PENDING_APPROVAL',
      draftMessage: 'Complete your payment',
    });

    await QuotePaymentBridgeService.markQuotePaid(ws._id, quote._id, { txnId: 'pay_test_1' });

    const [seqAfterPay, pendingCountAfterPay] = await Promise.all([
      DripSequence.findById(dripSeq._id).lean(),
      PlaybookExecutionLog.countDocuments({ workspaceId: ws._id, quoteId: quote._id, status: 'PENDING_APPROVAL' }),
    ]);
    assert.equal(pendingCountAfterPay, 0, 'Pending follow-up logs must be cancelled when quote is paid');
    assert.ok(!seqAfterPay.activeLeadIds.some((id) => String(id) === String(adultLead._id)), 'Paid lead must be pulled from active drip sequences');

    // Run drip cron -> minorLead must NOT be contacted and ConsentLedger must record BLOCKED
    const dripRun = await processActiveDripSequences(null);
    assert.equal(dripRun.dispatchedCount, 0, 'No drip messages may dispatch to paid or minor/sensitive leads');
    const [minorMsgCount, minorBlockedCount] = await Promise.all([
      Message.countDocuments({ workspaceId: ws._id, leadId: minorLead._id }),
      ConsentLedger.countDocuments({ workspaceId: ws._id, leadId: minorLead._id, status: 'BLOCKED' }),
    ]);
    assert.equal(minorMsgCount, 0, 'Zero outbound messages may be created for minor/sensitive lead');
    assert.ok(minorBlockedCount >= 1, 'Drip cron must record BLOCKED compliance ledger event for minor/sensitive lead');

    // 3d. Booking overlap invariant rejects concurrent / overlapping slot with 409
    const startSlot = new Date(Date.now() + 48 * 3600 * 1000);
    const endSlot = new Date(startSlot.getTime() + 30 * 60 * 1000);
    const firstAppt = await calendarService.bookAppointment({
      workspaceId: ws._id,
      leadId: adultLead._id,
      title: 'Discovery Call 1',
      startTime: startSlot.toISOString(),
      endTime: endSlot.toISOString(),
      attendeeName: 'Rohan Mehta',
      attendeeEmail: 'rohan@example.in',
    });
    assert.equal(firstAppt.success, true);

    await assert.rejects(
      () =>
        calendarService.bookAppointment({
          workspaceId: ws._id,
          leadId: adultLead._id,
          title: 'Overlapping Discovery Call 2',
          startTime: new Date(startSlot.getTime() + 10 * 60 * 1000).toISOString(),
          endTime: new Date(endSlot.getTime() + 10 * 60 * 1000).toISOString(),
          attendeeName: 'Another Prospect',
          attendeeEmail: 'other@example.in',
        }),
      (err) => err && err.statusCode === 409
    );
  });

  it('4. Super Admin Draft->Publish Pricing, Inquiry Triage, Compliance Overview & Non-User Help Ticket Lookup', async () => {
    // 4a. Public inquiry creation emits referenceCode + non-user lookup requires strict reference + email match
    const contactEmail = `lookup-${Date.now()}@example.com`;
    const contactRes = await fetch(`${API_BASE}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Ananya Rao',
        email: contactEmail,
        company: 'Rao Textiles',
        teamSize: '6-25',
        primaryInterest: 'AI Revenue OS',
        message: 'Interested in rollout timeline',
      }),
    });
    assert.equal(contactRes.status, 201);
    const contactBody = await contactRes.json();
    assert.ok(contactBody.referenceCode && contactBody.referenceCode.startsWith('INQ-'));

    const createdInq = await PublicInquiry.findOne({ referenceCode: contactBody.referenceCode }).lean();
    assert.ok(createdInq);
    created.inquiryIds.push(createdInq._id);

    // Wrong email fails with 404
    const wrongLookup = await fetch(
      `${API_BASE}/api/public/support-ticket?reference=${encodeURIComponent(contactBody.referenceCode)}&email=wrong@example.com`
    );
    assert.equal(wrongLookup.status, 404);

    // Matching email returns redacted inquiry status (without private adminNotes)
    const okInqLookup = await fetch(
      `${API_BASE}/api/public/support-ticket?reference=${encodeURIComponent(contactBody.referenceCode)}&email=${encodeURIComponent(contactEmail)}`
    );
    assert.equal(okInqLookup.status, 200);
    const okInqBody = await okInqLookup.json();
    assert.equal(okInqBody.kind, 'PUBLIC_INQUIRY');
    assert.equal(okInqBody.record.status, 'NEW');
    assert.equal(okInqBody.record.adminNotes, undefined);

    // SupportTicket also resolves via exact ticketNumber + userEmail without adminNotes leakage
    const tkt = await SupportTicket.create({
      ticketNumber: `VYX-TEST-${Date.now()}`,
      workspaceId: ws._id,
      workspaceName: ws.name,
      userEmail: 'founder@raotextiles.in',
      userName: 'Ananya',
      subject: 'Invoice Tax Split Question',
      message: 'Need GST breakdown',
      status: 'IN_REVIEW',
      adminNotes: 'INTERNAL_ADMIN_ONLY_SECRET_NOTE',
      resolutionNotes: 'Public summary: GST breakdown attached.',
    });
    created.ticketIds.push(tkt._id);

    const tktLookup = await fetch(
      `${API_BASE}/api/public/support-ticket?reference=${encodeURIComponent(tkt.ticketNumber)}&email=founder@raotextiles.in`
    );
    assert.equal(tktLookup.status, 200);
    const tktBody = await tktLookup.json();
    assert.equal(tktBody.kind, 'SUPPORT_TICKET');
    assert.equal(tktBody.record.status, 'IN_REVIEW');
    assert.equal(tktBody.record.adminNotes, undefined);

    // 4b. Super Admin Inquiry Triage
    const adminInqList = await fetch(`${API_BASE}/api/admin/inquiries`, { headers: headersAdmin });
    assert.equal(adminInqList.status, 200);
    const adminInqPatch = await fetch(`${API_BASE}/api/admin/inquiries/${createdInq._id}`, {
      method: 'PATCH',
      headers: headersAdmin,
      body: JSON.stringify({ status: 'REVIEWED', adminNotes: 'Assigned solutions architect' }),
    });
    assert.equal(adminInqPatch.status, 200);
    const patchBody = await adminInqPatch.json();
    assert.equal(patchBody.inquiry.status, 'REVIEWED');

    // 4c. Draft -> Publish regional pricing does NOT mutate live public pricing until published
    const liveBeforeRes = await fetch(`${API_BASE}/api/public/pricing?country=IN`);
    assert.equal(liveBeforeRes.status, 200);
    const liveBefore = await liveBeforeRes.json();
    const origStarterPrice = liveBefore.plans[0].priceMonthly;

    const draftPrice = origStarterPrice + 500;
    const draftPayload = {
      regionalPricing: {
        IN: {
          ...liveBefore.priceBook,
          plans: liveBefore.priceBook.plans.map((p, idx) =>
            idx === 0 ? { ...p, priceMonthly: draftPrice } : p
          ),
        },
      },
    };
    const stageRes = await fetch(`${API_BASE}/api/admin/regional-pricing/draft`, {
      method: 'PUT',
      headers: headersAdmin,
      body: JSON.stringify(draftPayload),
    });
    assert.equal(stageRes.status, 200);

    // Public pricing MUST remain unchanged while only drafted
    const liveDuringDraft = await (await fetch(`${API_BASE}/api/public/pricing?country=IN`)).json();
    assert.equal(liveDuringDraft.plans[0].priceMonthly, origStarterPrice);

    // Publish draft -> public pricing updates atomically
    const pubRes = await fetch(`${API_BASE}/api/admin/regional-pricing/publish`, {
      method: 'POST',
      headers: headersAdmin,
    });
    assert.equal(pubRes.status, 200);

    const liveAfterPublish = await (await fetch(`${API_BASE}/api/public/pricing?country=IN`)).json();
    assert.equal(liveAfterPublish.plans[0].priceMonthly, draftPrice);

    // Discard draft endpoint works cleanly even when empty
    const delDraftRes = await fetch(`${API_BASE}/api/admin/regional-pricing/draft`, {
      method: 'DELETE',
      headers: headersAdmin,
    });
    assert.equal(delDraftRes.status, 200);

    // 4d. Compliance & Mobile Readiness Overview reports honest store setup state
    const compRes = await fetch(`${API_BASE}/api/admin/compliance-overview`, { headers: headersAdmin });
    assert.equal(compRes.status, 200);
    const compBody = await compRes.json();
    assert.ok(compBody.overview.consentLedgerTotal >= 2);
    assert.equal(compBody.overview.mobileDistribution.pwaWebShell, 'READY');
    assert.equal(
      compBody.overview.mobileDistribution.playStoreSigning,
      process.env.ANDROID_KEYSTORE_SHA256 ? 'CONFIGURED' : 'SETUP_REQUIRED'
    );
    assert.equal(
      compBody.overview.mobileDistribution.appStoreConnect,
      process.env.APPLE_TEAM_ID ? 'CONFIGURED' : 'SETUP_REQUIRED'
    );
  });
});
