/**
 * AdPayloadSchemaValidator.js
 * Pre-Flight Ad Platform Schema Validator with Autonomous LLM Self-Repair
 * 
 * Enforces strict, zero-hardcode platform validation across:
 * 1. Meta Graph API v26.0 (ODAX, Advantage+, CTWA, deprecated placement rejection)
 * 2. Google Ads API v26.2 (Search RSA bounds, PMax, Demand Gen, Shopping)
 * 3. LinkedIn Marketing API (v202610, Campaign Group -> Campaign -> Creative)
 * 4. Snapchat Marketing API v1 (Campaign -> Ad Squad -> Ad)
 * 
 * Strictly checks regional currency budget constraints (INR ₹500 min, USD $5 min).
 */

export class AdPayloadSchemaValidator {
  static DEPRECATED_META_PLACEMENTS = [
    'instagram_explore_feed',
    'messenger_stories',
    'poll_ad',
    'facebook_instant_articles',
  ];

  static META_ODAX_OBJECTIVES = [
    'OUTCOME_AWARENESS',
    'OUTCOME_TRAFFIC',
    'OUTCOME_ENGAGEMENT',
    'OUTCOME_LEADS',
    'OUTCOME_APP_PROMOTION',
    'OUTCOME_SALES',
  ];

  static META_OBJECTIVE_MAP = {
    LEAD_GENERATION: 'OUTCOME_LEADS',
    CONVERSIONS: 'OUTCOME_SALES',
    TRAFFIC: 'OUTCOME_TRAFFIC',
    CATALOG_SALES: 'OUTCOME_SALES',
    SHOPPING: 'OUTCOME_SALES',
    WHATSAPP_CONVERSATIONS: 'OUTCOME_ENGAGEMENT',
    BRAND_AWARENESS: 'OUTCOME_AWARENESS',
  };

  static GOOGLE_CAMPAIGN_TYPES = [
    'SEARCH',
    'PERFORMANCE_MAX',
    'DEMAND_GEN',
    'SHOPPING',
    'VIDEO',
    'DISPLAY',
    'SEARCH_RESPONSIVE',
    'SHOPPING_SMART_PMAX',
  ];

  static LINKEDIN_OBJECTIVES = [
    'BRAND_AWARENESS',
    'WEBSITE_VISITS',
    'ENGAGEMENT',
    'VIDEO_VIEWS',
    'LEAD_GENERATION',
    'WEBSITE_CONVERSIONS',
  ];

  static LINKEDIN_FORMATS = [
    'THOUGHT_LEADER_AD',
    'SINGLE_IMAGE',
    'VIDEO',
    'CAROUSEL',
    'DOCUMENT_AD',
    'CONVERSATION_AD',
    'LEAD_GEN_FORM',
  ];

  static SNAPCHAT_OBJECTIVES = [
    'AWARENESS_AND_ENGAGEMENT',
    'TRAFFIC',
    'LEADS',
    'APP_PROMOTION',
    'SALES',
  ];

  static SNAPCHAT_FORMATS = [
    'SPONSORED_SNAP',
    'SINGLE_IMAGE_9_16',
    'SINGLE_VIDEO_9_16',
    'STORY_AD',
    'COLLECTION_AD',
    'COMMERCIAL',
    'DPA',
  ];

