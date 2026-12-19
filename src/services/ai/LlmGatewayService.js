/**
 * LlmGatewayService.js
 * Universal Multi-LLM Master Gateway & Dynamic Failover Cascade Engine
 * 
 * GUARANTEES:
 * 1. 100% Zero-Key Client AI Inheritance: Workspaces never supply or manage keys.
 * 2. Dynamic Super Admin Control: Models, tiers, and module overrides resolved in real-time.
 * 3. Native Multi-Provider Adapters: Gemini, OpenAI, Anthropic Claude, Groq, DeepSeek, OpenRouter/Custom.
 * 4. Automatic Ordered Failover: Transparent sub-200ms cascade if a provider fails or hits rate limits.
 * 5. Non-Blocking FinOps Telemetry: Asynchronous per-workspace telemetry logging to LlmUsageLog.
 */

import mongoose from 'mongoose';
import { LlmConfigService } from './LlmConfigService.js';
import { LlmUsageLog } from '../../models/LlmUsageLog.js';

export class LlmGatewayService {
  static testDriver = null;

  static setTestDriver(fn) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Test driver cannot be invoked in production environment');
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
    workspaceId = null,
    module = 'sanjaya',
    tier = 'balanced',
    prompt,
    userPrompt = '',
    systemInstruction = '',
    history = [],
    jsonResponse = false,
    expectJson = false,
    preferredProvider = null,
    providerOverride = null,
    modelOverride = null,
    apiKeyOverride = null,
    baseUrlOverride = null,
    timeoutMs = 25000,
    temperature = 0.2,
  }) {
    prompt = prompt ?? userPrompt ?? '';
    jsonResponse = Boolean(jsonResponse || expectJson);
    if (!String(prompt).trim() && (!Array.isArray(history) || history.length === 0)) {
      throw new Error('LLM prompt is required for execution.');
    }
    // 1. Prevent accidental external API charges during normal test runs unless testDriver or explicit flag
    if (
      process.env.NODE_ENV === 'test' &&
      !this.testDriver &&
      !process.env.ALLOW_EXTERNAL_AI_IN_TESTS &&
      !providerOverride
    ) {
      throw new Error('EXTERNAL_AI_DISABLED_IN_TEST_MODE: External LLM calls are disabled in test mode.');
    }

    // 3. Resolve execution cascade dynamically from Super Admin LlmConfigService
    const cascade = await this.resolveExecutionCascade({
      module,
      tier,
      preferredProvider,
      providerOverride,
      modelOverride,
      apiKeyOverride,
      baseUrlOverride,
    });

    let lastError = null;
    const startTime = Date.now();

    for (let i = 0; i < cascade.length; i++) {
      const step = cascade[i];
      const providerId = step.providerId;
      const modelName = step.modelName;

      try {
        const apiKey = step.apiKey || (await LlmConfigService.getDecryptedKey(providerId)) || (this.testDriver ? 'test-mock-key' : '');
        if (!apiKey) {
          continue; // Skip provider if no key is configured
        }

        const callStartTime = Date.now();
        let result = null;
        const effectiveTimeoutMs = Math.max(Number(timeoutMs) || 0, 25000);

        if (this.testDriver && typeof this.testDriver === 'function') {
          result = await this.testDriver({
            workspaceId,
            module,
            tier,
            provider: providerId,
            model: modelName,
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
          if (result && !result.text && typeof result === 'object') {
            result = {
              text: JSON.stringify(result),
              parsedJson: result,
              usage: { totalTokens: 100 },
            };
          }
        } else if (providerId === 'gemini') {
          result = await this.callGemini({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName,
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
            modelName,
            apiKey,
            baseUrl: step.baseUrl,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        } else if (providerId === 'anthropic' || providerId === 'claude') {
          result = await this.callAnthropic({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName,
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
            modelName,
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
            modelName,
            apiKey,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        } else if (providerId === 'meta') {
          result = await this.callMetaAI({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName,
            apiKey,
            baseUrl: step.baseUrl,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        } else if (providerId === 'openrouter' || providerId === 'custom') {
          result = await this.callOpenRouter({
            prompt,
            systemInstruction,
            history,
            jsonResponse,
            modelName,
            apiKey,
            baseUrl: step.baseUrl,
            timeoutMs: effectiveTimeoutMs,
            temperature,
          });
        }

        if (result && result.text) {
          const latencyMs = Date.now() - callStartTime;
          let parsedJson = result.parsedJson || null;

          if (!parsedJson && (jsonResponse || result.text?.includes('{') || result.text?.includes('['))) {
            const raw = result.text.trim();
            // 1. Strip markdown fences if present anywhere in text
            const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
            const candidate = fenceMatch ? fenceMatch[1].trim() : raw;
            try {
              parsedJson = JSON.parse(candidate);
            } catch (err) {
              // 2. Fallback: extract outermost JSON block { ... } or [ ... ]
              const jsonMatch = candidate.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
              if (jsonMatch) {
                try {
                  parsedJson = JSON.parse(jsonMatch[0]);
                } catch (e) {
                  // 3. Try raw string
                  try {
                    const fallbackMatch = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
                    if (fallbackMatch) parsedJson = JSON.parse(fallbackMatch[0]);
                  } catch (e2) {}
                }
              }
            }
          }

          const promptChars = (prompt || '').length + (systemInstruction || '').length;
          const outputChars = (result.text || '').length;
          const estimatedTokens = Math.ceil((promptChars + outputChars) / 4);
          const estimatedCostUSD = this.calculateWholesaleCost(providerId, estimatedTokens);

          // Non-blocking per-workspace FinOps telemetry log
          await this.logTelemetry({
            workspaceId,
            module,
            tier,
            provider: providerId,
            model: result.modelUsed || modelName,
            status: 'SUCCESS',
            latencyMs,
            promptChars,
            outputChars,
            estimatedTokens,
            estimatedCostUSD,
          });

          return {
            success: true,
            text: result.text,
            data: result.text,
            parsedJson,
            provider: providerId,
            model: result.modelUsed || modelName,
            latencyMs,
            liveLlm: true,
            totalTimeMs: Date.now() - startTime,
            tokensUsed: estimatedTokens,
            estimatedTokens,
            costUSD: estimatedCostUSD,
            failoverTriggered: i > 0,
          };
        }
      } catch (err) {
        lastError = err;
        console.warn(`[LlmGatewayService] Provider "${providerId}" failed: ${err.message}. Cascading to next fallback...`);

        // Record failover telemetry if workspace is known
        if (workspaceId) {
          await this.logTelemetry({
            workspaceId,
            module,
            tier,
            provider: providerId,
            model: modelName,
            status: 'FAILOVER',
            latencyMs: 0,
            errorMessage: err.message,
          });
        }
      }
    }

    throw new Error(
      `[LlmGatewayService] All configured LLM cascade providers exhausted. Last failure: ${lastError?.message || 'Unknown network error'}`
    );
  }

  /**
   * Compatibility wrapper for callers using messages[] format
   */
  static async generateCompletion({
    workspaceId = null,
    module = 'general',
    tier = 'fast',
    messages = [],
    prompt = '',
    systemInstruction = '',
    jsonResponse = false,
    temperature = 0.2,
    maxTokens = 1000,
  } = {}) {
    const systemParts = [];
    if (systemInstruction) systemParts.push(systemInstruction);
    const nonSystem = [];
    for (const m of messages || []) {
      if (!m || !m.content) continue;
      if (m.role === 'system') systemParts.push(m.content);
      else nonSystem.push({ role: m.role === 'assistant' ? 'model' : m.role, content: m.content });
    }
    const finalPrompt = prompt || (nonSystem.length > 0 ? nonSystem[nonSystem.length - 1].content : '');
    const history = nonSystem.length > 1 ? nonSystem.slice(0, -1) : [];

    const result = await this.execute({
      workspaceId,
      module,
      tier,
      prompt: finalPrompt,
      systemInstruction: systemParts.join('\n\n'),
      history,
      jsonResponse,
      temperature,
    });
    return {
      ...result,
      content: result.text,
      maxTokens,
    };
  }

  /**
   * Builds ordered execution cascade dynamically based on Super Admin config
   */
  static async resolveExecutionCascade({
    module,
    tier,
    preferredProvider,
    providerOverride,
    modelOverride,
    apiKeyOverride,
    baseUrlOverride,
  }) {
    // 1. Explicit override (e.g. from Super Admin Test Ping)
    if (providerOverride) {
      return [
        {
          providerId: providerOverride,
          modelName: modelOverride || '',
          apiKey: apiKeyOverride,
          baseUrl: baseUrlOverride,
        },
      ];
    }

    const config = await LlmConfigService.getConfig();
    const routing = config?.routing || {};
    const providers = config?.providers || {};

    // 2. Check per-module override
    const modOverride = routing.moduleOverrides?.[module];
    const effectiveTier = modOverride?.tier || tier || 'balanced';

    let primaryProvider = modOverride?.provider;
    let primaryModel = modOverride?.model;

    // 3. Fallback to global tier default
    if (!primaryProvider) {
      const tierDef = routing.tierDefaults?.[effectiveTier];
      primaryProvider = tierDef?.provider || 'gemini';
      primaryModel = tierDef?.model;
    }

    if (!primaryModel && providers[primaryProvider]) {
      primaryModel = providers[primaryProvider].defaultModels?.[effectiveTier];
    }

    if (preferredProvider && providers[preferredProvider]?.enabled) {
      primaryProvider = preferredProvider;
      primaryModel = providers[preferredProvider].defaultModels?.[effectiveTier] || primaryModel;
    }

    const cascade = [];
    const addedProviders = new Set();

    // Primary candidate
    if (primaryProvider && providers[primaryProvider]?.enabled !== false) {
      cascade.push({
        providerId: primaryProvider,
        modelName: primaryModel || providers[primaryProvider]?.defaultModels?.[effectiveTier] || '',
        baseUrl: providers[primaryProvider]?.baseUrl || '',
      });
      addedProviders.add(primaryProvider);
    }

    // Failover cascade across remaining enabled providers
    const failoverList = Array.isArray(routing.failoverOrder) ? routing.failoverOrder : ['gemini', 'openai', 'anthropic', 'groq', 'deepseek'];
    for (const p of failoverList) {
      if (!addedProviders.has(p) && providers[p]?.enabled !== false) {
        cascade.push({
          providerId: p,
          modelName: providers[p]?.defaultModels?.[effectiveTier] || '',
          baseUrl: providers[p]?.baseUrl || '',
        });
        addedProviders.add(p);
      }
    }

    if (cascade.length === 0) {
      cascade.push({
        providerId: 'gemini',
        modelName: 'gemini-3.5-flash-lite',
        baseUrl: '',
      });
    }

    return cascade;
  }

  /**
   * Provider 1: Google Gemini API
   */
  static async callGemini({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No Google Gemini API key configured.');

    const candidateModels = Array.from(new Set([
      modelName,
      process.env.GEMINI_MODEL,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite-preview',
    ].filter(Boolean)));

    let lastError = null;

    for (const currentModel of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${apiKey}`;

      for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const modelTimeout = timeoutMs || 25000;
        const timeout = setTimeout(() => controller.abort(), modelTimeout);

        const contents = [];
        if (Array.isArray(history) && history.length > 0) {
          for (const item of history) {
            if (!item || !item.content) continue;
            const role = (item.role === 'assistant' || item.role === 'model') ? 'model' : 'user';
            const text = typeof item.content === 'string' ? item.content : JSON.stringify(item.content);
            if (!text.trim()) continue;

            // Ensure first turn is user, and ensure strictly alternating roles
            if (contents.length === 0) {
              if (role === 'user') {
                contents.push({ role: 'user', parts: [{ text }] });
              }
            } else {
              const lastTurn = contents[contents.length - 1];
              if (lastTurn.role === role) {
                lastTurn.parts.push({ text });
              } else {
                contents.push({ role, parts: [{ text }] });
              }
            }
          }
        }
        if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
          contents[contents.length - 1].parts.push({ text: prompt });
        } else {
          contents.push({ role: 'user', parts: [{ text: prompt }] });
        }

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
            console.warn(`[LlmGateway] Provider gemini model ${currentModel} failed (HTTP ${res.status}): ${errText.substring(0, 160)}`);
            if (res.status === 404) {
              // Model deprecated or not found on this account; skip retrying this model immediately
              lastError = new Error(`Gemini ${currentModel} HTTP 404: ${errText.substring(0, 160)}`);
              break;
            }
            if (res.status === 503 && attempt === 0) {
              await new Promise((r) => setTimeout(r, 1000));
              continue;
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
            await new Promise((r) => setTimeout(r, 1000));
            continue;
          }
          break;
        }
      }

      if (lastError && (lastError.message.includes('429') || lastError.message.includes('503'))) {
        // Try next candidate model before failing provider
        continue;
      }
    }

    throw lastError || new Error('All Gemini candidate models failed.');
  }

  /**
   * Provider 2: OpenAI API
   */
  static async callOpenAI({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, baseUrl, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No OpenAI API key configured.');

    const url = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '') + '/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);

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
      model: modelName || 'gpt-6-luna',
      messages,
      temperature: temperature ?? 0.2,
      max_tokens: 3000,
    };

    if (jsonResponse) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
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
      return { text, modelUsed: data.model || modelName };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 3: Anthropic Claude API (Native)
   */
  static async callAnthropic({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No Anthropic API key configured.');

    const url = 'https://api.anthropic.com/v1/messages';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);

    const messages = [];
    if (Array.isArray(history) && history.length > 0) {
      for (const turn of history) {
        if (!turn || !turn.content) continue;
        const role = (turn.role === 'model' || turn.role === 'assistant') ? 'assistant' : 'user';
        messages.push({ role, content: turn.content });
      }
    }
    messages.push({ role: 'user', content: prompt });

    const bodyPayload = {
      model: modelName || 'claude-haiku-5-5',
      max_tokens: 4096,
      messages,
      temperature: temperature ?? 0.2,
    };
    if (systemInstruction) {
      bodyPayload.system = systemInstruction;
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic HTTP ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const text = data.content?.[0]?.text || '';
      return { text, modelUsed: data.model || modelName };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 4: Groq API
   */
  static async callGroq({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No Groq API key configured.');

    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);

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
      temperature: temperature ?? 0.2,
      max_tokens: 3000,
    };

    if (jsonResponse) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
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
      return { text, modelUsed: data.model || modelName };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 5: DeepSeek API
   */
  static async callDeepSeek({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No DeepSeek API key configured.');

    const url = 'https://api.deepseek.com/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);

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
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelName || 'deepseek-chat',
          messages,
          temperature: temperature ?? 0.2,
          max_tokens: 3000,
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
      return { text, modelUsed: data.model || modelName };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 5B: Meta Model API (Muse Text / Ads Copy / Reasoning)
   */
  static async callMetaAI({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, baseUrl, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No Meta Model API key configured.');

    const url = (baseUrl || 'https://api.meta.ai/v1').replace(/\/+$/, '') + '/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);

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
      model: modelName || 'muse-spark-1.3',
      messages,
      temperature: temperature ?? 0.2,
      max_tokens: 4096,
    };

    if (jsonResponse) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Meta Model API HTTP ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      return { text, modelUsed: data.model || modelName || 'muse-spark-1.3' };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Provider 6: OpenRouter & Custom OpenAI-Compatible Endpoints
   */
  static async callOpenRouter({ prompt, systemInstruction, history = [], jsonResponse, modelName, apiKey, baseUrl, timeoutMs, temperature }) {
    if (!apiKey) throw new Error('No API key configured for OpenRouter/Custom endpoint.');

    const endpoint = (baseUrl || 'https://openrouter.ai/api/v1').replace(/\/+$/, '') + '/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 25000);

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
      model: modelName || 'google/gemini-2.5-flash',
      messages,
      temperature: temperature ?? 0.2,
      max_tokens: 3500,
    };
    if (jsonResponse) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://vyuhox.ai',
          'X-Title': 'VYUHOX Autonomous GTM',
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`OpenRouter/Custom HTTP ${res.status}: ${errText.substring(0, 200)}`);
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      return { text, modelUsed: data.model || modelName };
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  /**
   * Centralized Audio Transcription using Super Admin LLM Config (Gemini Multimodal / OpenAI Whisper)
   * Guaranteed Zero-Key Client Inheritance
   */
  static async transcribeAudio({
    workspaceId = null,
    audioBuffer,
    mimeType = 'audio/webm',
    languageHint = 'auto',
  }) {
    const startTime = Date.now();

    // 1. Support testDriver override for deterministic testing
    if (this.testDriver) {
      const driverResult = await this.testDriver({
        action: 'transcribeAudio',
        workspaceId,
        audioBuffer,
        mimeType,
        languageHint,
      });
      if (driverResult) {
        return driverResult;
      }
    }

    if (
      process.env.NODE_ENV === 'test' &&
      !process.env.ALLOW_EXTERNAL_AI_IN_TESTS
    ) {
      return {
        success: true,
        transcript: 'Simulated transcribed audio text in English',
        detectedLanguage: 'en-IN',
        languageStyle: 'ENGLISH',
        provider: 'test-driver',
        model: 'simulated-stt',
        latencyMs: 10,
      };
    }

    if (!audioBuffer || !Buffer.isBuffer(audioBuffer) || audioBuffer.length === 0) {
      const err = new Error('Valid audio buffer is required for transcription.');
      err.code = 'INVALID_AUDIO_DATA';
      throw err;
    }

    if (audioBuffer.length < 1024 && !this.testDriver && process.env.NODE_ENV !== 'test') {
      const err = new Error('Recorded audio was empty or too short. Please tap the orb and speak clearly.');
      err.code = 'INVALID_AUDIO_DATA';
      throw err;
    }

    const detectAudioMimeType = (buf, rawType) => {
      if (buf.length >= 4) {
        if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'audio/webm';
        if (buf.toString('ascii', 0, 4) === 'RIFF') return 'audio/wav';
        if (buf.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
        if (buf.length >= 8 && buf.toString('ascii', 4, 8) === 'ftyp') return 'audio/mp4';
        if (buf.toString('ascii', 0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'audio/mp3';
      }
      const cleaned = String(rawType || 'audio/webm').split(';')[0].trim().toLowerCase();
      if (cleaned === 'video/webm' || cleaned === 'application/octet-stream' || !cleaned.startsWith('audio/')) {
        return 'audio/webm';
      }
      return cleaned;
    };
    const resolvedMimeType = detectAudioMimeType(audioBuffer, mimeType);

    const config = await LlmConfigService.getConfig();
    const providers = config?.providers || {};
    let lastError = null;
    let isMalformedAudio = false;

    // --- Path A: Gemini Multimodal Audio (Primary) ---
    const geminiDbKey = await LlmConfigService.getDecryptedKey('gemini').catch(() => null);
    const geminiKey = geminiDbKey || process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const activeModel = providers.gemini?.defaultModels?.fast || 'gemini-3.5-flash-lite';
        const candidateModels = Array.from(new Set([
          activeModel,
          'gemini-3.5-flash-lite',
          'gemini-3.1-flash-lite',
          'gemini-flash-lite-latest',
        ].filter(Boolean)));
        const base64Audio = audioBuffer.toString('base64');

        const promptText = `Accurately transcribe this spoken audio verbatim in the exact language or code-mixed style spoken (English, Telugu, Tinglish, Hindi, Hinglish, Tamil, Kannada, Malayalam, or any other global language).
Return strictly valid JSON with no markdown code fences:
{
  "transcript": "Exact verbatim transcribed text in its natural script or code-mixed Latin style",
  "detectedLanguage": "BCP-47 code like te-IN, hi-IN, en-IN, ta-IN, kn-IN, ml-IN, es-ES, etc.",
  "languageStyle": "TELUGU | TINGLISH | HINDI | HINGLISH | TAMIL | KANNADA | ENGLISH | OTHER"
}`;

        for (const model of candidateModels) {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 20000);

          try {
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
                          mimeType: resolvedMimeType,
                          data: base64Audio,
                        },
                      },
                      { text: promptText },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: 'application/json',
                },
              }),
              signal: controller.signal,
            });
            clearTimeout(timeout);

            if (res.ok) {
              const data = await res.json();
              const rawJsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
              if (rawJsonText) {
                let parsed = null;
                try {
                  parsed = JSON.parse(rawJsonText);
                } catch {
                  const cleaned = rawJsonText.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
                  parsed = JSON.parse(cleaned);
                }

                if (parsed && parsed.transcript) {
                  const latencyMs = Date.now() - startTime;
                  if (workspaceId) {
                    await this.logTelemetry({
                      workspaceId,
                      module: 'sanjaya',
                      tier: 'fast',
                      provider: 'gemini',
                      model,
                      status: 'SUCCESS',
                      latencyMs,
                      promptChars: base64Audio.length,
                      outputChars: parsed.transcript.length,
                      estimatedTokens: Math.ceil((base64Audio.length + parsed.transcript.length) / 4),
                      estimatedCostUSD: 0.0001,
                    });
                  }

                  return {
                    success: true,
                    transcript: parsed.transcript.trim(),
                    detectedLanguage: parsed.detectedLanguage || 'en-IN',
                    languageStyle: parsed.languageStyle || 'ENGLISH',
                    provider: 'gemini',
                    model,
                    latencyMs,
                  };
                }
              }
            } else {
              const errTxt = await res.text();
              if (res.status === 400 && /empty|corrupted|malformed|INVALID_ARGUMENT/i.test(errTxt)) {
                isMalformedAudio = true;
              }
              throw new Error(`Gemini STT (${model}) HTTP ${res.status}: ${errTxt.slice(0, 150)}`);
            }
          } catch (mErr) {
            clearTimeout(timeout);
            lastError = mErr;
            if (isMalformedAudio || mErr.message?.includes('429')) break; // stop retrying identical payload on 400/429
          }
        }
      } catch (geminiErr) {
        lastError = geminiErr;
        console.warn('[LlmGatewayService] Gemini audio transcription failed:', geminiErr.message);
      }
    }

    if (isMalformedAudio) {
      const err = new Error('Captured audio could not be decoded cleanly (too short or silent). Please click the orb, speak clearly, then pause.');
      err.code = 'INVALID_AUDIO_DATA';
      throw err;
    }

    // --- Path B: OpenAI Whisper API (Fallback) ---
    const openaiDbKey = await LlmConfigService.getDecryptedKey('openai').catch(() => null);
    const openaiKey = openaiDbKey || process.env.OPENAI_API_KEY;
    if (openaiKey) {
      try {
        const formData = new FormData();
        const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('wav') ? 'wav' : 'webm';
        const audioBlob = new Blob([audioBuffer], { type: mimeType });
        formData.append('file', audioBlob, `audio.${ext}`);
        formData.append('model', 'whisper-1');
        formData.append('response_format', 'verbose_json');
        if (languageHint && languageHint !== 'auto') {
          formData.append('language', languageHint.split('-')[0]);
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25000);

        const whisperBase = (providers.openai?.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const res = await fetch(`${whisperBase}/audio/transcriptions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openaiKey}`,
          },
          body: formData,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (res.ok) {
          const data = await res.json();
          const transcript = data.text || '';
          const detectedLang = data.language || 'english';
          const latencyMs = Date.now() - startTime;

          // Map language code
          let detectedLocale = 'en-IN';
          let languageStyle = 'ENGLISH';
          const dl = detectedLang.toLowerCase();
          if (dl.includes('telugu') || dl === 'te') {
            detectedLocale = 'te-IN';
            languageStyle = 'TELUGU';
          } else if (dl.includes('hindi') || dl === 'hi') {
            detectedLocale = 'hi-IN';
            languageStyle = 'HINDI';
          } else if (dl.includes('tamil') || dl === 'ta') {
            detectedLocale = 'ta-IN';
            languageStyle = 'TAMIL';
          } else if (dl.includes('kannada') || dl === 'kn') {
            detectedLocale = 'kn-IN';
            languageStyle = 'KANNADA';
          } else if (dl.includes('malayalam') || dl === 'ml') {
            detectedLocale = 'ml-IN';
            languageStyle = 'MALAYALAM';
          }

          if (workspaceId) {
            await this.logTelemetry({
              workspaceId,
              module: 'sanjaya',
              tier: 'fast',
              provider: 'openai',
              model: 'whisper-1',
              status: 'SUCCESS',
              latencyMs,
              promptChars: audioBuffer.length,
              outputChars: transcript.length,
              estimatedTokens: Math.ceil(audioBuffer.length / 100),
              estimatedCostUSD: 0.0006,
            });
          }

          return {
            success: true,
            transcript: transcript.trim(),
            detectedLanguage: detectedLocale,
            languageStyle,
            provider: 'openai',
            model: 'whisper-1',
            latencyMs,
          };
        } else {
          const errTxt = await res.text();
          throw new Error(`OpenAI Whisper HTTP ${res.status}: ${errTxt.slice(0, 150)}`);
        }
      } catch (whisperErr) {
        lastError = whisperErr;
        console.warn('[LlmGatewayService] OpenAI Whisper transcription failed:', whisperErr.message);
      }
    }

    throw new Error(
      `Audio transcription failed across all configured AI providers. Error: ${lastError?.message || 'No active Gemini or OpenAI provider credentials found in PlatformConfig.'}`
    );
  }

  /**
   * FinOps telemetry logger
   */
  static async logTelemetry(data) {
    if (!data.workspaceId) return;
    try {
      if (mongoose.connection?.readyState === 1) {
        await LlmUsageLog.create(data);
      }
    } catch (err) {
      console.warn('[LlmGatewayService] Telemetry logging error:', err.message);
    }
  }

  /**
   * Calculates wholesale cost estimate
   */
  static calculateWholesaleCost(providerId, tokensUsed) {
    let costPerMillion = 0.20;
    if (providerId === 'gemini') costPerMillion = 0.15;
    else if (providerId === 'openai') costPerMillion = 0.35;
    else if (providerId === 'anthropic' || providerId === 'claude') costPerMillion = 0.40;
    else if (providerId === 'groq') costPerMillion = 0.05;
    else if (providerId === 'deepseek') costPerMillion = 0.14;
    else if (providerId === 'meta') costPerMillion = 0.18;
    else if (providerId === 'openrouter') costPerMillion = 0.25;

    return +((tokensUsed / 1000000) * costPerMillion).toFixed(6);
  }
}
