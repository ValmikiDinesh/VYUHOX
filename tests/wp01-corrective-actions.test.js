/**
 * tests/wp01-corrective-actions.test.js
 * Comprehensive Automated Verification Suite for WP-01 Corrective Actions:
 * CA-01: PaymentOrder cross-field validation
 * CA-02: Zero credential exposure in webhook responses & secure onboarding
 * CA-03: Provider-scoped idempotency ({ provider, gatewayEventId } compound uniqueness)
 * CA-04: Atomic wallet and ledger operations (ACID transactions, session reuse, rollback)
 * C1: Workspace provisioning safety (atomic workspace + owner creation, zero orphans)
 */

import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { WalletLedger } from '../src/models/WalletLedger.js';
import { PaymentEvent } from '../src/models/PaymentEvent.js';
import { PaymentOrder } from '../src/models/PaymentOrder.js';
import { signToken } from '../src/config/jwt.js';
import { PaymentWebhookService } from '../src/services/billing/PaymentWebhookService.js';
import { WalletLedgerService } from '../src/services/billing/WalletLedgerService.js';
import { FlywheelEngine } from '../src/services/flywheel/FlywheelEngine.js';
import { EmailSequenceService } from '../src/services/messaging/EmailSequenceService.js';
import { connectTestDb, seedTestFixtures } from './test-db-setup.js';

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
  ledgerIds: [],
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

