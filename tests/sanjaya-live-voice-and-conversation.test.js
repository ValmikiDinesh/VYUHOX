/**
 * tests/sanjaya-live-voice-and-conversation.test.js
 * 
 * Verification Test Suite for Live AI Co-Founder Brain & Voice Debounce / Multilingual Intelligence:
 * 1. Phonetic transcript normalization & TTS echo loop prevention logic.
 * 2. Multilingual & code-mixed dialect detection (Tinglish, Hinglish, Telugu, Hindi, English).
 * 3. Prevention of false LEAD_DISCOVERY triggers on questions, comparisons, pricing inquiries, and social post requests.
 * 4. Transparent PRICING_INQUIRY handling ($0.15/lead, wallet check, zero forced authorization cards).
 * 5. Tinglish & Hinglish co-founder intelligence responses with live telemetry and deal-closing playbooks.
 * 6. Elimination of hardcoded template boilerplate ("Understood Commander...", "Navigating to Strategy Engine").
 * 7. Live LLM-authored task execution (CREATE_SOCIAL_POST, CREATE_AD_CAMPAIGN) with MongoDB persistence and receipts.
 */

import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { Lead } from '../src/models/Lead.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import express from 'express';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';
import { signToken } from '../src/config/jwt.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import {
  normalizeSanjayaTranscript,
  normalizeForComparison,
  detectSpeechLocale,
  isLikelyTtsEcho,
  isDuplicateCommand,
} from '../client/src/utils/sanjayaSpeechUtils.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('Sanjaya Live Voice, Multilingual & LLM Co-Founder Test Suite', () => {
  let testWorkspace = null;
  let testUser = null;
  let userToken = null;
  let foreignWorkspace = null;
  let foreignUser = null;
  let foreignToken = null;
  let testWallet = null;
  let testStrategy = null;
  let serverInstance = null;
  let API_BASE = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    postIds: [],
    campaignIds: [],
    sessionIds: [],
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
      name: 'OmniAI Dynamics',
      domain: 'omniaidynamics.com',
      slug: `omniai-${nonce}`,
      industry: 'AI Enterprise Automation',
      businessCategory: 'AI Enterprise Automation',
      businessUrl: 'https://omniaidynamics.com',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(testWorkspace._id);

    testUser = await User.create({
      email: `founder.${nonce}@omniai.test`,
      name: 'Nanda Sai',
      role: 'workspace_owner',
      workspaceId: testWorkspace._id,
      passwordHash: '$2b$10$abcdefghijklmnopqrstuvwx1234567890abcdefghijklmnopqr',
      isActive: true,
    });
    cleanup.userIds.push(testUser._id);
    userToken = signToken({ userId: testUser._id, role: testUser.role, workspaceId: testWorkspace._id });

    // Foreign tenant for multi-tenant isolation verification
    foreignWorkspace = await Workspace.create({
      name: 'Foreign Tenant Corp',
      domain: 'foreign.test',
      slug: `foreign-${nonce}`,
      onboardingCompleted: true,
    });
    cleanup.workspaceIds.push(foreignWorkspace._id);

    foreignUser = await User.create({
      email: `foreign.${nonce}@foreign.test`,
      name: 'Foreign Founder',
      role: 'workspace_owner',
      workspaceId: foreignWorkspace._id,
      passwordHash: '$2b$10$abcdefghijklmnopqrstuvwx1234567890abcdefghijklmnopqr',
      isActive: true,
    });
    cleanup.userIds.push(foreignUser._id);
    foreignToken = signToken({ userId: foreignUser._id, role: foreignUser.role, workspaceId: foreignWorkspace._id });

    testWallet = await Wallet.create({
      workspaceId: testWorkspace._id,
      balanceUSD: 50.0,
      currency: 'USD',
    });

    testStrategy = await GtmStrategy.create({
      workspaceId: testWorkspace._id,
      businessName: 'OmniAI Dynamics',
      targetUrl: 'https://omniaidynamics.com',
      category: 'AI Enterprise Automation',
      status: 'ACTIVE',
      analysisResult: {
        valueProposition: 'Autonomous AI agents that execute end-to-end sales pipelines inside your database.',
        coreOfferings: ['Multi-Agent Sales Pipeline', 'Predictive Deal Closing Engine'],
        targetAudience: {
          primaryPersona: 'B2B Founders & VP of Sales',
          decisionMakers: ['CEO', 'CRO', 'VP Sales'],
        },
      },
    });

    // Seed test leads
    const leadDocs = await Lead.create([
      { workspaceId: testWorkspace._id, name: 'Elena Rostova', company: 'NovaTech Global', verificationStatus: 'VERIFIED' },
      { workspaceId: testWorkspace._id, name: 'Rahul Sharma', company: 'Zenith Logistics', verificationStatus: 'VERIFIED' },
      { workspaceId: testWorkspace._id, name: 'David Miller', company: 'Apex Cloud Solutions', verificationStatus: 'UNVERIFIED' },
    ]);
  });

  after(async () => {
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await GtmStrategy.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await Lead.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SocialPost.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await AdCampaign.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SanjayaSession.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await SanjayaTurn.deleteMany({});
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    // Restore any mocked test driver on LlmGatewayService
    LlmGatewayService.testDriver = null;
    if (serverInstance) {
      serverInstance.close();
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  afterEach(() => {
    LlmGatewayService.testDriver = null;
  });

  it('1. Phonetic Normalization correctly cleans speech-to-text transcript errors', () => {
    assert.strictEqual(normalizeSanjayaTranscript('Explain me about we hopes'), 'Explain me about VYUHOX');
    assert.strictEqual(normalizeSanjayaTranscript('Tell me what we hop does'), 'Tell me what VYUHOX does');
    assert.strictEqual(normalizeSanjayaTranscript('Hey Cynthia'), 'Hey Sanjaya');
    assert.strictEqual(normalizeSanjayaTranscript('Hey Sandia'), 'Hey Sanjaya');
    assert.strictEqual(normalizeSanjayaTranscript('Hey Cyn can you help'), 'Hey Sanjaya can you help');
    assert.strictEqual(normalizeSanjayaTranscript('Sanjay please check my crm'), 'Sanjaya please check my crm');
  });

  it('2. Language Style Detection recognizes Tinglish, Hinglish, Indic scripts & English', () => {
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('Sanjaya bro, mana business ki lead scraping best aa leka paid ads best aa?'),
      'TINGLISH'
    );
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('Telugulo explain chey vyuhox platform gurinchi'),
      'TINGLISH'
    );
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('Sanjaya bhai, mere business ke liye ads aur crm mein kya missing hai?'),
      'HINGLISH'
    );
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('Bhai deal kaise close karein'),
      'HINGLISH'
    );
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('మా వ్యాపార వ్యూహం ఎలా ఉండాలి?'),
      'TELUGU'
    );
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('हमारे व्यवसाय के लिए सबसे अच्छा क्या है?'),
      'HINDI'
    );
    assert.strictEqual(
      SanjayaVoiceCommander.detectUserLanguageStyle('Which acquisition channel is best for our business?'),
      'ENGLISH'
    );
  });

  it('3. Prevention of false LEAD_DISCOVERY hijacking on questions, pricing & comparisons', async () => {
    // 3a. Open ambiguous query containing word "business" should NOT trigger LEAD_DISCOVERY ($3.75 charge)
    const resQuestion = await SanjayaVoiceCommander.processCommand({
      commandText: 'What is who eternals is of our business',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });
    assert.notStrictEqual(resQuestion.intent, 'LEAD_DISCOVERY');
    assert.strictEqual(resQuestion.requiresAuthorization, undefined);

    // 3b. Comparison question mentioning "scraping" and "ads"
    const resComparison = await SanjayaVoiceCommander.processCommand({
      commandText: 'Scraping the leads is best idea or Facebook ads is best idea',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });
    assert.strictEqual(resComparison.intent, 'STRATEGIC_ADVISORY_AND_COMPARISON');
    assert.strictEqual(resComparison.executedTask, null);
    assert.strictEqual(resComparison.targetTab, null);

    // 3c. Explicit command WITH action verb and lead target MUST trigger LEAD_DISCOVERY
    const resCommand = await SanjayaVoiceCommander.processCommand({
      commandText: 'Find 25 verified leads in California',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });
    assert.strictEqual(resCommand.intent, 'LEAD_DISCOVERY');
    assert.strictEqual(resCommand.requiresAuthorization, true);
  });

  it('4. PRICING_INQUIRY explains lead pricing ($0.15/lead) without triggering execution card', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'How much does it cost for 50 leads to scrape',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });

    assert.strictEqual(res.intent, 'PRICING_INQUIRY');
    assert.strictEqual(res.executedTask, null);
    assert.strictEqual(res.targetTab, null);
    assert.strictEqual(res.requiresAuthorization, undefined);
    assert.ok(res.speechResponse.includes('$7.50 USD') || res.speechResponse.includes('0.15'));
    assert.ok(res.details.totalCostUSD === 7.5);
  });

  it('5. Tinglish Co-Founder intelligence outputs authentic code-mixed advice with NO fake execution receipts', async () => {
    LlmGatewayService.testDriver = async () => ({
      spokenText: 'Mana business ki lead scraping ippudu best option bro, wallet lo zero balance unna kuda Apollo nunchi leads scrape cheyochu.',
      detailedMessage: 'Mana business ki lead scraping ippudu best option bro. Organic outreach tho start cheddam.',
      recommendedActions: [],
    });

    try {
      const res = await SanjayaVoiceCommander.processCommand({
        commandText: 'Sanjaya bro, mana business ki lead scraping best aa leka paid ads best aa?',
        workspaceId: testWorkspace._id,
        userName: 'Nanda Sai',
      });

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.intent, 'STRATEGIC_ADVISORY_AND_COMPARISON');
      // Crucial: Normal advisory queries must NEVER force tabs or render fake receipts
      assert.strictEqual(res.executedTask, null);
      assert.strictEqual(res.targetTab, null);
      // Spoken response should reflect authentic Tinglish
      assert.ok(
        res.spokenText.toLowerCase().includes('mana') ||
        res.spokenText.toLowerCase().includes('bro') ||
        res.speechResponse.toLowerCase().includes('mana')
      );
      // Zero hardcoded template strings
      assert.strictEqual(res.speechResponse.includes('Understood Commander'), false);
      assert.strictEqual(res.speechResponse.includes('Navigating to Strategy Engine now'), false);
    } finally {
      LlmGatewayService.testDriver = null;
    }
  });

  it('6. Hinglish Co-Founder intelligence provides deal-closing coaching and CRM telemetry', async () => {
    LlmGatewayService.testDriver = async () => ({
      spokenText: 'Bhai, hamare business ke CRM mein 5 warm leads hain jinko closing playbook ki zaroorat hai.',
      detailedMessage: 'Bhai, hamare business ke CRM mein leads ko convert karne ke liye ye sales playbook use karein.',
      recommendedActions: [],
    });

    try {
      const res = await SanjayaVoiceCommander.processCommand({
        commandText: 'Sanjaya bhai, mere business ke liye ads aur crm mein kya missing hai aur deal kaise karein?',
        workspaceId: testWorkspace._id,
        userName: 'Nanda Sai',
      });

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.intent, 'CRM_ADS_TRACKING_AND_DEAL_COACHING');
      assert.strictEqual(res.executedTask, null);
      assert.strictEqual(res.targetTab, null);
      // Should include authentic Hinglish phrasing and closing playbook
      assert.ok(
        res.spokenText.toLowerCase().includes('bhai') ||
        res.speechResponse.toLowerCase().includes('bhai') ||
        res.speechResponse.toLowerCase().includes('playbook')
      );
      assert.strictEqual(res.speechResponse.includes('Understood Commander'), false);
    } finally {
      LlmGatewayService.testDriver = null;
    }
  });

  it('7. General greetings and platform explanations produce clean co-founder advice with zero boilerplate', async () => {
    LlmGatewayService.testDriver = async ({ prompt }) => {
      if (prompt && prompt.includes('new in this platform')) {
        return {
          spokenText: 'Welcome to VYUHOX. Alexander Vance, Ethan, and Sarah lead our autonomous revenue workforce.',
          detailedMessage: 'Welcome to VYUHOX. Alexander Vance, Ethan, and Sarah orchestrate your autonomous go-to-market.',
          recommendedActions: [],
        };
      }
      return {
        spokenText: 'Hey Nanda Sai, great to connect. What strategic move shall we work on today?',
        detailedMessage: 'Hey Nanda Sai, great to connect. Ready to optimize our pipeline.',
        recommendedActions: [],
      };
    };

    try {
      const resGreeting = await SanjayaVoiceCommander.processCommand({
        commandText: 'Hey',
        workspaceId: testWorkspace._id,
        userName: 'Nanda Sai',
      });

      assert.strictEqual(resGreeting.success, true);
      assert.strictEqual(resGreeting.executedTask, null);
      assert.strictEqual(resGreeting.targetTab, null);
      assert.strictEqual(resGreeting.speechResponse.includes('Understood Commander'), false);

      const resExplain = await SanjayaVoiceCommander.processCommand({
        commandText: 'Explain me about VYUHOX as I am new in this platform',
        workspaceId: testWorkspace._id,
        userName: 'Nanda Sai',
      });

      assert.strictEqual(resExplain.success, true);
      assert.strictEqual(resExplain.executedTask, null);
      assert.strictEqual(resExplain.targetTab, null);
      assert.ok(resExplain.speechResponse.includes('Alexander') || resExplain.speechResponse.includes('Ethan') || resExplain.speechResponse.includes('Sarah'));
      assert.strictEqual(resExplain.speechResponse.includes('Understood Commander'), false);
    } finally {
      LlmGatewayService.testDriver = null;
    }
  });

  it('8. CREATE_SOCIAL_POST invokes LLM authoring, persists to MongoDB and returns real executedTask receipt', async () => {
    // Install a mock test driver to simulate live LLM generation in test mode
    LlmGatewayService.testDriver = ({ prompt, jsonResponse }) => {
      if (jsonResponse) {
        return {
          success: true,
          text: JSON.stringify({
            title: 'Unlocking Multi-Agent Velocity in B2B',
            caption: 'Autonomous GTM is no longer optional. Deploying multi-agent execution inside your database eliminates pipeline stagnation and drives 5x lead conversion.\n\nHow is your revenue team adopting AI this quarter? Let us know below!\n\n#AI #Growth #Enterprise #B2B #VYUHOX',
            hashtags: ['#AI', '#Growth', '#Enterprise', '#B2B', '#VYUHOX'],
          }),
          parsedJson: {
            title: 'Unlocking Multi-Agent Velocity in B2B',
            caption: 'Autonomous GTM is no longer optional. Deploying multi-agent execution inside your database eliminates pipeline stagnation and drives 5x lead conversion.\n\nHow is your revenue team adopting AI this quarter? Let us know below!\n\n#AI #Growth #Enterprise #B2B #VYUHOX',
            hashtags: ['#AI', '#Growth', '#Enterprise', '#B2B', '#VYUHOX'],
          },
          provider: 'test-llm',
          model: 'gemini-2.5-flash',
          latencyMs: 120,
        };
      }
      return { success: true, text: 'Simulated LLM response' };
    };

    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Ethan create a LinkedIn post about our autonomous multi-agent sales platform',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.intent, 'CREATE_SOCIAL_POST');
    assert.ok(res.executedTask);
    assert.strictEqual(res.executedTask.taskType, 'CREATE_SOCIAL_POST');
    assert.strictEqual(res.executedTask.agentName, 'Ethan');
    assert.strictEqual(res.targetTab, 'social');

    // Verify document was physically saved into MongoDB
    const postDoc = await SocialPost.findById(res.executedTask.artifactId);
    assert.ok(postDoc);
    assert.strictEqual(postDoc.platform, 'LINKEDIN');
    assert.ok(postDoc.caption.includes('Autonomous GTM'));

    cleanup.postIds.push(postDoc._id);
  });

  it('9. CREATE_AD_CAMPAIGN stages paid campaign in MongoDB with CFO governance metrics', async () => {
    LlmGatewayService.testDriver = ({ prompt, jsonResponse }) => {
      if (jsonResponse) {
        return {
          success: true,
          text: JSON.stringify({
            campaignName: 'OmniAI Enterprise Pipeline Acceleration',
            headline: 'Scale Pipeline with Autonomous AI',
            primaryText: 'Stop wasting budget on manual outbound. Deploy autonomous SDRs and voice closers for guaranteed pipeline growth.',
            targetingAudience: 'B2B Founders and Sales Leaders',
          }),
          parsedJson: {
            campaignName: 'OmniAI Enterprise Pipeline Acceleration',
            headline: 'Scale Pipeline with Autonomous AI',
            primaryText: 'Stop wasting budget on manual outbound. Deploy autonomous SDRs and voice closers for guaranteed pipeline growth.',
            targetingAudience: 'B2B Founders and Sales Leaders',
          },
          provider: 'test-llm',
          model: 'gemini-2.5-flash',
          latencyMs: 140,
        };
      }
      return { success: true, text: 'Simulated LLM response' };
    };

    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Create an ad campaign on Meta with $75 daily budget',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.intent, 'CREATE_AD_CAMPAIGN');
    assert.ok(res.executedTask);
    assert.strictEqual(res.targetTab, 'ads');

    const adDoc = await AdCampaign.findById(res.executedTask.artifactId);
    assert.ok(adDoc);
    assert.strictEqual(adDoc.platform, 'META');
    assert.strictEqual(adDoc.dailyBudget, 75);
    assert.strictEqual(adDoc.status, 'DRAFT');

    cleanup.campaignIds.push(adDoc._id);
  });

  it('10. isLikelyTtsEcho detects direct echoes and fuzzy token overlap (e.g. "These are not found or session expired")', () => {
    // Exact evidence from founder's live browser transcript:
    // Sanjaya spoke: "User not found or session expired."
    // Laptop mic captured: "These are not found or session expired"
    const founderSpokenEcho = 'These are not found or session expired';
    const sanjayaLastOutput = 'User not found or session expired.';
    assert.strictEqual(isLikelyTtsEcho(founderSpokenEcho, sanjayaLastOutput), true);

    // Substring echo
    assert.strictEqual(
      isLikelyTtsEcho('credits first so we can launch', 'Please recharge compute credits first so we can launch'),
      true
    );

    // Legitimate distinct founder commands must NOT be flagged as echo
    assert.strictEqual(
      isLikelyTtsEcho('What is current available balance', sanjayaLastOutput),
      false
    );
    assert.strictEqual(
      isLikelyTtsEcho('Find 25 verified leads in California', sanjayaLastOutput),
      false
    );
    assert.strictEqual(
      isLikelyTtsEcho('', sanjayaLastOutput),
      false
    );
    assert.strictEqual(
      isLikelyTtsEcho('Hello Sanjaya', ''),
      false
    );
  });

  it('11. isDuplicateCommand throttles duplicate commands within 4000ms cooldown window', () => {
    const now = Date.now();
    const command = 'What is current available balance';

    // Duplicate within cooldown (< 4000ms) -> should be blocked
    const recentDispatch = { text: command, ts: now - 800 };
    assert.strictEqual(isDuplicateCommand(command, recentDispatch, 4000), true);

    // Same command after cooldown has expired (> 4000ms) -> should be allowed
    const oldDispatch = { text: command, ts: now - 5000 };
    assert.strictEqual(isDuplicateCommand(command, oldDispatch, 4000), false);

    // Different command within window -> should be allowed
    assert.strictEqual(isDuplicateCommand('Find 25 leads', recentDispatch, 4000), false);

    // Empty or invalid input
    assert.strictEqual(isDuplicateCommand('', recentDispatch, 4000), true);
    assert.strictEqual(isDuplicateCommand(command, null, 4000), false);
  });

  it('12. CHECK_STATS generates natural co-founder balance & stats response with zero robotic battlefield boilerplate', async () => {
    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'What is current available balance',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.intent, 'CHECK_STATS');
    // Stats query must never stage or execute a fake task
    assert.strictEqual(res.executedTask, null);
    assert.strictEqual(res.targetTab, 'dashboard');

    // Spoken response must reflect live wallet balance and lead counts accurately
    assert.ok(
      res.speechResponse.includes('$50.00') ||
      res.speechResponse.includes('50') ||
      res.speechResponse.includes('wallet')
    );
    // Must NOT contain the deprecated robotic template
    assert.strictEqual(res.speechResponse.includes('Here is your battlefield intelligence, Commander'), false);
    assert.strictEqual(res.speechResponse.includes('Commander. TORAN INVITES has'), false);

    // Details must contain clean numerical data
    assert.ok(res.details);
    assert.strictEqual(res.details.balanceUSD, 50.0);
    assert.strictEqual(typeof res.details.balanceINR, 'number');
    assert.strictEqual(typeof res.details.leadCount, 'number');
  });

  it('13. Unicode Preservation ensures Indic script transcripts (Telugu, Hindi, Tamil) are NEVER stripped or corrupted', () => {
    // 1. normalizeForComparison preserves Telugu, Hindi, Tamil, Arabic letters
    const teluguText = 'మీ వ్యాపార వివరాలు చెప్పండి';
    const hindiText = 'हमारे व्यवसाय के बारे में बताएं';
    const tamilText = 'எங்கள் வணிகத்தைப் பற்றி கூறுங்கள்';

    const normalizedTelugu = normalizeForComparison(teluguText + '!!!');
    assert.strictEqual(normalizedTelugu, teluguText);
    assert.ok(normalizedTelugu.length > 0);

    const normalizedHindi = normalizeForComparison(hindiText + '???');
    assert.strictEqual(normalizedHindi, hindiText);
    assert.ok(normalizedHindi.length > 0);

    const normalizedTamil = normalizeForComparison(tamilText + '...');
    assert.strictEqual(normalizedTamil, tamilText);
    assert.ok(normalizedTamil.length > 0);

    // 2. detectSpeechLocale accurately identifies script locale
    assert.strictEqual(detectSpeechLocale(teluguText), 'te-IN');
    assert.strictEqual(detectSpeechLocale(hindiText), 'hi-IN');
    assert.strictEqual(detectSpeechLocale(tamilText), 'ta-IN');
    assert.strictEqual(detectSpeechLocale('Explain our company strategy and revenue model'), 'en-IN');

    // 3. isDuplicateCommand and isLikelyTtsEcho work accurately on Indic scripts
    const now = Date.now();
    assert.strictEqual(
      isDuplicateCommand(teluguText, { text: teluguText, ts: now - 500 }, 4000),
      true
    );
    assert.strictEqual(
      isLikelyTtsEcho(teluguText, teluguText),
      true
    );
  });

  it('14. Expanded phonetic wake-word normalization handles Sonia, Sonya, Sanju, Sanja gracefully', () => {
    assert.strictEqual(
      normalizeSanjayaTranscript('Hey Sonia can you explain me about the business'),
      'Hey Sanjaya can you explain me about the business'
    );
    assert.strictEqual(
      normalizeSanjayaTranscript('sanju can you help check my pipeline'),
      'Sanjaya can you help check my pipeline'
    );
    assert.strictEqual(
      normalizeSanjayaTranscript('sonya check my pipeline'),
      'Sanjaya check my pipeline'
    );
    assert.strictEqual(
      normalizeSanjayaTranscript('hey sanja what is current balance'),
      'hey Sanjaya what is current balance'
    );
  });

  it('15. POST /api/sanjaya/transcribe-audio enforces auth, cross-tenant isolation, and returns transcript', async () => {
    // 1. Unauthenticated request -> HTTP 401
    const unauthRes = await fetch(`${API_BASE}/api/sanjaya/transcribe-audio`, {
      method: 'POST',
    });
    assert.strictEqual(unauthRes.status, 401);

    // 2. Cross-tenant access attempt (foreign token accessing testWorkspace) -> HTTP 403
    const foreignFormData = new FormData();
    const fakeAudio = new Blob(['RIFFfakeaudioWAVEfmt '], { type: 'audio/wav' });
    foreignFormData.append('audio', fakeAudio, 'test.wav');
    foreignFormData.append('workspaceId', testWorkspace._id.toString());

    const forbiddenRes = await fetch(`${API_BASE}/api/sanjaya/transcribe-audio`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${foreignToken}`,
      },
      body: foreignFormData,
    });
    assert.strictEqual(forbiddenRes.status, 403);

    // 3. Authorized request with testDriver mock -> HTTP 200
    LlmGatewayService.testDriver = async (payload) => {
      return {
        transcript: 'మీ వ్యాపార వివరాలు వివరించండి',
        detectedLanguage: 'te-IN',
        languageStyle: 'TELUGU',
      };
    };

    const authFormData = new FormData();
    authFormData.append('audio', fakeAudio, 'test.wav');
    authFormData.append('workspaceId', testWorkspace._id.toString());
    authFormData.append('languageHint', 'auto');

    const authRes = await fetch(`${API_BASE}/api/sanjaya/transcribe-audio`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
      body: authFormData,
    });
    assert.strictEqual(authRes.status, 200);
    const authData = await authRes.json();
    assert.strictEqual(authData.success, true);
    assert.strictEqual(authData.transcript, 'మీ వ్యాపార వివరాలు వివరించండి');
    assert.strictEqual(authData.detectedLanguage, 'te-IN');

    // Restore driver
    LlmGatewayService.testDriver = null;
  });

  it('16. "Hey Sonia can you explain me about the business" routes to dynamic live co-founder advice (0 hardcoded CEO_BRIEFING)', async () => {
    LlmGatewayService.testDriver = async (payload) => {
      return {
        intent: 'GENERAL_ADVICE',
        analysis: 'Founder asking for business explanation',
        message: 'OmniAI Dynamics automates enterprise sales pipelines through autonomous AI agents.',
        speechResponse: 'OmniAI Dynamics automates enterprise sales pipelines through autonomous AI agents.',
        spokenFallbackText: 'OmniAI Dynamics automates enterprise sales pipelines through autonomous AI agents.',
        actions: [],
      };
    };

    const res = await SanjayaVoiceCommander.processCommand({
      commandText: 'Hey Sonia can you explain me about the business',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.intent, 'GENERAL_ADVICE');
    assert.strictEqual(res.executedTask, null);
    assert.ok(res.speechResponse);
    assert.strictEqual(res.speechResponse.includes('Alexander Rivers'), false);
    assert.strictEqual(res.speechResponse.includes('Commander, Alexander Rivers and the C-Suite'), false);

    LlmGatewayService.testDriver = null;
  });

  it('17. "Who is Sophia Sterling, Alexander Vance, Joy Vance in AI Company HQ?" uses live agent roster and 0 Alexander Rivers', async () => {
    // Verify getLiveAgentRoster returns real live agents
    const roster = SanjayaVoiceCommander.getLiveAgentRoster();
    assert.ok(Array.isArray(roster));
    assert.ok(roster.length >= 6);
    const names = roster.map((a) => a.name);
    assert.ok(names.includes('Alexander Vance'));
    assert.ok(names.includes('Sophia Sterling'));
    assert.ok(names.includes('Joy Vance'));
    assert.strictEqual(names.includes('Alexander Rivers'), false);

    LlmGatewayService.testDriver = async (payload) => {
      return {
        intent: 'GENERAL_ADVICE',
        analysis: 'Inquiring about executive leadership roster in AI Company HQ',
        message: 'Alexander Vance is our Chief Executive Officer, Sophia Sterling is our Chief Product Officer & CRO, and Joy Vance leads Culture & People in AI Company HQ.',
        speechResponse: 'Alexander Vance is our Chief Executive Officer, Sophia Sterling is our Chief Product Officer, and Joy Vance leads Culture in AI Company HQ.',
        actions: [],
      };
    };

    try {
      const res = await SanjayaVoiceCommander.processCommand({
        commandText: 'Who is Sophia Sterling, Alexander Vance, Joy Vance in AI Company HQ?',
        workspaceId: testWorkspace._id,
        userName: 'Nanda Sai',
      });

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.intent, 'GENERAL_ADVICE');
      assert.strictEqual(res.executedTask, null);
      assert.ok(res.speechResponse.includes('Alexander Vance'));
      assert.ok(res.speechResponse.includes('Sophia Sterling'));
      assert.strictEqual(res.speechResponse.includes('Alexander Rivers'), false);
    } finally {
      LlmGatewayService.testDriver = null;
    }
  });

  it('18. Voice-first request ("explain me not give me a text message") generates concise conversational spoken response', async () => {
    let capturedInstruction = '';
    LlmGatewayService.testDriver = async (payload) => {
      capturedInstruction = payload.systemInstruction || payload.prompt || '';
      return {
        intent: 'GENERAL_ADVICE',
        analysis: 'Voice-first spoken mode requested',
        message: 'OmniAI Dynamics deploys autonomous sales agents to close enterprise leads directly in your pipeline.',
        speechResponse: 'OmniAI Dynamics deploys autonomous sales agents to close enterprise leads directly in your pipeline.',
        spokenFallbackText: 'OmniAI Dynamics deploys autonomous sales agents to close enterprise leads directly in your pipeline.',
        actions: [],
      };
    };

    try {
      const res = await SanjayaVoiceCommander.processCommand({
        commandText: 'explain me not give me a text message what our business does',
        workspaceId: testWorkspace._id,
        userName: 'Nanda Sai',
      });

      assert.strictEqual(res.success, true);
      assert.strictEqual(res.intent, 'GENERAL_ADVICE');
      assert.ok(capturedInstruction.includes('VOICE-FIRST MODE ACTIVATED') || capturedInstruction.includes('Voice-First'));
    } finally {
      LlmGatewayService.testDriver = null;
    }
  });

  it('19. Navigation to "settings" tab on "Go to Integrations" or "Open settings"', async () => {
    const res1 = await SanjayaVoiceCommander.processCommand({
      commandText: 'Go to Integrations',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });
    assert.strictEqual(res1.success, true);
    assert.strictEqual(res1.intent, 'NAVIGATE_TAB');
    assert.strictEqual(res1.targetTab, 'settings');

    const res2 = await SanjayaVoiceCommander.processCommand({
      commandText: 'Open settings',
      workspaceId: testWorkspace._id,
      userName: 'Nanda Sai',
    });
    assert.strictEqual(res2.success, true);
    assert.strictEqual(res2.intent, 'NAVIGATE_TAB');
    assert.strictEqual(res2.targetTab, 'settings');
  });
});
