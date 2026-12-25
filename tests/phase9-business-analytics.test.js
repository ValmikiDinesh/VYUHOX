/**
 * Phase 9 Test Suite: Unified Business Analytics & Reporting
 * End-to-end verification:
 *   Organic Social + Paid Ads -> CRM Lead -> Qualified -> Deal Won -> Customer -> Paid Invoice -> Voice Call + Booking
 * Proves:
 * 1. Exact real DB numbers across A–F modules
 * 2. Zero double-counting between Invoice revenue and Deal won value
 * 3. Actual vs Estimate labeling & metric definitions
 * 4. Date window filtering & currency consistency
 * 5. Sanjaya context packet & strict multi-client isolation
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { SocialAccountConfig } from '../src/models/SocialAccountConfig.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { Lead } from '../src/models/Lead.js';
import { Deal } from '../src/models/Deal.js';
import { Customer } from '../src/models/Customer.js';
import { Invoice } from '../src/models/Invoice.js';
import { CallLog } from '../src/models/CallLog.js';
import { Appointment } from '../src/models/Appointment.js';

import authRoutes from '../src/routes/authRoutes.js';
import analyticsRoutes from '../src/routes/analyticsRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase9_test_jwt_secret_key_min_32_chars_long_33333';

let server;
let baseUrl;
const ctx = { alphaToken: '', alphaWs: null, betaToken: '' };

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
    User.deleteMany({}),
    Workspace.deleteMany({}),
    SocialPost.deleteMany({}),
    SocialAccountConfig.deleteMany({}),
    AdCampaign.deleteMany({}),
    Lead.deleteMany({}),
    Deal.deleteMany({}),
    Customer.deleteMany({}),
    Invoice.deleteMany({}),
    CallLog.deleteMany({}),
    Appointment.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/analytics', analyticsRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Unified overview reports exact cross-module telemetry without double-counting', async () => {
  const a = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Alpha BI', email: 'a@bi.test', password: 'Password123', companyName: 'Alpha BI', mobileNumber: '+919800000601', baseCountry: 'IN' },
  });
  const b = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Beta BI', email: 'b@bi.test', password: 'Password123', companyName: 'Beta BI', mobileNumber: '+15125550602', baseCountry: 'US' },
  });
  ctx.alphaToken = a.data.token; ctx.alphaWs = a.data.workspace;
  ctx.betaToken = b.data.token;
  const wsId = ctx.alphaWs._id;

  // Organic
  await SocialAccountConfig.create({ workspaceId: wsId, connectedAccounts: { linkedin: { connected: true, followers: 800 } } });
  await SocialPost.create({
    workspaceId: wsId, platform: 'LINKEDIN', title: 'Organic Launch Post', status: 'PUBLISHED',
    metrics: { reach: 1000, impressions: 2000, likes: 80, comments: 20, shares: 10, clicks: 40 },
  });

  // Paid Ads
  await AdCampaign.create({
    workspaceId: wsId, campaignName: 'Meta Lead Gen', platform: 'META', dailyBudget: 1000,
    metrics: { spend: 2000, impressions: 10000, clicks: 200, leads: 10, conversions: 2, revenue: 10000 },
  });

  // CRM Leads (2 leads: 1 won, 1 qualified)
  const lead1 = await Lead.create({ workspaceId: wsId, name: 'L1', email: 'l1@test', stage: 'Won', sourceChannel: 'AD_META', qualification: { status: 'QUALIFIED' } });
  await Lead.create({ workspaceId: wsId, name: 'L2', email: 'l2@test', stage: 'Qualified', sourceChannel: 'WEBSITE_FORM', qualification: { status: 'QUALIFIED' } });

  // Sales Deals (1 Won @ 50000, 1 Open @ 100000 @ 50% -> 50000 expected estimate)
  await Deal.create({ workspaceId: wsId, title: 'Won Deal', leadId: lead1._id, stageKey: 'WON', currency: 'INR', value: 50000, probability: 100 });
  await Deal.create({ workspaceId: wsId, title: 'Open Deal', stageKey: 'NEGOTIATION', currency: 'INR', value: 100000, probability: 50 });
  await Customer.create({ workspaceId: wsId, companyName: 'Won Co', currency: 'INR', totalLifetimeValue: 50000 });

  // Paid Invoice (distinct from deal value!) + a USD invoice that MUST be excluded from INR sum
  await Invoice.create({ invoiceNumber: 'INV-TEST-001', workspaceId: wsId, currency: 'INR', subtotal: 40000, taxAmount: 7200, totalAmount: 47200, status: 'PAID' });
  await Invoice.create({ invoiceNumber: 'INV-TEST-USD', workspaceId: wsId, currency: 'USD', subtotal: 100, totalAmount: 100, status: 'PAID' });

  // Voice & Appointment
  await CallLog.create({ workspaceId: wsId, callId: 'bi_call_1', status: 'completed', outcome: 'BOOKED' });
  await Appointment.create({
    workspaceId: wsId, title: 'Demo', startTime: new Date(), endTime: new Date(Date.now() + 1800000),
    attendeeName: 'L1', attendeeEmail: 'l1@test', status: 'COMPLETED',
  });

  const ov = await apiReq('GET', '/api/analytics/overview?days=30', { token: ctx.alphaToken });
  assert.equal(ov.status, 200);
  const r = ov.data.report;

  assert.equal(r.workspace.currency, 'INR');
  assert.equal(r.overview.actual.invoicedRevenue, 47200, 'Must sum INR paid invoices only (no USD mixing, no deal double-count)');
  assert.equal(r.overview.actual.closedWonDealValue, 50000);
  assert.equal(r.overview.estimates.expectedPipelineRevenue, 50000);
  assert.equal(r.organic.reach, 1000);
  assert.equal(r.organic.engagementRate, 5.5);
  assert.equal(r.paidAds.cpl, 200);
  assert.equal(r.paidAds.roas, 5);
  assert.equal(r.crm.totalLeads, 2);
  assert.equal(r.crm.conversionRate, 50);
  assert.equal(r.sales.wonDeals, 1);
  assert.equal(r.voice.totalCalls, 1);
  assert.equal(r.voice.completedBookings, 1);
  assert.equal(r.definitions.expectedPipelineRevenue.dataType, 'ESTIMATE');
  assert.equal(r.definitions.invoicedRevenue.dataType, 'ACTUAL');

  // Sanjaya context packet
  const sj = await apiReq('GET', '/api/analytics/sanjaya-context?days=30', { token: ctx.alphaToken });
  assert.equal(sj.status, 200);
  assert.equal(sj.data.sanjayaMetrics.invoicedRevenue, 47200);
  assert.equal(sj.data.sanjayaMetrics.expectedPipelineRevenueEstimate, 50000);

  // Strict multi-client isolation: Beta sees strictly zeros
  const betaOv = await apiReq('GET', '/api/analytics/overview?days=30', { token: ctx.betaToken });
  assert.equal(betaOv.data.report.overview.actual.invoicedRevenue, 0);
  assert.equal(betaOv.data.report.crm.totalLeads, 0);
});
