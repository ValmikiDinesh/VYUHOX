/**
 * Phase 10 Test Suite: Complete VYUHOX Business Lifecycle Integration
 * Executes the full 12-link end-to-end scenario:
 *   Onboarding -> BusinessBrain -> Workspace/UBC -> GTM Strategy -> Social & Paid Ads
 *   -> Lead Capture -> CRM -> Sales Opportunity -> Customer Conversion -> Paid Invoice
 *   -> Unified Revenue Analytics -> Sanjaya Context
 * Plus:
 *   - Shared API contract validation
 *   - Idempotent duplicate event replay
 *   - Failure injection -> FAILED -> Retry Recovery -> PROCESSED
 *   - Exhausted retries -> DEAD_LETTER
 *   - Audit trail & strict multi-client isolation
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { WorkspaceMembership } from '../src/models/WorkspaceMembership.js';
import { BusinessProfile } from '../src/models/BusinessProfile.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { Lead } from '../src/models/Lead.js';
import { Deal } from '../src/models/Deal.js';
import { Customer } from '../src/models/Customer.js';
import { Invoice } from '../src/models/Invoice.js';
import { CallLog } from '../src/models/CallLog.js';
import { Appointment } from '../src/models/Appointment.js';
import { LifecycleEvent } from '../src/models/LifecycleEvent.js';
import { AgentActivityLog } from '../src/models/AgentActivityLog.js';
import { AuditLog } from '../src/models/AuditLog.js';

import authRoutes from '../src/routes/authRoutes.js';
import businessProfileRoutes from '../src/routes/businessProfileRoutes.js';
import crmRoutes from '../src/routes/crmRoutes.js';
import salesPipelineRoutes from '../src/routes/salesPipelineRoutes.js';
import voiceOpsRoutes from '../src/routes/voiceOpsRoutes.js';
import analyticsRoutes from '../src/routes/analyticsRoutes.js';
import lifecycleRoutes from '../src/routes/lifecycleRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase10_test_jwt_secret_key_min_32_chars_long_44444';

let server;
let baseUrl;
const ctx = { alphaToken: '', alphaWs: null, betaToken: '', correlationId: 'cor_e2e_phase10' };

async function apiReq(method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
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
    User.deleteMany({}), Workspace.deleteMany({}), WorkspaceMembership.deleteMany({}),
    BusinessProfile.deleteMany({}), BusinessBrain.deleteMany({}), GtmStrategy.deleteMany({}),
    SocialPost.deleteMany({}), AdCampaign.deleteMany({}), Lead.deleteMany({}),
    Deal.deleteMany({}), Customer.deleteMany({}), Invoice.deleteMany({}),
    CallLog.deleteMany({}), Appointment.deleteMany({}), LifecycleEvent.deleteMany({}),
    AgentActivityLog.deleteMany({}), AuditLog.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/business-profile', businessProfileRoutes);
  app.use('/api/crm', crmRoutes);
  app.use('/api/pipeline', salesPipelineRoutes);
  app.use('/api/voice-ops', voiceOpsRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/lifecycle', lifecycleRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Complete 12-link end-to-end business lifecycle scenario', async () => {
  // Register Alpha & Beta
  const a = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Alpha Founder', email: 'a@life.test', password: 'Password123', companyName: 'Alpha Lifecycle', mobileNumber: '+919800000701', baseCountry: 'IN' },
  });
  const b = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Beta Founder', email: 'b@life.test', password: 'Password123', companyName: 'Beta Lifecycle', mobileNumber: '+15125550702', baseCountry: 'US' },
  });
  ctx.alphaToken = a.data.token; ctx.alphaWs = a.data.workspace;
  ctx.betaToken = b.data.token;
  const wsId = ctx.alphaWs._id;

  // 1) Onboarding -> single BusinessBrain
  const onb = await apiReq('POST', '/api/business-profile/complete', {
    token: ctx.alphaToken,
    body: {
      businessName: 'Alpha Lifecycle',
      industry: 'B2B SaaS',
      location: { country: 'IN', city: 'Hyderabad' },
      businessModel: { type: 'SAAS', description: 'Autonomous growth OS' },
      productsAndServices: [{ name: 'Growth Suite', price: 'INR 9999' }],
      targetAudience: { icpTitles: ['VP Sales'] },
    },
  });
  assert.equal(onb.status, 200);
  assert.equal(await BusinessBrain.countDocuments({ workspaceId: wsId }), 1);

  // 2) Strategy + Organic Social + Paid Ad Campaign
  const strategy = await GtmStrategy.create({
    workspaceId: wsId,
    businessName: 'Alpha Lifecycle',
    targetUrl: 'https://alpha.test',
    status: 'ACTIVE',
    analysisResult: { positioning: 'Autonomous growth OS for B2B SaaS' },
  });
  const post = await SocialPost.create({ workspaceId: wsId, platform: 'LINKEDIN', title: 'Case Study', status: 'PUBLISHED', metrics: { reach: 2000, impressions: 4000, likes: 120, comments: 20, shares: 15 } });
  const camp = await AdCampaign.create({ workspaceId: wsId, campaignName: 'Q2 Search', platform: 'GOOGLE', dailyBudget: 2000, metrics: { spend: 4000, impressions: 20000, clicks: 400, leads: 20, conversions: 4, revenue: 20000 } });

  // 3) Lead Capture -> CRM -> Sales Opportunity -> Won Customer
  const cap = await apiReq('POST', `/api/crm/capture/${wsId}`, {
    body: { name: 'Kiran Patel', email: 'kiran@buyer.test', phone: '+919877776666', company: 'Buyer Corp', requirements: 'Full suite', sourceChannel: 'AD_GOOGLE' },
  });
  assert.equal(cap.status, 201);
  const leadId = cap.data.lead._id;

  const opp = await apiReq('POST', `/api/pipeline/leads/${leadId}/convert-to-opportunity`, {
    token: ctx.alphaToken,
    body: { value: 100000 },
  });
  assert.equal(opp.status, 201);
  const dealId = opp.data.deal._id;

  const won = await apiReq('PATCH', `/api/pipeline/deals/${dealId}/stage`, {
    token: ctx.alphaToken,
    body: { stageKey: 'WON' },
  });
  assert.equal(won.status, 200);
  assert.ok(won.data.customer);

  // 4) Voice Call -> Appointment Booking
  const call = await apiReq('POST', '/api/voice-ops/calls/initiate', {
    token: ctx.alphaToken,
    body: { leadId, toNumber: '+919877776666', provider: 'SANDBOX_TEST', recordingConsent: true },
  });
  assert.equal(call.status, 201);

  const appt = await apiReq('POST', '/api/voice-ops/appointments/book', {
    token: ctx.alphaToken,
    body: { title: 'Kickoff Call', startTime: new Date(Date.now() + 86400000).toISOString(), attendeeName: 'Kiran', attendeeEmail: 'kiran@buyer.test', leadId },
  });
  assert.equal(appt.status, 201);

  // 5) Paid Invoice (Revenue) -> Analytics -> Sanjaya Context
  await Invoice.create({ invoiceNumber: 'INV-P10-001', workspaceId: wsId, currency: 'INR', subtotal: 100000, taxAmount: 18000, totalAmount: 118000, status: 'PAID' });

  const sanjaya = await apiReq('GET', '/api/analytics/sanjaya-context?days=30', { token: ctx.alphaToken });
  assert.equal(sanjaya.status, 200);
  assert.equal(sanjaya.data.sanjayaMetrics.invoicedRevenue, 118000);
  assert.equal(sanjaya.data.sanjayaMetrics.closedWonDealValue, 100000);
  assert.equal(sanjaya.data.sanjayaMetrics.roas, 5);

  // Emit all 12 canonical lifecycle events with correlationId
  const eventsToEmit = [
    ['ONBOARDING_COMPLETED', { businessName: 'Alpha Lifecycle' }],
    ['WORKSPACE_CONTEXT_UPDATED', { currency: 'INR' }],
    ['STRATEGY_SOCIAL_ALIGNED', { strategyId: String(strategy._id), postId: String(post._id) }],
    ['STRATEGY_ADS_ALIGNED', { strategyId: String(strategy._id), campaignId: String(camp._id) }],
    ['PAID_AD_LEAD_CAPTURED', { leadId }],
    ['SOCIAL_LEAD_CAPTURED', { leadId }],
    ['CRM_OPPORTUNITY_CREATED', { leadId, dealId }],
    ['CRM_VOICE_OUTREACH_QUEUED', { leadId, callId: call.data.call.callId }],
    ['VOICE_APPOINTMENT_BOOKED', { appointmentId: appt.data.appointment._id }],
    ['SALES_REVENUE_RECORDED', { dealId }],
    ['MARKETING_METRICS_UPDATED', { channel: 'OMNICHANNEL' }],
    ['ANALYTICS_SANJAYA_SYNCED', { snapshot: sanjaya.data.sanjayaMetrics }],
  ];

  for (const [eventName, payload] of eventsToEmit) {
    const res = await apiReq('POST', '/api/lifecycle/events/emit', {
      token: ctx.alphaToken,
      body: { eventName, payload, correlationId: ctx.correlationId, idempotencyKey: `p10_${eventName}` },
    });
    assert.equal(res.status, 201, `Event ${eventName} must succeed`);
  }

  // Verify ALL 12 module links report connected: true
  const status = await apiReq('GET', '/api/lifecycle/status', { token: ctx.alphaToken });
  assert.equal(status.status, 200);
  assert.equal(status.data.links.length, 12);
  assert.ok(status.data.links.every((l) => l.connected === true), 'All 12 lifecycle links must be connected');
  assert.equal(status.data.eventHealth.processed, 12);
});

test('2. Idempotency replay, simulated failure, retry recovery, DEAD_LETTER & tenant isolation', async () => {
  // Replay exact same idempotencyKey -> duplicate: true
  const replay = await apiReq('POST', '/api/lifecycle/events/emit', {
    token: ctx.alphaToken,
    body: { eventName: 'ONBOARDING_COMPLETED', payload: { businessName: 'Alpha Lifecycle' }, idempotencyKey: 'p10_ONBOARDING_COMPLETED' },
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.data.duplicate, true);

  // Inject downstream failure -> FAILED (502)
  const fail1 = await apiReq('POST', '/api/lifecycle/events/emit', {
    token: ctx.alphaToken,
    body: { eventName: 'MARKETING_METRICS_UPDATED', payload: { channel: 'PAID_ADS', __simulateFailure: true }, idempotencyKey: 'p10_fail_recover' },
  });
  assert.equal(fail1.status, 502);
  assert.equal(fail1.data.event.status, 'FAILED');
  const failedId = fail1.data.event._id;

  // Retry with recovered downstream -> PROCESSED (200)
  const recover = await apiReq('POST', `/api/lifecycle/events/${failedId}/retry`, {
    token: ctx.alphaToken,
    body: { payload: { channel: 'PAID_ADS' } },
  });
  assert.equal(recover.status, 200);
  assert.equal(recover.data.event.status, 'PROCESSED');

  // Exhaust 3 attempts -> DEAD_LETTER
  const failDead1 = await apiReq('POST', '/api/lifecycle/events/emit', {
    token: ctx.alphaToken,
    body: { eventName: 'MARKETING_METRICS_UPDATED', payload: { channel: 'DEAD_TEST', __simulateFailure: true }, idempotencyKey: 'p10_dead' },
  });
  const deadId = failDead1.data.event._id;
  await apiReq('POST', `/api/lifecycle/events/${deadId}/retry`, { token: ctx.alphaToken });
  const deadFinal = await apiReq('POST', `/api/lifecycle/events/${deadId}/retry`, { token: ctx.alphaToken });
  assert.equal(deadFinal.data.event.status, 'DEAD_LETTER');

  // Strict multi-client isolation: Beta CANNOT retry Alpha's event or read Alpha's events
  const betaRetry = await apiReq('POST', `/api/lifecycle/events/${deadId}/retry`, { token: ctx.betaToken });
  assert.equal(betaRetry.status, 404);

  const betaEvents = await apiReq('GET', '/api/lifecycle/events', { token: ctx.betaToken });
  assert.equal(betaEvents.data.events.length, 0);

  // Confirm audit records written
  const auditCount = await AuditLog.countDocuments({ targetWorkspaceId: ctx.alphaWs._id });
  assert.ok(auditCount >= 12);
});
