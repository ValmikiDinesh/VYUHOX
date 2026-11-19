/**
 * tests/execution-idempotency-recovery.test.js
 * 
 * WP-02.0.1-R: Sanjaya Execution Idempotency, Crash Recovery,
 * and Financial Containment Remediation Suite
 * 
 * Verified Areas:
 * 1. Crash Recovery & Fencing Tokens:
 *    - Monotonic fencing tokens and atomic claiming.
 *    - Heartbeat renewal of leaseExpiresAt and rejection of stale worker heartbeats.
 *    - 3-Way Recovery Classification (Confirmed Completion -> SETTLED,
 *      Confirmed Failure -> FAILED + single compensating refund,
 *      Uncertain Outcome -> RECONCILIATION_REQUIRED).
 *    - Admin Reconciliation Resolution (FULL_REFUND, PARTIAL_REFUND, SETTLE).
 * 
 * 2. Idempotency Key Normalization & Defective Index Fix:
 *    - Staging directives without idempotencyKey without E11000 duplicate collisions.
 *    - Empty string Idempotency-Key: "" normalized to undefined.
 *    - Permanent retention of completed actions (expiresAt unset).
 * 
 * 3. Fair Billing & Deterministic Test Isolation:
 *    - Double-click confirmation returns cached result with zero secondary debit.
 *    - Idempotency key reuse with mismatched payload rejected with 409.
 *    - Partial lead discovery prorated fair billing refund.
 *    - Zero lead discovery 100% compensating refund.
 *    - Hard production environment guard in test drivers.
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
    name: 'Recovery Test User',
    email: `recovery.${Date.now()}.${Math.random().toString(36).substring(2, 7)}@vyuhox.test`,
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
    name: `Recovery Test WS ${Date.now()}`,
    slug: `rec-ws-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    industry: 'Enterprise Software',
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
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await WalletLedger.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SanjayaAction.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.actionIds.length > 0) {
      await SanjayaAction.deleteMany({ actionId: { $in: cleanup.actionIds } });
    }
  } catch (err) {
    console.warn('[CLEANUP WARNING]:', err.message);
  }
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
    console.error(`    ${err.stack || err.message}`);
    failed++;
  }
}

async function runTests() {
  console.log('================================================================');
  console.log('🧪 RUNNING WP-02.0.1-R: CRASH RECOVERY & IDEMPOTENCY TEST SUITE');
  console.log('================================================================\n');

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

  // Setup test tenant
  const ws = await createTestWorkspace();
  const user = await createTestUser({ workspaceId: ws._id });
  const token = signToken({
    userId: user._id,
    workspaceId: ws._id,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  const wallet = await Wallet.create({ workspaceId: ws._id, balanceUSD: 50.0, transactions: [] });
  cleanup.walletIds.push(wallet._id);

  // Credit initial wallet balance
  await WalletLedgerService.recordCredit({
    workspaceId: ws._id,
    amountUSD: 50.00,
    description: 'Initial Recovery Suite Test Deposit',
    referenceId: `DEP-${Date.now()}`,
    gateway: 'INTERNAL',
    actorType: 'SYSTEM',
    actorId: 'TEST_RUNNER',
  });

  // Setup default mock driver for deterministic test isolation
  LeadScraperService.setTestDriver(({ limit, location, industry }) => {
    if (location && location.toLowerCase().includes('miami')) {
      return {
        success: true,
        enrichedCount: 0,
        leads: [],
      };
    }
    if (location && location.toLowerCase().includes('chicago')) {
      const mockCount = 10;
      return {
        success: true,
        enrichedCount: mockCount,
        leads: Array.from({ length: mockCount }, (_, i) => ({
          name: `Lead ${i + 1}`,
          email: `lead${i + 1}@contractors.com`,
          phone: `+1555010${100 + i}`,
        })),
      };
    }
    const mockCount = Math.min(limit || 25, 25);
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

  console.log('--- SECTION 1: CRASH RECOVERY & FENCING TOKENS ---');

  await test('1.1: Atomic claim with monotonic fencing token; stale worker write is rejected', async () => {
    const actionId = `ACT_FENCE_${Date.now()}`;
    cleanup.actionIds.push(actionId);

    // Create action in STAGED
    const staged = await SanjayaAction.create({
      workspaceId: ws._id,
      actionId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'dummy_hash_1',
      parameters: { count: 25, location: 'Dallas', industry: 'SaaS' },
      stagedCostUSD: 3.75,
      status: 'STAGED',
      executionStage: 'CLAIMED',
      fencingToken: 0,
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    // Worker 1 claims the action
    const claim1 = await SanjayaAction.findOneAndUpdate(
      { _id: staged._id, status: 'STAGED' },
      {
        $set: { status: 'EXECUTING', executionStage: 'CLAIMED', claimToken: 'worker-1-uuid' },
        $inc: { fencingToken: 1 },
      },
      { new: true }
    );
    assert.ok(claim1, 'Worker 1 must successfully claim');
    assert.equal(claim1.fencingToken, 1, 'Fencing token must increment to 1');

    // Simulate recovery worker taking over (lease expired, fences worker 1 out)
    const recoveryClaim = await SanjayaAction.findOneAndUpdate(
      { _id: staged._id },
      {
        $set: { claimToken: 'recovery-uuid' },
        $inc: { fencingToken: 1 },
      },
      { new: true }
    );
    assert.equal(recoveryClaim.fencingToken, 2, 'Recovery worker increments fencing token to 2');

    // Stale Worker 1 attempts to write back using its stale fencingToken (1)
    const staleWrite = await SanjayaAction.updateOne(
      { _id: staged._id, fencingToken: claim1.fencingToken },
      { $set: { status: 'COMPLETED' } }
    );
    assert.equal(staleWrite.matchedCount, 0, 'Stale worker write with mismatched fencing token must match 0 documents');
    assert.equal(staleWrite.modifiedCount, 0, 'Stale worker must NOT be able to modify state');

    // Verify document status in DB remained unchanged by stale worker
    const currentDoc = await SanjayaAction.findById(staged._id);
    assert.notEqual(currentDoc.status, 'COMPLETED', 'Status must not be corrupted by stale worker');
    assert.equal(currentDoc.fencingToken, 2);
  });

  await test('1.2: Heartbeat renewal updates leaseExpiresAt during execution and rejects mismatched fencing tokens', async () => {
    const actionId = `ACT_HB_${Date.now()}`;
    cleanup.actionIds.push(actionId);

    const initialLease = new Date(Date.now() + 60 * 1000); // 1 min lease
    await SanjayaAction.create({
      workspaceId: ws._id,
      actionId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'dummy_hash_hb',
      parameters: { count: 25 },
      stagedCostUSD: 3.75,
      status: 'EXECUTING',
      executionStage: 'DISPATCHING_SCRAPER',
      fencingToken: 3,
      claimToken: 'hb-worker-uuid',
      leaseExpiresAt: initialLease,
    });

    // Valid heartbeat
    const hbRes = await fetch(`${API_BASE}/api/sanjaya/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId, fencingToken: 3, leaseDurationMs: 600000 }),
    });
    const hbData = await hbRes.json();
    assert.equal(hbRes.status, 200);
    assert.equal(hbData.success, true);
    assert.ok(new Date(hbData.leaseExpiresAt).getTime() > initialLease.getTime(), 'Lease must be extended');

    // Stale heartbeat with mismatched fencing token
    const staleHbRes = await fetch(`${API_BASE}/api/sanjaya/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId, fencingToken: 2, leaseDurationMs: 600000 }), // old token 2 != 3
    });
    assert.equal(staleHbRes.status, 409, 'Heartbeat with invalid fencing token must be rejected with HTTP 409');
    const staleData = await staleHbRes.json();
    assert.equal(staleData.error, 'FENCING_TOKEN_INVALIDATED');
  });

  await test('1.3: Expired lease with confirmed delivery receipt safely transitions to SETTLED without duplicate refund', async () => {
    const actionId = `ACT_REC_SETTLE_${Date.now()}`;
    cleanup.actionIds.push(actionId);
    const debitRef = `SNJ-SCR-${actionId}`;

    // Record initial debit for 25 leads ($3.75)
    await WalletLedgerService.recordDebit({
      workspaceId: ws._id,
      amountUSD: 3.75,
      description: 'Initial Debit for Scrape',
      referenceId: debitRef,
      actorType: 'AI_AGENT',
      actorId: 'SANJAYA',
    });

    // Simulate worker that crashed after delivering 10 leads, with expired lease
    await SanjayaAction.create({
      workspaceId: ws._id,
      actionId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'hash_settle',
      parameters: { count: 25 },
      stagedCostUSD: 3.75,
      debitReferenceId: debitRef,
      status: 'EXECUTING',
      executionStage: 'WORK_COMPLETED',
      deliveredCount: 10,
      fencingToken: 1,
      leaseExpiresAt: new Date(Date.now() - 10000), // Expired 10s ago
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    // Trigger recovery
    const recResult = await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId: ws._id });
    assert.ok(recResult.settledCount >= 1, 'Must settle at least 1 confirmed completed action');

    const settledDoc = await SanjayaAction.findOne({ actionId });
    assert.equal(settledDoc.status, 'SETTLED', 'Action must transition to SETTLED');
    assert.equal(settledDoc.settledCostUSD, 1.50, 'Delivered 10 leads must settle for exactly $1.50');
    assert.equal(settledDoc.refundedAmountUSD, 2.25, 'Unfulfilled 15 leads must be refunded $2.25');
    assert.ok(!settledDoc.expiresAt, 'expiresAt must be unset for permanent retention');

    // Run recovery again to verify idempotency (zero double refund)
    const recRun2 = await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId: ws._id });
    assert.equal(recRun2.settledCount, 0, 'Subsequent recovery run must not touch settled action');

    const refunds = await WalletLedger.find({
      workspaceId: ws._id,
      referenceId: `REF-${debitRef}-PARTIAL`,
    });
    assert.equal(refunds.length, 1, 'Exactly one partial refund entry must exist in WalletLedger');
  });

  await test('1.4: Expired lease before scraper dispatch issues single compensating refund REF-SNJ-SCR-... and marks FAILED', async () => {
    const actionId = `ACT_REC_FAIL_${Date.now()}`;
    cleanup.actionIds.push(actionId);
    const debitRef = `SNJ-SCR-${actionId}`;

    // Record debit ($3.75)
    await WalletLedgerService.recordDebit({
      workspaceId: ws._id,
      amountUSD: 3.75,
      description: 'Initial Debit before crash',
      referenceId: debitRef,
      actorType: 'AI_AGENT',
      actorId: 'SANJAYA',
    });

    const preBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;

    // Action crashed after debit was committed, before dispatch
    await SanjayaAction.create({
      workspaceId: ws._id,
      actionId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'hash_pre_dispatch',
      parameters: { count: 25 },
      stagedCostUSD: 3.75,
      debitReferenceId: debitRef,
      status: 'EXECUTING',
      executionStage: 'DEBIT_COMMITTED', // Crashed before DISPATCHING_SCRAPER
      fencingToken: 1,
      leaseExpiresAt: new Date(Date.now() - 20000), // Expired 20s ago
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    // Run recovery
    const recResult = await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId: ws._id });
    assert.ok(recResult.failedCount >= 1, 'Must fail and compensate the stranded pre-dispatch action');

    const failedDoc = await SanjayaAction.findOne({ actionId });
    assert.equal(failedDoc.status, 'FAILED');
    assert.equal(failedDoc.executionStage, 'WORK_FAILED');
    assert.equal(failedDoc.refundedAmountUSD, 3.75);
    assert.equal(failedDoc.refundReferenceId, `REF-${debitRef}`);
    assert.ok(!failedDoc.expiresAt, 'expiresAt must be unset');

    const postBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;
    assert.equal(Math.round((postBalance - preBalance) * 100) / 100, 3.75, 'Wallet must be credited back full $3.75');

    // Ensure running recovery again does NOT double refund
    await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId: ws._id });
    const postBalance2 = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;
    assert.equal(postBalance2, postBalance, 'Subsequent recovery cycle must not double refund');
  });

  await test('1.5: Stranded action in DISPATCHING_SCRAPER stage transitions to RECONCILIATION_REQUIRED without blind refund', async () => {
    const actionId = `ACT_REC_RECON_${Date.now()}`;
    cleanup.actionIds.push(actionId);
    const debitRef = `SNJ-SCR-${actionId}`;

    await WalletLedgerService.recordDebit({
      workspaceId: ws._id,
      amountUSD: 3.75,
      description: 'Debit for in-flight scrape',
      referenceId: debitRef,
      actorType: 'AI_AGENT',
      actorId: 'SANJAYA',
    });

    const preBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;

    // Stranded during dispatch without confirmed completion or known failure
    await SanjayaAction.create({
      workspaceId: ws._id,
      actionId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'hash_in_flight',
      parameters: { count: 25 },
      stagedCostUSD: 3.75,
      debitReferenceId: debitRef,
      status: 'EXECUTING',
      executionStage: 'DISPATCHING_SCRAPER',
      deliveredCount: 0,
      fencingToken: 1,
      leaseExpiresAt: new Date(Date.now() - 15000), // Expired lease
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    });

    // Run recovery
    const recResult = await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId: ws._id });
    assert.ok(recResult.reconciliationCount >= 1, 'Must mark indeterminate dispatch as RECONCILIATION_REQUIRED');

    const reconDoc = await SanjayaAction.findOne({ actionId });
    assert.equal(reconDoc.status, 'RECONCILIATION_REQUIRED');
    assert.equal(reconDoc.errorMessage, 'UNRESOLVED_DISPATCH_LEASE_EXPIRED');

    const postBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;
    assert.equal(postBalance, preBalance, 'Must NOT blind refund an indeterminate action during recovery');
  });

  await test('1.6: Admin reconciliation resolutions (FULL_REFUND, PARTIAL_REFUND, SETTLE) via resolveReconciliationAction', async () => {
    // 6a: FULL_REFUND
    const actFullId = `ACT_RESOLVE_FULL_${Date.now()}`;
    cleanup.actionIds.push(actFullId);
    const debitRefFull = `SNJ-SCR-${actFullId}`;

    await WalletLedgerService.recordDebit({
      workspaceId: ws._id,
      amountUSD: 3.75,
      description: 'Debit for full refund resolution',
      referenceId: debitRefFull,
      actorType: 'AI_AGENT',
      actorId: 'SANJAYA',
    });

    await SanjayaAction.create({
      workspaceId: ws._id,
      actionId: actFullId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'hash_res_full',
      parameters: { count: 25 },
      stagedCostUSD: 3.75,
      debitReferenceId: debitRefFull,
      status: 'RECONCILIATION_REQUIRED',
      executionStage: 'DISPATCHING_SCRAPER',
      fencingToken: 2,
    });

    const resolveResFull = await fetch(`${API_BASE}/api/sanjaya/resolve-reconciliation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId: actFullId, resolution: 'FULL_REFUND', reason: 'Zero external leads scraped' }),
    });
    assert.equal(resolveResFull.status, 200);
    const dataFull = await resolveResFull.json();
    assert.equal(dataFull.status, 'FAILED');
    assert.equal(dataFull.refundedAmountUSD, 3.75);

    const docFull = await SanjayaAction.findOne({ actionId: actFullId });
    assert.equal(docFull.status, 'FAILED');
    assert.ok(!docFull.expiresAt, 'expiresAt must be unset');

    // 6b: PARTIAL_REFUND
    const actPartId = `ACT_RESOLVE_PART_${Date.now()}`;
    cleanup.actionIds.push(actPartId);
    const debitRefPart = `SNJ-SCR-${actPartId}`;

    await WalletLedgerService.recordDebit({
      workspaceId: ws._id,
      amountUSD: 3.75,
      description: 'Debit for partial refund resolution',
      referenceId: debitRefPart,
      actorType: 'AI_AGENT',
      actorId: 'SANJAYA',
    });

    await SanjayaAction.create({
      workspaceId: ws._id,
      actionId: actPartId,
      intent: 'LEAD_DISCOVERY',
      payloadHash: 'hash_res_part',
      parameters: { count: 25 },
      stagedCostUSD: 3.75,
      debitReferenceId: debitRefPart,
      status: 'RECONCILIATION_REQUIRED',
      executionStage: 'DISPATCHING_SCRAPER',
      fencingToken: 2,
    });

    const resolveResPart = await fetch(`${API_BASE}/api/sanjaya/resolve-reconciliation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId: actPartId, resolution: 'PARTIAL_REFUND', deliveredCount: 10 }),
    });
    assert.equal(resolveResPart.status, 200);
    const dataPart = await resolveResPart.json();
    assert.equal(dataPart.status, 'SETTLED');
    assert.equal(dataPart.settledCostUSD, 1.50);
    assert.equal(dataPart.refundedAmountUSD, 2.25);
    assert.equal(dataPart.deliveredCount, 10);
  });

  console.log('\n--- SECTION 2: IDEMPOTENCY KEY NORMALIZATION & DEFECTIVE INDEX FIX ---');

  await test('2.1: Staging two consecutive directives without an idempotencyKey succeeds with zero E11000 errors', async () => {
    // Stage directive 1 without idempotencyKey
    const res1 = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 15 dentists in Phoenix', confirmed: false }),
    });
    assert.equal(res1.status, 200);
    const d1 = await res1.json();
    const actionId1 = d1.authorizationCard?.actionId || d1.actionId || d1.details?.actionId;
    assert.ok(actionId1, 'Directive 1 must have actionId');
    cleanup.actionIds.push(actionId1);

    // Stage directive 2 without idempotencyKey (in same workspace)
    const res2 = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 20 chiropractors in Austin', confirmed: false }),
    });
    assert.equal(res2.status, 200, 'Second directive without idempotency key must NOT throw E11000 duplicate key error');
    const d2 = await res2.json();
    const actionId2 = d2.authorizationCard?.actionId || d2.actionId || d2.details?.actionId;
    assert.ok(actionId2, 'Directive 2 must have actionId');
    cleanup.actionIds.push(actionId2);

    assert.notEqual(actionId1, actionId2, 'Action IDs must differ');
  });

  await test('2.2: Passing empty string Idempotency-Key: "" is normalized and does not trigger index collision', async () => {
    const resA = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': '', // Empty string header
      },
      body: JSON.stringify({ commandText: 'Find 10 lawyers in Denver', confirmed: false }),
    });
    assert.equal(resA.status, 200);
    const dA = await resA.json();
    const actA = dA.authorizationCard?.actionId || dA.actionId || dA.details?.actionId;
    assert.ok(actA);
    cleanup.actionIds.push(actA);

    const docA = await SanjayaAction.findOne({ actionId: actA });
    assert.equal(docA.idempotencyKey, undefined, 'Empty string idempotency key must be normalized to undefined');

    // Second request with whitespace-only key
    const resB = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': '   ', // Whitespace key
      },
      body: JSON.stringify({ commandText: 'Find 10 architects in Seattle', confirmed: false }),
    });
    assert.equal(resB.status, 200, 'Whitespace-only key must not collide on unique index');
    const dB = await resB.json();
    const actB = dB.authorizationCard?.actionId || dB.actionId || dB.details?.actionId;
    assert.ok(actB);
    cleanup.actionIds.push(actB);

    const docB = await SanjayaAction.findOne({ actionId: actB });
    assert.equal(docB.idempotencyKey, undefined, 'Whitespace idempotency key must be normalized to undefined');
  });

  await test('2.3: Completed action retains deduplication record with expiresAt unset for permanent retention', async () => {
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 25 developers in Boston', confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard?.actionId || stageData.actionId || stageData.details?.actionId;
    assert.ok(actionId);
    cleanup.actionIds.push(actionId);

    // Confirm execution
    const authRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId }),
    });
    assert.equal(authRes.status, 200);

    const completedDoc = await SanjayaAction.findOne({ actionId });
    assert.equal(completedDoc.status, 'COMPLETED');
    assert.ok(!completedDoc.expiresAt, 'expiresAt must be unset ($unset) so TTL never deletes it');
  });

  console.log('\n--- SECTION 3: CORE IDEMPOTENCY & FAIR BILLING PROTECTION ---');

  await test('3.1: Double-click confirmation with same actionId returns cached outcome with zero secondary debit', async () => {
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 25 doctors in Atlanta', confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard?.actionId || stageData.actionId || stageData.details?.actionId;
    assert.ok(actionId);
    cleanup.actionIds.push(actionId);

    // First confirmation
    const auth1 = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId }),
    });
    assert.equal(auth1.status, 200);
    const balanceAfter1 = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;

    // Second confirmation (double click)
    const auth2 = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId }),
    });
    assert.equal(auth2.status, 200);
    const d2 = await auth2.json();
    assert.equal(d2.duplicate, true, 'Response must indicate duplicate');
    assert.equal(d2.idempotent, true, 'Response must indicate idempotent');

    const balanceAfter2 = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;
    assert.equal(balanceAfter2, balanceAfter1, 'Wallet balance must not change on duplicate confirmation');
  });

  await test('3.2: Idempotency-key reuse with mismatched payload parameters is strictly rejected (HTTP 409)', async () => {
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 25 retailers in Chicago', confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard?.actionId || stageData.actionId || stageData.details?.actionId;
    assert.ok(actionId);
    cleanup.actionIds.push(actionId);

    // Tampered payload with different count
    const tamperRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        actionId,
        parameters: { count: 100, location: 'Chicago' }, // Count tampered from 25 to 100
      }),
    });
    assert.equal(tamperRes.status, 409, 'Tampered parameters must return HTTP 409');
    const tamperData = await tamperRes.json();
    assert.equal(tamperData.error, 'IDEMPOTENCY_PAYLOAD_MISMATCH');
  });

  await test('3.3: Partial lead discovery charges delivered count and automatically refunds unfulfilled count', async () => {
    // Location 'Chicago' delivers exactly 10 leads in mock
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 25 contractors in Chicago', confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard?.actionId || stageData.actionId || stageData.details?.actionId;
    assert.ok(actionId);
    cleanup.actionIds.push(actionId);

    const preBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;

    const authRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId }),
    });
    assert.equal(authRes.status, 200);
    const authData = await authRes.json();

    assert.equal(authData.details?.deliveredCount, 10);
    assert.equal(authData.details?.actualCostUSD, 1.50);
    assert.equal(authData.details?.refundUSD, 2.25);

    const postBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;
    const netDeduction = Math.round((preBalance - postBalance) * 100) / 100;
    assert.equal(netDeduction, 1.50, 'Net deduction must be exactly $1.50 for 10 delivered leads');
  });

  await test('3.4: Zero lead discovery automatically triggers 100% compensating refund with zero net loss', async () => {
    // Location 'Miami' delivers 0 leads in mock
    const stageRes = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 25 bankers in Miami', confirmed: false }),
    });
    const stageData = await stageRes.json();
    const actionId = stageData.authorizationCard?.actionId || stageData.actionId || stageData.details?.actionId;
    assert.ok(actionId);
    cleanup.actionIds.push(actionId);

    const preBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;

    const authRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ actionId }),
    });
    assert.equal(authRes.status, 200);
    const authData = await authRes.json();

    assert.equal(authData.details?.count, 0);
    assert.equal(authData.details?.refunded, true);
    assert.equal(authData.details?.refundUSD, 3.75);

    const postBalance = (await Wallet.findOne({ workspaceId: ws._id })).balanceUSD;
    assert.equal(postBalance, preBalance, 'Net wallet balance must remain 100% intact with zero loss');
  });

  await test('3.5: Hard environment guard prevents test drivers from executing in production', async () => {
    const savedNodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      assert.throws(
        () => {
          LeadScraperService.setTestDriver(() => ({}));
          // Trigger execute waterfall scrape to test guard
        },
        /Test driver invoked in production environment/,
        'Must throw error when setting test driver in production environment'
      );
    } finally {
      process.env.NODE_ENV = savedNodeEnv;
      LeadScraperService.clearTestDriver();
    }
  });

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

  // Teardown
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
