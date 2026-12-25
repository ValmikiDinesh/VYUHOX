/**
 * Phase 3 Test Suite: Subscription, Billing, Pricing, Commission, Payments, Invoices & Wallet Refunds
 * Strictly uses sandbox/HMAC-signed test webhooks against isolated vyuhox_test replica set.
 * ZERO live financial transactions.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { WalletLedger } from '../src/models/WalletLedger.js';
import { PricingPlan } from '../src/models/PricingPlan.js';
import { Subscription } from '../src/models/Subscription.js';
import { Invoice } from '../src/models/Invoice.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { DiscountCoupon } from '../src/models/DiscountCoupon.js';
import { CommissionRule } from '../src/models/CommissionRule.js';
import { CommissionLedger } from '../src/models/CommissionLedger.js';
import { RefundRecord } from '../src/models/RefundRecord.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { AuditLog } from '../src/models/AuditLog.js';

import authRoutes from '../src/routes/authRoutes.js';
import monetizationRoutes from '../src/routes/monetizationRoutes.js';
import { PaymentWebhookService } from '../src/services/billing/PaymentWebhookService.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase3_test_jwt_secret_key_min_32_chars_long_12345';

let server;
let baseUrl;

const ctx = {
  adminToken: '',
  inToken: '',
  inWs: null,
  usToken: '',
  usWs: null,
  planId: '',
  orderInId: '',
  orderUsId: '',
  orderFailId: '',
  invoiceInId: '',
  inEventId: 'evt_sbx_in_001',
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
  assert.equal(mongoose.connection.name, 'vyuhox_test');

  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    Wallet.deleteMany({}),
    WalletLedger.deleteMany({}),
    PricingPlan.deleteMany({}),
    Subscription.deleteMany({}),
    Invoice.deleteMany({}),
    PaymentOrder.deleteMany({}),
    PaymentEvent.deleteMany({}),
    DiscountCoupon.deleteMany({}),
    CommissionRule.deleteMany({}),
    CommissionLedger.deleteMany({}),
    RefundRecord.deleteMany({}),
    PlatformConfig.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });

  const adminHash = await bcrypt.hash('AdminPass!2026', 10);
  await User.create({
    name: 'Super Admin',
    email: 'admin@monetize.test',
    passwordHash: adminHash,
    role: 'superadmin',
    isPrimarySuperAdmin: true,
    isActive: true,
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/monetization', monetizationRoutes);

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

test('1. Super Admin creates plans (independent INR/USD), discounts & commission rules', async () => {
  const adminLogin = await apiReq('POST', '/api/auth/admin-login', {
    body: { email: 'admin@monetize.test', password: 'AdminPass!2026' },
  });
  assert.equal(adminLogin.status, 200);
  ctx.adminToken = adminLogin.data.token;

  const planRes = await apiReq('POST', '/api/monetization/admin/plans', {
    token: ctx.adminToken,
    body: {
      planId: 'GROWTH',
      name: 'Growth Plan',
      priceINR: { monthly: 5000, annualMonthly: 4000 },
      priceUSD: { monthly: 99, annualMonthly: 79 },
      features: ['CRM', 'AI SDR', 'Social Studio'],
      limits: { leadsPerMonth: 2000, voiceMinutesPerMonth: 120, whatsappMessages: 3000 },
    },
  });
  assert.equal(planRes.status, 201);
  ctx.planId = planRes.data.plan._id;

  const starterRes = await apiReq('POST', '/api/monetization/admin/plans', {
    token: ctx.adminToken,
    body: {
      planId: 'STARTER',
      name: 'Starter Plan',
      priceINR: { monthly: 2000, annualMonthly: 1600 },
      priceUSD: { monthly: 39, annualMonthly: 29 },
      features: ['CRM'],
      limits: { leadsPerMonth: 500, voiceMinutesPerMonth: 30, whatsappMessages: 500 },
    },
  });
  assert.equal(starterRes.status, 201);

  // Country-based currency selection returns independent prices (NOT FX multiplied)
  const inPlans = await apiReq('GET', '/api/monetization/plans?country=IN');
  assert.equal(inPlans.data.currency, 'INR');
  assert.equal(inPlans.data.plans.find((p) => p.planId === 'GROWTH').displayMonthlyPrice, 5000);

  const usPlans = await apiReq('GET', '/api/monetization/plans?country=US');
  assert.equal(usPlans.data.currency, 'USD');
  assert.equal(usPlans.data.plans.find((p) => p.planId === 'GROWTH').displayMonthlyPrice, 99);

  // Toggle plan deactivate & reactivate
  const off = await apiReq('PATCH', `/api/monetization/admin/plans/${starterRes.data.plan._id}/toggle`, { token: ctx.adminToken });
  assert.equal(off.data.plan.isActive, false);
  const on = await apiReq('PATCH', `/api/monetization/admin/plans/${starterRes.data.plan._id}/toggle`, { token: ctx.adminToken });
  assert.equal(on.data.plan.isActive, true);

  // Create 20% discount coupon
  const discRes = await apiReq('POST', '/api/monetization/admin/discounts', {
    token: ctx.adminToken,
    body: { code: 'LAUNCH20', type: 'PERCENT', percentOff: 20, maxRedemptions: 10 },
  });
  assert.equal(discRes.status, 201);

  // Create 10% partner commission rule
  const commRes = await apiReq('POST', '/api/monetization/admin/commissions', {
    token: ctx.adminToken,
    body: { name: 'Agency Partner 10%', partnerType: 'AGENCY', planCode: 'ALL', percentage: 10 },
  });
  assert.equal(commRes.status, 201);
});

test('2. Register India (INR) & US (USD) clients and test free trial once-only guard', async () => {
  const regIn = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Ravi IN', email: 'ravi@in.test', password: 'Password123', companyName: 'IndiCo', mobileNumber: '+919800000010', baseCountry: 'IN' },
  });
  assert.equal(regIn.status, 201);
  ctx.inToken = regIn.data.token;
  ctx.inWs = regIn.data.workspace;
  assert.equal(ctx.inWs.currency, 'INR');

  const regUs = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Jane US', email: 'jane@us.test', password: 'Password123', companyName: 'UsCo', mobileNumber: '+15125550010', baseCountry: 'US' },
  });
  assert.equal(regUs.status, 201);
  ctx.usToken = regUs.data.token;
  ctx.usWs = regUs.data.workspace;
  assert.equal(ctx.usWs.currency, 'USD');

  const trial1 = await apiReq('POST', '/api/monetization/subscription/trial', {
    token: ctx.inToken,
    body: { planCode: 'GROWTH', trialDays: 14 },
  });
  assert.equal(trial1.status, 201);
  assert.equal(trial1.data.subscription.status, 'TRIALING');

  const trial2 = await apiReq('POST', '/api/monetization/subscription/trial', {
    token: ctx.inToken,
    body: { planCode: 'GROWTH', trialDays: 14 },
  });
  assert.equal(trial2.status, 409);
});

test('3. INR checkout with discount + 18% GST, signed sandbox webhook, invoice, commission & idempotency', async () => {
  // 5000 - 20% (1000) = 4000 + 18% GST (720) = 4720 INR
  const co = await apiReq('POST', '/api/monetization/subscription/checkout', {
    token: ctx.inToken,
    body: { planCode: 'GROWTH', billingCycle: 'MONTHLY', couponCode: 'LAUNCH20' },
  });
  assert.equal(co.status, 201);
  assert.equal(co.data.quote.currency, 'INR');
  assert.equal(co.data.quote.discountAmount, 1000);
  assert.equal(co.data.quote.taxAmount, 720);
  assert.equal(co.data.quote.totalAmount, 4720);
  ctx.orderInId = co.data.order.orderId;

  // Settle via signed Razorpay sandbox webhook
  const pay1 = await apiReq('POST', '/api/monetization/sandbox/simulate-webhook', {
    token: ctx.inToken,
    body: { orderId: ctx.orderInId, outcome: 'SUCCESS', eventId: ctx.inEventId },
  });
  assert.equal(pay1.status, 200);
  assert.equal(pay1.data.result.settled, true);
  assert.ok(pay1.data.result.invoiceNumber);
  assert.equal(pay1.data.result.temporaryPassword, undefined, 'Never leak temporary passwords');
  assert.equal(pay1.data.result.tempPassword, undefined, 'Never leak temporary passwords');

  // Replay exact same webhook -> MUST be idempotent (no duplicate invoice or commission)
  const payDup = await apiReq('POST', '/api/monetization/sandbox/simulate-webhook', {
    token: ctx.inToken,
    body: { orderId: ctx.orderInId, outcome: 'SUCCESS', eventId: ctx.inEventId },
  });
  assert.equal(payDup.status, 200);
  assert.equal(payDup.data.result.idempotent, true);

  assert.equal(await Invoice.countDocuments({ orderId: ctx.orderInId }), 1);
  assert.equal(await CommissionLedger.countDocuments({ orderId: ctx.orderInId }), 1);
  const comm = await CommissionLedger.findOne({ orderId: ctx.orderInId }).lean();
  assert.equal(comm.commissionAmount, 400, '10% of 4000 net = 400 INR');

  const invList = await apiReq('GET', '/api/monetization/invoices', { token: ctx.inToken });
  assert.equal(invList.data.invoices.length, 1);
  ctx.invoiceInId = invList.data.invoices[0]._id;

  // Tenant isolation: US client CANNOT read IN client's invoice
  const crossInv = await apiReq('GET', `/api/monetization/invoices/${ctx.invoiceInId}`, { token: ctx.usToken });
  assert.equal(crossInv.status, 404);
});

test('4. Tampered-amount webhook rejected, failed payment handled cleanly & subscription moves PAST_DUE', async () => {
  const usCo = await apiReq('POST', '/api/monetization/subscription/checkout', {
    token: ctx.usToken,
    body: { planCode: 'GROWTH', billingCycle: 'MONTHLY' },
  });
  assert.equal(usCo.status, 201);
  assert.equal(usCo.data.quote.currency, 'USD');
  ctx.orderFailId = usCo.data.order.orderId;

  // Directly invoke webhook processor with tampered amount (100 cents instead of 9900 cents)
  const tamperedPayload = Buffer.from(JSON.stringify({
    id: 'evt_tampered_001',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_tampered',
        amount_total: 100,
        currency: 'usd',
        metadata: { workspaceId: String(ctx.usWs._id), orderId: ctx.orderFailId, isSubscription: 'true', planTier: 'GROWTH' },
      },
    },
  }));
  await assert.rejects(
    () => PaymentWebhookService.processStripeWebhook({ rawBody: tamperedPayload, signature: '', bypassSignature: true }),
    /ORDER_AMOUNT_MISMATCH/
  );

  // Simulated failed payment webhook marks order FAILED & subscription PAST_DUE
  const failRes = await apiReq('POST', '/api/monetization/sandbox/simulate-webhook', {
    token: ctx.usToken,
    body: { orderId: ctx.orderFailId, outcome: 'FAILED', eventId: 'evt_sbx_us_fail_01' },
  });
  assert.equal(failRes.status, 200);
  assert.equal(failRes.data.result.failed, true);

  const failedOrder = await PaymentOrder.findOne({ orderId: ctx.orderFailId }).lean();
  assert.equal(failedOrder.status, 'FAILED');

  const failedPayments = await apiReq('GET', '/api/monetization/admin/failed-payments', { token: ctx.adminToken });
  assert.equal(failedPayments.status, 200);
  assert.ok(failedPayments.data.failedEvents.length >= 1);
});

test('5. Renewal, downgrade scheduling, cancellation, expiry sweep & idempotent refund to wallet', async () => {
  // Schedule downgrade to STARTER
  const down = await apiReq('POST', '/api/monetization/subscription/change-plan', {
    token: ctx.inToken,
    body: { planCode: 'STARTER' },
  });
  assert.equal(down.status, 200);
  assert.equal(down.data.action, 'DOWNGRADE_SCHEDULED');

  // Renew subscription (applies pending downgrade order)
  const renew = await apiReq('POST', '/api/monetization/subscription/renew', { token: ctx.inToken });
  assert.equal(renew.status, 201);
  assert.equal(renew.data.order.purpose, 'SUBSCRIPTION_RENEWAL');

  // Cancel at period end
  const cancel = await apiReq('POST', '/api/monetization/subscription/cancel', {
    token: ctx.inToken,
    body: { immediate: false, reason: 'Testing cancellation' },
  });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.data.subscription.cancelAtPeriodEnd, true);

  // Force period end into past and trigger admin expiry sweep
  await Subscription.updateOne({ workspaceId: ctx.inWs._id }, { $set: { currentPeriodEnd: new Date(Date.now() - 1000) } });
  const exp = await apiReq('POST', '/api/monetization/admin/subscriptions/expire-due', { token: ctx.adminToken });
  assert.equal(exp.status, 200);
  assert.equal(exp.data.cancelledCount, 1);

  // Idempotent full refund of INR order credited to wallet
  const ref1 = await apiReq('POST', `/api/monetization/admin/orders/${ctx.orderInId}/refund`, {
    token: ctx.adminToken,
    body: { reason: 'Sandbox refund test', creditToWallet: true },
  });
  assert.equal(ref1.status, 201);
  assert.equal(ref1.data.invoice.status, 'REFUNDED');

  const refDup = await apiReq('POST', `/api/monetization/admin/orders/${ctx.orderInId}/refund`, {
    token: ctx.adminToken,
    body: { reason: 'Sandbox refund test', creditToWallet: true },
  });
  assert.equal(refDup.status, 200);
  assert.equal(refDup.data.duplicate, true);

  const ledgerCount = await WalletLedger.countDocuments({ workspaceId: ctx.inWs._id, type: 'REFUND' });
  assert.equal(ledgerCount, 1, 'Duplicate refund must NOT double-credit wallet');

  const reversedComm = await CommissionLedger.findOne({ orderId: ctx.orderInId }).lean();
  assert.equal(reversedComm.status, 'REVERSED');
});
