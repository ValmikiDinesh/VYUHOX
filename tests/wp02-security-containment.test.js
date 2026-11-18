/**
 * tests/wp02-security-containment.test.js
 * Comprehensive Automated Verification Suite for WP-02.0:
 * Critical Security & Financial Containment
 * 
 * 1. TENANT ISOLATION TESTS
 *    - Cross-tenant command injection blocked (HTTP 403)
 *    - Unauthenticated command blocked (HTTP 401)
 *    - User with no workspace bound blocked (HTTP 400/403)
 *    - Superadmin can target workspaces legitimately (HTTP 200)
 *    - Cross-tenant action authorization blocked (HTTP 403)
 *    - SanjayaVoiceCommander rejects null/invalid workspace (no arbitrary DB fallback)
 * 
 * 2. AI COMPANY ROUTE SECURITY TESTS
 *    - Endpoints require auth (HTTP 401 without token)
 *    - Cross-tenant query on /status blocked (HTTP 403)
 *    - Cross-tenant query on /activities blocked (HTTP 403)
 *    - Cross-tenant query on /briefings blocked (HTTP 403)
 *    - Cross-tenant proposal tampering on /proposals/decision blocked (HTTP 403/404)
 *    - Legitimate tenant queries succeed (HTTP 200)
 * 
 * 3. SANJAYA FINANCIAL INTEGRITY TESTS
 *    - Confirmed lead discovery routes through WalletLedgerService.recordDebit
 *    - WalletLedger entry created with type DEBIT, actorType AI_AGENT, correct metadata
 *    - Insufficient funds blocked with HTTP 402 / error, no debit
 *    - Failed downstream scrape triggers automatic compensating credit (refund) with net 0 loss
 *    - Wallet.balanceUSD and transactions stay dual-written and in sync with WalletLedger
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
import { CeoBriefing } from '../src/models/CeoBriefing.js';
import { signToken } from '../src/config/jwt.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { WalletLedgerService } from '../src/services/billing/WalletLedgerService.js';
import { LeadScraperService } from '../src/services/LeadScraperService.js';

dotenv.config();

const API_BASE = process.env.API_BASE_URL || 'http://localhost:5000';
const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

const cleanup = {
  workspaceIds: [],
  userIds: [],
  walletIds: [],
  ledgerIds: [],
  briefingIds: [],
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
    industry: 'Financial Technology',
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
      await CeoBriefing.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
  } catch (err) {
    console.warn('[Cleanup Warning]:', err.message);
  }
}

async function runTests() {
  console.log('================================================================');
  console.log('🧪 RUNNING WP-02.0 SECURITY & FINANCIAL CONTAINMENT TEST SUITE');
  console.log('================================================================');

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(TEST_MONGODB_URI);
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
  const wsA = await createTestWorkspace({ name: 'Alpha Logistics Inc' });
  const wsB = await createTestWorkspace({ name: 'Beta Health Systems' });

  const userA = await createTestUser({ name: 'Alice Alpha', workspaceId: wsA._id, role: 'workspace_owner' });
  const userB = await createTestUser({ name: 'Bob Beta', workspaceId: wsB._id, role: 'workspace_owner' });
  const userNoWs = await createTestUser({ name: 'Orphan User', workspaceId: null, role: 'workspace_owner' });
  const superadmin = await createTestUser({ name: 'Root Admin', workspaceId: null, role: 'superadmin' });

  const tokenA = signToken({ userId: userA._id, role: userA.role });
  const tokenB = signToken({ userId: userB._id, role: userB.role });
  const tokenNoWs = signToken({ userId: userNoWs._id, role: userNoWs.role });
  const tokenSuper = signToken({ userId: superadmin._id, role: superadmin.role });

  // Initialize Wallets
  const walletA = await Wallet.create({ workspaceId: wsA._id, balanceUSD: 100.0, transactions: [] });
  cleanup.walletIds.push(walletA._id);

  const walletB = await Wallet.create({ workspaceId: wsB._id, balanceUSD: 0.0, transactions: [] });
  cleanup.walletIds.push(walletB._id);

  // Initialize a CeoBriefing for Tenant B
  const briefingB = await CeoBriefing.create({
    workspaceId: wsB._id,
    briefingDate: new Date(),
    title: 'Beta Strategic Morning Brief',
    executiveSummary: 'Telemetry optimal.',
    proposedActions: [
      {
        actionId: 'ACT_B_01',
        agentRole: 'CMO',
        actionTitle: 'Launch New Ad Campaign',
        description: 'Scale verified high-conversion creative hooks across channels.',
        status: 'PENDING',
      },
    ],
    deliveredVia: 'WHATSAPP',
    deliveryStatus: 'DELIVERED',
  });
  cleanup.briefingIds.push(briefingB._id);

  console.log('\n--- SECTION 1: SANJAYA TENANT ISOLATION TESTS ---');

  await test('1.1: Tenant A calling /api/sanjaya/command with workspaceId: tenantB in body MUST be blocked (HTTP 403)', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Show stats',
        workspaceId: wsB._id.toString(),
      }),
    });

    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /Cross-tenant data access is strictly forbidden/i);
  });

  await test('1.2: Tenant A calling /api/sanjaya/command with NO workspaceId in body executes against Tenant A ONLY', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Show stats',
      }),
    });

    assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(data.speechResponse, /Alpha Logistics Inc/i, 'Must target Tenant A enterprise name');
  });

  await test('1.3: Unauthenticated caller calling /api/sanjaya/command MUST receive HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commandText: 'Show stats' }),
    });

    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
  });

  await test('1.4: Caller with user account having NO workspace bound MUST receive HTTP 400 or 403', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenNoWs}`,
      },
      body: JSON.stringify({ commandText: 'Show stats' }),
    });

    assert.ok(res.status === 400 || res.status === 403, `Expected HTTP 400 or 403, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
  });

  await test('1.5: Superadmin caller can legitimately supply workspaceId for Tenant B', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenSuper}`,
      },
      body: JSON.stringify({
        commandText: 'Show stats',
        workspaceId: wsB._id.toString(),
      }),
    });

    assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(data.speechResponse, /Beta Health Systems/i);
  });

  await test('1.6: Tenant A calling /api/sanjaya/authorize-action with Tenant B workspaceId MUST be blocked (HTTP 403)', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Execute confirmed batch',
        workspaceId: wsB._id.toString(),
        parameters: { location: 'New York', industry: 'Logistics' },
      }),
    });

    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
  });

  await test('1.7: Tenant A calling /api/sanjaya/authorize-action with nested parameters.workspaceId pointing to Tenant B MUST be blocked (HTTP 403)', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Execute confirmed batch',
        parameters: { workspaceId: wsB._id.toString(), location: 'New York', industry: 'Logistics' },
      }),
    });

    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /Cross-tenant action authorization is strictly forbidden/i);
  });

  await test('1.8: Direct SanjayaVoiceCommander.processCommand with null/undefined workspaceId rejects without arbitrary fallback', async () => {
    const result = await SanjayaVoiceCommander.processCommand({
      commandText: 'Show stats',
      workspaceId: null,
    });

    assert.equal(result.success, false);
    assert.equal(result.error, 'WORKSPACE_CONTEXT_REQUIRED');
    assert.match(result.speechResponse, /verified workspace context is required/i);
  });

  await test('1.9: Direct SanjayaVoiceCommander.processCommand with invalid/non-existent workspaceId rejects safely', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const result = await SanjayaVoiceCommander.processCommand({
      commandText: 'Show stats',
      workspaceId: fakeId,
    });

    assert.equal(result.success, false);
    assert.equal(result.error, 'WORKSPACE_NOT_FOUND');
    assert.match(result.speechResponse, /could not be located/i);
  });

  console.log('\n--- SECTION 2: AI COMPANY ROUTE SECURITY & TENANT BARRIER TESTS ---');

  await test('2.1: Unauthenticated request to /api/ai-company/status MUST return HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/status?workspaceId=${wsA._id}`);
    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
  });

  await test('2.2: Unauthenticated request to /api/ai-company/activities MUST return HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/activities?workspaceId=${wsA._id}`);
    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
  });

  await test('2.3: Unauthenticated request to /api/ai-company/briefings MUST return HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/briefings?workspaceId=${wsA._id}`);
    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
  });

  await test('2.4: Unauthenticated request to /api/ai-company/briefings/generate MUST return HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/briefings/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: wsA._id }),
    });
    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
  });

  await test('2.5: Unauthenticated request to /api/ai-company/proposals/decision MUST return HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/proposals/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: wsA._id, briefingId: briefingB._id, actionId: 'ACT_B_01', decision: 'APPROVED' }),
    });
    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
  });

  await test('2.6: Unauthenticated request to /api/ai-company/simulate-objection MUST return HTTP 401', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/simulate-objection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: wsA._id, objection: 'Test' }),
    });
    assert.equal(res.status, 401, `Expected HTTP 401, got ${res.status}`);
  });

  await test('2.7: Tenant A querying /api/ai-company/status?workspaceId=tenantB MUST receive HTTP 403', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/status?workspaceId=${wsB._id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /Cross-tenant data access is strictly forbidden/i);
  });

  await test('2.8: Tenant A querying /api/ai-company/activities?workspaceId=tenantB MUST receive HTTP 403', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/activities?workspaceId=${wsB._id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
  });

  await test('2.9: Tenant A querying /api/ai-company/briefings?workspaceId=tenantB MUST receive HTTP 403', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/briefings?workspaceId=${wsB._id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
  });

  await test('2.10: Tenant A attempting to approve/reject Tenant B briefing proposal MUST receive HTTP 403 and NOT mutate briefing', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/proposals/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        workspaceId: wsA._id.toString(),
        briefingId: briefingB._id.toString(),
        actionId: 'ACT_B_01',
        decision: 'APPROVED',
      }),
    });

    assert.equal(res.status, 403, `Expected HTTP 403, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /Cross-tenant briefing proposal tampering is strictly forbidden/i);

    // Verify Tenant B's briefing was NOT mutated in database
    const freshBriefingB = await CeoBriefing.findById(briefingB._id).lean();
    const action = freshBriefingB.proposedActions.find((a) => a.actionId === 'ACT_B_01');
    assert.equal(action.status, 'PENDING', 'Tenant B action status must remain PENDING');
  });

  await test('2.11: Valid authenticated Tenant A calling /api/ai-company/status succeeds (HTTP 200)', async () => {
    const res = await fetch(`${API_BASE}/api/ai-company/status`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.orgHierarchy?.leader);
    assert.equal(data.orgHierarchy.executiveTeam.length, 5);
  });

  console.log('\n--- SECTION 3: SANJAYA FINANCIAL INTEGRITY & WALLET LEDGER TESTS ---');

  await test('3.1: Staged lead discovery (confirmed: false) creates no ledger debits and preserves balance', async () => {
    const initialWallet = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const initialBalance = initialWallet.balanceUSD;

    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: 'Find 20 verified buyers in logistics',
        confirmed: false,
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.details?.costUSD > 0, 'Cost should be calculated');

    // Verify wallet balance is completely unchanged
    const afterWallet = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(afterWallet.balanceUSD, initialBalance, 'Wallet balance must not change on staging');

    // Verify no debit ledger entry exists for this
    const debits = await WalletLedger.find({
      workspaceId: wsA._id,
      actorType: 'AI_AGENT',
    }).lean();
    assert.equal(debits.length, 0, 'No ledger debit should be recorded for unconfirmed directive');
  });

  await test('3.2: Confirmed lead discovery with INSUFFICIENT funds is blocked (HTTP 402, zero debits)', async () => {
    // Tenant B wallet has $0.00
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({
        commandText: 'Find 25 verified healthcare directors in Boston',
        confirmed: true,
      }),
    });

    assert.equal(res.status, 402, `Expected HTTP 402 for insufficient funds, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(data.error, 'INSUFFICIENT_FUNDS');
    assert.match(data.speechResponse, /insufficient for this operation/i);

    // Verify balance remains 0
    const wallet = await Wallet.findOne({ workspaceId: wsB._id }).lean();
    assert.equal(wallet.balanceUSD, 0);

    // Verify zero ledger entries recorded
    const ledgers = await WalletLedger.find({ workspaceId: wsB._id }).lean();
    assert.equal(ledgers.length, 0);
  });

  await test('3.3: Confirmed lead discovery executes debit via WalletLedgerService and records immutable ledger DEBIT', async () => {
    const count = 10;
    const expectedCostUSD = Math.round(count * 0.15 * 100) / 100; // $1.50
    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const balanceBefore = walletBefore.balanceUSD;

    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        commandText: `Find ${count} verified enterprise leads in Dallas`,
        confirmed: true,
        customParams: { count, location: 'Dallas', industry: 'Logistics' },
      }),
    });

    assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(data.speechResponse, /Directive executed/i);

    // Verify Wallet updated
    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const expectedBalanceAfter = Math.round((balanceBefore - expectedCostUSD) * 100) / 100;
    assert.equal(walletAfter.balanceUSD, expectedBalanceAfter, 'Wallet balanceUSD must be deducted');

    // Verify WalletLedger record
    const ledgerEntry = await WalletLedger.findOne({
      workspaceId: wsA._id,
      type: 'DEBIT',
      actorType: 'AI_AGENT',
      amountUSD: expectedCostUSD,
    }).sort({ timestamp: -1 }).lean();

    assert.ok(ledgerEntry, 'WalletLedger entry must exist');
    assert.equal(ledgerEntry.balanceBeforeUSD, balanceBefore);
    assert.equal(ledgerEntry.balanceAfterUSD, expectedBalanceAfter);
    assert.equal(ledgerEntry.actorType, 'AI_AGENT');
    assert.equal(ledgerEntry.actorId, 'SANJAYA');
    assert.equal(ledgerEntry.metadata?.service, 'SANJAYA');
    assert.equal(ledgerEntry.metadata?.intent, 'LEAD_DISCOVERY');
    assert.equal(ledgerEntry.metadata?.count, count);

    // Verify dual-write backward compatibility in wallet.transactions array
    const lastTx = walletAfter.transactions[walletAfter.transactions.length - 1];
    assert.equal(lastTx.type, 'DEBIT');
    assert.equal(lastTx.amountUSD, expectedCostUSD);
    assert.equal(lastTx.referenceId, ledgerEntry.referenceId);
  });

  await test('3.4: Downstream scrape failure triggers automatic compensating credit (refund) with ZERO net loss', async () => {
    const count = 10;
    const costUSD = 1.50;
    const walletBefore = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    const balanceBefore = walletBefore.balanceUSD;

    // Temporarily mock LeadScraperService.executeWaterfallScrape to simulate downstream failure
    const originalExecute = LeadScraperService.executeWaterfallScrape;
    LeadScraperService.executeWaterfallScrape = async () => {
      throw new Error('Downstream Outscraper connection timeout (simulated)');
    };

    let result;
    try {
      result = await SanjayaVoiceCommander.processCommand({
        commandText: `Find ${count} leads in Chicago`,
        workspaceId: wsA._id.toString(),
        confirmed: true,
        customParams: { count, location: 'Chicago', industry: 'Logistics' },
      });
    } finally {
      // Restore original function
      LeadScraperService.executeWaterfallScrape = originalExecute;
    }

    assert.equal(result.success, false);
    assert.equal(result.error, 'SCRAPE_EXECUTION_FAILED');
    assert.equal(result.details?.refunded, true, 'Result must indicate refund was issued');
    assert.match(result.speechResponse, /automatically refunded/i);

    // Verify Wallet balance has ZERO net loss
    const walletAfter = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(walletAfter.balanceUSD, balanceBefore, 'Wallet balance must be restored to balanceBefore');

    // Verify compensating credit entry in WalletLedger
    const refundLedger = await WalletLedger.findOne({
      workspaceId: wsA._id,
      type: 'CREDIT',
      actorType: 'SYSTEM',
      actorId: 'SANJAYA_COMPENSATION',
      amountUSD: costUSD,
    }).sort({ timestamp: -1 }).lean();

    assert.ok(refundLedger, 'Compensating refund WalletLedger entry must exist');
    assert.equal(refundLedger.metadata?.reason, 'SCRAPE_EXECUTION_FAILURE');
    assert.equal(refundLedger.balanceAfterUSD, balanceBefore);
    assert.match(refundLedger.description, /Compensating Refund/i);

    // Verify dual-write backward compatibility
    const lastTx = walletAfter.transactions[walletAfter.transactions.length - 1];
    assert.equal(lastTx.type, 'CREDIT');
    assert.equal(lastTx.amountUSD, costUSD);
    assert.equal(lastTx.referenceId, refundLedger.referenceId);
  });

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

  await cleanupTestData();
  await mongoose.connection.close();

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(async (err) => {
  console.error('[UNHANDLED FATAL TEST ERROR]:', err);
  await cleanupTestData();
  await mongoose.connection.close();
  process.exit(1);
});
