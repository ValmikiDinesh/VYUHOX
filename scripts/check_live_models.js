import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';

dotenv.config();

async function checkModels() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('[CheckModels] Connected to MongoDB');

  const config = await LlmConfigService.getConfig();
  console.log('[CheckModels] Failover order:', config.routing?.failoverOrder);
  console.log('[CheckModels] Tier defaults:', config.routing?.tierDefaults);

  // Check Gemini
  const geminiKey = await LlmConfigService.getDecryptedKey('gemini');
  if (geminiKey) {
    console.log('[CheckModels] Gemini key is present.');
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`);
      console.log('[CheckModels] Gemini /models HTTP status:', res.status);
      if (res.ok) {
        const data = await res.json();
        const models = (data.models || []).map(m => m.name.replace('models/', ''));
        console.log('[CheckModels] Total Gemini models:', models.length);
        const generateModels = (data.models || [])
          .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
          .map(m => m.name.replace('models/', ''));
        console.log('[CheckModels] Gemini generateContent models:', generateModels);
      } else {
        const errTxt = await res.text();
        console.log('[CheckModels] Gemini error:', res.status, errTxt.substring(0, 200));
      }
    } catch (e) {
      console.log('[CheckModels] Gemini fetch error:', e.message);
    }
  } else {
    console.log('[CheckModels] Gemini key is NOT present');
  }

  // Check OpenAI
  const openaiKey = await LlmConfigService.getDecryptedKey('openai');
  if (openaiKey) {
    console.log('[CheckModels] OpenAI key is present.');
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${openaiKey}` }
      });
      console.log('[CheckModels] OpenAI /models HTTP status:', res.status);
      if (res.ok) {
        const data = await res.json();
        const models = (data.data || []).map(m => m.id);
        console.log('[CheckModels] Total OpenAI models:', models.length);
        console.log('[CheckModels] Sample OpenAI models:', models.filter(m => m.includes('gpt')).slice(0, 10));
      } else {
        const errTxt = await res.text();
        console.log('[CheckModels] OpenAI error:', res.status, errTxt.substring(0, 200));
      }
    } catch (e) {
      console.log('[CheckModels] OpenAI fetch error:', e.message);
    }
  } else {
    console.log('[CheckModels] OpenAI key is NOT present');
  }

  // Check Groq
  const groqKey = await LlmConfigService.getDecryptedKey('groq');
  if (groqKey) {
    console.log('[CheckModels] Groq key is present.');
    try {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${groqKey}` }
      });
      console.log('[CheckModels] Groq /models HTTP status:', res.status);
      if (res.ok) {
        const data = await res.json();
        const models = (data.data || []).map(m => m.id);
        console.log('[CheckModels] Groq models:', models);
      }
    } catch (e) {
      console.log('[CheckModels] Groq fetch error:', e.message);
    }
  }

  await mongoose.disconnect();
}

checkModels().catch(console.error);
