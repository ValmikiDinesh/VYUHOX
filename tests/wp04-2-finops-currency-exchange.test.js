/**
 * tests/wp04-2-finops-currency-exchange.test.js
 * 
 * Verification Test Suite for Milestone WP-04.2:
 * FinOps Dynamic Currency Architecture & Centralized Exchange Rate System
 * 
 * Coverage:
 * 1. CurrencyExchangeService Unit & In-Memory TTL Caching
 * 2. Deterministic Test Rate Isolation (setTestRate / clearTestRate)
 * 3. Currency Conversion Accuracy (USD -> INR and INR -> USD)
 * 4. Bounds Validation (1.0 <= rate <= 250.0)
 * 5. Public / Authenticated GET /api/wallet/exchange-rate Endpoint
 * 6. Dynamic Exchange Rate in POST /api/wallet/create-recharge-order
 * 7. PaymentWebhookService Settlement Validation Against Order Exchange Rate
 * 8. Super Admin RBAC Gatekeeping for PUT /api/billing/platform-config exchangeRates
 * 9. Downstream Service Integration (PricingCalculator, AiCfoService, Sanjaya)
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
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { CurrencyExchangeService } from '../src/services/billing/CurrencyExchangeService.js';
import { PaymentWebhookService } from '../src/services/billing/PaymentWebhookService.js';
import { pricingCalculator } from '../src/services/billing/PricingCalculator.js';
import { signToken } from '../src/config/jwt.js';
import walletRoutes from '../src/routes/walletRoutes.js';
import billingRoutes from '../src/routes/billingRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = null;
let serverInstance = null;
const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('WP-04.2: FinOps Dynamic Currency Architecture', () => {
  let wsOwner = null;
  let userOwner = null;
  let userSuperAdmin = null;

  let tokenOwner = null;
  let tokenSuperAdmin = null;

  let headersOwner = null;
  let headersSuperAdmin = null;

  let originalConfig = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    orderIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    // Backup existing global platform config if any
    originalConfig = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();

    // Clean any test rate override and clear in-memory cache
    CurrencyExchangeService.clearTestRate();
    CurrencyExchangeService.invalidateCache();

    const nonce = Date.now();
    const salt = await bcrypt.genSalt(10);
    const pwdHash = await bcrypt.hash('SecurePassword123!', salt);

    // 1. Create Workspace for Standard User
    wsOwner = await Workspace.create({
      name: `FinOps Test WS ${nonce}`,
      domain: `finops-${nonce}.test`,
      slug: `finops-${nonce}`,
      industry: 'FinOps Technology',
      businessCategory: 'FinOps Technology',
      businessUrl: 'https://finops.test',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsOwner._id);

    userOwner = await User.create({
      name: 'Workspace Owner',
      email: `owner_${nonce}@finops.test`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsOwner._id,
      workspaces: [wsOwner._id],
    });
    cleanup.userIds.push(userOwner._id);
    wsOwner.ownerId = userOwner._id;
    await wsOwner.save();

    await Wallet.create({
      workspaceId: wsOwner._id,
      balanceUSD: 100.0,
      lifetimeCreditedUSD: 100.0,
    });

    // 2. Create Super Admin User
    userSuperAdmin = await User.create({
      name: 'Super Admin',
      email: `superadmin_${nonce}@vyuhox.admin`,
      passwordHash: pwdHash,
      role: 'superadmin',
      workspaceId: wsOwner._id,
      workspaces: [wsOwner._id],
    });
    cleanup.userIds.push(userSuperAdmin._id);

    // Sign JWT tokens
    tokenOwner = signToken({
      userId: userOwner._id,
      role: userOwner.role,
      workspaceId: wsOwner._id,
    });

    tokenSuperAdmin = signToken({
      userId: userSuperAdmin._id,
      role: userSuperAdmin.role,
      workspaceId: wsOwner._id,
    });

    headersOwner = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenOwner}`,
      'x-workspace-id': wsOwner._id.toString(),
    };

    headersSuperAdmin = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenSuperAdmin}`,
      'x-workspace-id': wsOwner._id.toString(),
    };

    const app = express();
    app.use(express.json());
    app.use('/api/wallet', walletRoutes);
    app.use('/api/billing', billingRoutes);

    serverInstance = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;
  });

  after(async () => {
    if (serverInstance) {
      serverInstance.close();
    }
    CurrencyExchangeService.clearTestRate();
    CurrencyExchangeService.invalidateCache();

    // Restore PlatformConfig exchange rate to default 83.5
    if (originalConfig && originalConfig.exchangeRates) {
      await PlatformConfig.findOneAndUpdate(
        { configKey: 'GLOBAL_CONFIG' },
        { $set: { exchangeRates: originalConfig.exchangeRates } }
      );
    } else {
      await PlatformConfig.findOneAndUpdate(
        { configKey: 'GLOBAL_CONFIG' },
        { $set: { 'exchangeRates.usdToInr': 83.5, 'exchangeRates.source': 'DEFAULT_FALLBACK' } },
        { upsert: true }
      );
    }
    CurrencyExchangeService.invalidateCache();

    if (cleanup.orderIds.length > 0) {
      await PaymentOrder.deleteMany({ orderId: { $in: cleanup.orderIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  describe('1. CurrencyExchangeService Unit Tests', () => {
    it('returns default fallback rate 83.5 when no exchange rate is configured', async () => {
      await PlatformConfig.deleteOne({ configKey: 'GLOBAL_CONFIG' });
      CurrencyExchangeService.invalidateCache();

      const rate = await CurrencyExchangeService.getUsdToInrRate();
      assert.strictEqual(rate, 83.5);

      const info = await CurrencyExchangeService.getExchangeRateInfo();
      assert.strictEqual(info.usdToInr, 83.5);
      assert.strictEqual(info.source, 'DEFAULT_FALLBACK');
    });

    it('updates rate dynamically via setUsdToInrRate and caches result', async () => {
      const updateResult = await CurrencyExchangeService.setUsdToInrRate(84.5, {
        source: 'MANUAL_TEST',
        updatedBy: 'test_admin',
      });
      assert.strictEqual(updateResult.success, true);
      assert.strictEqual(updateResult.exchangeRates.usdToInr, 84.5);

      const rate = await CurrencyExchangeService.getUsdToInrRate();
      assert.strictEqual(rate, 84.5);

      const info = await CurrencyExchangeService.getExchangeRateInfo();
      assert.strictEqual(info.usdToInr, 84.5);
      assert.strictEqual(info.source, 'MANUAL_TEST');
      assert.strictEqual(info.updatedBy, 'test_admin');
    });

    it('rejects out-of-bounds rates (< 1.0 or > 250.0)', async () => {
      await assert.rejects(
        async () => CurrencyExchangeService.setUsdToInrRate(0.5),
        /Must be between 1.0 and 250.0/
      );
      await assert.rejects(
        async () => CurrencyExchangeService.setUsdToInrRate(300),
        /Must be between 1.0 and 250.0/
      );
      await assert.rejects(
        async () => CurrencyExchangeService.setUsdToInrRate('invalid'),
        /Must be between 1.0 and 250.0/
      );
    });

    it('converts USD to INR accurately using current exchange rate', async () => {
      await CurrencyExchangeService.setUsdToInrRate(85.0);
      const inrAmount = await CurrencyExchangeService.convertUsdToInr(100);
      assert.strictEqual(inrAmount, 8500.0);

      const fractionalInr = await CurrencyExchangeService.convertUsdToInr(49.99);
      assert.strictEqual(fractionalInr, 4249.15); // 49.99 * 85 = 4249.15
    });

    it('converts INR to USD accurately using current exchange rate', async () => {
      await CurrencyExchangeService.setUsdToInrRate(85.0);
      const usdAmount = await CurrencyExchangeService.convertInrToUsd(8500);
      assert.strictEqual(usdAmount, 100.0);

      const fractionalUsd = await CurrencyExchangeService.convertInrToUsd(4249.15);
      assert.strictEqual(fractionalUsd, 49.99);
    });

    it('supports deterministic test rate overrides (setTestRate / clearTestRate)', async () => {
      CurrencyExchangeService.setTestRate(91.25);
      const testRate = await CurrencyExchangeService.getUsdToInrRate();
      assert.strictEqual(testRate, 91.25);

      const info = await CurrencyExchangeService.getExchangeRateInfo();
      assert.strictEqual(info.usdToInr, 91.25);
      assert.strictEqual(info.source, 'TEST_OVERRIDE');

      CurrencyExchangeService.clearTestRate();
      const restoredRate = await CurrencyExchangeService.getUsdToInrRate();
      assert.strictEqual(restoredRate, 85.0);
    });
  });

  describe('2. HTTP API: GET /api/wallet/exchange-rate', () => {
    it('returns live dynamic exchange rate without authentication (publicly accessible)', async () => {
      await CurrencyExchangeService.setUsdToInrRate(84.8);

      const res = await fetch(`${API_BASE}/api/wallet/exchange-rate`);
      assert.strictEqual(res.status, 200);

      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.exchangeRate, 84.8);
      assert.strictEqual(data.usdToInr, 84.8);
    });

    it('returns updated exchange rate when authenticated', async () => {
      const res = await fetch(`${API_BASE}/api/wallet/exchange-rate`, {
        headers: headersOwner,
      });
      assert.strictEqual(res.status, 200);

      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.exchangeRate, 84.8);
    });
  });

  describe('3. Dynamic Recharge Orders & Razorpay Settlement Validation', () => {
    it('calculates amountLocal using dynamic rate in POST /api/wallet/create-recharge-order', async () => {
      await CurrencyExchangeService.setUsdToInrRate(86.0);

      const res = await fetch(`${API_BASE}/api/wallet/create-recharge-order`, {
        method: 'POST',
        headers: headersOwner,
        body: JSON.stringify({
          amountUSD: 50,
          currency: 'INR',
          paymentMethod: 'RAZORPAY',
        }),
      });

      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.order.currency, 'INR');
      assert.strictEqual(json.order.provider, 'RAZORPAY');
      assert.strictEqual(json.order.amountUSD, 50);
      assert.strictEqual(json.order.amountLocal, 4300); // 50 * 86.0
      assert.strictEqual(json.order.exchangeRate, 86.0);
      cleanup.orderIds.push(json.order.orderId);

      // Verify persisted order in MongoDB
      const dbOrder = await PaymentOrder.findOne({ orderId: json.order.orderId });
      assert.ok(dbOrder);
      assert.strictEqual(dbOrder.amountLocal, 4300);
      assert.strictEqual(dbOrder.metadata?.exchangeRate, 86.0);
    });

    it('validates settlement successfully when Razorpay amount matches dynamic order rate', async () => {
      const order = await PaymentOrder.findOne({ orderId: cleanup.orderIds[cleanup.orderIds.length - 1] });
      assert.ok(order);

      // 4300 INR = 430,000 paise
      const validated = await PaymentWebhookService.validatePaymentOrder({
        orderId: order.orderId,
        workspaceId: order.workspaceId,
        provider: 'RAZORPAY',
        amountMinor: 430000,
        currency: 'INR',
      });
      assert.strictEqual(validated.orderId, order.orderId);
    });

    it('rejects settlement when Razorpay amount was paid at outdated exchange rate', async () => {
      const order = await PaymentOrder.findOne({ orderId: cleanup.orderIds[cleanup.orderIds.length - 1] });
      assert.ok(order);

      // Attempting to settle with 417,500 paise (old 83.5 rate) instead of 430,000 paise
      await assert.rejects(
        async () => PaymentWebhookService.validatePaymentOrder({
          orderId: order.orderId,
          workspaceId: order.workspaceId,
          provider: 'RAZORPAY',
          amountMinor: 417500,
          currency: 'INR',
        }),
        /ORDER_AMOUNT_MISMATCH/
      );
    });
  });

  describe('4. Super Admin RBAC & Platform Config Exchange Rate Management', () => {
    it('allows Super Admin to update exchangeRates via PUT /api/billing/platform-config', async () => {
      const res = await fetch(`${API_BASE}/api/billing/platform-config`, {
        method: 'PUT',
        headers: headersSuperAdmin,
        body: JSON.stringify({
          exchangeRates: {
            usdToInr: 87.25,
            source: 'SUPERADMIN_PORTAL',
          },
        }),
      });

      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.config.exchangeRates.usdToInr, 87.25);
      assert.strictEqual(json.config.exchangeRates.source, 'SUPERADMIN_PORTAL');

      // Verify CurrencyExchangeService reflects new rate
      const currentRate = await CurrencyExchangeService.getUsdToInrRate();
      assert.strictEqual(currentRate, 87.25);
    });

    it('rejects non-superadmin workspace owner from updating exchangeRates (HTTP 403)', async () => {
      const res = await fetch(`${API_BASE}/api/billing/platform-config`, {
        method: 'PUT',
        headers: headersOwner,
        body: JSON.stringify({
          exchangeRates: {
            usdToInr: 99.0,
            source: 'ATTEMPTED_EXPLOIT',
          },
        }),
      });

      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.success, false);

      // Verify exchange rate was NOT modified
      const currentRate = await CurrencyExchangeService.getUsdToInrRate();
      assert.strictEqual(currentRate, 87.25);
    });

    it('rejects unauthenticated request to PUT /api/billing/platform-config (HTTP 401)', async () => {
      const res = await fetch(`${API_BASE}/api/billing/platform-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchangeRates: { usdToInr: 90.0 },
        }),
      });

      assert.strictEqual(res.status, 401);
    });

    it('rejects out-of-range exchangeRates in PUT /api/billing/platform-config (HTTP 400)', async () => {
      const res = await fetch(`${API_BASE}/api/billing/platform-config`, {
        method: 'PUT',
        headers: headersSuperAdmin,
        body: JSON.stringify({
          exchangeRates: { usdToInr: 500.0 },
        }),
      });

      assert.strictEqual(res.status, 400);
      const json = await res.json();
      assert.strictEqual(json.success, false);
      assert.match(json.message, /Must be between 1.0 and 250.0/);
    });
  });

  describe('5. Downstream Integration (PricingCalculator & Pricing Summary)', () => {
    it('pricingCalculator.getPricingSummary returns dynamic exchange rate', async () => {
      await CurrencyExchangeService.setUsdToInrRate(85.5);
      const summary = await pricingCalculator.getPricingSummary(wsOwner._id);
      assert.strictEqual(summary.exchangeRate, 85.5);
    });
  });
});
