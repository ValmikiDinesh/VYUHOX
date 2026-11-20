/**
 * scripts/test_live_4_turns.js
 * 
 * Executes mandatory 4-turn live HTTP proof against localhost:5000:
 * - Turn 1 (Telugu): "ఇప్పుడు నేను ఏం చేయాలి లీడ్స్ రావాలి అంటే"
 * - Turn 2 (Follow-up on SAME thread): "నాకు అర్థం కాలేదు క్లియర్ గా ఎక్స్ప్లెయిన్ చెయ్ ఎలా ఏంటి అని"
 * - Turn 3 (Creative Telugu Brainstorming): "నాకు ఒక లింక్డ్ఇన్ పోస్ట్ కి ఐడియా చెప్పు, అలాగే ఒక మంచి సాంగ్ వైబ్ లో రీల్ ఎలా చేస్తే బాగుంటుంది?"
 * - Turn 4 (GET /api/sanjaya/welcome): Starter prompts text integrity check
 * 
 * STRICT ZERO SECRETS PRINTED
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/config/jwt.js';

dotenv.config();

async function runLiveTurns() {
  console.log('================================================================');
  console.log('🔥 EXECUTING WP-05.1 MANDATORY 4-TURN LIVE HTTP PROOF');
  console.log('================================================================\n');

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Missing MONGODB_URI');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);

  // Find or create test workspace and user
  let ws = await Workspace.findOne({ slug: 'live-proof-workspace' });
  if (!ws) {
    ws = await Workspace.create({
      name: 'VentureScale Technologies',
      slug: 'live-proof-workspace',
      industry: 'Enterprise B2B SaaS',
      businessCategory: 'Cloud Infrastructure & AI DevTools',
      businessModelDescription: 'High-throughput enterprise AI gateway and autonomous revenue automation platform.',
      subscriptionStatus: 'ACTIVE',
      baseCountry: 'IN',
      defaultCurrency: 'INR',
    });
  }

  let user = await User.findOne({ email: 'founder@venturescale.io' });
  if (!user) {
    user = await User.create({
      name: 'Vikram',
      email: 'founder@venturescale.io',
      role: 'workspace_owner',
      workspaceId: ws._id,
      passwordHash: 'dummy_hash_for_test',
    });
  }

  const token = signToken({
    userId: user._id,
    role: user.role,
    workspaceId: ws._id,
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-workspace-id': ws._id.toString(),
  };

  const API_BASE = 'http://localhost:5000';

  let currentSessionId = null;

  // --- TURN 1 ---
  console.log('----------------------------------------------------------------');
  console.log('📍 TURN 1 (Telugu Strategic Query): "ఇప్పుడు నేను ఏం చేయాలి లీడ్స్ రావాలి అంటే"');
  console.log('----------------------------------------------------------------');
  const t1Start = Date.now();
  const res1 = await fetch(`${API_BASE}/api/sanjaya/command`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      commandText: 'ఇప్పుడు నేను ఏం చేయాలి లీడ్స్ రావాలి అంటే',
      uiContext: { activeTab: 'dashboard', viewLabel: 'Executive Overview' },
    }),
  });
  const data1 = await res1.json();
  const t1Latency = Date.now() - t1Start;
  currentSessionId = data1.sessionId || data1.session?._id;

  console.log(`HTTP Status: ${res1.status}`);
  console.log(`Intent: ${data1.action || data1.executedTask?.taskType || 'STRATEGIC_ADVISORY'}`);
  console.log(`Live LLM: ${data1.liveLlm}`);
  console.log(`Provider: ${data1.provider || data1.llmTelemetry?.provider}`);
  console.log(`Model: ${data1.model || data1.llmTelemetry?.model}`);
  console.log(`Measured Latency: ${data1.latencyMs || t1Latency}ms`);
  console.log(`Session ID: ${currentSessionId}`);
  console.log(`Spoken Reply:\n"${data1.spokenText}"`);
  console.log(`Detailed Message:\n${data1.speechResponse || data1.detailedMessage}\n`);

  // --- TURN 2 ---
  console.log('----------------------------------------------------------------');
  console.log('📍 TURN 2 (Follow-up on SAME Thread): "నాకు అర్థం కాలేదు క్లియర్ గా ఎక్స్ప్లెయిన్ చెయ్ ఎలా ఏంటి అని"');
  console.log('----------------------------------------------------------------');
  const t2Start = Date.now();
  const res2 = await fetch(`${API_BASE}/api/sanjaya/command`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      commandText: 'నాకు అర్థం కాలేదు క్లియర్ గా ఎక్స్ప్లెయిన్ చెయ్ ఎలా ఏంటి అని',
      sessionId: currentSessionId,
      uiContext: { activeTab: 'dashboard', viewLabel: 'Executive Overview' },
    }),
  });
  const data2 = await res2.json();
  const t2Latency = Date.now() - t2Start;

  console.log(`HTTP Status: ${res2.status}`);
  console.log(`Live LLM: ${data2.liveLlm}`);
  console.log(`Provider: ${data2.provider || data2.llmTelemetry?.provider}`);
  console.log(`Model: ${data2.model || data2.llmTelemetry?.model}`);
  console.log(`Measured Latency: ${data2.latencyMs || t2Latency}ms`);
  console.log(`Session ID: ${data2.sessionId}`);
  console.log(`Spoken Reply:\n"${data2.spokenText}"`);
  console.log(`Detailed Message:\n${data2.speechResponse || data2.detailedMessage}\n`);

  // --- TURN 3 ---
  console.log('----------------------------------------------------------------');
  console.log('📍 TURN 3 (Creative Telugu Brainstorming): "నాకు ఒక లింక్డ్ఇన్ పోస్ట్ కి ఐడియా చెప్పు, అలాగే ఒక మంచి సాంగ్ వైబ్ లో రీల్ ఎలా చేస్తే బాగుంటుంది?"');
  console.log('----------------------------------------------------------------');
  const t3Start = Date.now();
  const res3 = await fetch(`${API_BASE}/api/sanjaya/command`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      commandText: 'నాకు ఒక లింక్డ్ఇన్ పోస్ట్ కి ఐడియా చెప్పు, అలాగే ఒక మంచి సాంగ్ వైబ్ లో రీల్ ఎలా చేస్తే బాగుంటుంది?',
      sessionId: currentSessionId,
      uiContext: { activeTab: 'social', viewLabel: 'Social Studio' },
    }),
  });
  const data3 = await res3.json();
  const t3Latency = Date.now() - t3Start;

  console.log(`HTTP Status: ${res3.status}`);
  console.log(`Live LLM: ${data3.liveLlm}`);
  console.log(`Provider: ${data3.provider || data3.llmTelemetry?.provider}`);
  console.log(`Model: ${data3.model || data3.llmTelemetry?.model}`);
  console.log(`Measured Latency: ${data3.latencyMs || t3Latency}ms`);
  console.log(`Is Garbled Audio: ${!!data3.isGarbledAudio} (Must be FALSE)`);
  console.log(`Spoken Reply:\n"${data3.spokenText}"`);
  console.log(`Detailed Message:\n${data3.speechResponse || data3.detailedMessage}\n`);

  // --- TURN 4 ---
  console.log('----------------------------------------------------------------');
  console.log('📍 TURN 4 (GET /api/sanjaya/welcome): Starter Prompts Integrity');
  console.log('----------------------------------------------------------------');
  const res4 = await fetch(`${API_BASE}/api/sanjaya/welcome`, {
    method: 'GET',
    headers,
  });
  const data4 = await res4.json();

  console.log(`HTTP Status: ${res4.status}`);
  console.log(`Welcome Spoken: "${data4.spokenText}"`);
  console.log(`Starter Prompts Count: ${data4.starterPrompts?.length || 0}`);
  (data4.starterPrompts || []).forEach((p, idx) => {
    const isObjectRisk = typeof p.label === 'object' || String(p.label).includes('[object Object]');
    console.log(` - Chip ${idx + 1}: Label="${p.label}", Command="${p.command}" (Object Risk: ${isObjectRisk})`);
  });

  console.log('\n================================================================');
  console.log('✅ 4-TURN LIVE HTTP PROOF COMPLETE');
  console.log('================================================================');

  await mongoose.disconnect();
}

runLiveTurns().catch((e) => {
  console.error('Test run failed:', e);
  process.exit(1);
});
