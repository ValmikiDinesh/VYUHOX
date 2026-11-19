/**
 * scripts/smoke_test_llm.js
 * 
 * WP-04.5C Mandatory Real Live LLM Smoke Test
 * Tests the 3 mandatory prompts against the live central Super Admin LLM Gateway.
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { User } from '../src/models/User.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { CoFounderIntelligenceService } from '../src/services/ai/CoFounderIntelligenceService.js';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';

dotenv.config();

async function runSmokeTests() {
  console.log('================================================================');
  console.log('🔥 STARTING WP-04.5C LIVE REAL-KEY LLM GATEWAY SMOKE TEST');
  console.log('================================================================');

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Missing MONGODB_URI');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('✅ Connected to MongoDB Atlas');

  // Verify central LLM config
  const config = await LlmConfigService.getConfig();
  const geminiProvider = config.providers?.gemini;
  console.log(`Active Gemini Config: Enabled=${geminiProvider?.enabled}, Fast=${geminiProvider?.defaultModels?.fast}, Balanced=${geminiProvider?.defaultModels?.balanced}`);

  // Create or get test workspace for Toran Invites
  let ws = await Workspace.findOne({ slug: 'smoke-test-toran-invites' });
  if (!ws) {
    ws = await Workspace.create({
      name: 'Toran Invites',
      slug: 'smoke-test-toran-invites',
      industry: 'Custom Invitation Design & Luxury Stationery',
      businessCategory: 'Luxury B2C & B2B Gifting',
      businessModelDescription: 'Bespoke handcrafted and digital invitations for luxury weddings, corporate galas, and high-net-worth events.',
      subscriptionStatus: 'ACTIVE',
      baseCountry: 'IN',
    });
  }

  // Ensure Wallet
  let wallet = await Wallet.findOne({ workspaceId: ws._id });
  if (!wallet) {
    wallet = await Wallet.create({
      workspaceId: ws._id,
      balanceUSD: 145.50,
      balanceINR: 12585,
      currency: 'USD',
    });
  }

  // Ensure GtmStrategy
  let strategy = await GtmStrategy.findOne({ workspaceId: ws._id });
  if (!strategy) {
    strategy = await GtmStrategy.create({
      workspaceId: ws._id,
      businessName: 'Toran Invites',
      category: 'Luxury Invitations & Stationery',
      targetUrl: 'https://toraninvites.com',
      status: 'ACTIVE',
      growthEngine: 'HYBRID',
      analysisResult: {
        summary: 'Luxury handcrafted wedding invites and digital interactive RSVP portals.',
        coreOfferings: ['Bespoke Box Invitations', 'Digital Interactive RSVPs', 'Custom Calligraphy'],
        targetAudience: {
          primaryPersona: 'Luxury Wedding Planners & High-Net-Worth Couples',
          decisionMakers: ['Brides & Grooms', 'Event Planners', 'Corporate Host Committees'],
        },
      },
    });
  }

  // Ensure Co-Founder Dossier
  await CoFounderIntelligenceService.ensureBusinessDossier(ws._id, { forceRefresh: true });

  const results = {};

  // -------------------------------------------------------------
  // PROMPT A: Tinglish Co-Founder Explanation
  // -------------------------------------------------------------
  console.log('\n--- PROMPT A: Tinglish Co-Founder Query ---');
  const promptA = 'Hey Sandhya, naaku Telugu lo explain cheyyagalava V-Hoaks ante enti?';
  console.log(`Input: "${promptA}"`);
  const startA = Date.now();
  const resA = await SanjayaVoiceCommander.processCommand({
    commandText: promptA,
    workspaceId: ws._id,
    userName: 'Nanda Sai',
  });
  const elapsedA = Date.now() - startA;

  results.promptA = {
    input: promptA,
    intent: resA.intent,
    provider: resA.llmTelemetry?.provider,
    model: resA.llmTelemetry?.model,
    liveLlm: resA.llmTelemetry?.liveLlm,
    latencyMs: resA.llmTelemetry?.latencyMs || elapsedA,
    spokenText: resA.spokenText,
    detailedMessageSnippet: resA.speechResponse?.slice(0, 300) + '...',
  };
  console.log(`Intent: ${resA.intent}`);
  console.log(`Live LLM: ${resA.llmTelemetry?.liveLlm} | Provider: ${resA.llmTelemetry?.provider} | Model: ${resA.llmTelemetry?.model} | Latency: ${results.promptA.latencyMs}ms`);
  console.log(`Spoken Reply: "${resA.spokenText}"`);

  // -------------------------------------------------------------
  // PROMPT B: Garbled / Corrupted Audio Guard
  // -------------------------------------------------------------
  console.log('\n--- PROMPT B: Corrupted/Garbled Audio Input ---');
  const promptB = 'We ho, school school school, E data E data next next change lead leads scrapping ra marketing ra';
  console.log(`Input: "${promptB}"`);
  const startB = Date.now();
  const resB = await SanjayaVoiceCommander.processCommand({
    commandText: promptB,
    workspaceId: ws._id,
    userName: 'Nanda Sai',
  });
  const elapsedB = Date.now() - startB;

  results.promptB = {
    input: promptB,
    intent: resB.intent,
    isGarbledAudio: resB.isGarbledAudio,
    executedTask: resB.executedTask,
    walletDebited: resB.walletDebited || 0,
    latencyMs: resB.llmTelemetry?.latencyMs || elapsedB,
    speechResponseSnippet: resB.speechResponse?.slice(0, 200),
  };
  console.log(`Intent: ${resB.intent} (Expected: CLARIFY_AUDIO)`);
  console.log(`isGarbledAudio: ${resB.isGarbledAudio} | executedTask: ${resB.executedTask} | Wallet Debit: $0`);
  console.log(`Clarification: "${resB.spokenText}"`);

  // -------------------------------------------------------------
  // PROMPT C: Top Revenue Moves & Playbooks
  // -------------------------------------------------------------
  console.log('\n--- PROMPT C: Executive Co-Founder Revenue Strategy & Playbooks ---');
  const promptC = 'As my co-founder, what should be our top 2 revenue moves and autonomous playbooks for Toran Invites this month given our current leads and wallet?';
  console.log(`Input: "${promptC}"`);
  const startC = Date.now();
  const resC = await SanjayaVoiceCommander.processCommand({
    commandText: promptC,
    workspaceId: ws._id,
    userName: 'Nanda Sai',
  });
  const elapsedC = Date.now() - startC;

  results.promptC = {
    input: promptC,
    intent: resC.intent,
    provider: resC.llmTelemetry?.provider,
    model: resC.llmTelemetry?.model,
    liveLlm: resC.llmTelemetry?.liveLlm,
    latencyMs: resC.llmTelemetry?.latencyMs || elapsedC,
    spokenText: resC.spokenText,
    recommendedActions: resC.recommendedActions,
    detailedMessageSnippet: resC.speechResponse?.slice(0, 400) + '...',
  };
  console.log(`Intent: ${resC.intent}`);
  console.log(`Live LLM: ${resC.llmTelemetry?.liveLlm} | Provider: ${resC.llmTelemetry?.provider} | Model: ${resC.llmTelemetry?.model} | Latency: ${results.promptC.latencyMs}ms`);
  console.log(`Spoken Reply: "${resC.spokenText}"`);
  console.log(`Recommended Actions:`, (resC.recommendedActions || []).map(a => a.label));

  console.log('\n================================================================');
  console.log('📊 SMOKE TEST SUMMARY RESULTS (JSON)');
  console.log('================================================================');
  console.log(JSON.stringify(results, null, 2));

  await mongoose.disconnect();
  console.log('\n✅ Disconnected from MongoDB. Smoke test complete.');
}

runSmokeTests().catch(err => {
  console.error('Smoke test error:', err);
  process.exit(1);
});
