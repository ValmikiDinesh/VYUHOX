/**
 * LlmConfigService.js
 * Central Super Admin AI LLM Control Plane & Dynamic Configuration Service
 * 
 * Features:
 * 1. AES-256-GCM encryption at rest for multi-provider API keys.
 * 2. 60-second in-memory TTL caching with immediate atomic invalidation on update.
 * 3. Fallback to process.env keys when database keys are not yet configured.
 * 4. Masked sanitization for Super Admin dashboard (zero plaintext leakage).
 * 5. Live provider model discovery with 8s timeout.
 * 6. Live latency ping test.
 */

import crypto from 'crypto';
import mongoose from 'mongoose';
import { PlatformConfig } from '../../models/PlatformConfig.js';

export class LlmConfigService {
  static cachedConfig = null;
  static cacheExpiresAt = 0;
  static CACHE_TTL_MS = 60000; // 60 seconds

  /**
   * Derive 32-byte encryption key from environment secret
   */
  static getEncryptionKey() {
    const secret =
      process.env.LLM_CONFIG_ENCRYPTION_KEY ||
      'vyuhox_llm_master_encryption_key_2026_aes256gcm!';
    return crypto.createHash('sha256').update(secret).digest();
  }

  /**
   * Encrypt API key with AES-256-GCM
   * Returns "ivHex:authTagHex:encryptedHex"
   */
  static encryptKey(plainKey) {
    if (!plainKey || typeof plainKey !== 'string') return '';
    const trimmed = plainKey.trim();
    if (!trimmed) return '';

    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(trimmed, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  /**
   * Decrypt AES-256-GCM encrypted API key
   */
  static decryptKey(cipherPayload) {
    if (!cipherPayload || typeof cipherPayload !== 'string') return '';
    const parts = cipherPayload.split(':');
    if (parts.length !== 3) return '';

    try {
      const [ivHex, authTagHex, encryptedHex] = parts;
      const key = this.getEncryptionKey();
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted.trim();
    } catch (err) {
      console.warn('[LlmConfigService] Failed to decrypt API key:', err.message);
      return '';
    }
  }

  /**
   * Mask API key for UI display (e.g. "sk-...1234")
   */
  static maskKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') return '';
    const clean = rawKey.trim();
    if (clean.length <= 8) return '****';
    return `${clean.slice(0, 4)}...${clean.slice(-4)}`;
  }

  /**
   * Invalidate in-memory cache
   */
  static invalidateCache() {
    this.cachedConfig = null;
    this.cacheExpiresAt = 0;
  }

  /**
   * Retrieve cached or fresh PlatformConfig llmConfig
   */
  static async getConfig(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this.cachedConfig && now < this.cacheExpiresAt) {
      return this.cachedConfig;
    }

    try {
      if (mongoose.connection?.readyState !== 1) {
        return this.getDefaultConfig();
      }

      let doc = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
      if (!doc) {
        doc = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
      }

      if (!doc.llmConfig || !doc.llmConfig.providers) {
        const defaults = this.getDefaultConfig();
        doc.llmConfig = defaults;
        await doc.save();
      } else {
        // Auto-heal obsolete/failing model defaults if present
        let needsHeal = false;
        const geminiModels = doc.llmConfig?.providers?.gemini?.defaultModels;
        if (
          !geminiModels ||
          geminiModels.balanced === 'gemini-4-hydrogen' ||
          geminiModels.deep === 'gemini-4-carbon' ||
          geminiModels.fast === 'gemini-2.5-flash'
        ) {
          if (!doc.llmConfig.providers.gemini) {
            doc.llmConfig.providers.gemini = this.getDefaultConfig().providers.gemini;
          }
          doc.llmConfig.providers.gemini.defaultModels = {
            fast: 'gemini-3.1-flash-lite',
            balanced: 'gemini-3.5-flash-lite',
            deep: 'gemini-3.5-flash-lite',
          };
          needsHeal = true;
        }

        const tierDefs = doc.llmConfig?.routing?.tierDefaults;
        if (
          !tierDefs ||
          tierDefs.balanced?.model === 'gemini-4-hydrogen' ||
          tierDefs.deep?.model === 'gemini-4-carbon'
        ) {
          if (!doc.llmConfig.routing) doc.llmConfig.routing = {};
          doc.llmConfig.routing.tierDefaults = {
            fast: { provider: 'gemini', model: 'gemini-3.1-flash-lite' },
            balanced: { provider: 'gemini', model: 'gemini-3.5-flash-lite' },
            deep: { provider: 'gemini', model: 'gemini-3.5-flash-lite' },
          };
          needsHeal = true;
        }

        if (!doc.llmConfig.providers.meta) {
          doc.llmConfig.providers.meta = this.getDefaultConfig().providers.meta;
          needsHeal = true;
        }
        const fo = doc.llmConfig?.routing?.failoverOrder;
        if (Array.isArray(fo) && !fo.includes('meta')) {
          doc.llmConfig.routing.failoverOrder = [...fo, 'meta'];
          needsHeal = true;
        }

        if (needsHeal) {
          doc.markModified('llmConfig');
          await doc.save();
        }
      }

      this.cachedConfig = doc.llmConfig.toObject ? doc.llmConfig.toObject() : doc.llmConfig;
      this.cacheExpiresAt = now + this.CACHE_TTL_MS;
      return this.cachedConfig;
    } catch (err) {
      console.warn('[LlmConfigService] Error fetching config from DB:', err.message);
      return this.getDefaultConfig();
    }
  }