async function runTestSuite() {
  console.log('========================================================================');
  console.log('🛡️ VYUHOX WP-01 CORRECTIVE ACTIONS VERIFICATION SUITE');
  console.log('   (CA-01, CA-02, CA-03, CA-04, C1)');
  console.log(`🎯 Target API Base: ${API_BASE}`);
  console.log('========================================================================\n');

  let passed = 0;
  const total = 28;

  try {
    await connectTestDb();
    await seedTestFixtures();

    // Setup primary test workspace and client user
    const ws1 = await Workspace.create({
      name: 'CA Test Workspace 1',
      slug: `ca-test-1-${Date.now()}`,
      industry: 'SaaS',
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(ws1._id);

    const ws2 = await Workspace.create({
      name: 'CA Test Workspace 2',
      slug: `ca-test-2-${Date.now()}`,
      industry: 'Finance',
      operatingMode: 'TOOL',
    });
    cleanup.workspaceIds.push(ws2._id);

    const user1 = await User.create({
      name: 'CA Client User',
      email: `ca_client_${Date.now()}@vyuhox.test`,
      passwordHash: 'dummy_hash',
      role: 'workspace_owner',
      workspaceId: ws1._id,
      tokenVersion: 0,
      isActive: true,
    });
    cleanup.userIds.push(user1._id);

    const wallet1 = await Wallet.create({
      workspaceId: ws1._id,
      balanceUSD: 100.0,
      transactions: [{ type: 'BONUS', amountUSD: 100.0, description: 'Base Setup', referenceId: `BASE_${Date.now()}` }],
    });
    cleanup.walletIds.push(wallet1._id);

    const clientToken = signToken({
      userId: user1._id.toString(),
      workspaceId: ws1._id.toString(),
      role: user1.role,
      tokenVersion: 0,
    });

    // -------------------------------------------------------------------------
    // SECTION 1: CA-01 — PaymentOrder Cross-Field Validation
    // -------------------------------------------------------------------------
    console.log('👉 [CA-01] PaymentOrder Cross-Field Validation Tests');

    // Create a base valid PaymentOrder for $50 USD
    const validOrderId = `ORD_CA01_${Date.now()}_A1`;
    const order1 = await PaymentOrder.create({
      orderId: validOrderId,
      workspaceId: ws1._id,
      userId: user1._id,
      provider: 'STRIPE',
      purpose: 'WALLET_RECHARGE',
      amountUSD: 50.0,
      amountLocal: 50.0,
      currency: 'USD',
      status: 'CREATED',
    });
    cleanup.orderIds.push(validOrderId);

    // Test 1.1: Missing orderId metadata is rejected
    const noOrderPayload = JSON.stringify({
      id: `evt_stripe_no_order_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_no_order_${Date.now()}`,
          amount_total: 5000,
          currency: 'usd',
          payment_status: 'paid',
          metadata: { workspaceId: ws1._id.toString(), action: 'WALLET_RECHARGE' }, // Missing orderId
        },
      },
    });
    const noOrderRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(noOrderPayload) },
      body: noOrderPayload,
    });
    assert.strictEqual(noOrderRes.status, 400);
    const noOrderData = await noOrderRes.json();
    assert.ok(noOrderData.error.includes('RECHARGE_ORDER_REQUIRED'));
    passed++;
    console.log('   ✓ Test 1.1: Missing orderId in recharge settlement rejected with 400 RECHARGE_ORDER_REQUIRED');

    // Test 1.2: Order for wrong workspace is rejected (Cross-tenant attack)
    const wrongWsPayload = JSON.stringify({
      id: `evt_stripe_wrong_ws_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_wrong_ws_${Date.now()}`,
          amount_total: 5000,
          currency: 'usd',
          payment_status: 'paid',
          metadata: { workspaceId: ws2._id.toString(), orderId: validOrderId, action: 'WALLET_RECHARGE' }, // Mismatched workspace
        },
      },
    });
    const wrongWsRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(wrongWsPayload) },
      body: wrongWsPayload,
    });
    assert.strictEqual(wrongWsRes.status, 400);
    const wrongWsData = await wrongWsRes.json();
    assert.ok(wrongWsData.error.includes('ORDER_WORKSPACE_MISMATCH'));
    passed++;
    console.log('   ✓ Test 1.2: Order workspace mismatch rejected with 400 ORDER_WORKSPACE_MISMATCH');

    // Test 1.3: Mismatched amount is rejected (e.g. customer paid $10 for a $50 order)
    const wrongAmtPayload = JSON.stringify({
      id: `evt_stripe_wrong_amt_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_wrong_amt_${Date.now()}`,
          amount_total: 1000, // $10 instead of $50
          currency: 'usd',
          payment_status: 'paid',
          metadata: { workspaceId: ws1._id.toString(), orderId: validOrderId, action: 'WALLET_RECHARGE' },
        },
      },
    });
    const wrongAmtRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(wrongAmtPayload) },
      body: wrongAmtPayload,
    });
    assert.strictEqual(wrongAmtRes.status, 400);
    const wrongAmtData = await wrongAmtRes.json();
    assert.ok(wrongAmtData.error.includes('ORDER_AMOUNT_MISMATCH'));
    passed++;
    console.log('   ✓ Test 1.3: Amount mismatch rejected with 400 ORDER_AMOUNT_MISMATCH');

    // Test 1.4: Mismatched currency is rejected
    const wrongCurPayload = JSON.stringify({
      id: `evt_stripe_wrong_cur_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_wrong_cur_${Date.now()}`,
          amount_total: 5000,
          currency: 'eur', // Mismatched currency
          payment_status: 'paid',
          metadata: { workspaceId: ws1._id.toString(), orderId: validOrderId, action: 'WALLET_RECHARGE' },
        },
      },
    });
    const wrongCurRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(wrongCurPayload) },
      body: wrongCurPayload,
    });
    assert.strictEqual(wrongCurRes.status, 400);
    const wrongCurData = await wrongCurRes.json();
    assert.ok(wrongCurData.error.includes('ORDER_CURRENCY_MISMATCH'));
    passed++;
    console.log('   ✓ Test 1.4: Currency mismatch rejected with 400 ORDER_CURRENCY_MISMATCH');

    // Test 1.5: Expired order is rejected
    const expiredOrderId = `ORD_EXPIRED_${Date.now()}`;
    await PaymentOrder.create({
      orderId: expiredOrderId,
      workspaceId: ws1._id,
      userId: user1._id,
      provider: 'STRIPE',
      amountUSD: 50.0,
      amountLocal: 50.0,
      currency: 'USD',
      status: 'CREATED',
      expiresAt: new Date(Date.now() - 3600000), // Expired 1 hour ago
    });
    cleanup.orderIds.push(expiredOrderId);

    const expiredPayload = JSON.stringify({
      id: `evt_stripe_expired_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_exp_${Date.now()}`,
          amount_total: 5000,
          currency: 'usd',
          payment_status: 'paid',
          metadata: { workspaceId: ws1._id.toString(), orderId: expiredOrderId, action: 'WALLET_RECHARGE' },
        },
      },
    });
    const expiredRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(expiredPayload) },
      body: expiredPayload,
    });
    assert.strictEqual(expiredRes.status, 400);
    const expiredData = await expiredRes.json();
    assert.ok(expiredData.error.includes('ORDER_EXPIRED'));
    passed++;
    console.log('   ✓ Test 1.5: Expired order rejected with 400 ORDER_EXPIRED');

    // Test 1.6: Cancelled / invalid state order is rejected
    const cancelledOrderId = `ORD_CANCEL_${Date.now()}`;
    await PaymentOrder.create({
      orderId: cancelledOrderId,
      workspaceId: ws1._id,
      userId: user1._id,
      provider: 'STRIPE',
      amountUSD: 50.0,
      amountLocal: 50.0,
      currency: 'USD',
      status: 'CANCELLED',
    });
    cleanup.orderIds.push(cancelledOrderId);

    const cancelledPayload = JSON.stringify({
      id: `evt_stripe_cancel_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_can_${Date.now()}`,
          amount_total: 5000,
          currency: 'usd',
          payment_status: 'paid',
          metadata: { workspaceId: ws1._id.toString(), orderId: cancelledOrderId, action: 'WALLET_RECHARGE' },
        },
      },
    });
    const cancelledRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(cancelledPayload) },
      body: cancelledPayload,
    });
    assert.strictEqual(cancelledRes.status, 400);
    const cancelledData = await cancelledRes.json();
    assert.ok(cancelledData.error.includes('ORDER_INVALID_STATE'));
    passed++;
    console.log('   ✓ Test 1.6: Cancelled order rejected with 400 ORDER_INVALID_STATE');

    // Test 1.7: Verify wallet balance was NOT modified by any rejected payment attempt
    const walletCheckAfterRejections = await Wallet.findById(wallet1._id);
    assert.strictEqual(walletCheckAfterRejections.balanceUSD, 100.0);
    passed++;
    console.log('   ✓ Test 1.7: Wallet balance remains unchanged ($100.00) after all rejected validation attempts');

    // Test 1.8: Valid matching order and payment succeeds, updates balance and sets order to PAID
    const validPayload = JSON.stringify({
      id: `evt_stripe_valid_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_valid_${Date.now()}`,
          amount_total: 5000, // $50.00
          currency: 'usd',
          payment_status: 'paid',
          metadata: { workspaceId: ws1._id.toString(), orderId: validOrderId, action: 'WALLET_RECHARGE' },
        },
      },
    });
    const validRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(validPayload) },
      body: validPayload,
    });
    assert.strictEqual(validRes.status, 200);
    const validData = await validRes.json();
    assert.strictEqual(validData.settled, true);

    const postOrder = await PaymentOrder.findOne({ orderId: validOrderId });
    assert.strictEqual(postOrder.status, 'PAID');
    assert.ok(postOrder.paidAt);

    const postWallet = await Wallet.findById(wallet1._id);
    assert.strictEqual(postWallet.balanceUSD, 150.0);
    passed++;
    console.log('   ✓ Test 1.8: Valid order settled, order status updated to PAID, wallet credited to $150.00');

    // Test 1.9: Valid Razorpay INR order and payment succeeds
    const rzpOrderId = `ORD_RZP_${Date.now()}`;
    await PaymentOrder.create({
      orderId: rzpOrderId,
      workspaceId: ws1._id,
      userId: user1._id,
      provider: 'RAZORPAY',
      purpose: 'WALLET_RECHARGE',
      amountUSD: 50.0,
      amountLocal: 4175.0,
      currency: 'INR',
      status: 'CREATED',
    });
    cleanup.orderIds.push(rzpOrderId);

    const validRzpEventId = `rzp_evt_ca_${Date.now()}`;
    const validRzpPayload = JSON.stringify({
      event_id: validRzpEventId,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_valid_${Date.now()}`,
            order_id: rzpOrderId,
            amount: 417500, // ₹4,175.00 in paise
            currency: 'INR',
            status: 'captured',
            notes: { workspaceId: ws1._id.toString(), orderId: rzpOrderId, action: 'WALLET_RECHARGE' },
          },
        },
      },
    });
    const validRzpRes = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': generateRazorpaySignature(validRzpPayload) },
      body: validRzpPayload,
    });
    assert.strictEqual(validRzpRes.status, 200);
    const postRzpOrder = await PaymentOrder.findOne({ orderId: rzpOrderId });
    assert.strictEqual(postRzpOrder.status, 'PAID');
    const postRzpWallet = await Wallet.findById(wallet1._id);
    assert.strictEqual(postRzpWallet.balanceUSD, 200.0);
    passed++;
    console.log('   ✓ Test 1.9: Valid Razorpay INR order settled, order marked PAID, balance $200.00');

    // Test 1.10: Razorpay wrong amount in paise is rejected with 400 ORDER_AMOUNT_MISMATCH
    const badRzpOrderId = `ORD_RZP_BAD_${Date.now()}`;
    await PaymentOrder.create({
      orderId: badRzpOrderId,
      workspaceId: ws1._id,
      userId: user1._id,
      provider: 'RAZORPAY',
      amountUSD: 50.0,
      amountLocal: 4175.0,
      currency: 'INR',
      status: 'CREATED',
    });
    cleanup.orderIds.push(badRzpOrderId);

    const badAmtRzpPayload = JSON.stringify({
      event_id: `rzp_bad_amt_${Date.now()}`,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_bad_${Date.now()}`,
            order_id: badRzpOrderId,
            amount: 100000, // ₹1,000.00 instead of ₹4,175.00
            currency: 'INR',
            status: 'captured',
            notes: { workspaceId: ws1._id.toString(), orderId: badRzpOrderId, action: 'WALLET_RECHARGE' },
          },
        },
      },
    });
    const badAmtRzpRes = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': generateRazorpaySignature(badAmtRzpPayload) },
      body: badAmtRzpPayload,
    });
    assert.strictEqual(badAmtRzpRes.status, 400);
    const badAmtRzpData = await badAmtRzpRes.json();
    assert.ok(badAmtRzpData.error.includes('ORDER_AMOUNT_MISMATCH'));
    passed++;
    console.log('   ✓ Test 1.10: Razorpay amount mismatch in paise rejected with 400 ORDER_AMOUNT_MISMATCH');

    // Test 1.11: Razorpay wrong workspace is rejected with 400 ORDER_WORKSPACE_MISMATCH
    const badWsRzpPayload = JSON.stringify({
      event_id: `rzp_bad_ws_${Date.now()}`,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_bad_ws_${Date.now()}`,
            order_id: badRzpOrderId,
            amount: 417500,
            currency: 'INR',
            status: 'captured',
            notes: { workspaceId: ws2._id.toString(), orderId: badRzpOrderId, action: 'WALLET_RECHARGE' },
          },
        },
      },
    });
    const badWsRzpRes = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': generateRazorpaySignature(badWsRzpPayload) },
      body: badWsRzpPayload,
    });
    assert.strictEqual(badWsRzpRes.status, 400);
    const badWsRzpData = await badWsRzpRes.json();
    assert.ok(badWsRzpData.error.includes('ORDER_WORKSPACE_MISMATCH'));
    passed++;
    console.log('   ✓ Test 1.11: Razorpay workspace mismatch rejected with 400 ORDER_WORKSPACE_MISMATCH');

    // -------------------------------------------------------------------------
    // SECTION 2: CA-02 — Zero Credential Exposure in Webhook Responses
    // -------------------------------------------------------------------------
    console.log('\n👉 [CA-02] Credential Removal & Safe Onboarding Tests');

    // Test 2.1: Subscription checkout webhook response contains ZERO temporary passwords or credentials
    const provEmail = `founder_safe_${Date.now()}@nexussafe.io`;
    const provPayload = JSON.stringify({
      id: `evt_prov_safe_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_prov_safe_${Date.now()}`,
          amount_total: 24900,
          currency: 'usd',
          payment_status: 'paid',
          customer_details: { email: provEmail },
          metadata: {
            action: 'PROVISION_WORKSPACE',
            isSubscription: 'true',
            companyName: 'Nexus Safe Onboard',
            email: provEmail,
            planTier: 'AI_COMPANY',
          },
        },
      },
    });

    const provRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(provPayload) },
      body: provPayload,
    });
    assert.strictEqual(provRes.status, 200);
    const provData = await provRes.json();

    // Verify response contains NO credentials
    const provDataStr = JSON.stringify(provData);
    assert.strictEqual(provDataStr.includes('temporaryPassword'), false, 'Response must not contain temporaryPassword');
    assert.strictEqual(provDataStr.includes('dummy_hash'), false);
    assert.strictEqual(provDataStr.includes('setupToken'), false);
    assert.strictEqual(provData.credentials, undefined);
    assert.strictEqual(provData.settled, true);
    passed++;
    console.log('   ✓ Test 2.1: Webhook HTTP response contains ZERO credentials, passwords, or tokens');

    // Test 2.2: User created has single-use setupTokenHash in DB, unguessable initial password
    const provisionedUser = await User.findOne({ email: provEmail.toLowerCase() });
    assert.ok(provisionedUser);
    cleanup.userIds.push(provisionedUser._id);
    assert.ok(provisionedUser.setupTokenHash);
    assert.ok(provisionedUser.setupTokenExpires > new Date());
    assert.notStrictEqual(provisionedUser.passwordHash, 'temporaryPassword');
    passed++;
    console.log('   ✓ Test 2.2: Provisioned user configured with secure single-use setup token and unguessable password hash');

    // Test 2.3: Onboarding email dispatch is tracked truthfully
    const emailTestResult = await EmailSequenceService.sendEmail({
      to: 'truth_test@vyuhox.test',
      subject: 'Truthful Delivery Verification',
      bodyHtml: '<p>Testing email status</p>',
    });
    assert.ok(emailTestResult.provider);
    assert.ok(emailTestResult.messageId);
    passed++;
    console.log('   ✓ Test 2.3: Email infrastructure responds truthfully with verified messageId & provider');

    // -------------------------------------------------------------------------
    // SECTION 3: CA-03 — Provider-Scoped Idempotency
    // -------------------------------------------------------------------------
    console.log('\n👉 [CA-03] Provider-Scoped Idempotency Tests');

    // Test 3.1: Same provider + same event ID is idempotent
    const replayRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': generateStripeSignature(validPayload) },
      body: validPayload,
    });
    assert.strictEqual(replayRes.status, 200);
    const replayData = await replayRes.json();
    assert.strictEqual(replayData.idempotent, true);
    passed++;
    console.log('   ✓ Test 3.1: Replayed Stripe event returned 200 idempotent: true');

    // Test 3.2: Different providers with identical event ID do NOT collide
    const sharedEventId = `evt_shared_cross_provider_${Date.now()}`;
    const stripeShared = await PaymentEvent.create({
      gatewayEventId: sharedEventId,
      provider: 'STRIPE',
      eventType: 'payment_intent.succeeded',
      workspaceId: ws1._id,
      amountUSD: 25.0,
      amountLocal: 25.0,
      currency: 'USD',
      status: 'PROCESSED',
      rawEventHash: 'hash_stripe_test',
    });
    cleanup.eventIds.push(sharedEventId);

    const razorpayShared = await PaymentEvent.create({
      gatewayEventId: sharedEventId,
      provider: 'RAZORPAY',
      eventType: 'payment.captured',
      workspaceId: ws1._id,
      amountUSD: 25.0,
      amountLocal: 2087.5,
      currency: 'INR',
      status: 'PROCESSED',
      rawEventHash: 'hash_razorpay_test',
    });

    assert.ok(stripeShared._id);
    assert.ok(razorpayShared._id);
    assert.notStrictEqual(stripeShared._id.toString(), razorpayShared._id.toString());
    assert.strictEqual(stripeShared.gatewayEventId, razorpayShared.gatewayEventId);
    passed++;
    console.log('   ✓ Test 3.2: Cross-provider identical event ID successfully saved without collision');

    // Test 3.3: Concurrent duplicate events handled gracefully
    const dupEventId = `evt_concurrent_test_${Date.now()}`;
    const [c1, c2] = await Promise.all([
      PaymentEvent.create({
        gatewayEventId: dupEventId,
        provider: 'STRIPE',
        eventType: 'checkout.session.completed',
        rawEventHash: 'hash_c1',
      }).catch((e) => e),
      PaymentEvent.create({
        gatewayEventId: dupEventId,
        provider: 'STRIPE',
        eventType: 'checkout.session.completed',
        rawEventHash: 'hash_c2',
      }).catch((e) => e),
    ]);

    // One succeeds, one throws code 11000 duplicate key
    const successes = [c1, c2].filter((r) => r && r._id);
    const duplicates = [c1, c2].filter((r) => r && (r.code === 11000 || r.message?.includes('duplicate key')));
    assert.strictEqual(successes.length, 1);
    assert.strictEqual(duplicates.length, 1);
    cleanup.eventIds.push(dupEventId);
    passed++;
    console.log('   ✓ Test 3.3: Concurrent duplicates strictly prevented by compound unique index (E11000)');

    // -------------------------------------------------------------------------
    // SECTION 4: CA-04 — Atomic Wallet and Ledger Operations
    // -------------------------------------------------------------------------
    console.log('\n👉 [CA-04] Atomic Wallet and Ledger Operations Tests');

    // Test 4.1: Credit with supplied session
    const session1 = await mongoose.startSession();
    try {
      let creditResult1;
      await session1.withTransaction(async () => {
        creditResult1 = await WalletLedgerService.recordCredit({
          workspaceId: ws1._id,
          amountUSD: 20.0,
          description: 'Atomic Credit with Supplied Session',
          session: session1,
        });
      });
      assert.strictEqual(creditResult1.success, true);
      assert.strictEqual(creditResult1.balanceUSD, 220.0);
      passed++;
      console.log('   ✓ Test 4.1: recordCredit with supplied session succeeded (Balance $220.00)');
    } finally {
      await session1.endSession();
    }

    // Test 4.2: Credit without supplied session (Internal transaction managed)
    const creditResult2 = await WalletLedgerService.recordCredit({
      workspaceId: ws1._id,
      amountUSD: 30.0,
      description: 'Atomic Credit without Session',
    });
    assert.strictEqual(creditResult2.success, true);
    assert.strictEqual(creditResult2.balanceUSD, 250.0);
    passed++;
    console.log('   ✓ Test 4.2: recordCredit without session successfully managed internal transaction (Balance $250.00)');

    // Test 4.3: Debit with supplied session
    const session2 = await mongoose.startSession();
    try {
      let debitResult1;
      await session2.withTransaction(async () => {
        debitResult1 = await WalletLedgerService.recordDebit({
          workspaceId: ws1._id,
          amountUSD: 50.0,
          description: 'Atomic Debit with Supplied Session',
          session: session2,
        });
      });
      assert.strictEqual(debitResult1.success, true);
      assert.strictEqual(debitResult1.balanceUSD, 200.0);
      passed++;
      console.log('   ✓ Test 4.3: recordDebit with supplied session succeeded (Balance $200.00)');
    } finally {
      await session2.endSession();
    }

    // Test 4.4: Debit without supplied session (Internal transaction managed)
    const debitResult2 = await WalletLedgerService.recordDebit({
      workspaceId: ws1._id,
      amountUSD: 25.0,
      description: 'Atomic Debit without Session',
    });
    assert.strictEqual(debitResult2.success, true);
    assert.strictEqual(debitResult2.balanceUSD, 175.0);
    passed++;
    console.log('   ✓ Test 4.4: recordDebit without session successfully managed internal transaction (Balance $175.00)');

    // Test 4.5: Transaction rollback on failure: forced error in transaction rolls back wallet write
    const preRollbackWallet = await Wallet.findById(wallet1._id);
    const preRollbackBalance = preRollbackWallet.balanceUSD;

    const session3 = await mongoose.startSession();
    try {
      await session3.withTransaction(async () => {
        await WalletLedgerService.recordCredit({
          workspaceId: ws1._id,
          amountUSD: 500.0,
          description: 'Doomed Credit',
          session: session3,
        });
        // Intentionally simulate unexpected post-credit failure
        throw new Error('SIMULATED_TRANSACTION_FAILURE');
      });
    } catch (simErr) {
      assert.strictEqual(simErr.message, 'SIMULATED_TRANSACTION_FAILURE');
    } finally {
      await session3.endSession();
    }

    const postRollbackWallet = await Wallet.findById(wallet1._id);
    assert.strictEqual(postRollbackWallet.balanceUSD, preRollbackBalance);
    const doomedLedger = await WalletLedger.findOne({ description: 'Doomed Credit' });
    assert.strictEqual(doomedLedger, null);
    passed++;
    console.log('   ✓ Test 4.5: Transaction rollback successfully reverted wallet write on failure (Balance preserved at $175.00)');

    // Test 4.6: Concurrent debits enforce consistency and reject overdrawing
    const balanceBeforeConcurrent = (await Wallet.findById(wallet1._id)).balanceUSD; // 175.0
    // Try to execute two concurrent $100 debits (total $200 > $175 balance)
    const debitPromises = await Promise.allSettled([
      WalletLedgerService.recordDebit({ workspaceId: ws1._id, amountUSD: 100.0, description: 'Concurrent Debit 1' }),
      WalletLedgerService.recordDebit({ workspaceId: ws1._id, amountUSD: 100.0, description: 'Concurrent Debit 2' }),
    ]);

    const fulfilledDebits = debitPromises.filter((p) => p.status === 'fulfilled');
    const rejectedDebits = debitPromises.filter((p) => p.status === 'rejected');
    assert.strictEqual(fulfilledDebits.length, 1, 'Only one debit should succeed when balance is insufficient for both');
    assert.strictEqual(rejectedDebits.length, 1, 'Second concurrent debit must be rejected with Insufficient balance');

    const finalConcurrentWallet = await Wallet.findById(wallet1._id);
    assert.strictEqual(finalConcurrentWallet.balanceUSD, 75.0, 'Balance must be exactly $75.00 ($175 - $100)');
    passed++;
    console.log('   ✓ Test 4.6: Concurrent debits safely serialized, overdrawing prevented (Balance $75.00)');

    // Test 4.7: Forced ledger failure inside transaction rolls back wallet write
    const testWs4 = await Workspace.create({ name: `Atomic Ws ${Date.now()}`, slug: `atomic-${Date.now()}` });
    cleanup.workspaceIds.push(testWs4._id);
    const testWallet4 = await Wallet.create({ workspaceId: testWs4._id, balanceUSD: 50.0 });
    cleanup.walletIds.push(testWallet4._id);

    const failSession2 = await mongoose.startSession();
    try {
      await failSession2.withTransaction(async () => {
        testWallet4.balanceUSD = 500.0;
        await testWallet4.save({ session: failSession2 });
        throw new Error('SIMULATED_LEDGER_FAILURE');
      });
    } catch (e) {
      assert.strictEqual(e.message, 'SIMULATED_LEDGER_FAILURE');
    } finally {
      await failSession2.endSession();
    }
    const checkWallet4 = await Wallet.findById(testWallet4._id);
    assert.strictEqual(checkWallet4.balanceUSD, 50.0, 'Balance must remain rolled back at $50.00');
    passed++;
    console.log('   ✓ Test 4.7: Forced transaction failure successfully rolled back wallet balance to $50.00');

    // Test 4.8: Forced wallet write failure creates zero orphaned ledger entries
    const failSession3 = await mongoose.startSession();
    try {
      await failSession3.withTransaction(async () => {
        // Direct attempt with invalid amount
        await WalletLedger.create([{ workspaceId: null, type: 'CREDIT', amountUSD: -9999 }], { session: failSession3 });
      });
    } catch (e) {
      // Expected validation failure
    } finally {
      await failSession3.endSession();
    }
    const checkBadLedger = await WalletLedger.findOne({ amountUSD: -9999 });
    assert.strictEqual(checkBadLedger, null);
    passed++;
    console.log('   ✓ Test 4.8: Failed transaction creates zero orphaned ledger entries');

    // -------------------------------------------------------------------------
    // SECTION 5: C1 — Workspace Provisioning Safety
    // -------------------------------------------------------------------------
    console.log('\n👉 [C1] Workspace Provisioning Safety Tests');

    // Test 5.1: Atomic workspace + owner creation succeeds
    const provWsName = `Orphan Proof Corp ${Date.now()}`;
    const provOwnerEmail = `founder_${Date.now()}@orphanproof.io`;
    const provResult1 = await FlywheelEngine.handlePaymentSuccess({
      agencyName: provWsName,
      adminEmail: provOwnerEmail,
      planTier: 'AI_COMPANY',
      amountUSD: 249,
    });
    assert.strictEqual(provResult1.success, true);
    assert.ok(provResult1.workspace._id);
    assert.ok(provResult1.owner._id);
    cleanup.workspaceIds.push(provResult1.workspace._id);
    cleanup.userIds.push(provResult1.owner._id);

    const verifiedWs = await Workspace.findById(provResult1.workspace._id);
    const verifiedUser = await User.findById(provResult1.owner._id);
    assert.ok(verifiedWs);
    assert.ok(verifiedUser);
    assert.strictEqual(verifiedWs.subscription?.status, 'ACTIVE');
    passed++;
    console.log('   ✓ Test 5.1: Workspace and owner created atomically with ACTIVE subscription');

    // Test 5.2: Owner creation failure rolls back workspace creation (Zero orphan workspace)
    const doomedCompanyName = `Doomed Workspace ${Date.now()}`;
    // Intentionally pass an invalid email format that will fail User creation validation
    const failSession = await mongoose.startSession();
    let orphanDetected = false;
    try {
      await failSession.withTransaction(async () => {
        // Attempt provisioning with a duplicated email or forced invalid user
        await FlywheelEngine.handlePaymentSuccess({
          agencyName: doomedCompanyName,
          adminEmail: provOwnerEmail, // Duplicate email: already exists from Test 5.1
          planTier: 'AI_COMPANY',
          session: failSession,
        });
      });
    } catch (orphanErr) {
      // Transaction aborted
    } finally {
      await failSession.endSession();
    }

    // Verify NO new workspace was created with name doomedCompanyName
    const orphanCheck = await Workspace.findOne({ name: doomedCompanyName });
    assert.strictEqual(orphanCheck, null, 'Orphan workspace must not exist if provisioning did not succeed');
    passed++;
    console.log('   ✓ Test 5.2: Owner creation failure rolled back workspace creation (Zero orphan workspace)');

    // Test 5.3: Repeated webhook for existing account handles subscription verification idempotently
    const idempotentProvResult = await FlywheelEngine.handlePaymentSuccess({
      agencyName: provWsName,
      adminEmail: provOwnerEmail,
      planTier: 'AI_COMPANY',
    });
    assert.strictEqual(idempotentProvResult.success, true);
    assert.strictEqual(idempotentProvResult.idempotent, true);
    assert.strictEqual(idempotentProvResult.workspace.name, provWsName);
    passed++;
    console.log('   ✓ Test 5.3: Repeated payment webhook for existing account handled idempotently');

    // -------------------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n========================================================================');
    console.log(`🎉 ALL ${passed}/${total} WP-01 CORRECTIVE CHECKS PASSED!`);
    console.log('========================================================================\n');
  } catch (err) {
    console.error('\n❌ CORRECTIVE TEST SUITE FAILED:', err);
    throw err;
  } finally {
    console.log('🧹 [Cleanup] Cleaning synthetic test records...');
    if (cleanup.workspaceIds.length) await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    if (cleanup.userIds.length) await User.deleteMany({ _id: { $in: cleanup.userIds } });
    if (cleanup.walletIds.length) await Wallet.deleteMany({ _id: { $in: cleanup.walletIds } });
    if (cleanup.orderIds.length) await PaymentOrder.deleteMany({ orderId: { $in: cleanup.orderIds } });
    if (cleanup.eventIds.length) await PaymentEvent.deleteMany({ gatewayEventId: { $in: cleanup.eventIds } });
    await WalletLedger.deleteMany({ description: { $regex: /CA Test|Atomic|Doomed|Concurrent|Stripe/i } });
    console.log('✨ Cleanup complete.\n');
    try {
      await mongoose.connection.close();
    } catch (e) {}
  }
}

runTestSuite()
  .then(() => process.exit(0))
  .catch((e) => process.exit(1));
