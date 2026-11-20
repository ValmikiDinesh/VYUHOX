/**
 * tests/sanjaya-jarvis-agent.test.js
 * 
 * Comprehensive Test Suite for Sanjaya Jarvis-Style AI Co-Founder & Multi-Agent Task Executor:
 * 1. Platform Mastery & Onboarding Guidance (EXPLAIN_PLATFORM_OR_ONBOARDING)
 * 2. Autonomous Onboarding & Strategy Calibration (COMPLETE_ONBOARDING)
 * 3. Ethan • AI CMO Social Content Creation (CREATE_SOCIAL_POST)
 * 4. Ethan & Marcus • Paid Ads Synthesis with Budget Governance (CREATE_AD_CAMPAIGN)
 * 5. Sarah • AI SDR Lead Pipeline Audit & ICP Qualification (AUDIT_AND_QUALIFY_LEADS)
 * 6. Alexander Vance • AI CEO Multi-Agent Growth Playbook (EXECUTE_GROWTH_PLAN)
 * 7. Marcus • AI CFO Governance & Autonomy Control (GOVERNANCE_CONTROL)
 * 8. Staged Financial Directive Authorization Continuity (LEAD_DISCOVERY)
 * 9. Proactive Briefing & Dynamic Suggestions Provider (getSuggestionsAndBriefing)
 */

import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { Lead } from '../src/models/Lead.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AgentActivityLog } from '../src/models/AgentActivityLog.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { SanjayaAction } from '../src/models/SanjayaAction.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

const cleanup = {
  workspaceIds: [],
  userIds: [],
  postIds: [],
  adIds: [],
  leadIds: [],
  sessionIds: [],
};

