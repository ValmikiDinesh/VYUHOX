/**
 * tests/wp01-final-corrections.test.js
 * Comprehensive Automated Verification Suite for WP-01 Final Corrective Actions:
 * - Correction A: Password Setup & Secure Account Recovery (A.1 to A.13)
 * - Correction B: Narrowed Duplicate Payment Idempotency (B.1 to B.7)
 */

import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { WalletLedger } from '../src/models/WalletLedger.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { PaymentWebhookService } from '../src/services/billing/PaymentWebhookService.js';
import { connectTestDb } from './test-db-setup.js';

dotenv.config();

const API_BASE = process.env.API_BASE_URL || 'http://localhost:5000';
const TEST_STRIPE_SECRET = 'whsec_vyuhox_stripe_test_secret_32_chars_min';
const TEST_RAZORPAY_SECRET = 'rzp_sec_vyuhox_razorpay_test_secret_32_chars';

process.env.STRIPE_WEBHOOK_SECRET = TEST_STRIPE_SECRET;
process.env.RAZORPAY_WEBHOOK_SECRET = TEST_RAZORPAY_SECRET;

const cleanup = {
  workspaceIds: [],
  userIds: [],
  walletIds: [],
  orderIds: [],
  eventIds: [],
};

function generateStripeSignature(payloadStr, secret = TEST_STRIPE_SECRET, ts = Math.floor(Date.now() / 1000)) {
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${payloadStr}`).digest('hex');
  return `t=${ts},v1=${sig}`;
}

function generateRazorpaySignature(payloadStr, secret = TEST_RAZORPAY_SECRET) {
  return crypto.createHmac('sha256', secret).update(payloadStr).digest('hex');
}

async function createTestUser(fields) {
  const initialSecret = crypto.randomBytes(32).toString('hex');
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(initialSecret, salt);

  const doc = await User.create({
    name: 'Test Client',
    email: `test.${Date.now()}.${Math.random().toString(36).substring(2, 7)}@vyuhox.test`,
    role: 'workspace_owner',
    passwordHash,
    isActive: true,
    tokenVersion: 0,
    ...fields,
  });
  cleanup.userIds.push(doc._id);
  return doc;
}

async function waitForServerReady(maxRetries = 20) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(`${API_BASE}/api/health`);
      if (res.ok) return true;
    } catch (e) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Server at ${API_BASE} not responding after ${maxRetries} attempts`);
}