  /**
   * Alias for active configuration retrieval
   */
  static async getActiveConfig(forceRefresh = false) {
    return this.getConfig(forceRefresh);
  }

  /**
   * Default configuration seeded across providers & routing
   */
  static getDefaultConfig() {
    return {
      providers: {
        gemini: {
          enabled: true,
          encryptedApiKey: '',
          baseUrl: '',
          defaultModels: {
            fast: 'gemini-3.1-flash-lite',
            balanced: 'gemini-3.5-flash-lite',
            deep: 'gemini-3.5-flash-lite',
          },
          customModels: [],
        },
        openai: {
          enabled: true,
          encryptedApiKey: '',
          baseUrl: '',
          defaultModels: {
            fast: 'gpt-6-luna',
            balanced: 'gpt-6.1-terra',
            deep: 'gpt-6.1-sol',
          },
          customModels: [],
        },
        anthropic: {
          enabled: true,
          encryptedApiKey: '',
          baseUrl: '',
          defaultModels: {
            fast: 'claude-haiku-5-5',
            balanced: 'claude-sonnet-5-5',
            deep: 'claude-opus-5-5',
          },
          customModels: [],
        },
        groq: {
          enabled: true,
          encryptedApiKey: '',
          baseUrl: '',
          defaultModels: {
            fast: 'llama-3.3-70b-versatile',
            balanced: 'llama-3.3-70b-versatile',
            deep: 'llama-3.3-70b-versatile',
          },
          customModels: [],
        },
        deepseek: {
          enabled: true,
          encryptedApiKey: '',
          baseUrl: '',
          defaultModels: {
            fast: 'deepseek-chat',
            balanced: 'deepseek-chat',
            deep: 'deepseek-reasoner',
          },
          customModels: [],
        },
        meta: {
          enabled: true,
          encryptedApiKey: '',
          baseUrl: 'https://api.meta.ai/v1',
          defaultModels: {
            fast: 'muse-ember-1.1',
            balanced: 'muse-spark-1.3',
            deep: 'muse-spark-1.3',
          },
          customModels: [],
        },
        openrouter: {
          enabled: false,
          encryptedApiKey: '',
          baseUrl: 'https://openrouter.ai/api/v1',
          defaultModels: {
            fast: 'google/gemini-2.5-flash',
            balanced: 'anthropic/claude-3.5-sonnet',
            deep: 'openai/o3-mini',
          },
          customModels: [],
        },
        custom: {
          enabled: false,
          encryptedApiKey: '',
          baseUrl: '',
          defaultModels: {
            fast: '',
            balanced: '',
            deep: '',
          },
          customModels: [],
        },
      },
      routing: {
        failoverOrder: ['gemini', 'meta', 'openai', 'anthropic', 'groq', 'deepseek', 'openrouter'],
        tierDefaults: {
          fast: { provider: 'gemini', model: 'gemini-3.1-flash-lite' },
          balanced: { provider: 'gemini', model: 'gemini-3.5-flash-lite' },
          deep: { provider: 'gemini', model: 'gemini-3.5-flash-lite' },
        },
        moduleOverrides: {
          sanjaya: { tier: 'balanced', provider: '', model: '' },
          onboardingStrategy: { tier: 'deep', provider: '', model: '' },
          crmOutreach: { tier: 'balanced', provider: '', model: '' },
          socialStudio: { tier: 'balanced', provider: '', model: '' },
          paidAds: { tier: 'balanced', provider: '', model: '' },
          voiceCloser: { tier: 'balanced', provider: '', model: '' },
          seoAeo: { tier: 'balanced', provider: '', model: '' },
          evolutionAgents: { tier: 'deep', provider: '', model: '' },
          executiveBriefing: { tier: 'deep', provider: '', model: '' },
        },
      },
      updatedAt: new Date(),
      updatedBy: 'SUPER_ADMIN',
    };
  }

