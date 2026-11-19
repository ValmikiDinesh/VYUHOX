import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';

dotenv.config();

async function testGeneration() {
  await mongoose.connect(process.env.MONGODB_URI);
  const geminiKey = await LlmConfigService.getDecryptedKey('gemini');

  const modelsToTest = [
    'gemini-3.5-flash-lite',
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-3.1-flash-lite-preview',
    'gemini-3.1-flash-lite'
  ];

  for (const model of modelsToTest) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const start = Date.now();
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Hello, reply with one word: OK' }] }]
        }),
        signal: controller.signal
      });
      clearTimeout(timeout);
      const latency = Date.now() - start;
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        console.log(`[PASS] ${model} HTTP ${res.status} (${latency}ms): "${text}"`);
      } else {
        const errTxt = await res.text();
        console.log(`[FAIL] ${model} HTTP ${res.status}: ${errTxt.slice(0, 100)}`);
      }
    } catch (e) {
      clearTimeout(timeout);
      console.log(`[ERROR] ${model}: ${e.message}`);
    }
  }

  await mongoose.disconnect();
}

testGeneration().catch(console.error);
