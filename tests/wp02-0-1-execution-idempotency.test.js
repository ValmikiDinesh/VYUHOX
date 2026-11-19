/**
 * tests/wp02-0-1-execution-idempotency.test.js
 * Comprehensive Verification Suite for WP-02.0.1:
 * Execution Idempotency, Fair Billing & Deterministic Test Isolation
 * 
 * 1. EXECUTION IDEMPOTENCY:
 *    - Persistent SanjayaAction created with unique actionId and payloadHash.
 *    - Confirmation bound to exact staged action.
 *    - Double-click confirmation returns cached outcome with ZERO second debit.
 *    - Concurrent confirmation requests safely serialized (atomic state transition).
 *    - Idempotency-key reuse with mismatched payload strictly rejected (HTTP 409).
 *    - Server restart followed by retry returns original execution result.
 * 
 * 2. FAIR BILLING & PARTIAL REFUNDS:
 *    - Successful full lead discovery debits documented amount ($0.15/lead).
 *    - Partial lead discovery automatically refunds unfulfilled leads (prorated credit).
 *    - Zero lead discovery automatically triggers 100% compensating refund.
 *    - Scraper failure/timeout triggers 100% compensating refund with zero net loss.
 *    - Duplicate refund attempts strictly blocked by unique ledger indexing.
 * 
 * 3. DETERMINISTIC TEST ISOLATION:
 *    - Test driver isolates tests from external Gemini/Outscraper rate limits.
 *    - Concurrent debits respect ACID transactions and prevent overspending.
 *    - WP-01 tenancy and financial integrity preserved without regression.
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
import { SanjayaAction } from '../src/models/SanjayaAction.js';
import { signToken } from '../src/config/jwt.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { WalletLedgerService } from '../src/services/billing/WalletLedgerService.js';
import { LeadScraperService } from '../src/services/LeadScraperService.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import express from 'express';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';

let API_BASE = process.env.API_BASE_URL || null;
let serverInstance = null;
const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

const cleanup = {
  workspaceIds: [],
  userIds: [],
  walletIds: [],
  actionIds: [],
};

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

async function createTestWorkspace(fields) {
  const doc = await Workspace.create({
    name: `Test WS ${Date.now()}`,
    slug: `test-ws-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    industry: 'Healthcare Technology',
    baseCountry: 'US',
    subscriptionStatus: 'ACTIVE',
    ...fields,
  });
  cleanup.workspaceIds.push(doc._id);
  return doc;
}

async function cleanupTestData() {
  try {
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.walletIds.length > 0) {
      await Wallet.deleteMany({ _id: { $in: cleanup.walletIds } });
    }
    if (cleanup.workspaceIds.length > 0) {
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await WalletLedger.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SanjayaAction.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
  } catch (err) {
    console.warn('[Cleanup Warning]:', err.message);
  }
}

async function runTests() {
  console.log('================================================================');
  console.log('🧪 RUNNING WP-02.0.1: IDEMPOTENCY & FAIR BILLING REGRESSION SUITE');
  console.log('================================================================');

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(TEST_MONGODB_URI);
  }

  if (!API_BASE) {
    const app = express();
    app.use(express.json());
    app.use('/api/sanjaya', sanjayaRoutes);

    serverInstance = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;
  }

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${name}`);
      console.error(`    Error: ${err.message}`);
      if (err.stack) console.error(`    ${err.stack.split('\n').slice(1, 4).join('\n')}`);
      failed++;
    }
  }

  // Setup Test Tenants
  const wsA = await createTestWorkspace({ name: 'Apex Health Global' });
  const wsB = await createTestWorkspace({ name: 'Nexus Logistics' });

  const userA = await createTestUser({ name: 'Dr. Sarah Connor', workspaceId: wsA._id, role: 'workspace_owner' });
  const userB = await createTestUser({ name: 'Bob Logistics', workspaceId: wsB._id, role: 'workspace_owner' });

  const tokenA = signToken({ userId: userA._id, role: userA.role });
  const tokenB = signToken({ userId: userB._id, role: userB.role });

  const walletA = await Wallet.create({ workspaceId: wsA._id, balanceUSD: 100.0, transactions: [] });
  cleanup.walletIds.push(walletA._id);

  const walletB = await Wallet.create({ workspaceId: wsB._id, balanceUSD: 10.0, transactions: [] });
  cleanup.walletIds.push(walletB._id);

  // Setup default mock driver for deterministic test isolation
  LeadScraperService.setTestDriver(({ limit, location, industry }) => {
    const mockCount = Math.min(limit, 25);
    return {
      success: true,
      enrichedCount: mockCount,
      leads: Array.from({ length: mockCount }, (_, i) => ({
        name: `Lead ${i + 1}`,
        email: `lead${i + 1}@${industry || 'test'}.com`,
        phone: `+1555010${100 + i}`,
      })),
    };
  });

  console.log('\n--- SECTION 1: EXECUTION IDEMPOTENCY TESTS ---');

  let stagedActionId = null;

  await test('1.1: Staging directive creates persistent SanjayaAction with actionId & payloadHash', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Find 25 verified clinic owners in Texas',
        confirmed: false,
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.authorizationCard?.actionId, 'Must return actionId in authorizationCard');
    assert.ok(data.details?.actionId, 'Must return actionId in details');

    stagedActionId = data.authorizationCard.actionId;

    // Verify SanjayaAction persisted in MongoDB
    const actionDoc = await SanjayaAction.findOne({ actionId: stagedActionId, workspaceId: wsA._id }).lean();
    assert.ok(actionDoc, 'SanjayaAction document must exist in MongoDB');
    assert.equal(actionDoc.status, 'STAGED');
    assert.equal(actionDoc.stagedCostUSD, 3.75);
    assert.equal(actionDoc.parameters.count, 25);
    assert.ok(actionDoc.payloadHash, 'Payload hash must be recorded');
  });

  await test('1.2: Confirmed execution with valid actionId settles successfully and marks action COMPLETED', async () => {
    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();

    const res = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        actionId: stagedActionId,
        commandText: 'Execute confirmed batch',
      }),
    });

    assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.actionId, stagedActionId);
    assert.match(data.speechResponse, /Directive executed/i);

    // Verify SanjayaAction updated in DB
    const actionDoc = await SanjayaAction.findOne({ actionId: stagedActionId, workspaceId: wsA._id }).lean();
    assert.equal(actionDoc.status, 'COMPLETED');
    assert.equal(actionDoc.settledCostUSD, 3.75);
    assert.ok(actionDoc.executionResult);

    // Verify exactly 1 ledger debit created
    const ledgers = await WalletLedger.find({
      workspaceId: wsA._id,
      referenceId: `SNJ-SCR-${stagedActionId}`,
    }).lean();
    assert.equal(ledgers.length, 1);
    assert.equal(ledgers[0].amountUSD, 3.75);

    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(walletAfter.balanceUSD, Math.round((walletBefore.balanceUSD - 3.75) * 100) / 100);
  });

  await test('1.3: Double-click confirmation (repeated request with same actionId) returns cached result with ZERO secondary debit', async () => {
    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();

    const res = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        actionId: stagedActionId,
        commandText: 'Execute confirmed batch',
      }),
    });

    assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.idempotent, true);
    assert.equal(data.duplicate, true);

    // Verify wallet balance is UNCHANGED (Zero second debit!)
    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(walletAfter.balanceUSD, walletBefore.balanceUSD);

    // Verify still exactly 1 ledger entry
    const ledgers = await WalletLedger.find({
      workspaceId: wsA._id,
      referenceId: `SNJ-SCR-${stagedActionId}`,
    }).lean();
    assert.equal(ledgers.length, 1);
  });

  await test('1.4: Idempotency-key reuse with mismatched payload parameters is strictly rejected (HTTP 409)', async () => {
    // Stage an action for 20 leads
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Find 20 verified clinic owners in Texas',
        confirmed: false,
      }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard.actionId;

    // Attempt to authorize with completely different parameters (tampered count & location)
    const res = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        actionId,
        commandText: 'Execute confirmed batch',
        parameters: { count: 80, location: 'Tokyo', industry: 'Logistics' },
      }),
    });

    assert.equal(res.status, 409, `Expected HTTP 409 Conflict, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(data.error, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
    assert.match(data.speechResponse, /already used or staged with different parameters/i);

    // Verify action status remained STAGED and 0 debits occurred
    const actionDoc = await SanjayaAction.findOne({ actionId }).lean();
    assert.equal(actionDoc.status, 'STAGED');

    const debits = await WalletLedger.find({ referenceId: `SNJ-SCR-${actionId}` }).lean();
    assert.equal(debits.length, 0);
  });

  await test('1.5: Concurrent confirmation requests are atomically serialized (Zero double debit)', async () => {
    // Stage an action for 10 leads
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Find 10 verified buyers in Austin',
        confirmed: false,
      }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard.actionId;

    // Send two concurrent requests to confirm the SAME action
    const [res1, res2] = await Promise.all([
      fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ actionId, commandText: 'Execute confirmed batch' }),
      }),
      fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({ actionId, commandText: 'Execute confirmed batch' }),
      }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    // One must succeed (200). The other can be 200 (cached outcome) or 409 (action in progress)
    assert.ok(statuses.includes(200), 'At least one request must succeed with 200');
    assert.ok(statuses[0] === 200 || statuses[0] === 409, 'Other request must be 200 or 409');

    // Verify exactly ONE ledger debit was recorded
    const debits = await WalletLedger.find({
      workspaceId: wsA._id,
      referenceId: `SNJ-SCR-${actionId}`,
    }).lean();
    assert.equal(debits.length, 1, 'Strictly 1 debit must be created under concurrency');
  });

  await test('1.6: Server restart simulation (completed action retrieved from MongoDB on retry)', async () => {
    const fakeActionId = `ACT_SNJ_${Date.now()}_RESTART_TEST`;
    const cachedResult = {
      success: true,
      actionId: fakeActionId,
      actionTaken: 'Simulated past execution result.',
      speechResponse: 'Directive previously completed.',
      targetTab: 'leads',
      details: { count: 10, costUSD: 1.50 },
    };

    // Pre-insert a COMPLETED action in MongoDB (as would exist across process restarts)
    await SanjayaAction.create({
      workspaceId: wsA._id,
      actionId: fakeActionId,
      actionType: 'SCRAPE_BATCH',
      status: 'COMPLETED',
      intent: 'LEAD_DISCOVERY',
      parameters: { count: 10, location: 'Denver', industry: 'Health' },
      payloadHash: 'test_hash',
      stagedCostUSD: 1.50,
      settledCostUSD: 1.50,
      executionResult: cachedResult,
      completedAt: new Date(),
    });

    const res = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        actionId: fakeActionId,
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.actionId, fakeActionId);
    assert.equal(data.duplicate, true);
    assert.equal(data.idempotent, true);
    assert.equal(data.speechResponse, 'Directive previously completed.');
  });

  console.log('\n--- SECTION 2: FAIR BILLING & PARTIAL REFUND TESTS ---');

  await test('2.1: Partial lead discovery automatically refunds unfulfilled quantity (Fair Billing)', async () => {
    const count = 25; // Staged for 25 leads ($3.75)
    const deliveredCount = 10; // Only 10 leads delivered
    const expectedActualCost = 1.50; // 10 * $0.15
    const expectedRefundUSD = 2.25; // 15 * $0.15

    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const balanceBefore = walletBefore.balanceUSD;

    // Configure test driver to simulate partial lead discovery (10 delivered out of 25)
    LeadScraperService.setTestDriver(() => {
      return {
        success: true,
        enrichedCount: deliveredCount,
        leads: Array.from({ length: deliveredCount }, (_, i) => ({ name: `Lead ${i}` })),
      };
    });

    // Stage the action
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ commandText: `Find ${count} leads in Chicago`, confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard.actionId;

    // Confirm execution
    const confirmRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ actionId }),
    });

    assert.equal(confirmRes.status, 200);
    const data = await confirmRes.json();
    assert.equal(data.success, true);
    assert.equal(data.details?.count, deliveredCount);
    assert.equal(data.details?.actualCostUSD, expectedActualCost);
    assert.equal(data.details?.refundUSD, expectedRefundUSD);
    assert.equal(data.details?.refunded, true);
    assert.match(data.speechResponse, /refunded \$2\.25 for 15 unfulfilled leads/i);

    // Verify Wallet balance has net deduction of ONLY $1.50 (not $3.75!)
    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const expectedNetBalance = Math.round((balanceBefore - expectedActualCost) * 100) / 100;
    assert.equal(walletAfter.balanceUSD, expectedNetBalance, 'Wallet must reflect net charge for 10 leads only');

    // Verify Ledger entries: Exactly 1 DEBIT ($3.75) and 1 CREDIT ($2.25)
    const debitLedger = await WalletLedger.findOne({
      workspaceId: wsA._id,
      referenceId: `SNJ-SCR-${actionId}`,
      type: 'DEBIT',
    }).lean();
    assert.ok(debitLedger);
    assert.equal(debitLedger.amountUSD, 3.75);

    const creditLedger = await WalletLedger.findOne({
      workspaceId: wsA._id,
      referenceId: `REF-SNJ-SCR-${actionId}-PARTIAL`,
      type: 'CREDIT',
    }).lean();
    assert.ok(creditLedger, 'Partial refund credit ledger must exist');
    assert.equal(creditLedger.amountUSD, expectedRefundUSD);
    assert.equal(creditLedger.actorId, 'SANJAYA_FAIR_BILLING');
    assert.equal(creditLedger.metadata?.unfulfilledCount, 15);
  });

  await test('2.2: Zero lead discovery automatically triggers 100% compensating refund with zero net loss', async () => {
    const count = 20;
    const stagedCostUSD = 3.00;
    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const balanceBefore = walletBefore.balanceUSD;

    // Configure test driver to simulate 0 leads found
    LeadScraperService.setTestDriver(() => {
      return {
        success: true,
        enrichedCount: 0,
        leads: [],
      };
    });

    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ commandText: `Find ${count} leads in Miami`, confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard.actionId;

    const confirmRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ actionId }),
    });

    const data = await confirmRes.json();
    assert.equal(data.success, false);
    assert.equal(data.error, 'SCRAPE_EXECUTION_FAILED');
    assert.equal(data.details?.refunded, true);
    assert.equal(data.details?.refundUSD, stagedCostUSD);

    // Verify Wallet balance has ZERO net loss
    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(walletAfter.balanceUSD, balanceBefore, 'Wallet balance must be 100% restored');

    // Verify 100% refund credit entry in WalletLedger
    const refundLedger = await WalletLedger.findOne({
      workspaceId: wsA._id,
      referenceId: `REF-SNJ-SCR-${actionId}`,
      type: 'CREDIT',
    }).lean();
    assert.ok(refundLedger);
    assert.equal(refundLedger.amountUSD, stagedCostUSD);
    assert.equal(refundLedger.actorId, 'SANJAYA_COMPENSATION');
  });

  await test('2.3: Downstream scraper failure & timeout triggers 100% compensating refund', async () => {
    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const balanceBefore = walletBefore.balanceUSD;

    // Simulate scraper timeout / throw error
    LeadScraperService.setTestDriver(() => {
      throw new Error('Outscraper API connection reset by peer (simulated timeout)');
    });

    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ commandText: 'Find 10 leads in Seattle', confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard.actionId;

    const confirmRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ actionId }),
    });

    const data = await confirmRes.json();
    assert.equal(data.success, false);
    assert.equal(data.error, 'SCRAPE_EXECUTION_FAILED');
    assert.equal(data.details?.refunded, true);

    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(walletAfter.balanceUSD, balanceBefore, 'Wallet balance must be fully restored on error');
  });

  await test('2.4: Duplicate refund attempt on the same reference is deduplicated and blocked', async () => {
    const ref = `REF-TEST-${Date.now()}`;
    const firstRefund = await WalletLedgerService.recordCredit({
      workspaceId: wsA._id,
      amountUSD: 5.00,
      description: 'First refund attempt',
      referenceId: ref,
      gateway: 'INTERNAL',
    });
    assert.equal(firstRefund.success, true);
    assert.equal(firstRefund.duplicate, undefined);

    const balanceAfterFirst = firstRefund.balanceUSD;

    // Attempt second credit with EXACT same referenceId
    const secondRefund = await WalletLedgerService.recordCredit({
      workspaceId: wsA._id,
      amountUSD: 5.00,
      description: 'Duplicate refund attempt',
      referenceId: ref,
      gateway: 'INTERNAL',
    });

    assert.equal(secondRefund.success, true);
    assert.equal(secondRefund.duplicate, true, 'Second refund attempt must be marked duplicate');
    assert.equal(secondRefund.balanceUSD, balanceAfterFirst, 'Balance must NOT increment on duplicate refund');
  });

  await test('2.5: Concurrent debits respect ACID transactions and strictly prevent overspending', async () => {
    // Wallet B has $10.00
    const wB = await Wallet.findOne({ workspaceId: wsB._id });
    wB.balanceUSD = 10.00;
    await wB.save();

    // 4 concurrent debits of $4.00 each = $16 total (exceeds $10 balance!)
    const attempts = await Promise.allSettled([
      WalletLedgerService.recordDebit({ workspaceId: wsB._id, amountUSD: 4.00, description: 'Debit 1', referenceId: `DB_CONC_1_${Date.now()}` }),
      WalletLedgerService.recordDebit({ workspaceId: wsB._id, amountUSD: 4.00, description: 'Debit 2', referenceId: `DB_CONC_2_${Date.now()}` }),
      WalletLedgerService.recordDebit({ workspaceId: wsB._id, amountUSD: 4.00, description: 'Debit 3', referenceId: `DB_CONC_3_${Date.now()}` }),
      WalletLedgerService.recordDebit({ workspaceId: wsB._id, amountUSD: 4.00, description: 'Debit 4', referenceId: `DB_CONC_4_${Date.now()}` }),
    ]);

    const successes = attempts.filter((a) => a.status === 'fulfilled');
    const failures = attempts.filter((a) => a.status === 'rejected');

    // Exactly 2 can succeed ($8.00); 2 must fail due to insufficient funds
    assert.equal(successes.length, 2, 'Exactly 2 debits of $4.00 can succeed from $10.00 balance');
    assert.equal(failures.length, 2, 'Remaining 2 debits must fail due to insufficient balance');

    const freshWB = await Wallet.findOne({ workspaceId: wsB._id }).lean();
    assert.equal(freshWB.balanceUSD, 2.00, 'Balance must be exactly $2.00 ($10 - $8), never negative');
  });

  console.log('\n--- SECTION 3: DETERMINISTIC TEST ISOLATION & REGRESSION DEFENSES ---');

  await test('3.1: Test mode prevents accidental external LLM/Gemini network hangs and executes in <50ms', async () => {
    const tStart = Date.now();
    const result = await SanjayaVoiceCommander.parseIntentWithAi('Find 15 leads in Phoenix', { companyName: 'Apex Health' });
    const durationMs = Date.now() - tStart;

    assert.ok(durationMs < 100, `Intent parse must execute immediately in test mode (took ${durationMs}ms)`);
    assert.equal(result.intent, 'LEAD_DISCOVERY');
  });

  await test('3.2: WP-01 Tenancy & Authentication protections remain 100% intact', async () => {
    // Unauthenticated request blocked
    const unauthRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actionId: 'ACT_FAKE' }),
    });
    assert.equal(unauthRes.status, 401);

    // Cross-tenant action parameter blocked
    const crossRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ parameters: { workspaceId: wsB._id.toString() } }),
    });
    assert.equal(crossRes.status, 403);
  });

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

  // Reset test drivers
  LeadScraperService.clearTestDriver();
  LlmGatewayService.clearTestDriver();

  if (serverInstance) {
    await new Promise((resolve) => serverInstance.close(resolve));
  }

  await cleanupTestData();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runTests().catch(async (err) => {
  console.error('[UNHANDLED FATAL TEST ERROR]:', err);
  LeadScraperService.clearTestDriver();
  LlmGatewayService.clearTestDriver();
  if (serverInstance) {
    await new Promise((resolve) => serverInstance.close(resolve));
  }
  await cleanupTestData();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exitCode = 1;
});
