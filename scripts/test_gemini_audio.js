import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';

dotenv.config();

async function testAudioTranscription() {
  await mongoose.connect(process.env.MONGODB_URI);
  const geminiKey = await LlmConfigService.getDecryptedKey('gemini');

  // Create a minimal 1-second silent WAV PCM buffer
  const sampleRate = 16000;
  const numChannels = 1;
  const bytesPerSample = 2;
  const dataSize = sampleRate * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28);
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32);
  buffer.writeUInt16LE(bytesPerSample * 8, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const base64Audio = buffer.toString('base64');
  const models = ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const start = Date.now();
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: 'audio/wav',
                    data: base64Audio,
                  },
                },
                { text: 'Transcribe this audio. Return JSON: {"transcript": string}' },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      });
      const latency = Date.now() - start;
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        console.log(`[PASS] Audio ${model} HTTP ${res.status} (${latency}ms): "${text}"`);
      } else {
        const errTxt = await res.text();
        console.log(`[FAIL] Audio ${model} HTTP ${res.status}: ${errTxt.slice(0, 100)}`);
      }
    } catch (e) {
      console.log(`[ERROR] Audio ${model}: ${e.message}`);
    }
  }

  await mongoose.disconnect();
}

testAudioTranscription().catch(console.error);