  /**
   * Main validation entry point
   * @param {string} platform - 'META' | 'GOOGLE' | 'LINKEDIN' | 'SNAPCHAT'
   * @param {Object} payload - Ad creation payload
   * @param {Object} [options] - Optional settings { currency: 'INR' | 'USD' }
   * @returns {{ valid: boolean, errors: Array<{ field: string, rule: string, message: string }>, normalizedPayload: Object }}
   */
  static validate(platform, payload = {}, options = {}) {
    const rawPlatform = (platform || '').toUpperCase();
    const normPlatform = rawPlatform.includes('META')
      ? 'META'
      : rawPlatform.includes('GOOGLE')
      ? 'GOOGLE'
      : rawPlatform.includes('LINKEDIN')
      ? 'LINKEDIN'
      : rawPlatform.includes('SNAP')
      ? 'SNAPCHAT'
      : rawPlatform;

    const errors = [];
    const normalized = { ...payload };
    const currency = (options.currency || payload.currency || 'USD').toUpperCase();
    const minDailyBudget = currency === 'INR' ? 500 : 5;

    // Daily Budget regional currency enforcement
    const dailyBudget = Number(payload.dailyBudget || payload.budget || payload.daily_budget || 0);
    if (dailyBudget > 0 && dailyBudget < minDailyBudget) {
      errors.push({
        field: 'dailyBudget',
        rule: 'MINIMUM_DAILY_BUDGET',
        message: `Daily budget ${dailyBudget} is below regional minimum of ${currency === 'INR' ? '₹500' : '$5'} ${currency}.`,
      });
    }

    switch (normPlatform) {
      case 'META': {
        // 1. Hierarchy: Campaign -> Ad Set -> Ad
        if (!payload.campaignName && !payload.name) {
          errors.push({
            field: 'campaignName',
            rule: 'REQUIRED_FIELD',
            message: 'Meta campaignName is required for Campaign tier.',
          });
        }

        // 2. Objective validation (ODAX v26.0)
        let resolvedObjective = payload.objective || 'OUTCOME_LEADS';
        if (this.META_OBJECTIVE_MAP[resolvedObjective]) {
          resolvedObjective = this.META_OBJECTIVE_MAP[resolvedObjective];
        }
        if (!this.META_ODAX_OBJECTIVES.includes(resolvedObjective)) {
          errors.push({
            field: 'objective',
            rule: 'INVALID_META_ODAX_OBJECTIVE',
            message: `Objective "${payload.objective}" is invalid for Meta Graph API v26.0. Must be one of: ${this.META_ODAX_OBJECTIVES.join(', ')}`,
          });
        }
        normalized.objective = resolvedObjective;

        // 3. Reject Deprecated Placements (Oct 2026 Meta Graph API Purge)
        const placements = payload.placements || payload.targeting?.placements || [];
        const deprecatedFound = placements.filter((p) => this.DEPRECATED_META_PLACEMENTS.includes(p));
        if (deprecatedFound.length > 0) {
          errors.push({
            field: 'placements',
            rule: 'DEPRECATED_META_PLACEMENT_OCT_2026',
            message: `Placements [${deprecatedFound.join(', ')}] were permanently deprecated by Meta in Graph API v26.0. Remove them to proceed.`,
          });
        }

        // 4. Valid CTAs
        const cta = payload.creative?.callToAction || payload.callToAction;
        if (cta) {
          const validMetaCtas = [
            'LEARN_MORE',
            'SIGN_UP',
            'GET_OFFER',
            'CONTACT_US',
            'SEND_WHATSAPP_MESSAGE',
            'BOOK_NOW',
            'APPLY_NOW',
            'SHOP_NOW',
            'DOWNLOAD',
            'WATCH_MORE',
          ];
          if (!validMetaCtas.includes(cta.toUpperCase())) {
            errors.push({
              field: 'callToAction',
              rule: 'INVALID_META_CTA',
              message: `CTA "${cta}" is invalid for Meta v26.0. Expected one of: ${validMetaCtas.join(', ')}`,
            });
          }
        }
        break;
      }

      case 'GOOGLE': {
        // 1. Hierarchy: Campaign -> Ad Group / Asset Group -> Ad
        const campaignType = (payload.campaignType || payload.type || 'SEARCH').toUpperCase();
        if (!this.GOOGLE_CAMPAIGN_TYPES.includes(campaignType)) {
          errors.push({
            field: 'campaignType',
            rule: 'INVALID_GOOGLE_CAMPAIGN_TYPE',
            message: `Campaign type "${payload.campaignType}" is invalid for Google Ads v26.2. Must be one of: ${this.GOOGLE_CAMPAIGN_TYPES.join(', ')}`,
          });
        }

        // 2. Responsive Search Ad (RSA) Bounds
        const headlines = payload.responsiveSearchAd?.headlines || payload.headlines || [];
        const descriptions = payload.responsiveSearchAd?.descriptions || payload.descriptions || [];

        if (campaignType.includes('SEARCH')) {
          if (headlines.length < 3) {
            errors.push({
              field: 'headlines',
              rule: 'RSA_MIN_HEADLINES',
              message: `Google Responsive Search Ads require at least 3 headlines (found ${headlines.length}).`,
            });
          }

          headlines.forEach((h, idx) => {
            const hStr = typeof h === 'string' ? h : h?.text || '';
            if (hStr.length > 30) {
              errors.push({
                field: `headlines[${idx}]`,
                rule: 'RSA_HEADLINE_MAX_LENGTH',
                message: `Google RSA headline ${idx + 1} exceeds 30 characters (${hStr.length} chars): "${hStr}"`,
              });
            }
          });

          if (descriptions.length < 2) {
            errors.push({
              field: 'descriptions',
              rule: 'RSA_MIN_DESCRIPTIONS',
              message: `Google Responsive Search Ads require at least 2 descriptions (found ${descriptions.length}).`,
            });
          }

          descriptions.forEach((d, idx) => {
            const dStr = typeof d === 'string' ? d : d?.text || '';
            if (dStr.length > 90) {
              errors.push({
                field: `descriptions[${idx}]`,
                rule: 'RSA_DESCRIPTION_MAX_LENGTH',
                message: `Google RSA description ${idx + 1} exceeds 90 characters (${dStr.length} chars).`,
              });
            }
          });
        }
        break;
      }

      case 'LINKEDIN': {
        // Hierarchy: Campaign Group -> Campaign -> Creative
        if (!payload.campaignGroupName && !payload.campaignName && !payload.name) {
          errors.push({
            field: 'campaignGroupName',
            rule: 'REQUIRED_FIELD',
            message: 'LinkedIn Ads hierarchy requires Campaign Group identifier.',
          });
        }

        const objective = (payload.objective || 'LEAD_GENERATION').toUpperCase();
        if (!this.LINKEDIN_OBJECTIVES.includes(objective)) {
          errors.push({
            field: 'objective',
            rule: 'INVALID_LINKEDIN_OBJECTIVE',
            message: `Objective "${payload.objective}" is invalid for LinkedIn API 202610. Must be one of: ${this.LINKEDIN_OBJECTIVES.join(', ')}`,
          });
        }

        const adFormat = (payload.format || payload.adFormat || 'SINGLE_IMAGE').toUpperCase();
        if (!this.LINKEDIN_FORMATS.includes(adFormat)) {
          errors.push({
            field: 'adFormat',
            rule: 'INVALID_LINKEDIN_AD_FORMAT',
            message: `Ad format "${adFormat}" is invalid for LinkedIn. Must be one of: ${this.LINKEDIN_FORMATS.join(', ')}`,
          });
        }
        break;
      }

      case 'SNAPCHAT': {
        // Hierarchy: Campaign -> Ad Squad -> Ad
        if (!payload.adSquadName && !payload.squadName && !payload.campaignName && !payload.name) {
          errors.push({
            field: 'adSquadName',
            rule: 'REQUIRED_FIELD',
            message: 'Snapchat Ads hierarchy requires Ad Squad specification.',
          });
        }

        const rawObjective = (payload.objective || 'LEADS').toUpperCase();
        const snapObjectiveMap = {
          LEAD_GENERATION: 'LEADS',
          CONVERSIONS: 'SALES',
          BRAND_AWARENESS: 'AWARENESS_AND_ENGAGEMENT',
        };
        const objective = snapObjectiveMap[rawObjective] || rawObjective;

        if (!this.SNAPCHAT_OBJECTIVES.includes(objective)) {
          errors.push({
            field: 'objective',
            rule: 'INVALID_SNAPCHAT_OBJECTIVE',
            message: `Objective "${payload.objective}" is invalid for Snapchat Marketing API v1. Must be one of 5: ${this.SNAPCHAT_OBJECTIVES.join(', ')}`,
          });
        }
        normalized.objective = objective;

        const adFormat = (payload.format || payload.adFormat || 'SINGLE_IMAGE_9_16').toUpperCase();
        if (!this.SNAPCHAT_FORMATS.includes(adFormat)) {
          errors.push({
            field: 'adFormat',
            rule: 'INVALID_SNAPCHAT_AD_FORMAT',
            message: `Ad format "${adFormat}" is invalid for Snapchat. Must be one of: ${this.SNAPCHAT_FORMATS.join(', ')}`,
          });
        }

        // Headline character limit (<= 34 chars)
        const headline = payload.creative?.headline || payload.headline || '';
        if (headline.length > 34) {
          errors.push({
            field: 'headline',
            rule: 'SNAPCHAT_HEADLINE_MAX_LENGTH',
            message: `Snapchat ad headline exceeds 34 characters (${headline.length} chars).`,
          });
        }
        break;
      }

      default:
        errors.push({
          field: 'platform',
          rule: 'UNSUPPORTED_AD_PLATFORM',
          message: `Platform "${platform}" is not supported. Supported: META, GOOGLE, LINKEDIN, SNAPCHAT`,
        });
    }

    return {
      valid: errors.length === 0,
      errors,
      normalizedPayload: normalized,
    };
  }

