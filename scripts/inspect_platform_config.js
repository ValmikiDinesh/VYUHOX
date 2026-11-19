import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { PlatformConfig } from '../src/models/PlatformConfig.js';

dotenv.config();

async function inspectPlatformConfig() {
  await mongoose.connect(process.env.MONGODB_URI);
  const doc = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
  console.log('PlatformConfig GLOBAL_CONFIG:');
  console.log('providers.gemini:', {
    enabled: doc?.llmConfig?.providers?.gemini?.enabled,
    hasKey: !!doc?.llmConfig?.providers?.gemini?.encryptedApiKey,
    defaultModels: doc?.llmConfig?.providers?.gemini?.defaultModels,
  });
  console.log('routing.tierDefaults:', doc?.llmConfig?.routing?.tierDefaults);
  console.log('routing.moduleOverrides:', doc?.llmConfig?.routing?.moduleOverrides);
  await mongoose.disconnect();
}

inspectPlatformConfig().catch(console.error);
