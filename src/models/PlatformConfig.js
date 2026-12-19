import mongoose from 'mongoose';

const platformConfigSchema = new mongoose.Schema(
  {
    configKey: {
      type: String,
      default: 'GLOBAL_CONFIG',
      unique: true,
    },
    // Dynamic FinOps Currency Exchange Architecture
    exchangeRates: {
      usdToInr: { type: Number, default: 83.5, min: 1, max: 250 },
      source: { type: String, default: 'MANUAL_CONFIG' }, // 'MANUAL_CONFIG' | 'RBI_REF' | 'API'
      updatedAt: { type: Date, default: Date.now },
      updatedBy: { type: String, default: 'SUPER_ADMIN' },
    },
    // Dual Regional Price Books (Independent India INR vs. Global USD pricing)
    regionalPricing: {
      IN: {
        currency: { type: String, default: 'INR' },
        symbol: { type: String, default: '₹' },
        paymentGateway: { type: String, default: 'razorpay' },
        gstRatePercent: { type: Number, default: 18 },
        gstExclusive: { type: Boolean, default: true },
        isGstInclusive: { type: Boolean, default: false },
        plans: {
          type: [mongoose.Schema.Types.Mixed],
          default: [
            {
              id: 'STARTER',
              name: 'AI Starter',
              priceMonthly: 3999,
              priceAnnualMonthly: 3199,
              badge: 'Solo Founder',
              description: 'Autonomous SDR & Lead Discovery for Indian growth businesses.',
              features: ['500 Verified Leads / mo', 'Sanjaya AI Co-Founder', 'Social Studio Canvas & Reels', 'WhatsApp & Email Outreach'],
            },
            {
              id: 'GROWTH',
              name: 'Autonomous Growth',
              priceMonthly: 9999,
              priceAnnualMonthly: 7999,
              badge: 'Most Popular',
              description: 'Full 6-Agent AI Company C-Suite with Voice Closer.',
              features: ['2,500 Verified Leads / mo', 'Maya Vance AI Voice Closer', 'Meta & Google Ads Optimizer', 'AEO & SEO Studio Integration', 'Brand Voice & Proof Library'],
            },
            {
              id: 'SCALE',
              name: 'Enterprise Sovereign',
              priceMonthly: 24999,
              priceAnnualMonthly: 19999,
              badge: 'Full Autonomy',
              description: 'Infinite scale, dedicated caller IDs, and Level 4 autonomy governance.',
              features: ['10,000 Verified Leads / mo', 'Dedicated Telecom Trunk', 'Unlimited AI Voice Minutes', 'Custom Multi-Scene Video Production', 'Super Admin SLA & 24/7 War Room'],
            },
          ],
        },
        topUpPacks: {
          type: [Number],
          default: [1000, 5000, 15000, 50000],
        },
        carrierRates: {
          verifiedLead: { type: Number, default: 15 },
          voiceMinute: { type: Number, default: 12 },
          whatsappMsg: { type: Number, default: 1.5 },
          aiImage: { type: Number, default: 8 },
          aiVideo: { type: Number, default: 45 },
          aiVoiceover: { type: Number, default: 5 },
        },
      },
      GLOBAL: {
        currency: { type: String, default: 'USD' },
        symbol: { type: String, default: '$' },
        paymentGateway: { type: String, default: 'stripe' },
        taxLabel: { type: String, default: 'Tax' },
        taxRatePercent: { type: Number, default: 0 },
        plans: {
          type: [mongoose.Schema.Types.Mixed],
          default: [
            {
              id: 'STARTER',
              name: 'AI Starter',
              priceMonthly: 49,
              priceAnnualMonthly: 39,
              badge: 'Solo Operator',
              description: 'Autonomous SDR & Lead Discovery for global founders.',
              features: ['500 Verified Leads / mo', 'Sanjaya AI Co-Founder', 'Social Studio Canvas & Reels', 'Email & SMS Outreach'],
            },
            {
              id: 'GROWTH',
              name: 'Autonomous Growth',
              priceMonthly: 149,
              priceAnnualMonthly: 119,
              badge: 'Most Popular',
              description: 'Full 6-Agent AI Company C-Suite with Voice Closer.',
              features: ['2,500 Verified Leads / mo', 'Maya Vance AI Voice Closer', 'Meta & Google Ads Optimizer', 'AEO & SEO Studio Integration', 'Brand Voice & Proof Library'],
            },
            {
              id: 'SCALE',
              name: 'Enterprise Sovereign',
              priceMonthly: 399,
              priceAnnualMonthly: 319,
              badge: 'Full Autonomy',
              description: 'Infinite scale, dedicated caller IDs, and Level 4 autonomy governance.',
              features: ['10,000 Verified Leads / mo', 'Dedicated US/UK Telecom Trunk', 'Unlimited AI Voice Minutes', 'Custom Multi-Scene Video Production', 'Super Admin SLA & 24/7 War Room'],
            },
          ],
        },
        topUpPacks: {
          type: [Number],
          default: [25, 100, 300, 1000],
        },
        carrierRates: {
          verifiedLead: { type: Number, default: 0.20 },
          voiceMinute: { type: Number, default: 0.15 },
          whatsappMsg: { type: Number, default: 0.02 },
          aiImage: { type: Number, default: 0.10 },
          aiVideo: { type: Number, default: 0.60 },
          aiVoiceover: { type: Number, default: 0.08 },
        },
      },
    },
    draftRegionalPricing: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    draftPricingMeta: {
      updatedAt: { type: Date, default: null },
      updatedBy: { type: String, default: '' },
    },
    // Utility usage pricing (Direct Clients)
    usageRates: {
      voicePerMinuteUSD: { type: Number, default: 0.012 },
      voicePerMinuteINR: { type: Number, default: 1.0 },
      whatsappPerMessageUSD: { type: Number, default: 0.005 },
      whatsappPerMessageINR: { type: Number, default: 0.4 },
      smsPerMessageUSD: { type: Number, default: 0.0075 },
      smsPerMessageINR: { type: Number, default: 0.6 },
      emailPer1000USD: { type: Number, default: 0.8 },
      emailPer1000INR: { type: Number, default: 65.0 },
      enrichmentPerLeadUSD: { type: Number, default: 0.02 },
      enrichmentPerLeadINR: { type: Number, default: 1.65 },
      scrapingPerLeadUSD: { type: Number, default: 0.15 },
      scrapingPerLeadINR: { type: Number, default: 12.50 },
    },

    // Central Super Admin Crawler & Lead Enrichment Vault (AES-256-GCM encrypted)
    crawlerEnrichmentVault: {
      providers: {
        firecrawl: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.firecrawl.dev' },
          status: { type: String, default: 'UNCONFIGURED' },
          lastTestedAt: { type: Date, default: null },
        },
        jinaReader: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://r.jina.ai' },
          status: { type: String, default: 'READY' },
          lastTestedAt: { type: Date, default: null },
        },
        crawl4ai: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          status: { type: String, default: 'UNCONFIGURED' },
          lastTestedAt: { type: Date, default: null },
        },
        outscraper: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.app.outscraper.com' },
          status: { type: String, default: 'UNCONFIGURED' },
          lastTestedAt: { type: Date, default: null },
        },
        apollo: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.apollo.io/v1' },
          status: { type: String, default: 'UNCONFIGURED' },
          lastTestedAt: { type: Date, default: null },
        },
        apify: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.apify.com/v2' },
          status: { type: String, default: 'UNCONFIGURED' },
          lastTestedAt: { type: Date, default: null },
        },
        bounceban: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.bounceban.com/v1' },
          status: { type: String, default: 'UNCONFIGURED' },
          lastTestedAt: { type: Date, default: null },
        },
      },
    },
    // Master Provider Integrations
    integrations: {
      exotel: {
        accountSid: { type: String, default: '' },
        apiKey: { type: String, default: '' },
        apiToken: { type: String, default: '' },
        callerId: { type: String, default: '+918047192837' },
        isActive: { type: Boolean, default: false },
      },
      telnyx: {
        apiKey: { type: String, default: '' },
        connectionId: { type: String, default: '' },
        callerId: { type: String, default: '+15129876543' },
        balanceUSD: { type: Number, default: 0 },
        isActive: { type: Boolean, default: false },
      },
      twilio: {
        accountSid: { type: String, default: '' },
        authToken: { type: String, default: '' },
        phoneNumber: { type: String, default: '' },
        balanceUSD: { type: Number, default: 0 },
        currency: { type: String, default: 'USD' },
        lastSyncedAt: { type: Date, default: Date.now },
        isActive: { type: Boolean, default: false },
      },
      blandAi: {
        apiKey: { type: String, default: '' },
        defaultVoiceId: { type: String, default: 'maya' },
        balanceUSD: { type: Number, default: 0 },
        isActive: { type: Boolean, default: false },
      },
      aisensy: {
        apiKey: { type: String, default: '' },
        campaignName: { type: String, default: 'vyuhox_leads' },
        businessNumber: { type: String, default: '' },
        isActive: { type: Boolean, default: false },
      },
      metaCloudApi: {
        phoneId: { type: String, default: '' },
        accessToken: { type: String, default: '' },
        isActive: { type: Boolean, default: false },
      },
      instantlyEmail: {
        apiKey: { type: String, default: '' },
        provider: { type: String, default: 'Instantly.ai' },
        isActive: { type: Boolean, default: false },
      },
      sendgridSmtp: {
        apiKey: { type: String, default: '' },
        fromEmail: { type: String, default: 'noreply@vyuhox.ai' },
        isActive: { type: Boolean, default: false },
      },
      razorpayIndia: {
        keyId: { type: String, default: '' },
        keySecret: { type: String, default: '' },
        isActive: { type: Boolean, default: false },
      },
      stripeGlobal: {
        publishableKey: { type: String, default: '' },
        secretKey: { type: String, default: '' },
        isActive: { type: Boolean, default: false },
      },
      deepseekLlm: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'deepseek-chat' },
        isActive: { type: Boolean, default: false },
      },
      geminiMaster: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'gemini-1.5-pro' },
        isActive: { type: Boolean, default: false },
      },
      apollo: {
        apiKey: { type: String, default: '' },
        creditsRemaining: { type: Number, default: 0 },
        renewalDate: { type: String, default: '' },
        lastSyncedAt: { type: Date, default: Date.now },
        isActive: { type: Boolean, default: false },
      },
      outscraper: {
        apiKey: { type: String, default: '' },
        balanceUSD: { type: Number, default: 0 },
        freeTierRemaining: { type: Number, default: 500 },
        lastSyncedAt: { type: Date, default: Date.now },
        isActive: { type: Boolean, default: false },
      },
      bounceban: {
        apiKey: { type: String, default: '' },
        creditsRemaining: { type: Number, default: 0 },
        lastSyncedAt: { type: Date, default: Date.now },
        isActive: { type: Boolean, default: false },
      },
      apify: {
        apiToken: { type: String, default: '' },
        usageUsd: { type: Number, default: 0 },
        maxLimitUsd: { type: Number, default: 100.00 },
        lastSyncedAt: { type: Date, default: Date.now },
        isActive: { type: Boolean, default: false },
      },
      hunter: {
        apiKey: { type: String, default: '' },
        isActive: { type: Boolean, default: false },
      },

      // Visual Representation & Creative Tools (Canva, Google Flow, FLUX)
      canvaConnect: {
        clientId: { type: String, default: 'canva_live_app_vyuhox_prod' },
        clientSecret: { type: String, default: 'sec_canva_connect_partner' },
        designButtonEnabled: { type: Boolean, default: true },
        templateCategory: { type: String, default: 'Presentations & Social Ads' },
        isActive: { type: Boolean, default: true },
      },
      googleFlowWorkspace: {
        clientId: { type: String, default: 'apps.googleusercontent.com/vyuhox-slides' },
        apiKey: { type: String, default: 'AIzaSyGoogleSlidesApiKey_2026' },
        slidesApiEnabled: { type: Boolean, default: true },
        defaultTemplateId: { type: String, default: '1GTM_Strategy_PitchDeck_Theme' },
        isActive: { type: Boolean, default: true },
      },
      pollinationsVisualAi: {
        defaultModel: { type: String, default: 'flux' }, // 'flux' | 'flux-realism' | 'turbo'
        enableHdUpscaling: { type: Boolean, default: true },
        allowFreeUnlimited: { type: Boolean, default: true },
        isActive: { type: Boolean, default: true },
      },
      dalleVisualAi: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'dall-e-3' },
        quality: { type: String, default: 'standard' },
        isActive: { type: Boolean, default: false },
      },
      stabilityVisualAi: {
        apiKey: { type: String, default: '' },
        engineId: { type: String, default: 'stable-diffusion-xl-1024-v1-0' },
        isActive: { type: Boolean, default: false },
      },
      replicateVisualAi: {
        apiToken: { type: String, default: '' },
        model: { type: String, default: 'black-forest-labs/flux-schnell' },
        videoModel: { type: String, default: 'minimax/video-01' },
        isActive: { type: Boolean, default: false },
      },
      falAiFlux: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'fal-ai/flux/schnell' },
        isActive: { type: Boolean, default: true },
      },
      huggingFaceVisualAi: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'black-forest-labs/FLUX.1-schnell' },
        isActive: { type: Boolean, default: false },
      },
      googleFlowVision: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'imagen-3' },
        isActive: { type: Boolean, default: true },
      },
      nanoBananaGpu: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'sdxl-turbo' },
        isActive: { type: Boolean, default: true },
      },
      runwayVideoAi: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'gen3a_turbo' },
        isActive: { type: Boolean, default: false },
      },
      lumaVideoAi: {
        apiKey: { type: String, default: '' },
        model: { type: String, default: 'ray-1' },
        isActive: { type: Boolean, default: false },
      },
      klingVideoAi: {
        apiKey: { type: String, default: '' },
        apiSecret: { type: String, default: '' },
        isActive: { type: Boolean, default: false },
      },
      shortVideoEngine: {
        defaultBrollTheme: { type: String, default: 'cinematic_luxury' },
        renderEngine: { type: String, default: 'HTML5_Canvas_Compositor' },
        defaultVoiceId: { type: String, default: 'maya' },
        watermarkEnabled: { type: Boolean, default: false },
        isActive: { type: Boolean, default: true },
      },
    },

    // Visual Tools Governance (Super Admin Controls for Client Workspaces)
    visualToolsGovernance: {
      enableCanvaForClients: { type: Boolean, default: true },
      enablePitchDecksForClients: { type: Boolean, default: true },
      enableVisualAiForClients: { type: Boolean, default: true },
      enableShortVideoForClients: { type: Boolean, default: true },
      maxAiImagesPerWorkspaceMonthly: { type: Number, default: 250 },
    },

    // Multi-LLM Master Gateway & Failover Cascade Architecture
    llmCascadeConfig: {
      providers: [
        {
          providerId: { type: String, enum: ['gemini', 'openai', 'groq', 'claude', 'deepseek'], default: 'gemini' },
          modelName: { type: String, default: 'gemini-1.5-flash' },
          apiKeys: [{ type: String }],
          priority: { type: Number, default: 1 }, // 1 = Primary, 2 = Secondary, 3 = Tertiary
          isActive: { type: Boolean, default: true },
          timeoutMs: { type: Number, default: 6000 },
          maxRetries: { type: Number, default: 2 },
        },
      ],
      activeExecutionMode: {
        type: String,
        enum: ['CASCADE_FAILOVER', 'ROUND_ROBIN', 'COST_OPTIMIZED'],
        default: 'CASCADE_FAILOVER',
      },
      lastFailoverEvent: {
        type: Object,
        default: null,
      },
    },

    // Dynamic Super Admin AI LLM Control Plane
    llmConfig: {
      providers: {
        gemini: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: 'gemini-3.1-flash-lite' },
            balanced: { type: String, default: 'gemini-3.5-flash-lite' },
            deep: { type: String, default: 'gemini-3.5-flash-lite' },
          },
          customModels: [{ type: String }],
        },
        openai: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: 'gpt-6-luna' },
            balanced: { type: String, default: 'gpt-6.1-terra' },
            deep: { type: String, default: 'gpt-6.1-sol' },
          },
          customModels: [{ type: String }],
        },
        anthropic: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: 'claude-haiku-5-5' },
            balanced: { type: String, default: 'claude-sonnet-5-5' },
            deep: { type: String, default: 'claude-opus-5-5' },
          },
          customModels: [{ type: String }],
        },
        groq: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: 'llama-3.3-70b-versatile' },
            balanced: { type: String, default: 'llama-3.3-70b-versatile' },
            deep: { type: String, default: 'llama-3.3-70b-versatile' },
          },
          customModels: [{ type: String }],
        },
        deepseek: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: 'deepseek-chat' },
            balanced: { type: String, default: 'deepseek-chat' },
            deep: { type: String, default: 'deepseek-reasoner' },
          },
          customModels: [{ type: String }],
        },
        meta: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.meta.ai/v1' },
          defaultModels: {
            fast: { type: String, default: 'muse-ember-1.1' },
            balanced: { type: String, default: 'muse-spark-1.3' },
            deep: { type: String, default: 'muse-spark-1.3' },
          },
          customModels: [{ type: String }],
        },
        openrouter: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://openrouter.ai/api/v1' },
          defaultModels: {
            fast: { type: String, default: 'google/gemini-2.5-flash' },
            balanced: { type: String, default: 'anthropic/claude-3.5-sonnet' },
            deep: { type: String, default: 'openai/o3-mini' },
          },
          customModels: [{ type: String }],
        },
        custom: {
          enabled: { type: Boolean, default: false },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: '' },
            balanced: { type: String, default: '' },
            deep: { type: String, default: '' },
          },
          customModels: [{ type: String }],
        },
      },
      routing: {
        failoverOrder: {
          type: [String],
          default: ['gemini', 'meta', 'openai', 'anthropic', 'groq', 'deepseek', 'openrouter'],
        },
        tierDefaults: {
          fast: {
            provider: { type: String, default: 'gemini' },
            model: { type: String, default: 'gemini-3.1-flash-lite' },
          },
          balanced: {
            provider: { type: String, default: 'gemini' },
            model: { type: String, default: 'gemini-3.5-flash-lite' },
          },
          deep: {
            provider: { type: String, default: 'gemini' },
            model: { type: String, default: 'gemini-3.5-flash-lite' },
          },
        },
        moduleOverrides: {
          sanjaya: {
            tier: { type: String, default: 'balanced' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          onboardingStrategy: {
            tier: { type: String, default: 'deep' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          crmOutreach: {
            tier: { type: String, default: 'balanced' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          socialStudio: {
            tier: { type: String, default: 'balanced' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          paidAds: {
            tier: { type: String, default: 'balanced' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          voiceCloser: {
            tier: { type: String, default: 'balanced' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          seoAeo: {
            tier: { type: String, default: 'balanced' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          evolutionAgents: {
            tier: { type: String, default: 'deep' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
          executiveBriefing: {
            tier: { type: String, default: 'deep' },
            provider: { type: String, default: '' },
            model: { type: String, default: '' },
          },
        },
      },
      customModels: { type: Array, default: [] },
      updatedAt: { type: Date, default: Date.now },
      updatedBy: { type: String, default: 'SUPER_ADMIN' },
    },

    // Dynamic Super Admin AI Media Control Plane (WP-05.5A)
    mediaConfig: {
      providers: {
        gemini: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            fast: { type: String, default: 'gemini-3.1-flash-lite-image' },
            balanced: { type: String, default: 'gemini-3.1-flash-image' },
            studio: { type: String, default: 'gemini-3-pro-image' },
            tts: { type: String, default: 'gemini-3.8-flash-tts' },
          },
          customModels: [{ type: String }],
        },
        openai: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: '' },
          defaultModels: {
            balanced: { type: String, default: 'gpt-image-2' },
            studio: { type: String, default: 'dall-e-3' },
            tts: { type: String, default: 'tts-1' },
          },
          customModels: [{ type: String }],
        },
        fal: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://queue.fal.run' },
          defaultModels: {
            fast: { type: String, default: 'fal-ai/flux/schnell' },
            balanced: { type: String, default: 'fal-ai/flux-2-pro' },
            vector: { type: String, default: 'fal-ai/recraft-v3' },
            video: { type: String, default: 'fal-ai/kling-video' },
          },
          customModels: [{ type: String }],
        },
        meta: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.meta.ai/v1' },
          defaultModels: {
            fast: { type: String, default: 'muse-image-1.0' },
            balanced: { type: String, default: 'muse-image-2.0' },
            studio: { type: String, default: 'muse-image-2.0' },
            poster: { type: String, default: 'muse-image-2.0' },
            video: { type: String, default: 'muse-video-2.0' },
            commercial: { type: String, default: 'muse-video-2.0' },
          },
          customModels: [{ type: String }],
        },
        recraft: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://external.api.recraft.ai/v1' },
          defaultModels: {
            vector: { type: String, default: 'recraftv4' },
          },
          customModels: [{ type: String }],
        },
        ideogram: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.ideogram.ai' },
          defaultModels: {
            poster: { type: String, default: 'ideogram-4.5' },
          },
          customModels: [{ type: String }],
        },
        runway: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.dev.runwayml.com/v1' },
          defaultModels: {
            commercial: { type: String, default: 'gen3a_turbo' },
          },
          customModels: [{ type: String }],
        },
        kling: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.klingai.com/v1' },
          defaultModels: {
            commercial: { type: String, default: 'kling-v1-5' },
          },
          customModels: [{ type: String }],
        },
        heygen: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.heygen.com/v2' },
          defaultModels: {
            spokesperson: { type: String, default: 'v2' },
          },
          customModels: [{ type: String }],
        },
        luma: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.lumalabs.ai/dream-machine/v1' },
          defaultModels: {
            commercial: { type: String, default: 'ray-1' },
          },
          customModels: [{ type: String }],
        },
        replicate: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.replicate.com/v1' },
          defaultModels: {
            image: { type: String, default: 'black-forest-labs/flux-schnell' },
            video: { type: String, default: 'minimax/video-01' },
          },
          customModels: [{ type: String }],
        },
        elevenlabs: {
          enabled: { type: Boolean, default: true },
          encryptedApiKey: { type: String, default: '' },
          baseUrl: { type: String, default: 'https://api.elevenlabs.io/v1' },
          defaultModels: {
            tts: { type: String, default: 'eleven_multilingual_v2' },
          },
          customModels: [{ type: String }],
        },
        canva: {
          enabled: { type: Boolean, default: true },
          clientId: { type: String, default: '' },
          encryptedClientSecret: { type: String, default: '' },
          encryptedAccessToken: { type: String, default: '' },
          brandTemplates: [{ type: mongoose.Schema.Types.Mixed }],
        },
      },
      routing: {
        imagePhotorealistic: {
          type: [String],
          default: ['meta', 'fal', 'gemini', 'openai', 'replicate'],
        },
        imageBrandVector: {
          type: [String],
          default: ['recraft', 'ideogram', 'gemini', 'openai'],
        },
        imageAdPoster: {
          type: [String],
          default: ['meta', 'ideogram', 'gemini', 'fal', 'openai'],
        },
        videoCommercial: {
          type: [String],
          default: ['meta', 'runway', 'fal', 'kling', 'luma', 'heygen', 'replicate'],
        },
        videoSpokesperson: {
          type: [String],
          default: ['heygen', 'runway', 'fal'],
        },
        ttsVoiceover: {
          type: [String],
          default: ['elevenlabs', 'gemini', 'openai'],
        },
      },
      updatedAt: { type: Date, default: Date.now },
      updatedBy: { type: String, default: 'SUPER_ADMIN' },
    },

    // Autonomous FinOps & Cost-Plus Dynamic Margin Engine
    finOpsConfig: {
      autoMarginPricingEnabled: { type: Boolean, default: false },
      targetGrossMarginPercent: { type: Number, default: 80 }, // Guaranteed 80% margin
      wholesaleCostTracking: {
        geminiInputPerMillionUSD: { type: Number, default: 0.075 },
        geminiOutputPerMillionUSD: { type: Number, default: 0.30 },
        openAiInputPerMillionUSD: { type: Number, default: 0.15 },
        openAiOutputPerMillionUSD: { type: Number, default: 0.60 },
        blandCallingPerMinuteUSD: { type: Number, default: 0.09 },
        metaWhatsAppPerMsgINR: { type: Number, default: 0.75 },
        serverFixedOverheadMonthlyUSD: { type: Number, default: 40.0 },
      },
      priceIncreasePolicy: {
        type: String,
        enum: ['NEW_SIGNUPS_ONLY', 'NEXT_RENEWAL_WITH_30_DAYS_NOTICE', 'ANNUAL_ANNIVERSARY_ONLY'],
        default: 'NEW_SIGNUPS_ONLY',
      },
      lastCalculatedRecommendations: {
        calculatedAt: { type: Date },
        suggestedScrapingPerLeadUSD: { type: Number, default: 0.15 },
        suggestedScrapingPerLeadINR: { type: Number, default: 12.50 },
        suggestedVoicePerMinuteUSD: { type: Number, default: 0.35 },
        suggestedVoicePerMinuteINR: { type: Number, default: 29.0 },
        marginAchievedPercent: { type: Number, default: 85 },
      },
    },

    // Wholesale Provider Safety & Low-Balance Alert Thresholds
    wholesaleSafetyAlerts: {
      twilioMinUSD: { type: Number, default: 25.0 },
      outscraperMinUSD: { type: Number, default: 10.0 },
      bouncebanMinCredits: { type: Number, default: 1000 },
      apolloMinCredits: { type: Number, default: 500 },
      apifyMaxSpendPct: { type: Number, default: 85 }, // Alert if > 85% of monthly limit
      alertRecipientEmail: { type: String, default: 'admin@vyuhox.ai' },
      enableSoundAlarm: { type: Boolean, default: true },
    },

    // Master Emergency Circuit Breaker (Global Kill-Switch & Throttling)
    circuitBreakers: {
      pauseAllVoice: { type: Boolean, default: false },
      pauseAllScraping: { type: Boolean, default: false },
      pauseAllEmail: { type: Boolean, default: false },
      hourlyRateLimitPerWorkspace: { type: Number, default: 250 },
      reason: { type: String, default: '' },
      triggeredBy: { type: String, default: '' },
      triggeredAt: { type: Date, default: null },
    },

    // Tier-2 Global Regulatory Blacklist (Federal / High-Risk / TCPA Litigators)
    globalDncList: [
      {
        identifier: { type: String, required: true },
        type: { type: String, enum: ['DOMAIN', 'PHONE'], default: 'DOMAIN' },
        reason: { type: String, default: 'Federal / Regulatory Compliance' },
        addedBy: { type: String, default: 'SUPER_ADMIN' },
        addedAt: { type: Date, default: Date.now },
      },
    ],

    // Global Maintenance & Incident Broadcast Dispatcher
    globalAnnouncement: {
      active: { type: Boolean, default: false },
      message: { type: String, default: '' },
      severity: { type: String, enum: ['INFO', 'WARNING', 'MAINTENANCE'], default: 'INFO' },
      updatedAt: { type: Date, default: Date.now },
      updatedBy: { type: String, default: 'SUPER_ADMIN' },
    },
  },
  { timestamps: true }
);

export const PlatformConfig = mongoose.model('PlatformConfig', platformConfigSchema);