  /**
   * Resolves active decrypted API key for a provider (DB key > ENV key)
   */
  static async getDecryptedKey(provider) {
    const config = await this.getConfig();
    const providerConfig = config?.providers?.[provider];

    if (providerConfig?.encryptedApiKey) {
      const decrypted = this.decryptKey(providerConfig.encryptedApiKey);
      if (decrypted) return decrypted;
    }

    // Fallback to environment variables
    switch (provider) {
      case 'gemini':
        return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
      case 'openai':
        return process.env.OPENAI_API_KEY || '';
      case 'anthropic':
        return process.env.ANTHROPIC_API_KEY || '';
      case 'groq':
        return process.env.GROQ_API_KEY || '';
      case 'deepseek':
        return process.env.DEEPSEEK_API_KEY || '';
      case 'meta':
        return process.env.META_API_KEY || process.env.META_MODEL_API_KEY || '';
      case 'openrouter':
        return process.env.OPENROUTER_API_KEY || '';
      case 'custom':
        return process.env.CUSTOM_LLM_API_KEY || '';
      default:
        return '';
    }
  }

  /**
   * Returns sanitized config safe for Super Admin presentation
   */
  static async getSanitizedConfig() {
    const config = await this.getConfig();
    const sanitizedProviders = {};

    const envMap = {
      gemini: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
      openai: process.env.OPENAI_API_KEY || '',
      anthropic: process.env.ANTHROPIC_API_KEY || '',
      groq: process.env.GROQ_API_KEY || '',
      deepseek: process.env.DEEPSEEK_API_KEY || '',
      meta: process.env.META_API_KEY || process.env.META_MODEL_API_KEY || '',
      openrouter: process.env.OPENROUTER_API_KEY || '',
      custom: process.env.CUSTOM_LLM_API_KEY || '',
    };

    const providers = config?.providers || {};
    for (const [providerId, pConf] of Object.entries(providers)) {
      const hasDbKey = Boolean(pConf.encryptedApiKey);
      const hasEnvKey = Boolean(envMap[providerId]);
      const keySource = hasDbKey ? 'DB' : hasEnvKey ? 'ENV' : 'NONE';

      let maskedKey = '';
      if (hasDbKey) {
        const decrypted = this.decryptKey(pConf.encryptedApiKey);
        maskedKey = this.maskKey(decrypted);
      } else if (hasEnvKey) {
        maskedKey = this.maskKey(envMap[providerId]);
      }

      sanitizedProviders[providerId] = {
        enabled: Boolean(pConf.enabled),
        isActive: Boolean(pConf.enabled),
        isConfigured: hasDbKey || hasEnvKey,
        hasKey: hasDbKey || hasEnvKey,
        keySource,
        maskedKey,
        baseUrl: pConf.baseUrl || '',
        defaultModel: pConf.defaultModel || pConf.defaultModels?.balanced || pConf.defaultModels?.fast || '',
        defaultModels: pConf.defaultModels || { fast: '', balanced: '', deep: '' },
        customModels: Array.isArray(pConf.customModels) ? pConf.customModels : [],
      };
    }

    return {
      providers: sanitizedProviders,
      routing: config?.routing || this.getDefaultConfig().routing,
      failoverOrder: config?.routing?.failoverOrder || config?.failoverOrder || this.getDefaultConfig().routing.failoverOrder,
      tierDefaults: config?.routing?.tierDefaults || config?.tierDefaults || this.getDefaultConfig().routing.tierDefaults,
      moduleOverrides: config?.routing?.moduleOverrides || config?.moduleOverrides || this.getDefaultConfig().routing.moduleOverrides,
      customModels: config?.customModels || [],
      updatedAt: config?.updatedAt || new Date(),
      updatedBy: config?.updatedBy || 'SUPER_ADMIN',
    };
  }

