/**
 * tests/sanjaya-governance-and-history.test.js
 * 
 * Verification Test Suite for Milestone WP-03.2:
 * 1. Persistent Conversation & Execution Receipt Rehydration (GET /api/sanjaya/history & POST /api/sanjaya/session/new)
 * 2. 5-Level Autonomy Governance Framework (AutonomyGovernanceService.js)
 * 3. Emergency Kill Switch (emergencyStop: true) Blocking Mutating Tools and /authorize-action
 * 4. Autonomy Level 1 (Observe & Advise) Strict Read-Only Mutation Block
 * 5. Spending Cap Enforcement (maxSingleActionUSD & maxDailySpendUSD)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { WalletLedger } from '../src/models/WalletLedger.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { SanjayaAction } from '../src/models/SanjayaAction.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AgentActivityLog } from '../src/models/AgentActivityLog.js';
import { signToken } from '../src/config/jwt.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { AutonomyGovernanceService } from '../src/services/governance/AutonomyGovernanceService.js';
import express from 'express';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = null;
let serverInstance = null;
const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
process.env.TEST_MONGODB_URI = TEST_MONGODB_URI;

describe('WP-03.2: Sanjaya History Rehydration & 5-Level Autonomy Governance', () => {
  let testWorkspace = null;
  let testUser = null;
  let userToken = null;
  let authHeaders = null;
  const cleanup = {
    workspaceIds: [],
    userIds: [],
    sessionIds: [],
    postIds: [],
    actionIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const app = express();
    app.use(express.json());
    app.use('/api/sanjaya', sanjayaRoutes);

    serverInstance = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;

    const nonce = Date.now();
    testWorkspace = await Workspace.create({
      name: 'Governance Test Labs',
      domain: 'govtest.io',
      slug: `gov-test-${nonce}`,
      industry: 'Enterprise B2B SaaS',
      businessCategory: 'Enterprise B2B SaaS',
      businessUrl: 'https://govtest.io',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
      autonomyLevel: 2,
      governance: {
        emergencyStop: false,
        maxSingleActionUSD: 25,
        maxDailySpendUSD: 100,
      },
    });
    cleanup.workspaceIds.push(testWorkspace._id);

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('SecureGovPassword123!', salt);

    testUser = await User.create({
      name: 'Governance Commander',
      email: `gov_cmd_${nonce}@test.com`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: testWorkspace._id,
      workspaces: [testWorkspace._id],
    });
    cleanup.userIds.push(testUser._id);

    testWorkspace.ownerId = testUser._id;
    await testWorkspace.save();

    await Wallet.create({
      workspaceId: testWorkspace._id,
      balanceUSD: 500.0,
      lifetimeCreditedUSD: 500.0,
    });

    userToken = signToken({
      userId: testUser._id.toString(),
      email: testUser.email,
      role: testUser.role,
      workspaceId: testWorkspace._id.toString(),
    });

    authHeaders = {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json',
      'x-workspace-id': testWorkspace._id.toString(),
    };
  });

  after(async () => {
    try {
      if (cleanup.workspaceIds.length) {
        await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
        await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
        await WalletLedger.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
        await AgentActivityLog.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      }
      if (cleanup.userIds.length) {
        await User.deleteMany({ _id: { $in: cleanup.userIds } });
      }
      if (cleanup.sessionIds.length) {
        await SanjayaSession.deleteMany({ _id: { $in: cleanup.sessionIds } });
        await SanjayaTurn.deleteMany({ sessionId: { $in: cleanup.sessionIds } });
      }
      if (cleanup.postIds.length) {
        await SocialPost.deleteMany({ _id: { $in: cleanup.postIds } });
      }
      if (cleanup.actionIds.length) {
        await SanjayaAction.deleteMany({ actionId: { $in: cleanup.actionIds } });
      }
    } catch (err) {
      console.warn('[Cleanup Warning]:', err.message);
    } finally {
      if (serverInstance) {
        await new Promise((resolve) => serverInstance.close(resolve));
      }
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  it('1. GET /api/sanjaya/history rehydrates saved turns, receipts, pills, and staged cards', async () => {
    try {
      // Create a mock conversation session with turns
      const session = await SanjayaSession.create({
        workspaceId: testWorkspace._id,
        userId: testUser._id,
        sessionTitle: 'Test Strategy Session',
        isActive: true,
      });
      cleanup.sessionIds.push(session._id);

      // Staged action for financial card verification
      const stagedActionId = `ACT_STAGE_${Date.now()}`;
      cleanup.actionIds.push(stagedActionId);
      const actionPayload = { count: 25, location: 'San Francisco', costUSD: 3.75 };
      const payloadHash = crypto.createHash('sha256').update(JSON.stringify(actionPayload)).digest('hex');
      await SanjayaAction.create({
        workspaceId: testWorkspace._id,
        actionId: stagedActionId,
        actionType: 'SCRAPE_BATCH',
        intent: 'LEAD_DISCOVERY',
        status: 'STAGED',
        executionStage: 'STAGED',
        payloadHash,
        parameters: actionPayload,
      });

      // Add user turn
      await SanjayaTurn.create({
        sessionId: session._id,
        role: 'user',
        content: 'Create a social post announcing our AI pipeline launch',
        tokens: 12,
      });

      // Add assistant turn with rich metadata receipt
      await SanjayaTurn.create({
        sessionId: session._id,
        role: 'assistant',
        content: 'I have created an organic LinkedIn post for your launch, Commander.',
        tokens: 18,
        metadata: {
          title: 'Social Post Created',
          action: 'CREATE_SOCIAL_POST',
          targetTab: 'social',
          executedTask: {
            taskType: 'CREATE_SOCIAL_POST',
            status: 'COMPLETED',
            agentName: 'Ethan Vance • AI CMO',
            title: 'High-Converting LinkedIn Launch Post',
            summary: 'Crafted multi-paragraph launch post targeting B2B SaaS buyers.',
          },
          recommendedActions: [
            { label: '🚀 Launch Meta Ad', command: 'Create an ad campaign on Meta' },
            { label: '🎙️ Maya Script', command: 'Prepare a voice script for Maya' },
          ],
          actionId: stagedActionId,
          requiresAuthorization: true,
          authorizationCard: {
            actionId: stagedActionId,
            actionType: 'SCRAPE_BATCH',
            parameters: { count: 25, costUSD: 3.75 },
          },
        },
      });

      // Call GET /api/sanjaya/history
      const res = await fetch(`${API_BASE}/api/sanjaya/history?workspaceId=${testWorkspace._id}`, {
        headers: authHeaders,
      });
      assert.equal(res.status, 200, 'History endpoint must return HTTP 200');

      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.sessionId, session._id.toString());
      assert.ok(Array.isArray(data.turns), 'Must return turns array');
      assert.equal(data.turns.length, 2, 'Must return both user and assistant turns');

      // Verify assistant turn rehydration
      const assistantTurn = data.turns.find((t) => t.role === 'assistant');
      assert.ok(assistantTurn, 'Must find rehydrated assistant turn');
      assert.ok(assistantTurn.metadata.executedTask, 'Receipt must be preserved');
      assert.equal(assistantTurn.metadata.executedTask.agentName, 'Ethan Vance • AI CMO');
      assert.equal(assistantTurn.metadata.recommendedActions.length, 2);
      assert.equal(assistantTurn.metadata.authorizationCard.actionId, stagedActionId);

      // Verify governance payload attached
      assert.ok(data.governance, 'Must attach governance metrics');
      assert.equal(data.governance.autonomyLevel, 2);
    } catch (err) {
      console.error('TEST 1 FATAL ERROR:', err);
      throw err;
    }
  });

  it('2. POST /api/sanjaya/session/new archives current thread and creates fresh session', async () => {
    const res = await fetch(`${API_BASE}/api/sanjaya/session/new`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ workspaceId: testWorkspace._id.toString() }),
    });

    assert.equal(res.status, 201, 'New session endpoint must return HTTP 201');
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.sessionId, 'Must return fresh sessionId');
    cleanup.sessionIds.push(data.sessionId);

    // Verify previous sessions are archived (isActive = false)
    const activeSessions = await SanjayaSession.find({
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      isActive: true,
    });
    assert.equal(activeSessions.length, 1, 'Only one active session must exist');
    assert.equal(activeSessions[0]._id.toString(), data.sessionId);
  });

  it('3. Emergency Kill Switch halts mutating tools and blocks /api/sanjaya/authorize-action', async () => {
    // 1. Activate Emergency Stop
    await AutonomyGovernanceService.updateGovernanceSettings({
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      emergencyStop: true,
    });

    // 2. Direct mutating directive to processCommand must be halted
    const cmdResult = await SanjayaVoiceCommander.processCommand({
      commandText: 'Create a social post on LinkedIn',
      workspaceId: testWorkspace._id,
      userId: testUser._id,
    });

    assert.equal(cmdResult.success, false);
    assert.equal(cmdResult.error, 'EMERGENCY_STOP_ACTIVE');
    assert.match(cmdResult.speechResponse, /Emergency Stop/i);

    // 3. /api/sanjaya/authorize-action must reject with HTTP 403
    const authRes = await fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        actionId: 'ACT_TEST_FORBIDDEN',
        commandText: 'Execute confirmed batch',
      }),
    });

    assert.equal(authRes.status, 403, 'Authorize action must return 403 when emergency stop is active');
    const authData = await authRes.json();
    assert.equal(authData.success, false);
    assert.equal(authData.error, 'EMERGENCY_STOP_ACTIVE');

    // 4. Resume agents via voice command
    const resumeResult = await SanjayaVoiceCommander.processCommand({
      commandText: 'Resume all AI agents',
      workspaceId: testWorkspace._id,
      userId: testUser._id,
    });

    assert.equal(resumeResult.success, true);
    assert.match(resumeResult.speechResponse, /Emergency Stop cleared/i);

    // Verify workspace emergencyStop is false
    const refreshedWs = await Workspace.findById(testWorkspace._id);
    assert.equal(refreshedWs.governance.emergencyStop, false);
  });

  it('4. Autonomy Level 1 (Observe & Advise) blocks mutating DB tools while allowing read-only queries', async () => {
    // Set to Level 1 (Strict Read-Only)
    await AutonomyGovernanceService.updateGovernanceSettings({
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      autonomyLevel: 1,
      emergencyStop: false,
    });

    // Count existing posts
    const initialPostCount = await SocialPost.countDocuments({ workspaceId: testWorkspace._id });

    // Mutating tool must be blocked
    const mutateResult = await SanjayaVoiceCommander.processCommand({
      commandText: 'Create a social post on Twitter about our release',
      workspaceId: testWorkspace._id,
      userId: testUser._id,
    });

    assert.equal(mutateResult.success, false);
    assert.equal(mutateResult.error, 'AUTONOMY_LEVEL_1_RESTRICTION');
    assert.match(mutateResult.speechResponse, /Autonomy Level 1/i);

    // Verify 0 database mutations occurred
    const finalPostCount = await SocialPost.countDocuments({ workspaceId: testWorkspace._id });
    assert.equal(finalPostCount, initialPostCount, 'No posts must be written to DB under Level 1');

    // Purely read-only directive must succeed cleanly
    const readOnlyResult = await SanjayaVoiceCommander.processCommand({
      commandText: 'Give me suggestion which is best either scrape leads or paid ads',
      workspaceId: testWorkspace._id,
      userId: testUser._id,
    });

    assert.equal(readOnlyResult.success, true);
    assert.equal(readOnlyResult.intent, 'STRATEGIC_ADVISORY_AND_COMPARISON');
    assert.ok(readOnlyResult.speechResponse.length > 50);

    // Restore to Level 2
    await AutonomyGovernanceService.updateGovernanceSettings({
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      autonomyLevel: 2,
    });
  });

  it('5. Spending cap enforcement blocks directives exceeding single-action or daily spend limits', async () => {
    // Set Level 5 but with strict single action cap of $10 USD
    await AutonomyGovernanceService.updateGovernanceSettings({
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      autonomyLevel: 5,
      maxSingleActionUSD: 10,
      maxDailySpendUSD: 100,
    });

    // 100 leads at $0.15 = $15.00 USD > $10.00 single cap
    const expensiveResult = await SanjayaVoiceCommander.processCommand({
      commandText: 'Find 100 verified leads in New York',
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      customParams: { count: 100 },
    });

    assert.equal(expensiveResult.success, false);
    assert.equal(expensiveResult.error, 'EXCEEDS_SINGLE_ACTION_LIMIT');
    assert.match(expensiveResult.speechResponse, /exceeds your single-action spending cap/i);

    // Now test daily spend cap: raise single action cap to $50, but simulate $95 already spent today
    await AutonomyGovernanceService.updateGovernanceSettings({
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      maxSingleActionUSD: 50,
      maxDailySpendUSD: 100,
    });

    // Inject DEBIT transaction into WalletLedger
    await WalletLedger.create({
      workspaceId: testWorkspace._id,
      walletId: new mongoose.Types.ObjectId(),
      type: 'DEBIT',
      category: 'USAGE',
      amountUSD: 95.0,
      balanceBeforeUSD: 500.0,
      balanceAfterUSD: 405.0,
      description: 'Daily usage simulation',
      referenceId: `REF_SIM_${Date.now()}_${Math.random()}`,
    });

    // Attempt action costing $15 ($95 + $15 = $110 > $100 daily cap)
    const dailyCapResult = await SanjayaVoiceCommander.processCommand({
      commandText: 'Find 100 verified leads in Chicago',
      workspaceId: testWorkspace._id,
      userId: testUser._id,
      customParams: { count: 100 },
    });

    assert.equal(dailyCapResult.success, false);
    assert.equal(dailyCapResult.error, 'EXCEEDS_DAILY_SPEND_LIMIT');
    assert.match(dailyCapResult.speechResponse, /exceed your daily spending cap/i);
  });
});