async function runFinalCorrectionsSuite() {
  console.log('========================================================================');
  console.log('🛡️ VYUHOX WP-01 FINAL CORRECTIVE ACTIONS REGRESSION SUITE');
  console.log('   (Correction A: Password Setup & Recovery | Correction B: Narrowed Idempotency)');
  console.log(`🎯 Target API Base: ${API_BASE}`);
  console.log('========================================================================\n');

  await connectTestDb();
  await waitForServerReady();

  let passed = 0;
  const total = 20; // 13 in Section A, 7 in Section B

  try {
    // =========================================================================
    // SECTION A: PASSWORD SETUP & SECURE ACCOUNT RECOVERY
    // =========================================================================
    console.log('--- SECTION A: PASSWORD SETUP & SECURE ACCOUNT RECOVERY ---');

    // Create a base workspace for test users
    const testWs = await Workspace.create({
      name: `Test Setup Ws ${Date.now()}`,
      slug: `test-setup-ws-${Date.now()}`,
      industry: 'TECHNOLOGY',
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(testWs._id);

    // Seed Unactivated User 1
    const rawTokenA1 = crypto.randomBytes(32).toString('hex');
    const tokenHashA1 = crypto.createHash('sha256').update(rawTokenA1).digest('hex');
    const userA1 = await createTestUser({
      name: 'Unactivated Client A1',
      email: `client.a1.${Date.now()}@vyuhox.test`,
      workspaceId: testWs._id,
      setupTokenHash: tokenHashA1,
      setupTokenExpires: new Date(Date.now() + 3600000), // 1 hr future
    });

    // Test A.1: Valid token successfully sets password, marks setupCompletedAt, increments tokenVersion, and clears setupTokenHash & setupTokenExpires
    const setupResA1 = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: rawTokenA1,
        password: 'ValidPassword123!',
      }),
    });
    const setupDataA1 = await setupResA1.json();
    assert.strictEqual(setupResA1.status, 200, `Expected 200, got ${setupResA1.status}: ${JSON.stringify(setupDataA1)}`);
    assert.strictEqual(setupDataA1.success, true);
    assert.match(setupDataA1.message, /Password configured successfully/i);

    const updatedUserA1 = await User.findById(userA1._id);
    assert.ok(updatedUserA1.setupCompletedAt instanceof Date, 'setupCompletedAt must be a Date');
    assert.strictEqual(updatedUserA1.setupTokenHash, null, 'setupTokenHash must be cleared to null');
    assert.strictEqual(updatedUserA1.setupTokenExpires, null, 'setupTokenExpires must be cleared to null');
    assert.strictEqual(updatedUserA1.tokenVersion, 1, 'tokenVersion must be incremented to 1');
    passed++;
    console.log('   ✓ Test A.1: Valid token successfully sets password, marks setupCompletedAt, increments tokenVersion, clears token hash & expiry');

    // Test A.2: Saved password is verified via bcrypt.compare to match plaintext password, raw password never stored
    const passwordMatch = await bcrypt.compare('ValidPassword123!', updatedUserA1.passwordHash);
    assert.strictEqual(passwordMatch, true, 'bcrypt.compare must verify the hashed password');
    assert.strictEqual(updatedUserA1.password, undefined, 'Raw password must never be stored in User document');
    passed++;
    console.log('   ✓ Test A.2: Password correctly hashed with bcrypt and matches plaintext; zero raw password exposure');

    // Test A.3: The raw setup token is no longer present or valid in the database
    const tokenInDb = await User.findOne({ setupTokenHash: tokenHashA1 });
    assert.strictEqual(tokenInDb, null, 'No user record should match the consumed token hash');
    passed++;
    console.log('   ✓ Test A.3: Raw setup token is completely unlinked and no longer present or valid in DB');

    // Test A.4: Attempting to use the same token again fails with HTTP 400
    const replayResA4 = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: rawTokenA1,
        password: 'ValidPassword123!',
      }),
    });
    const replayDataA4 = await replayResA4.json();
    assert.strictEqual(replayResA4.status, 400, `Expected 400 for reused token, got ${replayResA4.status}`);
    assert.strictEqual(replayDataA4.success, false);
    assert.match(replayDataA4.message, /already-used|expired|invalid/i);
    passed++;
    console.log('   ✓ Test A.4: Attempting to use the same token again fails with HTTP 400 (already used or expired)');

    // Test A.5: An expired token fails with HTTP 400
    const rawTokenExpired = crypto.randomBytes(32).toString('hex');
    const tokenHashExpired = crypto.createHash('sha256').update(rawTokenExpired).digest('hex');
    const userExpired = await createTestUser({
      name: 'Expired Client',
      email: `client.expired.${Date.now()}@vyuhox.test`,
      workspaceId: testWs._id,
      setupTokenHash: tokenHashExpired,
      setupTokenExpires: new Date(Date.now() - 3600000), // 1 hr in past
    });

    const expiredRes = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: rawTokenExpired,
        password: 'ValidPassword123!',
      }),
    });
    const expiredData = await expiredRes.json();
    assert.strictEqual(expiredRes.status, 400);
    assert.strictEqual(expiredData.success, false);
    assert.match(expiredData.message, /already-used|expired|invalid/i);
    passed++;
    console.log('   ✓ Test A.5: An expired token fails with HTTP 400 (already used or expired)');

    // Test A.6: An invalid / nonexistent token fails with HTTP 400
    const invalidRes = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: 'nonexistent_invalid_hex_token_999999999999999999999',
        password: 'ValidPassword123!',
      }),
    });
    const invalidData = await invalidRes.json();
    assert.strictEqual(invalidRes.status, 400);
    assert.strictEqual(invalidData.success, false);
    assert.match(invalidData.message, /already-used|expired|invalid/i);
    passed++;
    console.log('   ✓ Test A.6: An invalid / nonexistent token fails with HTTP 400');

    // Test A.7: Missing password or missing token fails with HTTP 400
    const missingPassRes = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: rawTokenA1 }),
    });
    assert.strictEqual(missingPassRes.status, 400);

    const missingTokenRes = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'ValidPassword123!' }),
    });
    assert.strictEqual(missingTokenRes.status, 400);
    passed++;
    console.log('   ✓ Test A.7: Missing password or missing token rejected with HTTP 400');

    // Test A.8: Weak password (< 8 chars, or no uppercase, or no lowercase, or no number) fails with HTTP 400
    const rawTokenA8 = crypto.randomBytes(32).toString('hex');
    const tokenHashA8 = crypto.createHash('sha256').update(rawTokenA8).digest('hex');
    await createTestUser({
      name: 'Weak Password Client',
      email: `client.weak.${Date.now()}@vyuhox.test`,
      workspaceId: testWs._id,
      setupTokenHash: tokenHashA8,
      setupTokenExpires: new Date(Date.now() + 3600000),
    });

    const weakPasswords = [
      'Short1!', // < 8 chars
      'nouppercase123!', // No uppercase
      'NOLOWERCASE123!', // No lowercase
      'NoNumberPassword!', // No number
    ];
    for (const weakPwd of weakPasswords) {
      const weakRes = await fetch(`${API_BASE}/api/auth/setup-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: rawTokenA8, password: weakPwd }),
      });
      const weakData = await weakRes.json();
      assert.strictEqual(weakRes.status, 400, `Expected 400 for weak password '${weakPwd}', got ${weakRes.status}`);
      assert.match(weakData.message, /Password must (be at least 8 characters|contain at least one)/i);
    }
    passed++;
    console.log('   ✓ Test A.8: Weak passwords (short, missing upper/lower/number) strictly rejected with HTTP 400');

    // Test A.9: Concurrent redemption of the same token in parallel allows exactly ONE winner; concurrent attempt receives HTTP 400
    const rawTokenConcurrent = crypto.randomBytes(32).toString('hex');
    const tokenHashConcurrent = crypto.createHash('sha256').update(rawTokenConcurrent).digest('hex');
    await createTestUser({
      name: 'Concurrent User',
      email: `client.concurrent.${Date.now()}@vyuhox.test`,
      workspaceId: testWs._id,
      setupTokenHash: tokenHashConcurrent,
      setupTokenExpires: new Date(Date.now() + 3600000),
    });

    const [res1, res2] = await Promise.all([
      fetch(`${API_BASE}/api/auth/setup-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: rawTokenConcurrent, password: 'ValidPassword123!' }),
      }),
      fetch(`${API_BASE}/api/auth/setup-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: rawTokenConcurrent, password: 'ValidPassword123!' }),
      }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepStrictEqual(statuses, [200, 400], 'Exactly one concurrent request must win (200) and the other fail (400)');
    passed++;
    console.log('   ✓ Test A.9: Concurrent atomic token redemption: exactly 1 request succeeds (200) and the other fails (400)');

    // Test A.10: POST /api/auth/resend-setup-link for an unactivated account creates new token hash + expiry, clears previous, returns 200 generic message
    const oldRawTokenA10 = crypto.randomBytes(32).toString('hex');
    const oldTokenHashA10 = crypto.createHash('sha256').update(oldRawTokenA10).digest('hex');
    const userA10 = await createTestUser({
      name: 'Resend Test User',
      email: `client.resend.${Date.now()}@vyuhox.test`,
      workspaceId: testWs._id,
      setupTokenHash: oldTokenHashA10,
      setupTokenExpires: new Date(Date.now() + 1800000),
    });

    const resendResA10 = await fetch(`${API_BASE}/api/auth/resend-setup-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userA10.email }),
    });
    const resendDataA10 = await resendResA10.json();
    assert.strictEqual(resendResA10.status, 200);
    assert.strictEqual(resendDataA10.success, true);
    assert.strictEqual(resendDataA10.message, 'If an eligible unactivated account exists for this email, an activation link has been dispatched.');

    const refreshedUserA10 = await User.findById(userA10._id);
    assert.notStrictEqual(refreshedUserA10.setupTokenHash, oldTokenHashA10, 'Must generate a new setup token hash');
    assert.ok(refreshedUserA10.setupTokenExpires.getTime() > Date.now(), 'Token expiry must be set in the future');
    passed++;
    console.log('   ✓ Test A.10: POST /api/auth/resend-setup-link creates new token hash + expiry and returns generic message');

    // Test A.11: POST /api/auth/resend-setup-link for non-existent email returns 200 with identical generic message (anti-enumeration)
    const resendGhostRes = await fetch(`${API_BASE}/api/auth/resend-setup-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `ghost.nonexistent.${Date.now()}@vyuhox.test` }),
    });
    const resendGhostData = await resendGhostRes.json();
    assert.strictEqual(resendGhostRes.status, 200);
    assert.strictEqual(resendGhostData.success, true);
    assert.strictEqual(resendGhostData.message, resendDataA10.message, 'Anti-enumeration: message must be identical for nonexistent email');
    passed++;
    console.log('   ✓ Test A.11: Anti-enumeration: Non-existent email returns 200 with identical generic response');

    // Test A.12: POST /api/auth/resend-setup-link within 60s cooldown returns HTTP 429
    const rapidResendRes = await fetch(`${API_BASE}/api/auth/resend-setup-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userA10.email }),
    });
    const rapidResendData = await rapidResendRes.json();
    assert.strictEqual(rapidResendRes.status, 429, `Expected 429 rate limit, got ${rapidResendRes.status}`);
    assert.strictEqual(rapidResendData.success, false);
    assert.match(rapidResendData.message, /Too many requests|Rate limit/i);
    assert.ok(rapidResendData.retryAfter >= 1, 'retryAfter seconds must be provided in 429 response');
    passed++;
    console.log('   ✓ Test A.12: Rapid resend within 60s cooldown strictly rate-limited with HTTP 429');

    // Test A.13: POST /api/auth/resend-setup-link for already activated account returns 200 generic message, but DOES NOT generate token or overwrite password
    const resendActiveRes = await fetch(`${API_BASE}/api/auth/resend-setup-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: updatedUserA1.email }),
    });
    const resendActiveData = await resendActiveRes.json();
    assert.strictEqual(resendActiveRes.status, 200);
    assert.strictEqual(resendActiveData.success, true);
    assert.strictEqual(resendActiveData.message, resendDataA10.message);

    const checkActiveUser = await User.findById(updatedUserA1._id);
    assert.strictEqual(checkActiveUser.setupTokenHash, null, 'Must NOT generate a token hash for active account');
    assert.strictEqual(checkActiveUser.setupTokenExpires, null, 'Must NOT set token expiry for active account');
    assert.strictEqual(checkActiveUser.passwordHash, updatedUserA1.passwordHash, 'Must NOT mutate existing password');
    passed++;
    console.log('   ✓ Test A.13: Resend for activated account returns generic message without generating token or touching password');

    // =========================================================================
    // SECTION B: NARROWED DUPLICATE PAYMENT HANDLING
    // =========================================================================
    console.log('\n--- SECTION B: NARROWED DUPLICATE PAYMENT HANDLING ---');

    // Create a workspace, owner, wallet for Section B
    const bWs = await Workspace.create({
      name: `Narrowed Idempotency Ws ${Date.now()}`,
      slug: `narrowed-idempotency-ws-${Date.now()}`,
      industry: 'FINANCE',
      operatingMode: 'TOOL',
    });
    cleanup.workspaceIds.push(bWs._id);

    const bUser = await createTestUser({
      name: 'Narrowed Owner',
      email: `narrowed.owner.${Date.now()}@vyuhox.test`,
      workspaceId: bWs._id,
    });
    bWs.owner = bUser._id;
    await bWs.save();

    const bWallet = await Wallet.create({
      workspaceId: bWs._id,
      balanceUSD: 100.0,
      transactions: [],
    });
    cleanup.walletIds.push(bWallet._id);

    // Test B.1: Ingesting a valid Stripe event records PaymentEvent, updates PaymentOrder to PAID, and credits wallet
    const stripeOrderId1 = `order_stripe_b1_${Date.now()}`;
    const stripeEvtId1 = `evt_stripe_b1_${Date.now()}`;
    cleanup.orderIds.push(stripeOrderId1);
    cleanup.eventIds.push(stripeEvtId1);

    const pOrderB1 = await PaymentOrder.create({
      workspaceId: bWs._id,
      userId: bUser._id,
      orderId: stripeOrderId1,
      amountUSD: 50.0,
      amountLocal: 50.0,
      currency: 'USD',
      status: 'CREATED',
      provider: 'STRIPE',
      purpose: 'WALLET_RECHARGE',
    });

    const stripePayloadB1 = JSON.stringify({
      id: stripeEvtId1,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_test_b1_${Date.now()}`,
          payment_intent: `pi_test_b1_${Date.now()}`,
          amount_total: 5000,
          currency: 'usd',
          payment_status: 'paid',
          metadata: {
            workspaceId: String(bWs._id),
            orderId: stripeOrderId1,
            action: 'WALLET_RECHARGE',
          },
        },
      },
    });

    const stripeResB1 = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': generateStripeSignature(stripePayloadB1),
      },
      body: stripePayloadB1,
    });
    const stripeDataB1 = await stripeResB1.json();
    assert.strictEqual(stripeResB1.status, 200, `Expected 200, got ${stripeResB1.status}: ${JSON.stringify(stripeDataB1)}`);
    assert.strictEqual(stripeDataB1.settled, true);

    const savedEvtB1 = await PaymentEvent.findOne({ provider: 'STRIPE', gatewayEventId: stripeEvtId1 });
    assert.ok(savedEvtB1, 'PaymentEvent must be recorded');
    assert.strictEqual(savedEvtB1.status, 'PROCESSED');

    const updatedOrderB1 = await PaymentOrder.findOne({ orderId: stripeOrderId1 });
    assert.strictEqual(updatedOrderB1.status, 'PAID');

    const updatedWalletB1 = await Wallet.findById(bWallet._id);
    assert.strictEqual(updatedWalletB1.balanceUSD, 150.0, 'Wallet balance must be 100 + 50 = 150');
    passed++;
    console.log('   ✓ Test B.1: Ingesting valid Stripe event records PaymentEvent, marks PAID, and credits wallet ($150)');

    // Test B.2: Replaying the EXACT SAME Stripe event returns { success: true, idempotent: true }, leaves balance unchanged
    const replayStripeResB2 = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': generateStripeSignature(stripePayloadB1),
      },
      body: stripePayloadB1,
    });
    const replayStripeDataB2 = await replayStripeResB2.json();
    assert.strictEqual(replayStripeResB2.status, 200);
    assert.strictEqual(replayStripeDataB2.idempotent, true);

    const recheckWalletB2 = await Wallet.findById(bWallet._id);
    assert.strictEqual(recheckWalletB2.balanceUSD, 150.0, 'Balance must remain exactly 150.0 on idempotent replay');

    const ledgerCountB2 = await WalletLedger.countDocuments({ workspaceId: bWs._id });
    assert.strictEqual(ledgerCountB2, 1, 'Ledger count must remain exactly 1');
    passed++;
    console.log('   ✓ Test B.2: Replaying EXACT SAME Stripe event returns idempotent: true, leaves balance and ledger unchanged');

    // Test B.3: Ingesting a valid Razorpay event records PaymentEvent, updates PaymentOrder to PAID, and credits wallet
    const rzpOrderIdB3 = `order_rzp_b3_${Date.now()}`;
    const rzpEvtIdB3 = `evt_rzp_b3_${Date.now()}`;
    cleanup.orderIds.push(rzpOrderIdB3);
    cleanup.eventIds.push(rzpEvtIdB3);

    const pOrderB3 = await PaymentOrder.create({
      workspaceId: bWs._id,
      userId: bUser._id,
      orderId: rzpOrderIdB3,
      amountUSD: 50.0,
      amountLocal: 4175.0,
      currency: 'INR',
      status: 'CREATED',
      provider: 'RAZORPAY',
      purpose: 'WALLET_RECHARGE',
    });

    const rzpPayloadB3 = JSON.stringify({
      event_id: rzpEvtIdB3,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_rzp_b3_${Date.now()}`,
            order_id: rzpOrderIdB3,
            amount: 417500,
            currency: 'INR',
            status: 'captured',
            notes: {
              workspaceId: String(bWs._id),
              orderId: rzpOrderIdB3,
              action: 'WALLET_RECHARGE',
            },
          },
        },
      },
    });

    const rzpResB3 = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': generateRazorpaySignature(rzpPayloadB3),
      },
      body: rzpPayloadB3,
    });
    const rzpDataB3 = await rzpResB3.json();
    assert.strictEqual(rzpResB3.status, 200, `Expected 200, got ${rzpResB3.status}: ${JSON.stringify(rzpDataB3)}`);
    assert.strictEqual(rzpDataB3.settled, true);

    const savedEvtB3 = await PaymentEvent.findOne({ provider: 'RAZORPAY', gatewayEventId: rzpEvtIdB3 });
    assert.ok(savedEvtB3, 'Razorpay PaymentEvent must be recorded');
    assert.strictEqual(savedEvtB3.status, 'PROCESSED');

    const updatedOrderB3 = await PaymentOrder.findOne({ orderId: rzpOrderIdB3 });
    assert.strictEqual(updatedOrderB3.status, 'PAID');

    const updatedWalletB3 = await Wallet.findById(bWallet._id);
    assert.strictEqual(updatedWalletB3.balanceUSD, 200.0, 'Wallet balance must be 150 + 50 = 200');
    passed++;
    console.log('   ✓ Test B.3: Ingesting valid Razorpay event records PaymentEvent, marks PAID, credits wallet ($200)');

    // Test B.4: Replaying the EXACT SAME Razorpay event returns { success: true, idempotent: true }, leaves balance unchanged
    const replayRzpResB4 = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': generateRazorpaySignature(rzpPayloadB3),
      },
      body: rzpPayloadB3,
    });
    const replayRzpDataB4 = await replayRzpResB4.json();
    assert.strictEqual(replayRzpResB4.status, 200);
    assert.strictEqual(replayRzpDataB4.idempotent, true);

    const recheckWalletB4 = await Wallet.findById(bWallet._id);
    assert.strictEqual(recheckWalletB4.balanceUSD, 200.0, 'Balance must remain 200.0 on idempotent replay');
    passed++;
    console.log('   ✓ Test B.4: Replaying EXACT SAME Razorpay event returns idempotent: true, leaves balance unchanged');

    // Test B.5: An event from Razorpay having the same gatewayEventId as an existing Stripe event is NOT blocked (cross-provider compound index { provider: 1, gatewayEventId: 1 })
    // We will reuse `stripeEvtId1` as the Razorpay event ID!
    const rzpOrderIdB5 = `order_rzp_b5_${Date.now()}`;
    cleanup.orderIds.push(rzpOrderIdB5);

    const pOrderB5 = await PaymentOrder.create({
      workspaceId: bWs._id,
      userId: bUser._id,
      orderId: rzpOrderIdB5,
      amountUSD: 25.0,
      amountLocal: 2087.5,
      currency: 'INR',
      status: 'CREATED',
      provider: 'RAZORPAY',
      purpose: 'WALLET_RECHARGE',
    });

    const rzpPayloadB5 = JSON.stringify({
      event_id: stripeEvtId1, // SAME EVENT ID AS STRIPE B.1
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_rzp_b5_${Date.now()}`,
            order_id: rzpOrderIdB5,
            amount: 208750,
            currency: 'INR',
            status: 'captured',
            notes: {
              workspaceId: String(bWs._id),
              orderId: rzpOrderIdB5,
              action: 'WALLET_RECHARGE',
            },
          },
        },
      },
    });

    const crossProviderResB5 = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': generateRazorpaySignature(rzpPayloadB5),
      },
      body: rzpPayloadB5,
    });
    const crossProviderDataB5 = await crossProviderResB5.json();
    assert.strictEqual(crossProviderResB5.status, 200, `Expected 200 for cross-provider event, got ${crossProviderResB5.status}: ${JSON.stringify(crossProviderDataB5)}`);
    assert.strictEqual(crossProviderDataB5.settled, true);

    const rzpEventWithStripeId = await PaymentEvent.findOne({ provider: 'RAZORPAY', gatewayEventId: stripeEvtId1 });
    assert.ok(rzpEventWithStripeId, 'Razorpay PaymentEvent must be created even though Stripe has identical gatewayEventId');
    assert.strictEqual(rzpEventWithStripeId.provider, 'RAZORPAY');

    const updatedWalletB5 = await Wallet.findById(bWallet._id);
    assert.strictEqual(updatedWalletB5.balanceUSD, 225.0, 'Balance must be 200 + 25 = 225.0');
    passed++;
    console.log('   ✓ Test B.5: Cross-provider isolation: Razorpay event with same event ID as Stripe succeeds cleanly ($225)');

    // Test B.6: A duplicate key error from a DIFFERENT collection (e.g. keyPattern: { email: 1 }) is NOT masked as duplicate payment
    const simulatedEmailDupError = new Error('E11000 duplicate key error collection: vyuhox_test.users index: email_1 dup key: { email: "taken@vyuhox.com" }');
    simulatedEmailDupError.code = 11000;
    simulatedEmailDupError.keyPattern = { email: 1 };
    simulatedEmailDupError.keyValue = { email: 'taken@vyuhox.com' };

    const handledOtherError = await PaymentWebhookService.handleDuplicatePaymentError({
      error: simulatedEmailDupError,
      provider: 'STRIPE',
      gatewayEventId: 'evt_stripe_unrelated_duplicate_123',
    });
    assert.strictEqual(handledOtherError, null, 'handleDuplicatePaymentError must return null for unrelated duplicate key errors');
    passed++;
    console.log('   ✓ Test B.6: Duplicate key error on unrelated collection (keyPattern: { email: 1 }) is NOT masked as duplicate payment');

    // Test B.7: A duplicate key error where existing event is in status 'FAILED' or unpersisted is NOT treated as idempotent success
    const failedEvtIdB7 = `evt_failed_b7_${Date.now()}`;
    cleanup.eventIds.push(failedEvtIdB7);
    await PaymentEvent.create({
      provider: 'STRIPE',
      gatewayEventId: failedEvtIdB7,
      eventType: 'payment_intent.payment_failed',
      status: 'FAILED',
      errorMessage: 'Simulated payment processing failure',
      workspaceId: bWs._id,
      amountUSD: 10.0,
      amountLocal: 10.0,
      currency: 'USD',
      rawEventHash: 'hash_failed_sim',
    });

    const simulatedStripeDupError = new Error('E11000 duplicate key error collection: vyuhox_test.paymentevents index: provider_1_gatewayEventId_1');
    simulatedStripeDupError.code = 11000;
    simulatedStripeDupError.keyPattern = { provider: 1, gatewayEventId: 1 };

    const handledFailedEventDup = await PaymentWebhookService.handleDuplicatePaymentError({
      error: simulatedStripeDupError,
      provider: 'STRIPE',
      gatewayEventId: failedEvtIdB7,
    });
    assert.strictEqual(handledFailedEventDup, null, 'handleDuplicatePaymentError must return null if existing event is not PROCESSED');

    // Also test for an unpersisted event (no record in DB at all)
    const handledGhostEventDup = await PaymentWebhookService.handleDuplicatePaymentError({
      error: simulatedStripeDupError,
      provider: 'STRIPE',
      gatewayEventId: `evt_ghost_never_saved_${Date.now()}`,
    });
    assert.strictEqual(handledGhostEventDup, null, 'handleDuplicatePaymentError must return null if event record not found in DB');
    passed++;
    console.log('   ✓ Test B.7: Duplicate key error for FAILED or unpersisted event is NOT treated as idempotent success (fails safely)');

    // =========================================================================
    // FINAL SUMMARY
    // =========================================================================
    console.log('\n========================================================================');
    console.log(`🎉 ALL ${passed}/${total} WP-01 FINAL CORRECTIVE CHECKS PASSED!`);
    console.log('========================================================================\n');
  } catch (err) {
    console.error('\n❌ FINAL CORRECTIVE TEST SUITE FAILED:', err);
    throw err;
  } finally {
    console.log('🧹 [Cleanup] Cleaning synthetic test records...');
    if (cleanup.workspaceIds.length) await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    if (cleanup.userIds.length) await User.deleteMany({ _id: { $in: cleanup.userIds } });
    if (cleanup.walletIds.length) await Wallet.deleteMany({ _id: { $in: cleanup.walletIds } });
    if (cleanup.orderIds.length) await PaymentOrder.deleteMany({ orderId: { $in: cleanup.orderIds } });
    if (cleanup.eventIds.length) await PaymentEvent.deleteMany({ gatewayEventId: { $in: cleanup.eventIds } });
    await WalletLedger.deleteMany({ description: { $regex: /Narrowed Idempotency|Stripe|Razorpay/i } });
    console.log('✨ Cleanup complete.\n');
    try {
      await mongoose.connection.close();
    } catch (e) {}
  }
}

runFinalCorrectionsSuite()
  .then(() => process.exit(0))
  .catch((e) => process.exit(1));