  /**
   * Updates LLM configuration from Super Admin UI
   */
  static async updateConfig(payload, updatedBy = 'SUPER_ADMIN') {
    let doc = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
    if (!doc) {
      doc = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
    }

    if (!doc.llmConfig) {
      doc.llmConfig = this.getDefaultConfig();
    }

    // Merge Providers
    if (payload.providers && typeof payload.providers === 'object') {
      for (const [providerId, incoming] of Object.entries(payload.providers)) {
        if (!doc.llmConfig.providers[providerId]) {
          doc.llmConfig.providers[providerId] = {};
        }
        const target = doc.llmConfig.providers[providerId];

        if (incoming.enabled !== undefined) {
          target.enabled = Boolean(incoming.enabled);
        } else if (incoming.isActive !== undefined) {
          target.enabled = Boolean(incoming.isActive);
        }
        if (incoming.baseUrl !== undefined) {
          target.baseUrl = String(incoming.baseUrl || '').trim();
        }
        if (incoming.defaultModel && typeof incoming.defaultModel === 'string') {
          target.defaultModels = target.defaultModels || {};
          target.defaultModels.fast = incoming.defaultModel;
          target.defaultModels.balanced = incoming.defaultModel;
          if (!incoming.defaultModels?.deep) {
            target.defaultModels.deep = incoming.defaultModel;
          }
        }
        if (incoming.defaultModels && typeof incoming.defaultModels === 'object') {
          target.defaultModels = {
            fast: incoming.defaultModels.fast || target.defaultModels?.fast || '',
            balanced: incoming.defaultModels.balanced || target.defaultModels?.balanced || '',
            deep: incoming.defaultModels.deep || target.defaultModels?.deep || '',
          };
        }
        if (Array.isArray(incoming.customModels)) {
          target.customModels = Array.from(new Set(incoming.customModels.map((m) => String(m).trim()).filter(Boolean)));
        }

        // Encrypt new API key if provided; preserve existing DB key if input is empty
        if (incoming.apiKey && typeof incoming.apiKey === 'string' && incoming.apiKey.trim()) {
          target.encryptedApiKey = this.encryptKey(incoming.apiKey.trim());
        } else if (incoming.clearApiKey) {
          target.encryptedApiKey = '';
        }
      }
    }

    // Merge Routing (support both payload.routing.* and top-level payload.*)
    const failoverList = payload.failoverOrder || payload.routing?.failoverOrder;
    if (Array.isArray(failoverList)) {
      doc.llmConfig.routing.failoverOrder = Array.from(new Set(failoverList.filter(Boolean)));
    }

    const tierDefs = payload.tierDefaults || payload.routing?.tierDefaults;
    if (tierDefs && typeof tierDefs === 'object') {
      const existingTiers = doc.llmConfig.routing.tierDefaults || {};
      const normalizeTier = (val, existingTier, fallbackProvider, fallbackModel) => {
        const baseProvider = existingTier?.provider || fallbackProvider;
        if (!val) return { provider: baseProvider, model: existingTier?.model || fallbackModel };
        if (typeof val === 'string') {
          return { provider: baseProvider, model: val.trim() || fallbackModel };
        }
        return {
          provider: val.provider || baseProvider,
          model: val.model || existingTier?.model || fallbackModel,
        };
      };

      doc.llmConfig.routing.tierDefaults = {
        fast: normalizeTier(tierDefs.fast, existingTiers.fast, 'gemini', 'gemini-3.1-flash-lite'),
        balanced: normalizeTier(tierDefs.balanced, existingTiers.balanced, 'gemini', 'gemini-3.5-flash-lite'),
        deep: normalizeTier(tierDefs.deep, existingTiers.deep, 'gemini', 'gemini-3.5-flash-lite'),
      };
    }

    const modOverrides = payload.moduleOverrides || payload.routing?.moduleOverrides;
    if (modOverrides && typeof modOverrides === 'object') {
      for (const [mod, conf] of Object.entries(modOverrides)) {
        doc.llmConfig.routing.moduleOverrides[mod] = {
          tier: conf.tier || doc.llmConfig.routing.moduleOverrides?.[mod]?.tier || 'balanced',
          provider: conf.provider !== undefined ? conf.provider : doc.llmConfig.routing.moduleOverrides?.[mod]?.provider || '',
          model: conf.model !== undefined ? conf.model : doc.llmConfig.routing.moduleOverrides?.[mod]?.model || '',
        };
      }
    }

    if (Array.isArray(payload.customModels)) {
      doc.llmConfig.customModels = payload.customModels;
    }

    doc.llmConfig.updatedAt = new Date();
    doc.llmConfig.updatedBy = updatedBy;

    doc.markModified('llmConfig');
    await doc.save();

    this.invalidateCache();
    return this.getSanitizedConfig();
  }

