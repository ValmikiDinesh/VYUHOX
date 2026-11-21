/**
 * tests/wp07-autonomous-revenue-playbooks.test.js
 * 
 * WP-07: Autonomous Revenue Playbooks, Regional Quotes & Payment Bridge,
 * Verified Review-to-SEO/AEO Authority, and 24/7 Inbound AI Receptionist Suite
 * 
 * Coverage:
 * 1. Strict 401/403 multi-tenant isolation across all /api/playbooks/* endpoints.
 * 2. Playbook #1 (60s Speed-to-Lead) + L1–L2 PENDING_APPROVAL vs L3–L5 EXECUTED +
 *    BLOCKED_DNC + BLOCKED_KILL_SWITCH + duplicate idempotencyKey.
 * 3. Playbook #2 (Missed Call Text-Back) via live LLM.
 * 4. Playbook #3 (Quotes & Payment-Link Bridge + Day 2/5/10 Auto-Stop):
 *    - IN workspace locks INR + razorpay + 18% GST (rejecting currency: 'USD' tampering)
 *    - GLOBAL workspace locks USD + stripe
 *    - Marking quote PAID cancels remaining follow-ups (CANCELLED_PAID) and marks Lead CLOSED_WON.
 * 5. Playbook #4 (30/60/90 Re-Engagement) respecting DNC & idempotency.
 * 6. Playbook #5 (Verified Reviews -> WP-06 SeoAuditReport.localAuthoritySignals + real AggregateRating JSON-LD).
 * 7. Playbook #6 (24/7 Inbound AI Voice Receptionist + Atomic Conflict-Free Calendar Booking):
 *    - Confirms open slot with CONFIRMED Appointment
 *    - Atomically rejects overlapping double-booking with CONFLICT_ALTERNATIVES_OFFERED.
 * 8. Platform Zero-Silent-Fallback Law:
 *    - Honest FAILED_LLM_UNAVAILABLE logged on LLM failure (ZERO static canned copy).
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
import { Appointment } from '../src/models/Appointment.js';
import { SeoAuditReport } from '../src/models/SeoAuditReport.js';
import { RevenuePlaybookConfig } from '../src/models/RevenuePlaybookConfig.js';
import { PlaybookExecutionLog } from '../src/models/PlaybookExecutionLog.js';
import { VerifiedReview } from '../src/models/VerifiedReview.js';
import { signToken } from '../src/config/jwt.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import playbookRoutes from '../src/routes/playbookRoutes.js';
import { AutonomousPlaybookEngine } from '../src/services/playbooks/AutonomousPlaybookEngine.js';
import { QuotePaymentBridgeService } from '../src/services/playbooks/QuotePaymentBridgeService.js';
import { InboundVoiceReceptionistService } from '../src/services/playbooks/InboundVoiceReceptionistService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

let serverInstance = null;
let API_BASE = null;

describe('WP-07: Autonomous Revenue Playbooks & Regional Quotes Suite', () => {
  let wsIndia = null;
  let wsGlobal = null;
  let userIndia = null;
  let userGlobal = null;
  let tokenIndia = null;
  let tokenGlobal = null;
  let headersIndia = null;
  let headersGlobal = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    leadIds: [],
    quoteIds: [],
    reviewIds: [],
    appointmentIds: [],
    logIds: [],
    reportIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    // Ephemeral Express Server
    const app = express();
    app.use(express.json());
    app.use('/api/playbooks', playbookRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    // 1. Seed India Workspace
    wsIndia = await Workspace.create({
      name: 'Vyuha India Technologies',
      slug: `vyuha-india-${Date.now()}`,
      domain: 'vyuhaindia.com',
      industry: 'Technology Services',
      billingCountry: 'IN',
      billingRegion: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
      gstin: '29ABCDE1234F1Z5',
    });
    cleanup.workspaceIds.push(wsIndia._id);

    // 2. Seed Global Workspace
    wsGlobal = await Workspace.create({
      name: 'Vyuha Global Holdings',
      slug: `vyuha-global-${Date.now()}`,
      domain: 'vyuhaglobal.com',
      industry: 'Global Advisory',
      billingCountry: 'US',
      billingRegion: 'GLOBAL',
      currency: 'USD',
      paymentGateway: 'stripe',
    });
    cleanup.workspaceIds.push(wsGlobal._id);

    // 3. Seed Users & Tokens
    userIndia = await User.create({
      name: 'Aarav Patel',
      email: `aarav.${Date.now()}@vyuhaindia.com`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsIndia._id,
    });
    cleanup.userIds.push(userIndia._id);

    userGlobal = await User.create({
      name: 'Elena Rostova',
      email: `elena.${Date.now()}@vyuhaglobal.com`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsGlobal._id,
    });
    cleanup.userIds.push(userGlobal._id);

    tokenIndia = signToken({
      userId: userIndia._id,
      role: userIndia.role,
      workspaceId: wsIndia._id,
    });
    tokenGlobal = signToken({
      userId: userGlobal._id,
      role: userGlobal.role,
      workspaceId: wsGlobal._id,
    });

    headersIndia = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenIndia}`,
      'x-workspace-id': wsIndia._id.toString(),
    };

    headersGlobal = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenGlobal}`,
      'x-workspace-id': wsGlobal._id.toString(),
    };
  });

  after(async () => {
    LlmGatewayService.clearTestDriver();

    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }

    await Promise.all([
      Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } }),
      User.deleteMany({ _id: { $in: cleanup.userIds } }),
      Lead.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
      Quote.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
      Appointment.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
      VerifiedReview.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
      RevenuePlaybookConfig.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
      PlaybookExecutionLog.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
      SeoAuditReport.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } }),
    ]);

    await mongoose.disconnect();
  });

  // =========================================================================
  // SCENARIO 1: Multi-Tenant 401/403 Security
  // =========================================================================
  describe('Scenario 1: Strict Multi-Tenant Security & Isolation', () => {
    it('1.1. Unauthenticated requests to /api/playbooks/config return HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/playbooks/config`);
      assert.equal(res.status, 401);
    });

    it('1.2. Cross-tenant request (token from wsIndia attempting wsGlobal) returns HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/playbooks/config`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenIndia}`,
          'x-workspace-id': wsGlobal._id.toString(),
        },
      });
      assert.equal(res.status, 403);
    });

    it('1.3. Authorized workspace returns HTTP 200 with default RevenuePlaybookConfig', async () => {
      const res = await fetch(`${API_BASE}/api/playbooks/config`, {
        headers: headersIndia,
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.config.speedToLead);
      assert.equal(data.config.killSwitchActive, false);
    });
  });

  // =========================================================================
  // SCENARIO 2: Playbook #1 - 60s Speed-to-Lead
  // =========================================================================
  describe('Scenario 2: Playbook #1 (60s Speed-to-Lead & Autonomy Gates)', () => {
    let testLead = null;
    let dncLead = null;

    before(async () => {
      testLead = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Enterprise Buyer One',
        company: 'Alpha Logistics Enterprise',
        phone: '+919876543210',
        stage: 'Prospect',
      });
      cleanup.leadIds.push(testLead._id);

      dncLead = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'DNC Prospect',
        phone: '+919999999999',
        stage: 'Prospect',
        dncStatus: 'DNC_BLOCKED',
      });
      cleanup.leadIds.push(dncLead._id);
    });

    it('2.1. L1/L2 autonomy sets status: PENDING_APPROVAL and allows human approval', async () => {
      // Set config autonomy to L2
      await RevenuePlaybookConfig.findOneAndUpdate(
        { workspaceId: wsIndia._id },
        { 'speedToLead.autonomyLevel': 'L2' },
        { upsert: true }
      );

      // Mock live LLM completion
      LlmGatewayService.setTestDriver(async () => ({
        text: 'Namaste Vikram, noticed Alpha Logistics Enterprise scaling operations. Let us connect today.',
        provider: 'gemini',
        model: 'gemini-1.5-flash',
        latencyMs: 140,
        tokensUsed: 42,
      }));

      const res = await AutonomousPlaybookEngine.triggerSpeedToLead(wsIndia._id, testLead._id);
      assert.equal(res.status, 'PENDING_APPROVAL');
      assert.equal(res.log.status, 'PENDING_APPROVAL');
      assert.equal(res.log.executedAt, null);

      // Approve pending log via API
      const approveRes = await fetch(`${API_BASE}/api/playbooks/logs/${res.log._id}/approve`, {
        method: 'POST',
        headers: headersIndia,
      });
      assert.equal(approveRes.status, 200);
      const approveData = await approveRes.json();
      assert.equal(approveData.log.status, 'EXECUTED');
      assert.ok(approveData.log.executedAt);
    });

    it('2.2. L3–L5 autonomy sets status: EXECUTED immediately', async () => {
      const lead2 = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Enterprise Buyer Two',
        phone: '+919811122233',
        stage: 'Prospect',
      });
      cleanup.leadIds.push(lead2._id);

      await RevenuePlaybookConfig.findOneAndUpdate(
        { workspaceId: wsIndia._id },
        { 'speedToLead.autonomyLevel': 'L3' }
      );

      const res = await AutonomousPlaybookEngine.triggerSpeedToLead(wsIndia._id, lead2._id);
      assert.equal(res.status, 'EXECUTED');
      assert.ok(res.log.executedAt);
      assert.equal(res.liveLlm, true);
    });

    it('2.3. DNC blocked lead returns BLOCKED_DNC and logs safety audit', async () => {
      const res = await AutonomousPlaybookEngine.triggerSpeedToLead(wsIndia._id, dncLead._id);
      assert.equal(res.status, 'BLOCKED_DNC');
      assert.equal(res.log.status, 'BLOCKED_DNC');
    });

    it('2.4. Global Kill Switch blocks execution with BLOCKED_KILL_SWITCH', async () => {
      const lead3 = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Corporate Contact Three',
        phone: '+919844455566',
        stage: 'Prospect',
      });
      cleanup.leadIds.push(lead3._id);

      await RevenuePlaybookConfig.findOneAndUpdate(
        { workspaceId: wsIndia._id },
        { killSwitchActive: true }
      );

      const res = await AutonomousPlaybookEngine.triggerSpeedToLead(wsIndia._id, lead3._id);
      assert.equal(res.status, 'BLOCKED_KILL_SWITCH');

      // Reset kill switch
      await RevenuePlaybookConfig.findOneAndUpdate(
        { workspaceId: wsIndia._id },
        { killSwitchActive: false }
      );
    });

    it('2.5. Duplicate trigger with same lead is idempotent', async () => {
      const res = await AutonomousPlaybookEngine.triggerSpeedToLead(wsIndia._id, testLead._id);
      assert.equal(res.duplicate, true);
    });
  });

  // =========================================================================
  // SCENARIO 3: Playbook #2 - Missed Call Text-Back
  // =========================================================================
  describe('Scenario 3: Playbook #2 (Missed Call Text-Back via Live LLM)', () => {
    it('3.1. Inbound missed call creates Lead and dispatches dynamic text-back', async () => {
      LlmGatewayService.setTestDriver(async () => ({
        text: 'Hi there! Sorry we missed your call to Vyuha India. How can our team assist you today?',
        provider: 'gemini',
        model: 'gemini-1.5-flash',
        latencyMs: 120,
        tokensUsed: 35,
      }));

      const res = await fetch(`${API_BASE}/api/playbooks/trigger/missed-call`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          callerPhone: '+919988776655',
          callerName: 'Inbound Caller Three',
          externalCallId: `call-${Date.now()}`,
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.status, 'EXECUTED');
      assert.match(data.log.generatedMessage, /missed your call/i);

      // Verify CRM Lead was created/matched
      const createdLead = await Lead.findOne({ workspaceId: wsIndia._id, phone: '+919988776655' });
      assert.ok(createdLead);
      cleanup.leadIds.push(createdLead._id);
    });
  });

  // =========================================================================
  // SCENARIO 4: Playbook #3 - Quotes & Payment-Link Bridge
  // =========================================================================
  describe('Scenario 4: Playbook #3 (Native Regional Quotes & Day 2/5/10 Auto-Stop)', () => {
    let leadIndia = null;
    let leadGlobal = null;
    let quoteIndia = null;
    let quoteGlobal = null;

    before(async () => {
      leadIndia = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Regional Director One',
        phone: '+919123456789',
        email: 'deepak@chopra.in',
      });
      cleanup.leadIds.push(leadIndia._id);

      leadGlobal = await Lead.create({
        workspaceId: wsGlobal._id,
        name: 'Global Partner One',
        phone: '+14155552671',
        email: 'marcus@vancecap.com',
      });
      cleanup.leadIds.push(leadGlobal._id);
    });

    it('4.1. IN workspace strictly locks INR + Razorpay + 18% GST (rejects currency tampering)', async () => {
      const res = await fetch(`${API_BASE}/api/playbooks/quotes`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          leadId: leadIndia._id,
          title: 'Autonomous Growth Architecture',
          lineItems: [
            { description: 'Voice Closer Core', quantity: 1, unitPrice: 10000 },
          ],
          currency: 'USD', // Malicious client attempt to bypass INR
          paymentGateway: 'stripe',
        }),
      });

      assert.equal(res.status, 201);
      const data = await res.json();
      quoteIndia = data.quote;
      cleanup.quoteIds.push(quoteIndia._id);

      assert.equal(quoteIndia.currency, 'INR', 'Currency must be strictly locked to INR');
      assert.equal(quoteIndia.paymentGateway, 'razorpay', 'Gateway must be strictly razorpay');
      assert.equal(quoteIndia.subtotal, 10000);
      assert.equal(quoteIndia.taxRatePercent, 18, 'GST must be exactly 18%');
      assert.equal(quoteIndia.taxAmount, 1800);
      assert.equal(quoteIndia.totalAmount, 11800);
      assert.ok(quoteIndia.paymentLinkUrl);
    });

    it('4.2. GLOBAL workspace strictly locks USD + Stripe + 0% GST', async () => {
      const res = await fetch(`${API_BASE}/api/playbooks/quotes`, {
        method: 'POST',
        headers: headersGlobal,
        body: JSON.stringify({
          leadId: leadGlobal._id,
          title: 'Global Enterprise Advisory',
          lineItems: [
            { description: 'Quarterly Retainer', quantity: 1, unitPrice: 5000 },
          ],
        }),
      });

      assert.equal(res.status, 201);
      const data = await res.json();
      quoteGlobal = data.quote;
      cleanup.quoteIds.push(quoteGlobal._id);

      assert.equal(quoteGlobal.currency, 'USD');
      assert.equal(quoteGlobal.paymentGateway, 'stripe');
      assert.equal(quoteGlobal.taxRatePercent, 0);
      assert.equal(quoteGlobal.totalAmount, 5000);
    });

    it('4.3. Marking quote PAID cancels remaining follow-ups and moves lead to CLOSED_WON', async () => {
      // Stage a pending follow-up log for quoteIndia
      const pendingFollowUp = await PlaybookExecutionLog.create({
        workspaceId: wsIndia._id,
        quoteId: quoteIndia._id,
        leadId: leadIndia._id,
        playbookKey: 'quoteFollowUp',
        stepKey: 'DAY_5',
        status: 'PENDING_APPROVAL',
      });

      const markRes = await fetch(`${API_BASE}/api/playbooks/quotes/${quoteIndia._id}/mark-paid`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({ paymentId: 'pay_simulated_test_123' }),
      });

      assert.equal(markRes.status, 200);
      const markData = await markRes.json();
      assert.equal(markData.quote.status, 'PAID');

      // Verify follow-up was cancelled
      const updatedLog = await PlaybookExecutionLog.findById(pendingFollowUp._id);
      assert.equal(updatedLog.status, 'CANCELLED_PAID');

      // Verify lead was moved to Won
      const updatedLead = await Lead.findById(leadIndia._id);
      assert.equal(updatedLead.stage, 'Won');
    });
  });

  // =========================================================================
  // SCENARIO 5: Playbook #4 - 30/60/90 Day Customer Re-Engagement
  // =========================================================================
  describe('Scenario 5: Playbook #4 (30/60/90 Day Customer Re-Engagement)', () => {
    it('5.1. Sweeps past customers and executes personalized re-engagement', async () => {
      const dormantLead = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Commercial Client One',
        company: 'Acme Commercial Holdings',
        email: 'ananya@deshmukh.co',
        stage: 'Won',
      });
      await Lead.updateOne(
        { _id: dormantLead._id },
        { $set: { updatedAt: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000) } },
        { timestamps: false }
      );
      cleanup.leadIds.push(dormantLead._id);

      LlmGatewayService.setTestDriver(async () => ({
        text: 'Hello Ananya, checking in from Vyuha India. We launched new AI capabilities relevant to Acme Commercial Holdings.',
        provider: 'gemini',
        model: 'gemini-1.5-flash',
        latencyMs: 110,
        tokensUsed: 38,
      }));

      const res = await AutonomousPlaybookEngine.processCustomerReEngagement(wsIndia._id);
      assert.ok(res.processedCount >= 1);
    });
  });

  // =========================================================================
  // SCENARIO 6: Playbook #5 - Verified Reviews & Local Authority
  // =========================================================================
  describe('Scenario 6: Playbook #5 (Verified Reviews & SEO/AEO Authority Bridge)', () => {
    it('6.1. Submitting verified review updates SeoAuditReport.localAuthoritySignals and AggregateRating JSON-LD', async () => {
      // Seed a baseline SeoAuditReport
      const baselineReport = await SeoAuditReport.create({
        workspaceId: wsIndia._id,
        url: 'https://vyuhaindia.com',
        technicalScore: 88,
        localAuthoritySignals: {
          reviewCount: 0,
          averageRating: null,
          source: 'AWAITING_WP07_REVIEWS',
        },
      });
      cleanup.reportIds.push(baselineReport._id);

      const reviewRes = await fetch(`${API_BASE}/api/playbooks/reviews`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          reviewerName: 'Customer Operations Lead',
          reviewerCompany: 'Apex Ventures',
          rating: 5,
          reviewText: 'Outstanding autonomous execution and 10x speed to lead turnaround.',
        }),
      });

      assert.equal(reviewRes.status, 201);
      const data = await reviewRes.json();
      assert.equal(data.success, true);
      assert.equal(data.localAuthoritySignals.reviewCount, 1);
      assert.equal(data.localAuthoritySignals.averageRating, 5);

      // Verify SeoAuditReport was updated
      const updatedReport = await SeoAuditReport.findById(baselineReport._id);
      assert.equal(updatedReport.localAuthoritySignals.reviewCount, 1);
      assert.equal(updatedReport.localAuthoritySignals.averageRating, 5);

      const aggSchema = updatedReport.jsonLdSchemas.find((s) => s.schemaType === 'AggregateRating');
      assert.ok(aggSchema);
      assert.equal(aggSchema.schemaJson.ratingValue, 5);
      assert.equal(aggSchema.schemaJson.reviewCount, 1);
    });
  });

  // =========================================================================
  // SCENARIO 7: Playbook #6 - Inbound AI Voice Receptionist & Calendar
  // =========================================================================
  describe('Scenario 7: Playbook #6 (24/7 Inbound AI Receptionist & Atomic Calendar)', () => {
    const targetSlotIso = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    it('7.1. Books open calendar slot and confirms appointment', async () => {
      LlmGatewayService.setTestDriver(async () => ({
        text: JSON.stringify({
          replyText: 'I would be delighted to schedule your strategic discovery session.',
          intent: 'BOOKING_REQUEST',
          requestedSlotIso: targetSlotIso,
        }),
        provider: 'gemini',
        model: 'gemini-1.5-flash',
        latencyMs: 150,
      }));

      const res = await fetch(`${API_BASE}/api/playbooks/receptionist/turn`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          callerPhone: '+919876500001',
          callerName: 'Inbound Caller One',
          transcript: 'I want to schedule a strategy call for day after tomorrow.',
          requestedSlotIso: targetSlotIso,
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.bookingStatus, 'CONFIRMED');
      assert.ok(data.appointment);
      cleanup.appointmentIds.push(data.appointment._id);

      const confirmedInDb = await Appointment.findById(data.appointment._id);
      assert.ok(confirmedInDb);
      assert.equal(confirmedInDb.status, 'CONFIRMED');
    });

    it('7.2. Rejects overlapping double-booking with CONFLICT_ALTERNATIVES_OFFERED', async () => {
      // Caller 2 attempts to book the EXACT SAME slot
      LlmGatewayService.setTestDriver(async () => ({
        text: JSON.stringify({
          replyText: 'Checking our availability for that time.',
          intent: 'BOOKING_REQUEST',
          requestedSlotIso: targetSlotIso,
        }),
        provider: 'gemini',
        model: 'gemini-1.5-flash',
        latencyMs: 130,
      }));

      const res = await fetch(`${API_BASE}/api/playbooks/receptionist/turn`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          callerPhone: '+919876500002',
          callerName: 'Inbound Caller Two',
          transcript: 'Can I book that same afternoon slot?',
          requestedSlotIso: targetSlotIso,
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.bookingStatus, 'CONFLICT_ALTERNATIVES_OFFERED');
      assert.ok(Array.isArray(data.suggestedSlots) && data.suggestedSlots.length >= 1);
      assert.match(data.replyText, /currently occupied|work for you instead/i);
    });
  });

  // =========================================================================
  // SCENARIO 8: Platform Zero-Silent-Fallback Law
  // =========================================================================
  describe('Scenario 8: Zero-Silent-Fallback Law Across Playbooks', () => {
    before(() => {
      // Force upstream LLM failure
      LlmGatewayService.setTestDriver(async () => {
        const err = new Error('Upstream LLM network timeout (Simulated Failure)');
        err.code = 'LLM_UNAVAILABLE';
        throw err;
      });
    });

    it('8.1. Speed-to-lead returns FAILED_LLM_UNAVAILABLE without sending fake canned spam', async () => {
      const failLead = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Failover Prospect',
        phone: '+919000011111',
      });
      cleanup.leadIds.push(failLead._id);

      const res = await AutonomousPlaybookEngine.triggerSpeedToLead(wsIndia._id, failLead._id);
      assert.equal(res.status, 'FAILED_LLM_UNAVAILABLE');
      assert.equal(res.liveLlm, false);
      assert.equal(res.log.status, 'FAILED_LLM_UNAVAILABLE');
    });

    it('8.2. Inbound Receptionist returns code: LLM_UNAVAILABLE on failure', async () => {
      const res = await fetch(`${API_BASE}/api/playbooks/receptionist/turn`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          callerPhone: '+919876599999',
          transcript: 'Hello, are you there?',
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.liveLlm, false);
      assert.equal(data.code, 'LLM_UNAVAILABLE');
    });
  });
});
