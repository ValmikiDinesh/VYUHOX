import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';

dotenv.config();

async function checkDoc() {
  await mongoose.connect(process.env.MONGODB_URI);
  let doc = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
  console.log('llmConfig keys:', Object.keys(doc.llmConfig || {}));
  console.log('routing:', doc.llmConfig?.routing);
  
  // Set full defaults and update
  const defaults = LlmConfigService.getDefaultConfig();
  if (!doc.llmConfig.routing || !doc.llmConfig.routing.tierDefaults) {
    doc.llmConfig.routing = defaults.routing;
  }
  doc.llmConfig.providers.gemini.defaultModels = defaults.providers.gemini.defaultModels;
  doc.markModified('llmConfig');
  await doc.save();
  console.log('Saved healed doc!');

  const reread = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
  console.log('Reread routing.tierDefaults:', reread.llmConfig?.routing?.tierDefaults);
  console.log('Reread providers.gemini.defaultModels:', reread.llmConfig?.providers?.gemini?.defaultModels);
  await mongoose.disconnect();
}

checkDoc().catch(console.error);