  /**
   * Live discovery of available models from provider API (8s timeout)
   */
  static async discoverProviderModels(provider) {
    const key = await this.getDecryptedKey(provider);
    const config = await this.getConfig();
    const providerConfig = config?.providers?.[provider] || {};
    const customModels = Array.isArray(providerConfig.customModels) ? providerConfig.customModels : [];

    const curatedDefaults = {
      gemini: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-2.5-flash', 'gemini-2.5-pro'],
      openai: ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-4o', 'gpt-4o-mini', 'o3-mini'],
      anthropic: ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
      groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
      deepseek: ['deepseek-chat', 'deepseek-reasoner'],
      meta: ['muse-spark-1.3', 'muse-ember-1.1', 'muse-ember-1.0', 'muse-wonder-1.0', 'muse-spark-1.2'],
      openrouter: ['google/gemini-2.5-flash', 'anthropic/claude-3.5-sonnet', 'openai/o3-mini', 'deepseek/deepseek-r1'],
    };

    const fallbackList = Array.from(new Set([...(curatedDefaults[provider] || []), ...customModels]));

    if (!key) {
      return { provider, models: fallbackList, source: 'CURATED_DEFAULTS_NO_KEY' };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let discovered = [];

      if (provider === 'gemini') {
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.models)) {
            discovered = data.models
              .map((m) => m.name?.replace('models/', ''))
              .filter((m) => m && (m.includes('gemini') || m.includes('flash') || m.includes('pro')));
          }
        }
      } else if (provider === 'openai') {
        const url = (providerConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '') + '/models';
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) {
            discovered = data.data
              .map((m) => m.id)
              .filter((m) => m && (m.includes('gpt') || m.includes('o3') || m.includes('o1')));
          }
        }
      } else if (provider === 'groq') {
        const url = 'https://api.groq.com/openai/v1/models';
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) {
            discovered = data.data.map((m) => m.id);
          }
        }
      } else if (provider === 'deepseek') {
        const url = 'https://api.deepseek.com/models';
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) {
            discovered = data.data.map((m) => m.id);
          }
        }
      } else if (provider === 'meta') {
        const url = (providerConfig.baseUrl || 'https://api.meta.ai/v1').replace(/\/+$/, '') + '/models';
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) {
            discovered = data.data.map((m) => m.id);
          }
        }
      } else if (provider === 'openrouter') {
        const url = 'https://openrouter.ai/api/v1/models';
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${key}` },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) {
            discovered = data.data.slice(0, 50).map((m) => m.id);
          }
        }
      }

      clearTimeout(timeout);
      const merged = Array.from(new Set([...discovered, ...fallbackList])).filter(Boolean);
      return {
        provider,
        models: merged.length > 0 ? merged : fallbackList,
        source: discovered.length > 0 ? 'LIVE_DISCOVERY' : 'CURATED_FALLBACK',
      };
    } catch (err) {
      console.warn(`[LlmConfigService] Discovery for ${provider} failed (${err.message}). Returning curated list.`);
      return { provider, models: fallbackList, source: 'FALLBACK_ON_ERROR', error: err.message };
    }
  }

  /**
   * Live latency and connectivity test for a specific provider & model
   */
  static async testProviderModel({ provider, model, apiKeyOverride, baseUrlOverride }) {
    const startTime = Date.now();
    try {
      // Dynamic import to prevent circular dependency
      const { LlmGatewayService } = await import('./LlmGatewayService.js');
      const testPrompt = 'Respond with strictly: "VYUHOX_AI_ONLINE"';

      const res = await LlmGatewayService.execute({
        prompt: testPrompt,
        systemInstruction: 'You are an AI connectivity test agent. Output only the requested phrase.',
        providerOverride: provider,
        modelOverride: model,
        apiKeyOverride,
        baseUrlOverride,
        timeoutMs: 12000,
      });

      const latencyMs = Date.now() - startTime;
      return {
        ok: true,
        provider,
        model: res.model || model,
        latencyMs,
        preview: (res.text || '').trim().slice(0, 80),
      };
    } catch (err) {
      const latencyMs = Date.now() - startTime;
      return {
        ok: false,
        provider,
        model,
        latencyMs,
        error: err.message,
      };
    }
  }
}
