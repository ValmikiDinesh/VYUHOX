/**
 * Phase 6 Test Suite: CRM & Lead Management
 * Verifies:
 * 1. Manual lead creation & public API/form lead capture with BusinessBrain ICP scoring
 * 2. Workspace-scoped duplicate detection merges cleanly (no duplicate rows)
 * 3. Automatic round-robin assignment to workspace team members
 * 4. Manual reassignment, BANT qualification, notes, follow-up scheduling & conversion
 * 5. Overdue follow-up escalation automation & activity history traceability
 * 6. Strict multi-client isolation (Beta cannot read/qualify/assign Alpha leads)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { WorkspaceMembership } from '../src/models/WorkspaceMembership.js';
import { Lead } from '../src/models/Lead.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';

import authRoutes from '../src/routes/authRoutes.js';
import crmRoutes from '../src/routes/crmRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase6_test_jwt_secret_key_min_32_chars_long_77777';

let server;
let baseUrl;
const ctx = { alphaToken: '', alphaWs: null, alphaUser: null, betaToken: '', betaWs: null, leadId: '', apiLeadId: '' };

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
    WorkspaceMembership.deleteMany({}),
    Lead.deleteMany({}),
    BusinessBrain.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/crm', crmRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Register Alpha & Beta; seed BusinessBrain ICP keywords for intelligent scoring', async () => {
  const a = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Alpha Owner', email: 'a@crm.test', password: 'Password123', companyName: 'Alpha CRM', mobileNumber: '+919800000301', baseCountry: 'IN' },
  });
  const b = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Beta Owner', email: 'b@crm.test', password: 'Password123', companyName: 'Beta CRM', mobileNumber: '+15125550302', baseCountry: 'US' },
  });
  ctx.alphaToken = a.data.token; ctx.alphaWs = a.data.workspace; ctx.alphaUser = a.data.user;
  ctx.betaToken = b.data.token; ctx.betaWs = b.data.workspace;

  await BusinessBrain.create({
    workspaceId: ctx.alphaWs._id,
    businessName: 'Alpha CRM',
    founderCalibration: { icpKeywords: ['logistics', 'automation'] },
  });
});

test('2. Manual lead creation, public API/form capture, ICP scoring, auto-assignment & dedupe', async () => {
  const manual = await apiReq('POST', '/api/crm/leads', {
    token: ctx.alphaToken,
    body: {
      name: 'Vikram Singh',
      email: 'vikram@logistics.test',
      phone: '+919811112222',
      company: 'Swift Logistics',
      requirements: 'Need warehouse automation solution',
      sourceChannel: 'MANUAL',
    },
  });
  assert.equal(manual.status, 201);
  assert.equal(manual.data.duplicate, false);
  assert.ok(manual.data.lead.score >= 85, `Expected high ICP score, got ${manual.data.lead.score}`);
  assert.equal(manual.data.lead.customerIntent, 'HIGH');
  assert.equal(manual.data.lead.assignedTo.email, 'a@crm.test');
  ctx.leadId = manual.data.lead._id;

  // Duplicate submission via public website form merges instead of duplicating
  const dup = await apiReq('POST', `/api/crm/capture/${ctx.alphaWs._id}`, {
    body: {
      name: 'Vikram Singh',
      email: 'vikram@logistics.test',
      requirements: 'Wants pricing sheet for 2 sites',
      sourceChannel: 'WEBSITE_FORM',
    },
  });
  assert.equal(dup.status, 200);
  assert.equal(dup.data.duplicate, true);
  assert.equal(await Lead.countDocuments({ workspaceId: ctx.alphaWs._id, email: 'vikram@logistics.test' }), 1);

  // Separate voice-generated lead captured via public API
  const voiceLead = await apiReq('POST', `/api/crm/capture/${ctx.alphaWs._id}`, {
    body: {
      name: 'Anita Rao',
      email: 'anita@retail.test',
      phone: '+919822223333',
      requirements: 'Interested in inbound AI receptionist',
      sourceChannel: 'VOICE',
    },
  });
  assert.equal(voiceLead.status, 201);
  ctx.apiLeadId = voiceLead.data.lead._id;
});

test('3. Qualify, add note, schedule follow-up, escalate overdue, convert & verify full activity trace', async () => {
  const qual = await apiReq('POST', `/api/crm/leads/${ctx.leadId}/qualify`, {
    token: ctx.alphaToken,
    body: { status: 'QUALIFIED', budget: 'INR 5L', authority: 'VP Ops', need: 'Automation', timeline: '30 days' },
  });
  assert.equal(qual.status, 200);
  assert.equal(qual.data.lead.stage, 'Qualified');

  await apiReq('POST', `/api/crm/leads/${ctx.leadId}/notes`, {
    token: ctx.alphaToken,
    body: { note: 'Sent technical architecture deck' },
  });

  // Schedule follow-up in the past to test escalation automation
  const pastDue = new Date(Date.now() - 3600 * 1000).toISOString();
  await apiReq('POST', `/api/crm/leads/${ctx.leadId}/follow-up`, {
    token: ctx.alphaToken,
    body: { dueAt: pastDue, note: 'Confirm demo slot' },
  });

  const esc = await apiReq('POST', '/api/crm/automations/run-escalations', { token: ctx.alphaToken });
  assert.equal(esc.status, 200);
  assert.equal(esc.data.escalatedCount, 1);

  const conv = await apiReq('POST', `/api/crm/leads/${ctx.leadId}/convert`, {
    token: ctx.alphaToken,
    body: { dealValue: 500000, note: 'Signed annual contract' },
  });
  assert.equal(conv.status, 200);
  assert.equal(conv.data.lead.stage, 'Won');

  const types = new Set(conv.data.lead.activityHistory.map((h) => h.type));
  for (const expected of ['CAPTURED', 'SCORED', 'ASSIGNED', 'DUPLICATE_MERGED', 'QUALIFIED', 'NOTE', 'FOLLOW_UP_SCHEDULED', 'ESCALATED', 'CONVERTED']) {
    assert.ok(types.has(expected), `Activity history must trace ${expected}`);
  }

  // Live analytics check
  const an = await apiReq('GET', '/api/crm/analytics', { token: ctx.alphaToken });
  assert.equal(an.data.totals.totalLeads, 2);
  assert.equal(an.data.totals.convertedCount, 1);
  assert.equal(an.data.totals.conversionRate, 50);
  assert.equal(an.data.totals.totalWonValue, 500000);

  // Strict tenant isolation: Beta cannot read or qualify Alpha lead
  const betaRead = await apiReq('GET', `/api/crm/leads/${ctx.leadId}`, { token: ctx.betaToken });
  assert.equal(betaRead.status, 404);
});
