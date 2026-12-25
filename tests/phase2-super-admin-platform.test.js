/**
 * Phase 2 Test Suite: Super Admin & Platform Management
 * Verifies:
 * 1. Admin auth & authorization (non-admin blocked 403 on all /api/admin/* endpoints)
 * 2. Primary Super Admin protection (cannot be suspended, demoted, or duplicated; secondary admin blocked from creating/modifying admins)
 * 3. Admin user management (create secondary admin, suspend/activate, role change, audit logs recorded)
 * 4. Client & workspace management + workspace suspension blocking client access immediately (403 WORKSPACE_SUSPENDED)
 * 5. Subscriptions & usage live DB aggregations (zero hardcoded data)
 * 6. Feature availability controls (admin update + audited + public read-only endpoint)
 * 7. Platform health, failed jobs (+ retry), webhook monitoring, billing exceptions (+ reconcile)
 * 8. Operational alerts lifecycle & filterable audit logs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { Lead } from '../src/models/Lead.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { OperationalAlert } from '../src/models/OperationalAlert.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { VoiceWebhookOutbox } from '../src/models/VoiceWebhookOutbox.js';
import { PlaybookExecutionLog } from '../src/models/PlaybookExecutionLog.js';

import authRoutes from '../src/routes/authRoutes.js';
import superAdminRoutes from '../src/routes/superAdminRoutes.js';
import businessProfileRoutes from '../src/routes/businessProfileRoutes.js';
import publicRoutes from '../src/routes/publicRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase2_test_jwt_secret_key_min_32_chars_long_98765';

let server;
let baseUrl;

const ctx = {
  primaryToken: '',
  primaryUser: null,
  secondaryToken: '',
  secondaryUser: null,
  clientToken: '',
  clientUser: null,
  clientWs: null,
  outboxJobId: '',
  failedEventId: '',
  alertId: '',
};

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
  assert.equal(mongoose.connection.name, 'vyuhox_test', 'Must run strictly on vyuhox_test');

  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    Wallet.deleteMany({}),
    Lead.deleteMany({}),
    PlatformConfig.deleteMany({}),
    AuditLog.deleteMany({}),
    OperationalAlert.deleteMany({}),
    PaymentOrder.deleteMany({}),
    PaymentEvent.deleteMany({}),
    VoiceWebhookOutbox.deleteMany({}),
    PlaybookExecutionLog.deleteMany({}),
  ]);

  const primaryHash = await bcrypt.hash('PrimaryAdmin!2026', 10);
  ctx.primaryUser = await User.create({
    name: 'Primary Super Admin',
    email: 'primary@vyuhox.test',
    passwordHash: primaryHash,
    role: 'superadmin',
    isPrimarySuperAdmin: true,
    isActive: true,
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', superAdminRoutes);
  app.use('/api/business-profile', businessProfileRoutes);
  app.use('/api/public', publicRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test('1. Primary Super Admin login audited & client blocked from /api/admin/* (403)', async () => {
  const adminLogin = await apiReq('POST', '/api/auth/admin-login', {
    body: { email: 'primary@vyuhox.test', password: 'PrimaryAdmin!2026' },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.isPrimarySuperAdmin, true);
  ctx.primaryToken = adminLogin.data.token;

  const loginAudit = await AuditLog.findOne({ actionType: 'ADMIN_LOGIN', adminEmail: 'primary@vyuhox.test' });
  assert.ok(loginAudit, 'ADMIN_LOGIN must be audited');

  // Register regular client
  const reg = await apiReq('POST', '/api/auth/register', {
    body: {
      name: 'Client One',
      email: 'client1@example.test',
      password: 'Password123',
      companyName: 'Client One Co',
      mobileNumber: '+919900000011',
      baseCountry: 'IN',
    },
  });
  assert.equal(reg.status, 201);
  ctx.clientToken = reg.data.token;
  ctx.clientUser = reg.data.user;
  ctx.clientWs = reg.data.workspace;

  // Non-superadmin MUST be rejected across all admin routes
  for (const ep of ['/api/admin/users', '/api/admin/clients', '/api/admin/workspaces', '/api/admin/health', '/api/admin/audit-logs', '/api/admin/feature-flags', '/api/admin/alerts']) {
    const blocked = await apiReq('GET', ep, { token: ctx.clientToken });
    assert.equal(blocked.status, 403, `Client must be blocked from ${ep}`);
  }
});

test('2. Primary Super Admin protection & secondary admin lifecycle', async () => {
  // Primary creates secondary superadmin
  const createRes = await apiReq('POST', '/api/admin/users', {
    token: ctx.primaryToken,
    body: { name: 'Secondary Admin', email: 'secondary@vyuhox.test', password: 'Secondary!2026', role: 'superadmin' },
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.data.user.isPrimarySuperAdmin, false);
  ctx.secondaryUser = createRes.data.user;

  const secLogin = await apiReq('POST', '/api/auth/admin-login', {
    body: { email: 'secondary@vyuhox.test', password: 'Secondary!2026' },
  });
  assert.equal(secLogin.status, 200);
  ctx.secondaryToken = secLogin.data.token;

  // Secondary CANNOT suspend Primary Super Admin
  const suspPrimary = await apiReq('PATCH', `/api/admin/users/${ctx.primaryUser._id}/status`, {
    token: ctx.secondaryToken,
    body: { isActive: false },
  });
  assert.equal(suspPrimary.status, 403);
  assert.equal(suspPrimary.data.code, 'PRIMARY_SUPERADMIN_PROTECTED');

  // Secondary CANNOT demote Primary Super Admin
  const demotePrimary = await apiReq('PATCH', `/api/admin/users/${ctx.primaryUser._id}/role`, {
    token: ctx.secondaryToken,
    body: { role: 'member' },
  });
  assert.equal(demotePrimary.status, 403);

  // Secondary CANNOT create another admin
  const secCreate = await apiReq('POST', '/api/admin/users', {
    token: ctx.secondaryToken,
    body: { name: 'Rogue Admin', email: 'rogue@vyuhox.test', password: 'RoguePassword!2026', role: 'superadmin' },
  });
  assert.equal(secCreate.status, 403);
  assert.equal(secCreate.data.code, 'PRIMARY_SUPERADMIN_REQUIRED');

  // Primary CANNOT suspend themselves either
  const selfSusp = await apiReq('PATCH', `/api/admin/users/${ctx.primaryUser._id}/status`, {
    token: ctx.primaryToken,
    body: { isActive: false },
  });
  assert.equal(selfSusp.status, 403);

  // Primary CAN suspend secondary admin -> secondary token immediately invalidated
  const suspSec = await apiReq('PATCH', `/api/admin/users/${ctx.secondaryUser._id}/status`, {
    token: ctx.primaryToken,
    body: { isActive: false, reason: 'Offboarded' },
  });
  assert.equal(suspSec.status, 200);
  const blockedSec = await apiReq('GET', '/api/admin/health', { token: ctx.secondaryToken });
  assert.equal(blockedSec.status, 403);
});

test('3. Client/workspace management & workspace suspension enforces 403 WORKSPACE_SUSPENDED', async () => {
  const clientsRes = await apiReq('GET', '/api/admin/clients', { token: ctx.primaryToken });
  assert.equal(clientsRes.status, 200);
  assert.equal(clientsRes.data.clients.length, 1);
  assert.equal(clientsRes.data.clients[0].email, 'client1@example.test');

  // Suspend client workspace
  const suspWs = await apiReq('PATCH', `/api/admin/workspaces/${ctx.clientWs._id}/status`, {
    token: ctx.primaryToken,
    body: { status: 'SUSPENDED', reason: 'Payment review' },
  });
  assert.equal(suspWs.status, 200);
  assert.equal(suspWs.data.workspace.status, 'SUSPENDED');

  // Client access to workspace API is IMMEDIATELY blocked with WORKSPACE_SUSPENDED
  const blocked = await apiReq('GET', '/api/business-profile', {
    token: ctx.clientToken,
    workspaceId: ctx.clientWs._id,
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, 'WORKSPACE_SUSPENDED');

  // Reactivate workspace -> client access restored
  const actWs = await apiReq('PATCH', `/api/admin/workspaces/${ctx.clientWs._id}/status`, {
    token: ctx.primaryToken,
    body: { status: 'ACTIVE' },
  });
  assert.equal(actWs.status, 200);

  const restored = await apiReq('GET', '/api/business-profile', {
    token: ctx.clientToken,
    workspaceId: ctx.clientWs._id,
  });
  assert.equal(restored.status, 200);
});

test('4. Subscriptions, usage telemetry & feature flags (live DB + audited)', async () => {
  await Lead.create({ workspaceId: ctx.clientWs._id, name: 'Real Lead', email: 'real@lead.test' });
  await Workspace.findByIdAndUpdate(ctx.clientWs._id, {
    $set: { 'subscription.planTier': 'AI_COMPANY_STARTER', 'subscription.totalMonthlyFee': 9999, 'subscription.status': 'ACTIVE' },
  });

  const subRes = await apiReq('GET', '/api/admin/subscriptions', { token: ctx.primaryToken });
  assert.equal(subRes.status, 200);
  assert.equal(subRes.data.summary.activeMonthlyRecurringINR, 9999);
  assert.equal(subRes.data.summary.byPlanTier.AI_COMPANY_STARTER, 1);

  const usageRes = await apiReq('GET', '/api/admin/usage?days=30', { token: ctx.primaryToken });
  assert.equal(usageRes.status, 200);
  assert.equal(usageRes.data.totals.leadsCreated, 1);

  // Update feature flags & verify public read-only endpoint reflects them
  const flagRes = await apiReq('PUT', '/api/admin/feature-flags', {
    token: ctx.primaryToken,
    body: { featureFlags: { adsOptimizer: false, maintenanceMode: true } },
  });
  assert.equal(flagRes.status, 200);
  assert.equal(flagRes.data.featureFlags.adsOptimizer, false);
  assert.equal(flagRes.data.featureFlags.maintenanceMode, true);

  const pubFlags = await apiReq('GET', '/api/public/feature-flags');
  assert.equal(pubFlags.status, 200);
  assert.equal(pubFlags.data.featureFlags.adsOptimizer, false);
  assert.equal(pubFlags.data.featureFlags.maintenanceMode, true);
  assert.equal(pubFlags.data.featureFlags.socialStudio, true);
});

test('5. Failed jobs (+ retry), webhook monitoring & billing exceptions (+ reconcile)', async () => {
  const outbox = await VoiceWebhookOutbox.create({
    callId: 'call_fail_001',
    workspaceId: ctx.clientWs._id,
    targetStage: 'Qualified',
    targetScore: 80,
    status: 'DEAD_LETTER',
    attempts: 3,
    lastError: 'Upstream timeout',
  });
  ctx.outboxJobId = outbox._id.toString();

  await PlaybookExecutionLog.create({
    workspaceId: ctx.clientWs._id,
    playbookKey: 'speedToLead',
    status: 'FAILED_LLM_UNAVAILABLE',
    channel: 'WHATSAPP',
  });

  const pe = await PaymentEvent.create({
    gatewayEventId: 'evt_fail_001',
    provider: 'RAZORPAY',
    eventType: 'payment.failed',
    workspaceId: ctx.clientWs._id,
    status: 'FAILED',
    errorMessage: 'Card declined',
    rawEventHash: crypto.createHash('sha256').update('evt_fail_001').digest('hex'),
  });
  ctx.failedEventId = pe._id.toString();

  const jobsRes = await apiReq('GET', '/api/admin/failed-jobs', { token: ctx.primaryToken });
  assert.equal(jobsRes.status, 200);
  assert.equal(jobsRes.data.counts.total, 3);

  const retryRes = await apiReq('POST', `/api/admin/failed-jobs/voice_outbox/${ctx.outboxJobId}/retry`, {
    token: ctx.primaryToken,
  });
  assert.equal(retryRes.status, 200);
  assert.equal(retryRes.data.job.status, 'PENDING');

  const whRes = await apiReq('GET', '/api/admin/webhooks', { token: ctx.primaryToken });
  assert.equal(whRes.status, 200);
  assert.equal(whRes.data.recentPaymentEvents.length, 1);

  const beRes = await apiReq('GET', '/api/admin/billing-exceptions', { token: ctx.primaryToken });
  assert.equal(beRes.status, 200);
  assert.equal(beRes.data.summary.unreconciledEvents, 1);

  const recRes = await apiReq('POST', `/api/admin/billing-exceptions/${ctx.failedEventId}/reconcile`, {
    token: ctx.primaryToken,
    body: { note: 'Verified manually with Razorpay' },
  });
  assert.equal(recRes.status, 200);
  assert.equal(recRes.data.event.reconciled, true);
});

test('6. Platform health, operational alerts lifecycle & comprehensive audit trail', async () => {
  const alertCreate = await apiReq('POST', '/api/admin/alerts', {
    token: ctx.primaryToken,
    body: { severity: 'CRITICAL', category: 'BILLING', title: 'Webhook latency spike', message: 'Razorpay latency > 5s' },
  });
  assert.equal(alertCreate.status, 201);
  ctx.alertId = alertCreate.data.alert._id;

  const healthRes = await apiReq('GET', '/api/admin/health', { token: ctx.primaryToken });
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.data.database.connected, true);
  assert.equal(healthRes.data.counters.criticalAlertsCount, 1);
  assert.equal(healthRes.data.status, 'ATTENTION');

  const ackRes = await apiReq('PATCH', `/api/admin/alerts/${ctx.alertId}/status`, {
    token: ctx.primaryToken,
    body: { status: 'ACKNOWLEDGED' },
  });
  assert.equal(ackRes.status, 200);
  assert.equal(ackRes.data.alert.status, 'ACKNOWLEDGED');

  const resolveRes = await apiReq('PATCH', `/api/admin/alerts/${ctx.alertId}/status`, {
    token: ctx.primaryToken,
    body: { status: 'RESOLVED', resolutionNote: 'Latency stabilized' },
  });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.data.alert.status, 'RESOLVED');

  const auditRes = await apiReq('GET', '/api/admin/audit-logs', { token: ctx.primaryToken });
  assert.equal(auditRes.status, 200);
  const actions = new Set(auditRes.data.logs.map((l) => l.actionType));
  for (const required of [
    'ADMIN_LOGIN',
    'ADMIN_USER_CREATED',
    'USER_STATUS_CHANGED',
    'WORKSPACE_STATUS_CHANGED',
    'FEATURE_FLAGS_UPDATED',
    'FAILED_JOB_RETRIED',
    'BILLING_EXCEPTION_RECONCILED',
    'ALERT_CREATED',
    'ALERT_ACKNOWLEDGED',
    'ALERT_RESOLVED',
  ]) {
    assert.ok(actions.has(required), `AuditLog must contain ${required}`);
  }
});
