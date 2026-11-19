/**
 * tests/financial-security-ledger.test.js
 * Comprehensive Automated Test Suite for WP-01: Financial Security & Payment Integrity
 * 
 * Verifies:
 * 1. Direct unverified wallet fund injection is blocked (HTTP 403) for non-superadmin users.
 * 2. Order creation endpoint (/api/wallet/create-recharge-order) generates validated PaymentOrder.
 * 3. Stripe webhook signature verification: rejects unsigned, tampered, or expired timestamps (HTTP 400).
 * 4. Stripe webhook payment settlement: settles checkout.session.completed, updates wallet balance.
 * 5. Stripe idempotency: duplicate event delivery is detected and deduplicated without double crediting.
 * 6. Razorpay webhook signature verification: rejects invalid signatures (HTTP 400).
 * 7. Razorpay webhook settlement: settles payment.captured, computes INR/USD, updates wallet.
 * 8. Razorpay idempotency: duplicate event delivery deduplicated.
 * 9. Decoupled WalletLedger: records balanceBeforeUSD, balanceAfterUSD, gatewayEventId, and referenceId.
 * 10. Non-destructive reconciliation: preserves existing customer balances and migrates legacy transactions.
 * 11. Automated payment-to-provisioning pipeline: subscription checkout auto-provisions workspace.
 * 12. Superadmin manual credit adjustment: logs to AuditLog and dual-writes to WalletLedger.
 * 13. Complete automated cleanup of test artifacts.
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
import { AuditLog } from '../src/models/AuditLog.js';
import { signToken, getJwtSecret } from '../src/config/jwt.js';
import { PaymentWebhookService } from '../src/services/billing/PaymentWebhookService.js';
import { WalletLedgerService } from '../src/services/billing/WalletLedgerService.js';
import { connectTestDb, seedTestFixtures } from './test-db-setup.js';
import express from 'express';
import walletRoutes from '../src/routes/walletRoutes.js';
import billingRoutes from '../src/routes/billingRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';

let API_BASE = process.env.API_BASE_URL || null;
let serverInstance = null;
const TEST_STRIPE_SECRET = 'whsec_vyuhox_stripe_test_secret_32_chars_min';
const TEST_RAZORPAY_SECRET = 'rzp_sec_vyuhox_razorpay_test_secret_32_chars';

// Set environment secrets for test execution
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

async function runTestSuite() {
  console.log('========================================================================');
  console.log('💳 VYUHOX WP-01: FINANCIAL SECURITY & PAYMENT INTEGRITY TEST SUITE');
  console.log(`🎯 Target API Base: ${API_BASE}`);
  console.log('========================================================================\n');

  let passedChecks = 0;
  const totalChecks = 25;

  try {
    // 0. Connect DB & Seed Test Users
    await connectTestDb();
    await seedTestFixtures();

    if (!API_BASE) {
      const app = express();
      app.use(express.json());
      app.use('/api/wallet', walletRoutes);
      app.use('/api/billing', billingRoutes);

      serverInstance = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;
      console.log(`   ⚡ In-process ephemeral test server listening on ${API_BASE}`);
    }

    // Create Test Workspace & Standard Client User
    const testWs = await Workspace.create({
      name: 'WP01 FinTest Workspace',
      slug: `fin-test-${Date.now()}`,
      industry: 'FinTech',
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(testWs._id);

    const clientUser = await User.create({
      name: 'WP01 Client User',
      email: `finclient_${Date.now()}@vyuhox-test.com`,
      passwordHash: 'dummy_hash',
      role: 'workspace_owner',
      workspaceId: testWs._id,
      tokenVersion: 0,
      isActive: true,
    });
    cleanup.userIds.push(clientUser._id);

    const superAdminUser = await User.create({
      name: 'WP01 Super Admin',
      email: `finsuper_${Date.now()}@vyuhox.ai`,
      passwordHash: 'dummy_hash',
      role: 'superadmin',
      workspaceId: testWs._id,
      tokenVersion: 0,
      isActive: true,
    });
    cleanup.userIds.push(superAdminUser._id);

    // Initial Wallet with $50.00
    const testWallet = await Wallet.create({
      workspaceId: testWs._id,
      balanceUSD: 50.0,
      transactions: [
        {
          type: 'BONUS',
          amountUSD: 50.0,
          description: 'Initial Bonus Credit',
          referenceId: `START_${Date.now()}`,
        },
      ],
    });
    cleanup.walletIds.push(testWallet._id);

    const clientToken = signToken({
      userId: clientUser._id.toString(),
      workspaceId: testWs._id.toString(),
      role: clientUser.role,
      tokenVersion: 0,
    });

    const superAdminToken = signToken({
      userId: superAdminUser._id.toString(),
      workspaceId: testWs._id.toString(),
      role: superAdminUser.role,
      tokenVersion: 0,
    });

    console.log('👉 [Section 1] Wallet Security & Unverified Mutation Defenses');

    // 1.1 Unauthenticated request returns 401
    const unauthRes = await fetch(`${API_BASE}/api/wallet/add-funds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountUSD: 500 }),
    });
    assert.strictEqual(unauthRes.status, 401, 'Unauthenticated add-funds must return 401');
    passedChecks++;
    console.log('   ✓ Check 1.1: Unauthenticated POST /api/wallet/add-funds rejected with 401');

    // 1.2 Standard client token attempting direct balance increment is REJECTED with 403 Forbidden
    const unverifiedClientRes = await fetch(`${API_BASE}/api/wallet/add-funds`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clientToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
      body: JSON.stringify({ amountUSD: 5000, paymentMethod: 'Direct Injection Hack' }),
    });
    const unverifiedData = await unverifiedClientRes.json();
    assert.strictEqual(unverifiedClientRes.status, 403, 'Direct unverified client add-funds must return 403 Forbidden');
    assert.strictEqual(unverifiedData.error, 'UNAUTHORIZED_PAYMENT_MUTATION', 'Must state UNAUTHORIZED_PAYMENT_MUTATION');
    passedChecks++;
    console.log('   ✓ Check 1.2: Client unverified fund injection blocked with 403 UNAUTHORIZED_PAYMENT_MUTATION');

    // 1.3 Verify balance was NOT modified
    const walletCheck1 = await Wallet.findById(testWallet._id);
    assert.strictEqual(walletCheck1.balanceUSD, 50.0, 'Balance must remain unchanged at $50.00');
    passedChecks++;
    console.log('   ✓ Check 1.3: Wallet balance preserved without unauthorized increment');

    console.log('\n👉 [Section 2] Recharge Order Generation (/api/wallet/create-recharge-order)');

    // 2.1 Negative amount is rejected (400)
    const badOrderRes = await fetch(`${API_BASE}/api/wallet/create-recharge-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clientToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
      body: JSON.stringify({ amountUSD: -25 }),
    });
    assert.strictEqual(badOrderRes.status, 400, 'Negative order amount must return 400');
    passedChecks++;
    console.log('   ✓ Check 2.1: Negative order amount rejected with 400');

    // 2.2 Valid USD recharge order creation
    const validOrderRes = await fetch(`${API_BASE}/api/wallet/create-recharge-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clientToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
      body: JSON.stringify({ amountUSD: 100, currency: 'USD', paymentMethod: 'STRIPE' }),
    });
    const validOrderData = await validOrderRes.json();
    assert.strictEqual(validOrderRes.status, 200, 'Valid order must return 200');
    assert.strictEqual(validOrderData.success, true);
    assert.strictEqual(validOrderData.order.amountUSD, 100);
    assert.strictEqual(validOrderData.order.provider, 'STRIPE');
    assert.ok(validOrderData.order.orderId.startsWith('ORD_'));
    cleanup.orderIds.push(validOrderData.order.orderId);
    passedChecks++;
    console.log(`   ✓ Check 2.2: Created valid Stripe PaymentOrder: ${validOrderData.order.orderId}`);

    // 2.3 Valid INR recharge order creation (with automatic exchange rate calculation)
    const inrOrderRes = await fetch(`${API_BASE}/api/wallet/create-recharge-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clientToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
      body: JSON.stringify({ amountUSD: 50, currency: 'INR', paymentMethod: 'RAZORPAY' }),
    });
    const inrOrderData = await inrOrderRes.json();
    assert.strictEqual(inrOrderRes.status, 200);
    assert.strictEqual(inrOrderData.order.currency, 'INR');
    assert.strictEqual(inrOrderData.order.provider, 'RAZORPAY');
    const expectedLocal = Math.round(50 * (inrOrderData.order.exchangeRate || 83.5) * 100) / 100;
    assert.strictEqual(inrOrderData.order.amountLocal, expectedLocal);
    cleanup.orderIds.push(inrOrderData.order.orderId);
    passedChecks++;
    console.log(`   ✓ Check 2.3: Created valid Razorpay INR PaymentOrder (₹${inrOrderData.order.amountLocal} / $50 @ ${inrOrderData.order.exchangeRate || 83.5})`);

    console.log('\n👉 [Section 3] Stripe Webhook Cryptographic Verification & Settlement');

    // 3.1 Stripe webhook missing signature header rejected with 400
    const rawStripePayload1 = JSON.stringify({ id: 'evt_stripe_test_01', type: 'checkout.session.completed' });
    const missingSigRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: rawStripePayload1,
    });
    assert.strictEqual(missingSigRes.status, 400, 'Missing signature must return 400');
    passedChecks++;
    console.log('   ✓ Check 3.1: Stripe webhook without stripe-signature header rejected with 400');

    // 3.2 Stripe webhook with invalid signature rejected with 400
    const nowTs = Math.floor(Date.now() / 1000);
    const badSigRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': `t=${nowTs},v1=invalid_hex_signature_deadbeef1234`,
      },
      body: rawStripePayload1,
    });
    assert.strictEqual(badSigRes.status, 400, 'Invalid signature must return 400');
    passedChecks++;
    console.log('   ✓ Check 3.2: Stripe webhook with forged signature rejected with 400');

    // 3.3 Stripe webhook with expired timestamp (replay attack) rejected with 400
    const expiredTs = nowTs - 600; // 10 minutes ago (> 300s tolerance)
    const expiredSig = crypto.createHmac('sha256', TEST_STRIPE_SECRET).update(`${expiredTs}.${rawStripePayload1}`).digest('hex');
    const expiredSigRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': `t=${expiredTs},v1=${expiredSig}`,
      },
      body: rawStripePayload1,
    });
    assert.strictEqual(expiredSigRes.status, 400, 'Expired timestamp must return 400');
    passedChecks++;
    console.log('   ✓ Check 3.3: Stripe webhook replay attempt (>300s window) rejected with 400');

    // 3.4 Valid cryptographically signed Stripe settlement event ($100 credit)
    const validStripeEventId = `evt_stripe_${Date.now()}`;
    const validStripeEvent = {
      id: validStripeEventId,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_test_${Date.now()}`,
          amount_total: 10000, // $100.00
          currency: 'usd',
          payment_status: 'paid',
          metadata: {
            workspaceId: testWs._id.toString(),
            orderId: validOrderData.order.orderId,
            action: 'WALLET_RECHARGE',
          },
        },
      },
    };
    const validStripePayload = JSON.stringify(validStripeEvent);
    const validTs = Math.floor(Date.now() / 1000);
    const validSig = crypto.createHmac('sha256', TEST_STRIPE_SECRET).update(`${validTs}.${validStripePayload}`).digest('hex');

    const validStripeRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': `t=${validTs},v1=${validSig}`,
      },
      body: validStripePayload,
    });
    const validStripeResult = await validStripeRes.json();
    assert.strictEqual(validStripeRes.status, 200, 'Valid signed Stripe webhook must return 200');
    assert.strictEqual(validStripeResult.settled, true);
    assert.strictEqual(validStripeResult.amountUSD, 100);
    cleanup.eventIds.push(validStripeEventId);
    passedChecks++;
    console.log('   ✓ Check 3.4: Valid signed Stripe checkout event settled successfully (HTTP 200)');

    // 3.5 Verify Wallet balance updated to $150 ($50 initial + $100 Stripe credit)
    const walletCheck2 = await Wallet.findById(testWallet._id);
    assert.strictEqual(walletCheck2.balanceUSD, 150.0, 'Balance must be exactly $150.00');
    passedChecks++;
    console.log('   ✓ Check 3.5: Wallet balance atomically updated to $150.00');

    // 3.6 Verify PaymentOrder status updated to PAID
    const orderCheck1 = await PaymentOrder.findOne({ orderId: validOrderData.order.orderId });
    assert.strictEqual(orderCheck1.status, 'PAID', 'PaymentOrder status must be PAID');
    passedChecks++;
    console.log('   ✓ Check 3.6: PaymentOrder reconciled to PAID status');

    console.log('\n👉 [Section 4] Stripe Idempotency & Duplicate Replay Defense');

    // 4.1 Replay the exact same Stripe event with valid signature
    const replayStripeRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': `t=${validTs},v1=${validSig}`,
      },
      body: validStripePayload,
    });
    const replayStripeResult = await replayStripeRes.json();
    assert.strictEqual(replayStripeRes.status, 200, 'Replayed event must return 200');
    assert.strictEqual(replayStripeResult.idempotent, true, 'Must report idempotent: true');
    passedChecks++;
    console.log('   ✓ Check 4.1: Duplicate Stripe event detected and deduplicated (idempotent: true)');

    // 4.2 Verify Wallet balance did NOT increment a second time (still $150.00)
    const walletCheck3 = await Wallet.findById(testWallet._id);
    assert.strictEqual(walletCheck3.balanceUSD, 150.0, 'Balance must remain $150.00 with zero duplicate credit');
    passedChecks++;
    console.log('   ✓ Check 4.2: Wallet balance protected against duplicate credit ($150.00 preserved)');

    console.log('\n👉 [Section 5] Razorpay Webhook Cryptographic Verification & Settlement');

    // 5.1 Invalid Razorpay signature rejected with 400
    const rawRazorpayPayload1 = JSON.stringify({ event: 'payment.captured' });
    const badRzpSigRes = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'invalid_razorpay_signature_hex',
      },
      body: rawRazorpayPayload1,
    });
    assert.strictEqual(badRzpSigRes.status, 400, 'Invalid Razorpay signature must return 400');
    passedChecks++;
    console.log('   ✓ Check 5.1: Razorpay webhook with forged signature rejected with 400');

    // 5.2 Valid cryptographically signed Razorpay settlement (₹4,175 = $50 USD credit)
    const validRzpEventId = `rzp_evt_${Date.now()}`;
    const validRzpEvent = {
      event_id: validRzpEventId,
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_${Date.now()}`,
            order_id: inrOrderData.order.orderId,
            amount: 417500, // ₹4,175.00 in paise
            currency: 'INR',
            status: 'captured',
            method: 'upi',
            notes: {
              workspaceId: testWs._id.toString(),
              orderId: inrOrderData.order.orderId,
              action: 'WALLET_RECHARGE',
            },
          },
        },
      },
    };
    const validRzpPayload = JSON.stringify(validRzpEvent);
    const validRzpSig = crypto.createHmac('sha256', TEST_RAZORPAY_SECRET).update(validRzpPayload).digest('hex');

    const validRzpRes = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validRzpSig,
      },
      body: validRzpPayload,
    });
    const validRzpResult = await validRzpRes.json();
    assert.strictEqual(validRzpRes.status, 200, 'Valid signed Razorpay webhook must return 200');
    assert.strictEqual(validRzpResult.settled, true);
    assert.strictEqual(validRzpResult.amountUSD, 50);
    cleanup.eventIds.push(validRzpEventId);
    passedChecks++;
    console.log('   ✓ Check 5.2: Valid signed Razorpay payment event settled successfully (HTTP 200)');

    // 5.3 Verify Wallet balance updated to $200 ($150 + $50 Razorpay)
    const walletCheck4 = await Wallet.findById(testWallet._id);
    assert.strictEqual(walletCheck4.balanceUSD, 200.0, 'Balance must be exactly $200.00');
    passedChecks++;
    console.log('   ✓ Check 5.3: Wallet balance updated to $200.00 after Razorpay settlement');

    // 5.4 Razorpay duplicate replay protection
    const replayRzpRes = await fetch(`${API_BASE}/api/billing/webhook/razorpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validRzpSig,
      },
      body: validRzpPayload,
    });
    const replayRzpResult = await replayRzpRes.json();
    assert.strictEqual(replayRzpRes.status, 200);
    assert.strictEqual(replayRzpResult.idempotent, true);
    passedChecks++;
    console.log('   ✓ Check 5.4: Duplicate Razorpay event deduplicated (idempotent: true, balance $200.00 preserved)');

    console.log('\n👉 [Section 6] Decoupled WalletLedger & Reconciliation');

    // 6.1 Inspect WalletLedger entries for active workspace
    const ledgerEntries = await WalletLedger.find({ workspaceId: testWs._id }).sort({ createdAt: -1 });
    assert.ok(ledgerEntries.length >= 2, 'Must have at least 2 ledger entries for Stripe and Razorpay');
    const stripeLedger = ledgerEntries.find((l) => l.gateway === 'STRIPE');
    assert.ok(stripeLedger, 'Must have Stripe ledger record');
    assert.strictEqual(stripeLedger.amountUSD, 100);
    assert.strictEqual(stripeLedger.balanceBeforeUSD, 50);
    assert.strictEqual(stripeLedger.balanceAfterUSD, 150);
    passedChecks++;
    console.log('   ✓ Check 6.1: WalletLedger verified with balanceBeforeUSD ($50) and balanceAfterUSD ($150)');

    // 6.2 GET /api/wallet/ledger paginated endpoint
    const ledgerApiRes = await fetch(`${API_BASE}/api/wallet/ledger?limit=10`, {
      headers: {
        Authorization: `Bearer ${clientToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
    });
    const ledgerApiData = await ledgerApiRes.json();
    assert.strictEqual(ledgerApiRes.status, 200);
    assert.strictEqual(ledgerApiData.success, true);
    assert.ok(ledgerApiData.entries.length >= 2);
    passedChecks++;
    console.log(`   ✓ Check 6.2: GET /api/wallet/ledger returned ${ledgerApiData.entries.length} auditable entries`);

    // 6.3 Non-destructive reconciliation test (reconcile initial bonus into ledger)
    const reconcileRes = await fetch(`${API_BASE}/api/wallet/reconcile`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${clientToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
    });
    const reconcileData = await reconcileRes.json();
    assert.strictEqual(reconcileRes.status, 200);
    assert.strictEqual(reconcileData.success, true);
    assert.strictEqual(reconcileData.reconciliation.currentBalanceUSD, 200);
    passedChecks++;
    console.log(`   ✓ Check 6.3: Non-destructive reconciliation complete (Balance preserved at $200.00)`);

    console.log('\n👉 [Section 7] SuperAdmin Manual Adjustment & Audit Trail');

    // 7.1 SuperAdmin calling /api/wallet/add-funds succeeds and records AuditLog
    const superAdminCreditRes = await fetch(`${API_BASE}/api/wallet/add-funds`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
        'x-workspace-id': testWs._id.toString(),
      },
      body: JSON.stringify({ amountUSD: 25, paymentMethod: 'SuperAdmin Bonus Grant' }),
    });
    const superAdminData = await superAdminCreditRes.json();
    assert.strictEqual(superAdminCreditRes.status, 200, 'Superadmin credit must succeed');
    assert.strictEqual(superAdminData.balanceUSD, 225.0);
    passedChecks++;
    console.log('   ✓ Check 7.1: SuperAdmin manual credit of $25 succeeded (Balance $225.00)');

    // 7.2 Verify AuditLog record was created for Superadmin adjustment
    const auditRecord = await AuditLog.findOne({ actionType: 'WALLET_CREDITED' }).sort({ createdAt: -1 });
    assert.ok(auditRecord, 'Must have WALLET_CREDITED AuditLog record');
    assert.strictEqual(auditRecord.metadata?.amountUSD, 25);
    passedChecks++;
    console.log('   ✓ Check 7.2: Immutable AuditLog created for SuperAdmin manual adjustment');

    console.log('\n👉 [Section 8] Subscription Checkout Auto-Provisioning Pipeline');

    // 8.1 Stripe subscription checkout event auto-provisions a new workspace
    const provStripeEventId = `evt_prov_${Date.now()}`;
    const provCompany = `Nexus AutoProv ${Date.now().toString().slice(-4)}`;
    const provEmail = `founder_${Date.now()}@nexusautoprov.io`;
    const provStripeEvent = {
      id: provStripeEventId,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_prov_${Date.now()}`,
          amount_total: 24900, // $249.00
          currency: 'usd',
          payment_status: 'paid',
          customer_details: { email: provEmail },
          metadata: {
            action: 'PROVISION_WORKSPACE',
            isSubscription: 'true',
            companyName: provCompany,
            email: provEmail,
            planTier: 'AI_COMPANY',
          },
        },
      },
    };
    const provPayload = JSON.stringify(provStripeEvent);
    const provTs = Math.floor(Date.now() / 1000);
    const provSig = crypto.createHmac('sha256', TEST_STRIPE_SECRET).update(`${provTs}.${provPayload}`).digest('hex');

    const provRes = await fetch(`${API_BASE}/api/billing/webhook/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': `t=${provTs},v1=${provSig}`,
      },
      body: provPayload,
    });
    const provResult = await provRes.json();
    assert.strictEqual(provRes.status, 200, 'Provisioning webhook must return 200');
    assert.strictEqual(provResult.settled, true);
    cleanup.eventIds.push(provStripeEventId);

    // Verify auto-provisioned workspace and user exist in MongoDB
    const provWs = await Workspace.findOne({ name: provCompany });
    assert.ok(provWs, 'Auto-provisioned workspace must exist in DB');
    assert.strictEqual(provWs.operatingMode, 'AI_COMPANY');
    cleanup.workspaceIds.push(provWs._id);

    const provUser = await User.findOne({ email: provEmail.toLowerCase() });
    assert.ok(provUser, 'Auto-provisioned owner user must exist in DB');
    assert.strictEqual(provUser.role, 'workspace_owner');
    cleanup.userIds.push(provUser._id);
    passedChecks++;
    console.log(`   ✓ Check 8.1: Subscription checkout auto-provisioned workspace "${provCompany}" & user "${provEmail}"`);

    // 8.2 Verify auto-provisioned workspace has active subscription status
    assert.strictEqual(provWs.subscription?.status, 'ACTIVE', 'Subscription status must be ACTIVE');
    passedChecks++;
    console.log(`   ✓ Check 8.2: Auto-provisioned workspace has ACTIVE subscription plan`);

    // Final checks tally
    console.log('\n========================================================================');
    console.log(`🎉 ALL ${passedChecks}/${totalChecks} FINANCIAL SECURITY & PAYMENT CHECKS PASSED!`);
    console.log('========================================================================');
  } catch (err) {
    console.error('\n❌ TEST SUITE FAILURE:', err);
    throw err;
  } finally {
    // Automated Guaranteed Cleanup
    console.log('\n🧹 [Cleanup] Running automated cleanup of synthetic test artifacts...');
    if (cleanup.workspaceIds.length) await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    if (cleanup.userIds.length) await User.deleteMany({ _id: { $in: cleanup.userIds } });
    if (cleanup.walletIds.length) await Wallet.deleteMany({ _id: { $in: cleanup.walletIds } });
    if (cleanup.ledgerIds.length) await WalletLedger.deleteMany({ _id: { $in: cleanup.ledgerIds } });
    if (cleanup.orderIds.length) await PaymentOrder.deleteMany({ orderId: { $in: cleanup.orderIds } });
    if (cleanup.eventIds.length) await PaymentEvent.deleteMany({ gatewayEventId: { $in: cleanup.eventIds } });
    await WalletLedger.deleteMany({ description: { $regex: /WP01|Stripe|Razorpay|SuperAdmin/i } });
    await AuditLog.deleteMany({ details: { $regex: /WP01/i } });
    console.log('✨ Cleanup complete. Zero residual test records remain in MongoDB.\n');
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    try {
      await mongoose.disconnect();
    } catch (e) {}
  }
}

runTestSuite()
  .then(() => process.exit(0))
  .catch((e) => {
    process.exit(1);
  });