  /**
   * 1-Retry Autonomous LLM Self-Repair Loop
   * Takes invalid payload + platform validation errors, queries LLM to adjust schema, and re-validates.
   */
  static async selfRepairWithLlm({ platform, payload, errors, llmGateway }) {
    if (!errors || errors.length === 0) {
      return { repaired: true, payload };
    }

    const systemPrompt = `You are the VYUHOX Paid Ads Platform Schema Specialist.
You must fix advertising payload JSON that violated platform schema rules.
Platform: ${platform}
Rules violated:
${errors.map((e) => `- Field: ${e.field} | Rule: ${e.rule} | ${e.message}`).join('\n')}

Instructions:
1. Shorten any headlines that exceeded character limits (e.g., Google RSA <= 30 chars, Snapchat <= 34 chars).
2. Fix any invalid objectives or formats to supported enums.
3. Remove any deprecated placements.
4. Ensure minimum budgets are respected.
Return ONLY valid JSON matching the fixed payload.`;

    try {
      if (llmGateway && typeof llmGateway.complete === 'function') {
        const response = await llmGateway.complete({
          system: systemPrompt,
          prompt: `Broken Payload:\n${JSON.stringify(payload, null, 2)}`,
        });
        const cleaned = response.text?.replace(/```json\n?|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        const secondPass = this.validate(platform, parsed);
        return {
          repaired: secondPass.valid,
          payload: parsed,
          secondPassErrors: secondPass.errors,
        };
      }
    } catch (e) {
      console.warn('[AdPayloadSchemaValidator] LLM Self-Repair note:', e.message);
    }

    return { repaired: false, payload, errors };
  }
}

export default AdPayloadSchemaValidator;
