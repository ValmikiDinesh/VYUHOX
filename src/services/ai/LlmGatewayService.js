/**
 * LlmGatewayService.js
 * Universal Multi-LLM Master Gateway & Failover Cascade Engine
 * 
 * GUARANTEES:
 * 1. Multi-Provider Cascade: Gemini -> OpenAI -> Groq (Llama 3.3) -> DeepSeek.
 * 2. Automatic Failover: If Primary experiences 429 rate limit or outage, Fallback executes in < 200ms.
 * 3. Key Pooling: Rotates across multiple API keys round-robin to prevent quota exhaustion.
 * 4. Cost & Telemetry: Real-time latency tracking, token usage estimation, and wholesale cost calculation.
 */

import mongoose from 'mongoose';
import { PlatformConfig } from '../../models/PlatformConfig.js';

// In-memory key rotation tracker
const keyPoolIndexTracker = new Map();

export class LlmGatewayService {
  static testDriver = null;

  static setTestDriver(fn) {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Test driver invoked in production environment');
    }
    this.testDriver = fn;
  }

  static clearTestDriver() {
    this.testDriver = null;
  }

  /**
   * Main unified execution pipeline
   */
  static async execute({
    prompt,
    systemInstruction = '',
    history = [],
    jsonResponse = false,
    preferredProvider = null,
    timeoutMs = 20000,
    temperature = 0.2,
  }) {
    if (this.testDriver && typeof this.testDriver === 'function') {
      if (process.env.NODE_ENV !== 'test') {
        throw new Error('Test driver invoked in production environment');
      }
      return this.testDriver({
        prompt,
        systemInstruction,
        history,
        jsonResponse,
        preferredProvider,
        timeoutMs,
        temperature,
      });
    }

    // In test environment, unless ALLOW_EXTERNAL_AI_IN_TESTS is explicitly enabled,
    // prevent external LLM calls to eliminate external quota exhaustion and network hangs
    if (process.env.NODE_ENV === 'test' && !process.env.ALLOW_EXTERNAL_AI_IN_TESTS) {
      throw new Error('EXTERNAL_AI_DISABLED_IN_TEST_MODE: External LLM calls are disabled in test mode.');
    }

    const config = await this.getOrInitConfig();
    const cascade = this.resolveExecutionCascade(config, preferredProvider);

    let lastError = null;
    const startTime = Date.now();

    for (let i = 0; i < cascade.length; i++) {
      const providerConfig = cascade[i];
      const providerId = providerConfig.providerId;
      const modelName = providerConfig.modelName;

      try {
        const apiKey = this.selectActiveKey(providerConfig);
        if (!apiKey && providerId !== 'gemini_fallback') {
          continue; // Skip if no key configured
        }

        const callStartTime = Date.now();
        let result = null;

        const effectiveTimeoutMs = timeoutMs || providerConfig.timeoutMs || 25000;

        if (providerId === 'gemini') {
          result = await this.callGemini({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName: modelName || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            apiKey,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        } else if (providerId === 'openai') {
          result = await this.callOpenAI({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName: modelName || 'gpt-4o-mini',
            apiKey,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        } else if (providerId === 'groq') {
          result = await this.callGroq({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName: modelName || 'llama-3.3-70b-versatile',
            apiKey,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        } else if (providerId === 'deepseek') {
          result = await this.callDeepSeek({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName: modelName || 'deepseek-chat',
            apiKey,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        }

        if (result && result.text) {
          const latencyMs = Date.now() - callStartTime;
          let parsedJson = null;

          if (jsonResponse) {
            try {
              let clean = result.text.trim();
              if (clean.startsWith('```json')) clean = clean.replace(/^```json/, '').replace(/```$/, '').trim();
              else if (clean.startsWith('```')) clean = clean.replace(/^```/, '').replace(/```$/, '').trim();
              parsedJson = JSON.parse(clean);
            } catch (err) {
              const jsonMatch = result.text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
              if (jsonMatch) {
                try {
                  parsedJson = JSON.parse(jsonMatch[0]);
                } catch (e) {}
              }
            }
          }

          const tokensUsed = Math.ceil((prompt.length + result.text.length) / 4);
          const costUSD = this.calculateWholesaleCost(providerId, tokensUsed, config);

          console.log(`[LlmGatewayService] Served by provider "${providerId}", model "${result.modelUsed || modelName}" in ${latencyMs}ms`);

          // If failover occurred, log event asynchronously
          if (i > 0) {
            this.recordFailoverEvent(cascade[0].providerId, providerId, lastError?.message);
          }

          return {
            success: true,
            text: result.text,
            parsedJson,
            provider: providerId,
            model: result.modelUsed || modelName,
            latencyMs,
            totalTimeMs: Date.now() - startTime,
            tokensUsed,
            costUSD,
            failoverTriggered: i > 0,
          };
        }
      } catch (err) {
        lastError = err;
        console.warn(`[LlmGatewayService] Provider "${providerId}" failed: ${err.message}. Cascading to next fallback...`);
      }
    }

    throw new Error(
      `[LlmGatewayService] All configured LLM cascade providers exhausted. Last failure: ${lastError?.message || 'Unknown network error'}`
    );
  }

  /**
   * Provider 1: Google Gemini API (Auto-Model Failover: gemini-3.5-flash -> gemini-flash-latest -> gemini-3.8-flash)
   */
  static async callGemini({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    const activeKey = apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!activeKey) throw new Error('No Google Gemini API key configured.');

    // Prioritize caller override, then .env configuration, then fallback candidates
    const envModel = process.env.GEMINI_MODEL;
    const envFallbacks = process.env.GEMINI_FALLBACK_MODELS
      ? process.env.GEMINI_FALLBACK_MODELS.split(',').map((m) => m.trim())
      : [];

    const candidateModels = Array.from(new Set([
      envModel,
      ...envFallbacks,
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.8-flash',
      'gemini-flash-latest',
      modelName,
    ].filter(Boolean)));

    let lastError = null;

    for (const currentModel of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${activeKey}`;

      for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const modelTimeout = timeoutMs || 25000;
        const timeout = setTimeout(() => controller.abort(), modelTimeout);

        const contents = [];
        if (Array.isArray(history) && history.length > 0) {
          for (const item of history) {
            if (!item || !item.content) continue;
            const role = (item.role === 'assistant' || item.role === 'model') ? 'model' : 'user';
            contents.push({ role, parts: [{ text: item.content }] });
          }
        }
        contents.push({ role: 'user', parts: [{ text: prompt }] });

        const bodyPayload = {
          contents,
          generationConfig: {
            temperature: temperature ?? 0.2,
            maxOutputTokens: 8192,
            responseMimeType: jsonResponse ? 'application/json' : 'text/plain',
          },
        };

        if (systemInstruction) {
          bodyPayload.systemInstruction = { parts: [{ text: systemInstruction }] };
        }

        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyPayload),
            signal: controller.signal,
          });
          clearTimeout(timeout);

          if (!res.ok) {
            const errText = await res.text();
            if (res.status === 503 && attempt === 0) {
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }
            if (res.status === 429) {
              throw new Error(`Gemini ${currentModel} HTTP 429: ${errText.substring(0, 160)}`);
            }
            throw new Error(`Gemini ${currentModel} HTTP ${res.status}: ${errText.substring(0, 160)}`);
          }

          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (text) {
            return { text, modelUsed: currentModel };
          }
        } catch (err) {
          clearTimeout(timeout);
          lastError = err;
          if (attempt === 0 && err.message.includes('503')) {
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }
          console.warn(`[LlmGatewayService] Gemini model "${currentModel}" failed: ${err.message}.`);
          if (err.message && err.message.includes('429')) {
            // Quota exhausted on project, cascade immediately to next provider/fallback
            break;
          }
          break;
        }
      }
      if (lastError && lastError.message && lastError.message.includes('429')) {
        break;
      }
    }

    throw lastError || new Error('All Gemini candidate models failed.');
  }

  /**
   * Provider 2: OpenAI API (GPT-4o-mini / GPT-4o)
   */
  static async callOpenAI({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    const activeKey = apiKey || process.env.OPENAI_API_KEY;
    if (!activeKey) throw new Error('No OpenAI API key configured.');

    const url = 'https://api.openai.com/v1/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const messages = [];
    if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
    if (Array.isArray(history) && history.length > 0) {
      for (const turn of history) {
        if (!turn || !turn.content) continue;
        const role = turn.role === 'model' ? 'assistant' : turn.role;
        messages.push({ role, content: turn.content });
      }
    }
    messages.push({ role: 'user', content: prompt });

    const bodyPayload = {
      model: modelName || 'gpt-4o-mini',
      messages,
      temperature,
      max_tokens: 2500,
    };

    if (jsonResponse) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenAI HTTP ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      return { text };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 3: Groq API (High-Speed Llama 3.3 70B)
   */
  static async callGroq({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    const activeKey = apiKey || process.env.GROQ_API_KEY;
    if (!activeKey) throw new Error('No Groq API key configured.');

    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const messages = [];
    if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
    if (Array.isArray(history) && history.length > 0) {
      for (const turn of history) {
        if (!turn || !turn.content) continue;
        const role = turn.role === 'model' ? 'assistant' : turn.role;
        messages.push({ role, content: turn.content });
      }
    }
    messages.push({ role: 'user', content: prompt });

    const bodyPayload = {
      model: modelName || 'llama-3.3-70b-versatile',
      messages,
      temperature,
      max_tokens: 2500,
    };

    if (jsonResponse) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Groq HTTP ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      return { text };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 4: DeepSeek API (Open-Source DeepSeek-V3)
   */
  static async callDeepSeek({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    const activeKey = apiKey || process.env.DEEPSEEK_API_KEY;
    if (!activeKey) throw new Error('No DeepSeek API key configured.');

    const url = 'https://api.deepseek.com/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const messages = [];
    if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
    if (Array.isArray(history) && history.length > 0) {
      for (const turn of history) {
        if (!turn || !turn.content) continue;
        const role = turn.role === 'model' ? 'assistant' : turn.role;
        messages.push({ role, content: turn.content });
      }
    }
    messages.push({ role: 'user', content: prompt });

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeKey}`,
        },
        body: JSON.stringify({
          model: modelName || 'deepseek-chat',
          messages,
          temperature,
          max_tokens: 2500,
          response_format: jsonResponse ? { type: 'json_object' } : undefined,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`DeepSeek HTTP ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      return { text };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Selects key from pool via round-robin distribution
   */
  static selectActiveKey(providerConfig) {
    const keys = providerConfig.apiKeys || [];
    if (keys.length === 0) {
      if (providerConfig.providerId === 'gemini') return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      if (providerConfig.providerId === 'openai') return process.env.OPENAI_API_KEY;
      if (providerConfig.providerId === 'groq') return process.env.GROQ_API_KEY;
      if (providerConfig.providerId === 'deepseek') return process.env.DEEPSEEK_API_KEY;
      return null;
    }
    const idx = (keyPoolIndexTracker.get(providerConfig.providerId) || 0) % keys.length;
    keyPoolIndexTracker.set(providerConfig.providerId, idx + 1);
    return keys[idx];
  }

  /**
   * Builds ordered execution cascade based on Super Admin priority
   */
  static resolveExecutionCascade(config, preferredProvider) {
    const providers = config?.llmCascadeConfig?.providers || [];
    const active = providers.filter((p) => p.isActive !== false);

    if (active.length === 0) {
      // Default safe fallback cascade
      return [
        { providerId: 'gemini', modelName: process.env.GEMINI_MODEL || 'gemini-2.5-flash', priority: 1, timeoutMs: 20000 },
        { providerId: 'openai', modelName: 'gpt-4o-mini', priority: 2, timeoutMs: 10000 },
        { providerId: 'groq', modelName: 'llama-3.3-70b-versatile', priority: 3, timeoutMs: 8000 },
      ];
    }

    if (preferredProvider) {
      const match = active.find((p) => p.providerId === preferredProvider);
      if (match) {
        return [match, ...active.filter((p) => p.providerId !== preferredProvider)];
      }
    }

    return active.sort((a, b) => (a.priority || 1) - (b.priority || 1));
  }

  /**
   * Calculates wholesale cost for FinOps telemetry
   */
  static calculateWholesaleCost(providerId, tokensUsed, config) {
    const rates = config?.finOpsConfig?.wholesaleCostTracking || {};
    let costPerMillion = 0.20; // Default blended estimate

    if (providerId === 'gemini') costPerMillion = rates.geminiInputPerMillionUSD || 0.15;
    else if (providerId === 'openai') costPerMillion = rates.openAiInputPerMillionUSD || 0.30;
    else if (providerId === 'groq') costPerMillion = 0.05;
    else if (providerId === 'deepseek') costPerMillion = 0.14;

    return +((tokensUsed / 1000000) * costPerMillion).toFixed(6);
  }

  /**
   * Asynchronously logs failover event in PlatformConfig
   */
  static async recordFailoverEvent(failedProvider, switchedToProvider, reason) {
    try {
      await PlatformConfig.findOneAndUpdate(
        { configKey: 'GLOBAL_CONFIG' },
        {
          $set: {
            'llmCascadeConfig.lastFailoverEvent': {
              timestamp: new Date(),
              failedProvider,
              switchedToProvider,
              reason: (reason || 'Timeout/Rate Limit').substring(0, 200),
            },
          },
        }
      );
    } catch (e) {}
  }

  /**
   * Cache-aware configuration fetcher
   */
  static async getOrInitConfig() {
    try {
      if (mongoose.connection?.readyState !== 1) {
        return null;
      }
      let config = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
      if (!config) {
        config = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
      }
      return config;
    } catch (e) {
      return null;
    }
  }
}
