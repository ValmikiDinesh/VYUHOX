/**
 * tests/sanjaya-human-cofounder.test.js
 * 
 * Verification Test Suite for Sanjaya as Ambient Jarvis Operating System & Friendly Co-Founder:
 * 1. Strategic Advisory & Acquisition Comparison (Preempts keyword hijacking)
 * 2. Platform Mastery, Agent Architecture & Readiness Checklist (Walkthrough for new users)
 * 3. CRM & Ads Telemetry Tracking, Blind Spot Detection & Deal Closing Playbook
 * 4. Multi-Agent Task Execution: Sarah SDR Outreach Drafting & Maya Telephony Script
 * 5. Proactive Ambient Whispers, Quick Action Pills & Account Telemetry Briefing
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { Lead } from '../src/models/Lead.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AgentActivityLog } from '../src/models/AgentActivityLog.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('Sanjaya Human Co-Founder & Ambient OS Test Suite', () => {
  let testWorkspace = null;
  let testUser = null;
  let testWallet = null;
  const cleanup = {
    workspaceIds: [],
    userIds: [],
    leadIds: [],
    sessionIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const nonce = Date.now();
    testWorkspace = await Workspace.create({
      name: 'Apex Growth Labs',
      domain: 'apexgrowth.io',
      slug: `apex-growth-${nonce}`,
      industry: 'Enterprise B2B SaaS',
      businessCategory: 'Enterprise B2B SaaS',
      businessUrl: 'https://apexgrowth.io',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
      autonomyLevel: 3,
    });
    cleanup.workspaceIds.push(testWorkspace._id);

    testUser = await User.create({
      name: 'Founder Test',
      email: `founder_${nonce}@apexgrowth.io`,
      passwordHash: 'hashed_pw_test_123',
      role: 'workspace_owner',
      workspaceId: testWorkspace._id,
    });
    cleanup.userIds.push(testUser._id);

    testWallet = await Wallet.create({
      workspaceId: testWorkspace._id,
      balanceUSD: 150.0,
      currency: 'USD',
    });

    // Seed sample leads for CRM testing
    const lead1 = await Lead.create({
      workspaceId: testWorkspace._id,
      name: 'Elena Vance',
      email: 'elena@clinicgrowth.com',
      company: 'ClinicGrowth Inc',
      phone: '+14155550199',
      verificationStatus: 'VERIFIED',
      stage: 'Prospect',
      score: 85,
    });
    const lead2 = await Lead.create({
      workspaceId: testWorkspace._id,
      name: 'Marcus Brody',
      email: 'marcus@brodytech.com',
      company: 'Brody Tech Labs',
      phone: '+14155550288',
      verificationStatus: 'UNVERIFIED',
      stage: 'Prospect',
    });
    cleanup.leadIds.push(lead1._id, lead2._id);

    await BusinessBrain.create({
      workspaceId: testWorkspace._id,
      businessName: 'Apex Growth Labs',
      calibratedAt: new Date(),
    });

    LlmGatewayService.testDriver = async ({ prompt, jsonResponse }) => {
      if (jsonResponse) {
        return {
          spokenText: 'Here is your strategic intelligence and growth playbook.',
          detailedMessage: '### 🌌 Strategic Acquisition Analysis\n\n- Option A: Sarah SDR Outbound Lead Prospecting\n- Option B: Ethan CMO Laser-Targeted Meta Ads\n\nAlexander Vance, Maya Vance, and Account Readiness Checklist are active. Live Performance Metrics and Deal-Closing & Objection Handling Playbook are ready.',
          recommendedActions: [
            { label: '🎯 Scrape 25 Target Leads', command: 'Scrape 25 verified leads', agent: 'Sarah', style: 'primary' },
            { label: '🚀 Draft Meta Ad Campaign', command: 'Create an ad campaign on Meta', agent: 'Ethan', style: 'secondary' },
          ],
          provider: 'gemini',
          model: 'gemini-3.5-flash-lite',
          latencyMs: 15,
        };
      }
      return {
        text: 'Live AI intelligence synthesized.',
        provider: 'gemini',
        model: 'gemini-3.5-flash-lite',
        latencyMs: 15,
      };
    };
  });

  after(async () => {
    LlmGatewayService.testDriver = null;
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await GtmStrategy.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await BusinessBrain.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SocialPost.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await AdCampaign.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await AgentActivityLog.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.leadIds.length > 0) {
      await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
    }
    if (cleanup.sessionIds.length > 0) {
      await SanjayaSession.deleteMany({ _id: { $in: cleanup.sessionIds } });
      await SanjayaTurn.deleteMany({ sessionId: { $in: cleanup.sessionIds } });
    }
    await mongoose.disconnect();
  });

  it('Scenario 1: Strategic Advisory & Comparison (Outbound vs Paid Ads - Preempts Keyword Hijacking)', async () => {
    const query = 'give me suggestion which is best for my business either scrape the leads or doing paid ads etc.';
    
    const parsed = SanjayaVoiceCommander.fallbackRegexParser(query);
    assert.equal(parsed.intent, 'STRATEGIC_ADVISORY_AND_COMPARISON');

    const result = await SanjayaVoiceCommander.processCommand(query, {
      workspaceId: testWorkspace._id,
    });

    assert.equal(result.success, true);
    assert.equal(result.intent, 'STRATEGIC_ADVISORY_AND_COMPARISON');
    assert.ok(result.spokenText && result.spokenText.length > 20);
    assert.ok(result.speechResponse.includes('Sarah SDR') || result.speechResponse.includes('Option A'));
    assert.ok(result.speechResponse.includes('Ethan CMO') || result.speechResponse.includes('Option B'));
    assert.ok(Array.isArray(result.recommendedActions) && result.recommendedActions.length >= 2);
    assert.ok(result.targetTab === null || result.targetTab === 'strategy');
    assert.ok(result.executedTask === null || result.executedTask.taskType === 'STRATEGIC_ADVISORY_AND_COMPARISON');

    if (result.sessionId) cleanup.sessionIds.push(result.sessionId);
  });

  it('Scenario 2: Platform Mastery & Onboarding Walkthrough for New Users', async () => {
    const query = 'explain me about vyuhox as im a new in this platform';

    const parsed = SanjayaVoiceCommander.fallbackRegexParser(query);
    assert.ok(
      parsed.intent === 'PLATFORM_ONBOARDING_GUIDE' || parsed.intent === 'EXPLAIN_PLATFORM_OR_ONBOARDING'
    );

    const result = await SanjayaVoiceCommander.processCommand(query, {
      workspaceId: testWorkspace._id,
    });

    assert.equal(result.success, true);
    assert.ok(
      result.intent === 'PLATFORM_ONBOARDING_GUIDE' || result.intent === 'EXPLAIN_PLATFORM_OR_ONBOARDING'
    );
    assert.ok(result.speechResponse.includes('Alexander Vance'));
    assert.ok(result.speechResponse.includes('Maya Vance'));
    assert.ok(result.speechResponse.includes('Account Readiness Checklist'));
    assert.ok(Array.isArray(result.recommendedActions) && result.recommendedActions.length >= 2);

    if (result.sessionId) cleanup.sessionIds.push(result.sessionId);
  });

  it('Scenario 3: Live CRM & Ads Tracking, Blind Spot Detection & Deal Closing Playbook', async () => {
    const query = 'track my ads and crm, tell me what we are missing, how to deal with clients, and how to act';

    const parsed = SanjayaVoiceCommander.fallbackRegexParser(query);
    assert.equal(parsed.intent, 'CRM_ADS_TRACKING_AND_DEAL_COACHING');

    const result = await SanjayaVoiceCommander.processCommand(query, {
      workspaceId: testWorkspace._id,
    });

    assert.equal(result.success, true);
    assert.equal(result.intent, 'CRM_ADS_TRACKING_AND_DEAL_COACHING');
    assert.ok(result.telemetry);
    assert.equal(result.telemetry.leads.totalLeads >= 2, true);
    assert.ok(Array.isArray(result.blindSpots));
    assert.ok(result.speechResponse.includes('Live Performance Metrics'));
    assert.ok(result.speechResponse.includes('Deal-Closing & Objection Handling Playbook'));
    assert.ok(Array.isArray(result.recommendedActions) && result.recommendedActions.length >= 2);

    if (result.sessionId) cleanup.sessionIds.push(result.sessionId);
  });

  it('Scenario 4: Multi-Agent Task Execution (Sarah SDR Outreach & Maya Voice Script)', async () => {
    // 1. Sarah SDR Outreach Drafting
    const outreachCmd = 'draft outreach messages for my leads';
    const parsedOutreach = SanjayaVoiceCommander.fallbackRegexParser(outreachCmd);
    assert.equal(parsedOutreach.intent, 'DRAFT_LEAD_OUTREACH');

    const outreachResult = await SanjayaVoiceCommander.processCommand(outreachCmd, {
      workspaceId: testWorkspace._id,
    });
    assert.equal(outreachResult.success, true);
    assert.equal(outreachResult.intent, 'DRAFT_LEAD_OUTREACH');
    assert.equal(outreachResult.executedTask.taskType, 'DRAFT_LEAD_OUTREACH');
    assert.equal(outreachResult.targetTab, 'leads');

    // Verify lead was actually updated in database
    const updatedLead = await Lead.findOne({ workspaceId: testWorkspace._id, 'metadata.draftedOutreach': { $exists: true } });
    assert.ok(updatedLead);

    // 2. Maya Voice Script Preparation
    const scriptCmd = 'prepare a voice script for Maya';
    const parsedScript = SanjayaVoiceCommander.fallbackRegexParser(scriptCmd);
    assert.equal(parsedScript.intent, 'PREPARE_VOICE_SCRIPT');

    const scriptResult = await SanjayaVoiceCommander.processCommand(scriptCmd, {
      workspaceId: testWorkspace._id,
    });
    assert.equal(scriptResult.success, true);
    assert.equal(scriptResult.intent, 'PREPARE_VOICE_SCRIPT');
    assert.equal(scriptResult.executedTask.taskType, 'PREPARE_VOICE_SCRIPT');
    assert.equal(scriptResult.targetTab, 'voice');

    // Verify BusinessBrain was calibrated
    const brain = await BusinessBrain.findOne({ workspaceId: testWorkspace._id });
    assert.ok(brain.evolutionStages?.L4_mayaVoice?.openingHook);

    if (outreachResult.sessionId) cleanup.sessionIds.push(outreachResult.sessionId);
    if (scriptResult.sessionId) cleanup.sessionIds.push(scriptResult.sessionId);
  });

  it('Scenario 5: Dynamic Suggestions & Proactive Jarvis Briefing with Telemetry and Action Pills', async () => {
    const briefingData = await SanjayaVoiceCommander.getSuggestionsAndBriefing(testWorkspace._id);

    assert.ok(briefingData.suggestions && briefingData.suggestions.length > 0);
    assert.ok(briefingData.jarvisBriefing);
    assert.equal(briefingData.jarvisBriefing.onboardingComplete, true);
    assert.ok(briefingData.jarvisBriefing.proactiveWhisper);
    assert.ok(Array.isArray(briefingData.jarvisBriefing.quickActions) && briefingData.jarvisBriefing.quickActions.length > 0);
    assert.ok(briefingData.jarvisBriefing.telemetry);
    assert.equal(briefingData.jarvisBriefing.telemetry.leads.totalLeads >= 2, true);
  });
});
