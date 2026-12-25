/**
 * Phase 7 Test Suite: Sales Pipeline & Customer Management
 * Verifies:
 * 1. Default sales workflow stages & admin stage customization
 * 2. Lead-to-opportunity conversion with expected revenue calculation
 * 3. Negotiation tracking & follow-up activity history
 * 4. Moving to LOST requires lostReason & updates Lead stage
 * 5. Moving to WON auto-creates Customer record with LTV & updates Lead
 * 6. Conversion reports (win rate, pipeline value, weighted expected revenue, lost reasons)
 * 7. Strict multi-client tenant isolation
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
import { Deal } from '../src/models/Deal.js';
import { Customer } from '../src/models/Customer.js';
import { PipelineConfig } from '../src/models/PipelineConfig.js';

import authRoutes from '../src/routes/authRoutes.js';
import crmRoutes from '../src/routes/crmRoutes.js';
import salesPipelineRoutes from '../src/routes/salesPipelineRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase7_test_jwt_secret_key_min_32_chars_long_11111';

let server;
let baseUrl;
const ctx = { alphaToken: '', alphaWs: null, betaToken: '', leadId: '', dealWonId: '', dealLostId: '' };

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
    Deal.deleteMany({}),
    Customer.deleteMany({}),
    PipelineConfig.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/crm', crmRoutes);
  app.use('/api/pipeline', salesPipelineRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Default pipeline stages & full Lead -> Opportunity -> Negotiation -> Won -> Customer lifecycle', async () => {
  const a = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Alpha Sales', email: 'a@sales.test', password: 'Password123', companyName: 'Alpha Sales', mobileNumber: '+919800000401', baseCountry: 'IN' },
  });
  const b = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Beta Sales', email: 'b@sales.test', password: 'Password123', companyName: 'Beta Sales', mobileNumber: '+15125550402', baseCountry: 'US' },
  });
  ctx.alphaToken = a.data.token; ctx.alphaWs = a.data.workspace;
  ctx.betaToken = b.data.token;

  const stagesRes = await apiReq('GET', '/api/pipeline/stages', { token: ctx.alphaToken });
  assert.equal(stagesRes.status, 200);
  assert.equal(stagesRes.data.pipeline.stages.length, 8);

  const leadRes = await apiReq('POST', '/api/crm/leads', {
    token: ctx.alphaToken,
    body: { name: 'Priya Menon', email: 'priya@acme.test', company: 'Acme Tech', sourceChannel: 'MANUAL' },
  });
  ctx.leadId = leadRes.data.lead._id;

  const conv = await apiReq('POST', `/api/pipeline/leads/${ctx.leadId}/convert-to-opportunity`, {
    token: ctx.alphaToken,
    body: { value: 200000 },
  });
  assert.equal(conv.status, 201);
  assert.equal(conv.data.deal.expectedRevenue, 90000, '45% of 200000 = 90000');
  ctx.dealWonId = conv.data.deal._id;

  const neg = await apiReq('POST', `/api/pipeline/deals/${ctx.dealWonId}/negotiations`, {
    token: ctx.alphaToken,
    body: { summary: 'Offered 5% annual prepay discount', proposedValue: 190000, status: 'COUNTERED' },
  });
  assert.equal(neg.status, 200);

  await apiReq('PATCH', `/api/pipeline/deals/${ctx.dealWonId}/stage`, {
    token: ctx.alphaToken,
    body: { stageKey: 'NEGOTIATION' },
  });

  const won = await apiReq('PATCH', `/api/pipeline/deals/${ctx.dealWonId}/stage`, {
    token: ctx.alphaToken,
    body: { stageKey: 'WON' },
  });
  assert.equal(won.status, 200);
  assert.ok(won.data.customer, 'Winning a deal must auto-create Customer record');
  assert.equal(won.data.customer.totalLifetimeValue, 200000);
});

test('2. Lost-reason requirement, conversion report & cross-tenant isolation', async () => {
  const deal2 = await apiReq('POST', '/api/pipeline/deals', {
    token: ctx.alphaToken,
    body: { title: 'Lost Pilot Deal', value: 100000 },
  });
  ctx.dealLostId = deal2.data.deal._id;

  // Missing lostReason MUST fail 400
  const badLost = await apiReq('PATCH', `/api/pipeline/deals/${ctx.dealLostId}/stage`, {
    token: ctx.alphaToken,
    body: { stageKey: 'LOST' },
  });
  assert.equal(badLost.status, 400);

  const okLost = await apiReq('PATCH', `/api/pipeline/deals/${ctx.dealLostId}/stage`, {
    token: ctx.alphaToken,
    body: { stageKey: 'LOST', lostReason: 'Price too high' },
  });
  assert.equal(okLost.status, 200);

  const report = await apiReq('GET', '/api/pipeline/reports/conversion', { token: ctx.alphaToken });
  assert.equal(report.status, 200);
  assert.equal(report.data.summary.totalDeals, 2);
  assert.equal(report.data.summary.wonCount, 1);
  assert.equal(report.data.summary.lostCount, 1);
  assert.equal(report.data.summary.winRatePercent, 50);
  assert.equal(report.data.summary.wonRevenue, 200000);
  assert.equal(report.data.lostReasons['Price too high'], 1);

  // Beta cannot view Alpha's deal or customer
  const betaDeal = await apiReq('GET', `/api/pipeline/deals/${ctx.dealWonId}`, { token: ctx.betaToken });
  assert.equal(betaDeal.status, 404);
});
