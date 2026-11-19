/**
 * tests/sanjaya-persistent-memory.test.js
 * 
 * Verification Suite for Sanjaya Persistent Business Memory & Multi-Turn Intelligence:
 * 1. Data Models: SanjayaSession & SanjayaTurn schema validation and chronological storage.
 * 2. Automatic Session Lifecycle: New session created when none exists; reuses active session.
 * 3. Chronological Turn Persistence: User directive saved first, assistant response saved after execution.
 * 4. Multi-Turn History in LlmGatewayService: Gateway receives history array and maps to providers.
 * 5. Empty/Null History Resilience: Gateway executes cleanly when history is empty or omitted.
 * 6. Business Intelligence Integration: UniversalBusinessContext bounded into systemInstruction.
 * 7. Action Execution Continuity: Staged directive actionId and idempotency remain intact.
 */

import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { signToken } from '../src/config/jwt.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import { UniversalBusinessContext } from '../src/services/ai/UniversalBusinessContext.js';
import express from 'express';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = process.env.API_BASE_URL || null;
let serverInstance = null;
const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

const cleanup = {
  workspaceIds: [],
  userIds: [],
  walletIds: [],
  sessionIds: [],
};

async function createTestUser(fields) {
  const initialSecret = crypto.randomBytes(32).toString('hex');
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(initialSecret, salt);

  const doc = await User.create({
    name: 'Memory Test User',
    email: `memory.${Date.now()}.${Math.random().toString(36).substring(2, 7)}@vyuhox.test`,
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
    name: `Memory Test WS ${Date.now()}`,
    slug: `mem-ws-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    industry: 'Enterprise Cybersecurity',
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
      await GtmStrategy.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SanjayaSession.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.sessionIds.length > 0) {
      await SanjayaSession.deleteMany({ _id: { $in: cleanup.sessionIds } });
      await SanjayaTurn.deleteMany({ sessionId: { $in: cleanup.sessionIds } });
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
  console.log('🧪 RUNNING SANJAYA PERSISTENT BUSINESS MEMORY TEST SUITE');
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

  // Setup test tenant with business strategy
  const ws = await createTestWorkspace();
  const user = await createTestUser({ workspaceId: ws._id });
  const token = signToken({
    userId: user._id,
    workspaceId: ws._id,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  const wallet = await Wallet.create({ workspaceId: ws._id, balanceUSD: 100.0, transactions: [] });
  cleanup.walletIds.push(wallet._id);

  // Setup initial business strategy for rich context
  await GtmStrategy.create({
    workspaceId: ws._id,
    businessName: 'Apex Shield Cybersecurity',
    category: 'Enterprise Cloud Security',
    targetUrl: 'https://apexshield.test',
    status: 'ACTIVE',
    growthEngine: 'OUTBOUND_B2B',
    analysisResult: {
      summary: 'Autonomous cloud compliance and zero-trust security architecture.',
      coreOfferings: ['Cloud Compliance Auditing', 'Automated Zero-Trust Gateway', 'SOC2 Readiness'],
      targetAudience: {
        primaryPersona: 'Chief Information Security Officer',
        decisionMakers: ['CISO', 'VP Infrastructure', 'Head of Security'],
        painPoints: ['Cloud misconfigurations', 'Slow SOC2 audit cycles', 'Vendor risk compliance'],
      },
      positioning: {
        coreValueProp: 'Sub-48h automated SOC2 posture and continuous multi-cloud guardrails.',
        differentiators: 'Continuous compliance automation without agent latency.',
      },
    },
  });

  // Track gateway call history
  const recordedGatewayCalls = [];
  LlmGatewayService.setTestDriver((opts) => {
    recordedGatewayCalls.push({
      prompt: opts.prompt,
      systemInstruction: opts.systemInstruction,
      history: opts.history,
    });

    // Provide context-aware mock responses
    if (opts.prompt.includes('What did I just ask you')) {
      const lastTurn = (opts.history || []).slice(-2)[0];
      return {
        text: `You previously asked: "${lastTurn?.content || 'unknown'}", Commander.`,
      };
    }

    if (opts.prompt.includes('SOC2')) {
      return {
        text: 'Commander, for Apex Shield, our automated SOC2 framework accelerates compliance to sub-48 hours.',
      };
    }

    return {
      text: 'Acknowledged Commander. Telemetry calibrated and operational.',
    };
  });

  console.log('--- SECTION 1: SESSION CREATION & TURN PERSISTENCE ---');

  let activeSessionId = null;

  await test('1.1: Automatic session initialization creates SanjayaSession if none exists', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'What is our primary growth engine?' }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.sessionId, 'Response must return sessionId');
    activeSessionId = data.sessionId;
    cleanup.sessionIds.push(activeSessionId);

    const sessionDoc = await SanjayaSession.findById(activeSessionId).lean();
    assert.ok(sessionDoc, 'SanjayaSession must be persisted in MongoDB');
    assert.equal(sessionDoc.workspaceId.toString(), ws._id.toString());
    assert.equal(sessionDoc.userId.toString(), user._id.toString());
    assert.equal(sessionDoc.isActive, true);
  });

  await test('1.2: Turns are saved in chronological order with user and assistant roles', async () => {
    const turns = await SanjayaTurn.find({ sessionId: activeSessionId }).sort({ createdAt: 1 }).lean();
    assert.ok(turns.length >= 2, 'Session must have at least 2 turns (user prompt and assistant response)');

    assert.equal(turns[0].role, 'user');
    assert.equal(turns[0].content, 'What is our primary growth engine?');

    assert.equal(turns[1].role, 'assistant');
    assert.ok(turns[1].content.length > 0, 'Assistant response turn must contain non-empty content');
    assert.ok(turns[1].tokens > 0, 'Tokens count must be calculated');
  });

  await test('1.3: Subsequent command reuses existing active session and appends turns', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'How fast is our SOC2 readiness timeline?', sessionId: activeSessionId }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.sessionId, activeSessionId, 'Must reuse the same sessionId');

    const turns = await SanjayaTurn.find({ sessionId: activeSessionId }).sort({ createdAt: 1 }).lean();
    assert.equal(turns.length, 4, 'Must now have 4 turns (2 user, 2 assistant)');
    assert.equal(turns[2].role, 'user');
    assert.equal(turns[2].content, 'How fast is our SOC2 readiness timeline?');
    assert.equal(turns[3].role, 'assistant');
  });

  console.log('\n--- SECTION 2: MULTI-TURN HISTORY IN LLM GATEWAY ---');

  await test('2.1: Gateway receives history array containing previous dialogue turns in chronological order', async () => {
    recordedGatewayCalls.length = 0; // Clear recorded calls

    const data = await SanjayaVoiceCommander.processCommand({
      commandText: 'What did I just ask you in the previous question?',
      workspaceId: ws._id,
      userId: user._id,
      sessionId: activeSessionId,
      userName: user.name,
    });

    assert.equal(data.success, true);
    assert.match(data.speechResponse, /How fast is our SOC2 readiness timeline/i);

    // Verify what LlmGatewayService received
    const lastCall = recordedGatewayCalls[recordedGatewayCalls.length - 1];
    assert.ok(lastCall, 'Gateway must have recorded the execution call');
    assert.ok(Array.isArray(lastCall.history), 'Gateway must receive history array');
    assert.ok(lastCall.history.length >= 4, `History array must have at least 4 preceding turns (got ${lastCall.history.length})`);

    // Ensure roles alternate appropriately
    assert.equal(lastCall.history[0].role, 'user');
    assert.equal(lastCall.history[1].role, 'assistant');
    assert.equal(lastCall.history[2].role, 'user');
    assert.equal(lastCall.history[3].role, 'assistant');
  });

  await test('2.2: Empty or null history doesn\'t break LlmGatewayService direct calls', async () => {
    // Clear test driver to test default parameter handling directly
    LlmGatewayService.clearTestDriver();

    // Call execute with empty history
    const executeEmpty = async () => {
      try {
        await LlmGatewayService.execute({
          prompt: 'Hello AI',
          history: [],
        });
      } catch (err) {
        // In test mode without external keys, EXTERNAL_AI_DISABLED_IN_TEST_MODE is expected
        assert.match(err.message, /EXTERNAL_AI_DISABLED_IN_TEST_MODE/);
      }
    };
    await executeEmpty();

    // Call execute with null/undefined history
    const executeNull = async () => {
      try {
        await LlmGatewayService.execute({
          prompt: 'Hello AI',
          history: null,
        });
      } catch (err) {
        assert.match(err.message, /EXTERNAL_AI_DISABLED_IN_TEST_MODE/);
      }
    };
    await executeNull();

    // Re-attach mock driver
    LlmGatewayService.setTestDriver((opts) => {
      recordedGatewayCalls.push(opts);
      return { text: 'Mock response with history verification.' };
    });
  });

  console.log('\n--- SECTION 3: BUSINESS CONTEXT & BOUNDED PROMPT INTEGRATION ---');

  await test('3.1: UniversalBusinessContext compiles and bounds intelligence into systemInstruction', async () => {
    recordedGatewayCalls.length = 0;

    const data = await SanjayaVoiceCommander.processCommand({
      commandText: 'What is our corporate value proposition?',
      workspaceId: ws._id,
      userId: user._id,
      sessionId: activeSessionId,
      userName: user.name,
    });

    assert.equal(data.success, true);

    const lastCall = recordedGatewayCalls[recordedGatewayCalls.length - 1];
    assert.ok(lastCall, 'Gateway must have received execution call');
    assert.ok(lastCall.systemInstruction, 'systemInstruction must be provided to LLM');
    assert.match(lastCall.systemInstruction, /SANJAYA/i);
    assert.match(lastCall.systemInstruction, /UNIFIED BUSINESS INTELLIGENCE/i);
    assert.match(lastCall.systemInstruction, /Apex Shield/i);
    assert.ok(lastCall.systemInstruction.length <= 4000, `systemInstruction must be safely bounded (length: ${lastCall.systemInstruction.length})`);
  });

  console.log('\n--- SECTION 4: ACTION EXECUTION & IDEMPOTENCY CONTINUITY ---');

  await test('4.1: Staged directives preserve actionId and execution cards while storing turns', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ commandText: 'Find 15 cybersecurity leads in Austin', confirmed: false }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.authorizationCard?.actionId, 'Staged directive must contain actionId');
    assert.ok(data.sessionId, 'Staged directive must return active sessionId');

    const turns = await SanjayaTurn.find({ sessionId: data.sessionId }).sort({ createdAt: -1 }).limit(2).lean();
    assert.equal(turns[1].role, 'user');
    assert.equal(turns[1].content, 'Find 15 cybersecurity leads in Austin');
    assert.equal(turns[0].role, 'assistant');
    assert.match(turns[0].content, /Apex Shield|staged our/i);
  });

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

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