async function createTestWorkspace(fields = {}) {
  const doc = await Workspace.create({
    name: `Jarvis Test WS ${Date.now()}`,
    slug: `jarvis-ws-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    industry: 'Healthcare Technology',
    baseCountry: 'IN',
    targetCountries: ['IN'],
    subscriptionStatus: 'ACTIVE',
    onboardingCompleted: false,
    ...fields,
  });
  cleanup.workspaceIds.push(doc._id);
  return doc;
}

async function createTestUser(workspaceId, fields = {}) {
  const initialSecret = crypto.randomBytes(32).toString('hex');
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(initialSecret, salt);

  const doc = await User.create({
    name: 'Jarvis Test Commander',
    email: `jarvis.${Date.now()}.${Math.random().toString(36).substring(2, 7)}@vyuhox.test`,
    role: 'workspace_owner',
    workspaceId,
    passwordHash,
    isActive: true,
    tokenVersion: 0,
    ...fields,
  });
  cleanup.userIds.push(doc._id);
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
      await BusinessBrain.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await AgentActivityLog.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.postIds.length > 0) {
      await SocialPost.deleteMany({ _id: { $in: cleanup.postIds } });
    }
    if (cleanup.adIds.length > 0) {
      await AdCampaign.deleteMany({ _id: { $in: cleanup.adIds } });
    }
    if (cleanup.leadIds.length > 0) {
      await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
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

async function runJarvisTests() {
  console.log('================================================================');
  console.log('⚡ RUNNING SANJAYA JARVIS MULTI-AGENT TASK EXECUTOR TEST SUITE');
  console.log('================================================================\n');

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(TEST_MONGODB_URI);
  }

  // Register deterministic mock driver for LLM calls
  LlmGatewayService.setTestDriver((opts) => {
    if (opts.jsonResponse) {
      return { text: JSON.stringify(SanjayaVoiceCommander.fallbackRegexParser(opts.prompt)) };
    }
    return { text: 'Jarvis strategic telemetry calibrated and online.' };
  });

  const ws = await createTestWorkspace();
  const user = await createTestUser(ws._id);
  await Wallet.create({ workspaceId: ws._id, balanceUSD: 100.0, isAutoDebitEnabled: false });

  console.log('--- SECTION 1: PLATFORM BRIEFING & ONBOARDING DETECTION ---');

  await test('1.1: Sanjaya explains VYUHOX and detects uncompleted onboarding state', async () => {
    LlmGatewayService.testDriver = async () => ({
      spokenText: 'VYUHOX is your autonomous multi-agent revenue acceleration platform designed to scale growth.',
      detailedMessage: 'Welcome to VYUHOX! VYUHOX is your autonomous AI go-to-market workforce.',
      recommendedActions: [],
    });
    try {
      const res = await SanjayaVoiceCommander.processCommand({
        commandText: 'What is VYUHOX and how does this work?',
        workspaceId: ws._id,
        userId: user._id,
        userName: user.name,
      });

      assert.equal(res.success, true);
      assert.equal(res.intent, 'EXPLAIN_PLATFORM_OR_ONBOARDING');
      assert.ok(res.speechResponse.includes('VYUHOX'));
      if (res.executedTask) {
        assert.equal(res.executedTask.taskType, 'EXPLAIN_PLATFORM_OR_ONBOARDING');
        assert.equal(res.executedTask.agentName, 'Sanjaya');
      }
    } finally {
      LlmGatewayService.testDriver = null;
    }
  });

  console.log('\n--- SECTION 2: AUTONOMOUS ONBOARDING & STRATEGY CALIBRATION ---');

  await test('2.1: Sanjaya completes onboarding, updating Workspace, GtmStrategy & BusinessBrain', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Configure business profile for MedTech Pro with URL https://medtechpro.health',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'COMPLETE_ONBOARDING');
    assert.equal(res.refreshWorkspace, true);
    assert.ok(res.executedTask, 'Must return executedTask');
    assert.equal(res.executedTask.taskType, 'COMPLETE_ONBOARDING');
    assert.equal(res.executedTask.agentName, 'Chloe Vance');
    assert.equal(res.executedTask.metrics.onboardingCompleted, true);

    // Verify database state
    const updatedWs = await Workspace.findById(ws._id);
    assert.equal(updatedWs.onboardingCompleted, true);
    assert.equal(updatedWs.name, 'MedTech Pro');
    assert.equal(updatedWs.domain, 'medtechpro.health');

    const gtm = await GtmStrategy.findOne({ workspaceId: ws._id });
    assert.ok(gtm, 'GtmStrategy must be created');
    assert.equal(gtm.businessName, 'MedTech Pro');
    assert.equal(gtm.status, 'ACTIVE');

    const brain = await BusinessBrain.findOne({ workspaceId: ws._id });
    assert.ok(brain, 'BusinessBrain must be created');
    assert.equal(brain.brainTrainingStatus, 'TRAINED');

    const activity = await AgentActivityLog.findOne({ workspaceId: ws._id, agentRole: 'CUSTOMER_SUCCESS' });
    assert.ok(activity, 'Chloe Vance CS activity log must be recorded');
  });

  console.log('\n--- SECTION 3: ETHAN (AI CMO) SOCIAL POST CREATION ---');

  await test('3.1: Sanjaya directs Ethan to draft a real SocialPost in MongoDB', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Ethan draft a LinkedIn post about AI transforming healthcare clinics',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'CREATE_SOCIAL_POST');
    assert.ok(res.executedTask, 'Must return executedTask');
    assert.equal(res.executedTask.taskType, 'CREATE_SOCIAL_POST');
    assert.equal(res.executedTask.agentName, 'Ethan');
    assert.equal(res.executedTask.agentRole, 'AI Chief Marketing Officer');
    assert.equal(res.executedTask.metrics.platform, 'LINKEDIN');
    assert.equal(res.executedTask.metrics.postStatus, 'DRAFT');

    // Verify MongoDB SocialPost document exists
    const post = await SocialPost.findById(res.executedTask.artifactId);
    assert.ok(post, 'SocialPost must be saved in MongoDB');
    cleanup.postIds.push(post._id);
    assert.equal(post.platform, 'LINKEDIN');
    assert.equal(post.status, 'DRAFT');
    assert.ok(post.caption.length > 20);

    const cmoLog = await AgentActivityLog.findOne({ workspaceId: ws._id, agentRole: 'CMO', actionTitle: /Social/ });
    assert.ok(cmoLog, 'Ethan activity log must be recorded');
  });

  console.log('\n--- SECTION 4: ETHAN & MARCUS (AI CMO & CFO) PAID ADS SYNTHESIS ---');

  await test('4.1: Sanjaya directs Ethan & Marcus to draft an AdCampaign with $75 daily budget', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Create a Meta ad campaign for hospital directors with $75 daily budget',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'CREATE_AD_CAMPAIGN');
    assert.ok(res.executedTask, 'Must return executedTask');
    assert.equal(res.executedTask.taskType, 'CREATE_AD_CAMPAIGN');
    assert.equal(res.executedTask.metrics.dailyBudget, 75);
    assert.equal(res.executedTask.metrics.status, 'DRAFT');

    // Verify MongoDB AdCampaign document exists
    const ad = await AdCampaign.findById(res.executedTask.artifactId);
    assert.ok(ad, 'AdCampaign must be saved in MongoDB');
    cleanup.adIds.push(ad._id);
    assert.equal(ad.dailyBudget, 75);
    assert.equal(ad.status, 'DRAFT');
  });

  console.log('\n--- SECTION 5: SARAH (AI SDR) PIPELINE AUDIT & QUALIFICATION ---');

  await test('5.1: Sarah audits and qualifies existing leads in MongoDB', async () => {
    // Seed unverified leads
    const lead1 = await Lead.create({
      workspaceId: ws._id,
      name: 'Dr. Aris Vance',
      company: 'Apollo Health',
      score: 30,
      stage: 'Prospect',
      verificationStatus: 'UNVERIFIED',
    });
    const lead2 = await Lead.create({
      workspaceId: ws._id,
      name: 'Sarah Jenkins',
      company: 'Metro Clinic',
      score: 40,
      stage: 'Prospect',
      verificationStatus: 'UNVERIFIED',
    });
    cleanup.leadIds.push(lead1._id, lead2._id);

    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Sarah audit our lead pipeline and qualify prospects',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'AUDIT_AND_QUALIFY_LEADS');
    assert.ok(res.executedTask, 'Must return executedTask');
    assert.equal(res.executedTask.agentName, 'Sarah');
    assert.equal(res.executedTask.agentRole, 'AI Lead Researcher & SDR');

    // Verify leads updated
    const updatedLead1 = await Lead.findById(lead1._id);
    assert.ok(updatedLead1.score >= 80, 'Score must be updated');
    assert.equal(updatedLead1.stage, 'Qualified');
    assert.equal(updatedLead1.verificationStatus, 'VERIFIED');
  });

  console.log('\n--- SECTION 6: ALEXANDER VANCE (AI CEO) MULTI-AGENT EXECUTION ---');

  await test('6.1: Alexander Vance initiates multi-agent GTM execution plan', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Alexander execute our full autonomous growth plan',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'EXECUTE_GROWTH_PLAN');
    assert.ok(res.executedTask, 'Must return executedTask');
    assert.equal(res.executedTask.agentName, 'Alexander Vance');
    assert.equal(res.executedTask.agentRole, 'AI Chief Executive Officer');
    assert.equal(res.executedTask.metrics.activeAgents, 6);

    const ceoLog = await AgentActivityLog.findOne({ workspaceId: ws._id, agentRole: 'CEO' });
    assert.ok(ceoLog, 'Alexander CEO coordination log must be recorded');
  });

  console.log('\n--- SECTION 7: MARCUS (AI CFO) GOVERNANCE & AUTONOMY LEVEL ---');

  await test('7.1: Calibrate workspace autonomy to Level 4 under CFO governance', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Set autonomy level to 4',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'GOVERNANCE_CONTROL');
    assert.ok(res.executedTask, 'Must return executedTask');
    assert.equal(res.executedTask.metrics.autonomyLevel, 4);

    const updatedWs = await Workspace.findById(ws._id);
    assert.equal(updatedWs.autonomyLevel, 4);
  });

  console.log('\n--- SECTION 8: STAGED DIRECTIVE AUTHORIZATION CONTINUITY ---');

  await test('8.1: Paid directives (LEAD_DISCOVERY) continue staging authorization cards', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Find 15 dentists in Phoenix',
      workspaceId: ws._id,
      userId: user._id,
      userName: user.name,
    });

    assert.equal(res.success, true);
    assert.equal(res.intent, 'LEAD_DISCOVERY');
    assert.equal(res.requiresAuthorization, true);
    assert.ok(res.actionId, 'Must return staged actionId');
    assert.ok(res.authorizationCard, 'Must return authorizationCard');
    assert.equal(res.authorizationCard.costUSD, 2.25);
  });

  console.log('\n--- SECTION 9: PROACTIVE BRIEFING & DYNAMIC SUGGESTIONS ---');

  await test('9.1: getSuggestionsAndBriefing delivers tailored briefing based on onboarding status', async () => {
    // Test with onboarded workspace
    const onboardedBriefing = await SanjayaVoiceCommander.getSuggestionsAndBriefing(ws._id);
    assert.ok(onboardedBriefing.jarvisBriefing, 'Must include jarvisBriefing');
    assert.equal(onboardedBriefing.jarvisBriefing.onboardingComplete, true);
    assert.ok(onboardedBriefing.jarvisBriefing.quickTasks.length >= 4);

    // Test with fresh un-onboarded workspace
    const freshWs = await createTestWorkspace({ onboardingCompleted: false });
    const freshBriefing = await SanjayaVoiceCommander.getSuggestionsAndBriefing(freshWs._id);
    assert.equal(freshBriefing.jarvisBriefing.onboardingComplete, false);
    assert.ok(freshBriefing.jarvisBriefing.proactiveMessage.includes('ready'));
  });

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

  await cleanupTestData();
  await mongoose.disconnect();

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runJarvisTests().catch((err) => {
  console.error('[UNHANDLED FATAL TEST ERROR]:', err);
  process.exit(1);
});
