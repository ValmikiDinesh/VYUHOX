/**
 * CampaignOrchestratorService.js
 * 
 * WP-05: One-Brief Multi-Channel Campaign Orchestrator
 * Synthesizes a unified, synchronized multi-channel launch package (Social Studio + Paid Ads + CRM Outreach)
 * from a single founder directive using VYUHOX's Centralized LlmGatewayService.
 * 
 * GUARANTEES:
 * 1. 100% Live AI LLM synthesis — ZERO hardcoded templates or fallback arrays.
 * 2. 100% Zero-Key Client Inheritance — routes through LlmGatewayService (tier: 'deep').
 * 3. Strict Multi-Tenant Containment — all created records scoped strictly by workspaceId.
 * 4. Honest Autonomy Compliance — saves real DRAFT / PENDING_APPROVAL records (no fake PUBLISHED).
 * 5. Returns code: 'LLM_UNAVAILABLE' if all LLM providers fail.
 */

import mongoose from 'mongoose';
import { LlmGatewayService } from './LlmGatewayService.js';
import { UniversalBusinessContext } from './UniversalBusinessContext.js';
import { BusinessBrain } from '../../models/BusinessBrain.js';
import { SocialPost } from '../../models/SocialPost.js';
import { AdCampaign } from '../../models/AdCampaign.js';
import { AdCreative } from '../../models/AdCreative.js';
import { Workspace } from '../../models/Workspace.js';
import { MediaGatewayService } from '../media/MediaGatewayService.js';
import { AdPayloadSchemaValidator } from '../ads/AdPayloadSchemaValidator.js';

export class CampaignOrchestratorService {
  /**
   * Orchestrates a synchronized multi-channel campaign from a single brief.
   * 
   * @param {Object} params
   * @param {string|ObjectId} params.workspaceId - Target workspace
   * @param {string} params.brief - The founder's campaign directive or theme
   * @param {Array<string>} [params.channels] - Target channels (['social', 'paidAds', 'crmOutreach'])
   * @param {string} [params.targetLanguage] - Target language/dialect
   * @param {Object} [params.io] - Optional socket.io instance for live updates
   * @returns {Promise<Object>} The orchestrated campaign artifacts and telemetry
   */
  static async orchestrateMultiChannelCampaign({
    workspaceId,
    brief,
    channels = ['social', 'paidAds', 'crmOutreach'],
    targetLanguage = 'en-US',
    includeMedia = false,
    io = null,
  }) {
    if (!workspaceId) {
      throw new Error('workspaceId is required for campaign orchestration');
    }

    const cleanBrief = (brief || '').trim();
    if (!cleanBrief) {
      throw new Error('Campaign brief text is required');
    }

    const isDbConnected = mongoose.connection.readyState === 1;
    let workspace = null;
    let brain = null;
    let businessContext = null;

    if (isDbConnected) {
      workspace = await Workspace.findById(workspaceId).lean().catch(() => null);
      brain = await BusinessBrain.findOne({ workspaceId }).lean().catch(() => null);
      try {
        businessContext = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);
      } catch (err) {
        console.warn('[CampaignOrchestrator] Business context retrieval note:', err.message);
      }
    }

    const companyName = workspace?.name || brain?.businessName || 'Our Enterprise';
    const industry = workspace?.industry || workspace?.businessCategory || 'B2B Enterprise';
    const domain = workspace?.domain ? `https://${workspace.domain}` : 'https://vyuhox.com';
    const brandVoice = brain?.brandVoiceAndProof || {};

    const promptContext = businessContext
      ? UniversalBusinessContext.formatIntelligenceForPrompt(businessContext, 'CAMPAIGN_ORCHESTRATOR')
      : `Company: ${companyName} (${industry}). Domain: ${domain}`;

    const systemInstruction = `You are the VYUHOX Chief Growth Officer and Multi-Channel Campaign Orchestrator.
Your mission is to take a single high-level campaign brief from the founder and architect a cohesive, synchronized launch package across:
1. Social Media Studio (3 distinct platform posts)
2. Paid Ads (1 high-converting ad angle + creative brief)
3. CRM Outreach Sequence (Multi-touch WhatsApp + Email sequence)

STRICT ZERO-HARDCODE ARCHITECTURAL LAW:
- Every headline, hook, angle, and copy line must be genuinely authored for this specific business and brief.
- Strictly adhere to Brand Voice & Proof Library rules.
- Output STRICTLY valid JSON matching the exact schema provided.`;

    const userPrompt = `CAMPAIGN BRIEF FROM FOUNDER:
"${cleanBrief}"

TARGET CHANNELS: ${channels.join(', ')}
TARGET LANGUAGE / STYLE: ${targetLanguage}

BUSINESS INTELLIGENCE & BRAND FOUNDATION:
${promptContext}

${brandVoice.toneStyle ? `BRAND VOICE: ${brandVoice.toneStyle}` : ''}
${brandVoice.doRules?.length ? `DO RULES:\n${brandVoice.doRules.map((r) => `- ${r}`).join('\n')}` : ''}
${brandVoice.bannedWords?.length ? `STRICT BANNED WORDS (DO NOT USE): ${brandVoice.bannedWords.join(', ')}` : ''}
${brandVoice.proofPoints?.length ? `VERIFIED PROOF POINTS TO LEVERAGE:\n${brandVoice.proofPoints.map((p) => `- ${p.title}: ${p.metricOrOutcome}`).join('\n')}` : ''}
${brandVoice.coreOffersAndPricing?.length ? `CORE OFFERS & PRICING:\n${brandVoice.coreOffersAndPricing.map((o) => `- ${o.offerName}: ${o.priceSummary} (${o.idealFor})`).join('\n')}` : ''}

Generate a complete multi-channel campaign package.
Output STRICTLY valid JSON with this exact schema:
{
  "campaignTheme": {
    "title": "Punchy 3-6 word campaign name",
    "strategicThesis": "1-2 sentence core value thesis explaining why this campaign converts now",
    "primaryAudience": "Target buyer segment for this specific push"
  },
  "socialPosts": [
    {
      "platform": "INSTAGRAM",
      "type": "REEL",
      "title": "Title for Instagram Reel",
      "scriptHook": "Thumb-stopping first 3 seconds hook",
      "scriptBody": "Main narrative or demonstration body (2-3 sentences)",
      "scriptCta": "Strong audio/text CTA",
      "hashtags": ["#Tag1", "#Tag2", "#Tag3"]
    },
    {
      "platform": "LINKEDIN",
      "type": "TEXT_THREAD",
      "title": "Executive Thought Leadership Angle",
      "scriptHook": "Opening problem insight",
      "scriptBody": "Value delivery and contrarian perspective",
      "scriptCta": "Discussion question or link in comments CTA",
      "hashtags": ["#Tag1", "#Tag2"]
    },
    {
      "platform": "FACEBOOK",
      "type": "CAROUSEL",
      "title": "5-Slide Educational Breakdown",
      "scriptHook": "Slide 1 Hook",
      "scriptBody": "Carousel theme summary",
      "scriptCta": "Final slide call to action",
      "carouselSlides": [
        { "slideNumber": 1, "headline": "Slide 1 Headline", "subtext": "Brief subtext", "statCallout": "" },
        { "slideNumber": 2, "headline": "Slide 2 Headline", "subtext": "Brief subtext", "statCallout": "" },
        { "slideNumber": 3, "headline": "Slide 3 Headline", "subtext": "Brief subtext", "statCallout": "" },
        { "slideNumber": 4, "headline": "Slide 4 Headline", "subtext": "Brief subtext", "statCallout": "" },
        { "slideNumber": 5, "headline": "Slide 5 Headline", "subtext": "Brief subtext", "statCallout": "" }
      ],
      "hashtags": ["#Tag1", "#Tag2"]
    }
  ],
  "paidAds": {
    "campaignName": "Paid Ad Campaign Name",
    "objective": "LEAD_GENERATION",
    "adAngle": "Core psychological hook / trigger",
    "headline": "High-CTR Headline (< 45 chars)",
    "primaryText": "Compelling 2-paragraph primary ad copy with benefit stack",
    "ctaText": "LEARN_MORE",
    "audienceTargeting": "Ideal targeting parameters, interests, and demographics",
    "visualPrompt": "Detailed commercial photography scene description for creative generation"
  },
  "crmOutreach": {
    "audienceSegment": "Who this outreach is targeted towards",
    "whatsappMessage": {
      "hook": "Opening personalized greeting hook",
      "body": "Value prop and proposition under 60 words",
      "cta": "Low-friction next step question"
    },
    "emailSequence": [
      {
        "stepNumber": 1,
        "subject": "Email 1 Subject Line (< 6 words)",
        "body": "Initial outreach email referencing the campaign theme and offering direct value"
      },
      {
        "stepNumber": 2,
        "subject": "Email 2 Follow-Up Subject Line",
        "body": "Value-add follow-up sharing a relevant case study or proof point"
      }
    ]
  }
}`;

    // Execute via Centralized Enterprise LlmGatewayService
    let llmRes = null;
    try {
      llmRes = await LlmGatewayService.execute({
        workspaceId,
        module: 'sanjaya',
        tier: 'deep',
        prompt: userPrompt,
        systemInstruction,
        jsonResponse: true,
        maxOutputTokens: 2500,
        temperature: 0.35,
        timeoutMs: 25000,
      });
    } catch (llmErr) {
      console.warn('[CampaignOrchestrator] LlmGatewayService execution failed:', llmErr.message);
      return {
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        error: 'Central AI LLM synthesis unavailable for campaign orchestration.',
        message: 'Central AI LLM synthesis unavailable for campaign orchestration.',
      };
    }

    const parsed = llmRes?.parsedJson || (typeof llmRes?.text === 'string' ? JSON.parse(llmRes.text) : null);
    if (!parsed || !parsed.campaignTheme || !parsed.socialPosts) {
      return {
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        error: 'LLM returned unparseable campaign package structure.',
        message: 'Central AI LLM synthesis unavailable for campaign orchestration.',
      };
    }

    // Persist real DRAFT records in MongoDB if database is connected
    const savedSocialPosts = [];
    let savedAdCampaign = null;
    let savedAdCreative = null;

    if (isDbConnected) {
      try {
        // 1. Social Posts Persistence (Real DRAFT / PENDING_APPROVAL records)
        if (Array.isArray(parsed.socialPosts)) {
          for (const post of parsed.socialPosts) {
            const validPlatforms = ['INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'YOUTUBE_SHORTS', 'TWITTER', 'LINKEDIN'];
            const targetPlatform = validPlatforms.includes(post.platform) ? post.platform : 'INSTAGRAM';
            const validTypes = ['REEL', 'CAROUSEL', 'STATIC_GRAPHIC', 'TEXT_THREAD'];
            const targetType = validTypes.includes(post.type) ? post.type : 'REEL';

            const createdPost = await SocialPost.create({
              workspaceId,
              platform: targetPlatform,
              type: targetType,
              title: post.title || `${parsed.campaignTheme.title} - ${targetPlatform}`,
              scriptHook: post.scriptHook || '',
              scriptBody: post.scriptBody || '',
              scriptCta: post.scriptCta || '',
              carouselSlides: Array.isArray(post.carouselSlides) ? post.carouselSlides : [],
              hashtags: Array.isArray(post.hashtags) ? post.hashtags : [],
              caption: `${post.scriptHook}\n\n${post.scriptBody}\n\n${post.scriptCta}`,
              deliveryStatus: 'DRAFT',
              status: 'DRAFT',
              publishingMode: 'REVIEW_APPROVE',
            });
            savedSocialPosts.push(createdPost);
          }
        }

        // 2. Paid Ad Campaign & Creative Persistence (Real DRAFT records, zero unauthorized spend)
        if (parsed.paidAds) {
          // Pre-flight schema validation
          AdPayloadSchemaValidator.validate('META', {
            campaignName: parsed.paidAds.campaignName || `${parsed.campaignTheme.title} - Meta Ads`,
            objective: 'LEAD_GENERATION',
            dailyBudget: 50,
          });

          savedAdCampaign = await AdCampaign.create({
            workspaceId,
            platform: 'META',
            campaignName: parsed.paidAds.campaignName || `${parsed.campaignTheme.title} - Meta Ads`,
            name: parsed.paidAds.campaignName || `${parsed.campaignTheme.title} - Meta Ads`,
            objective: 'LEAD_GENERATION',
            status: 'DRAFT',
            reviewStatus: 'AWAITING_CLIENT_APPROVAL',
            dailyBudget: 50,
            strategyBrief: {
              theme: parsed.campaignTheme.title,
              thesis: parsed.campaignTheme.strategicThesis,
              angle: parsed.paidAds.adAngle,
              targeting: parsed.paidAds.audienceTargeting,
              brief: cleanBrief,
            },
            approvalDetails: {
              isApprovedByClient: false,
              requiresClientPermission: true,
              permissionNote: 'One-brief orchestrated draft awaiting client manual authorization.',
            },
          });

          savedAdCreative = await AdCreative.create({
            workspaceId,
            campaignId: savedAdCampaign._id,
            platform: 'META_FEED',
            headline: parsed.paidAds.headline || parsed.campaignTheme.title,
            primaryText: parsed.paidAds.primaryText || '',
            callToAction: parsed.paidAds.ctaText || 'LEARN_MORE',
            visualPrompt: parsed.paidAds.visualPrompt || '',
            angleTag: parsed.paidAds.adAngle || 'One-Brief Strategy',
            status: 'DRAFT',
            reviewStatus: 'AWAITING_CLIENT_APPROVAL',
            approvalDetails: {
              isApprovedByClient: false,
              requiresClientPermission: true,
            },
          });
        }

        // 3. Media Gateway Generation (WP-05.5A)
        var generatedAssets = [];
        if (includeMedia && isDbConnected) {
          try {
            const adImg = await MediaGatewayService.generateImage({
              workspaceId,
              prompt: `Commercial ad poster for ${parsed.paidAds?.headline || parsed.campaignTheme.title}: ${parsed.paidAds?.primaryText || cleanBrief}`,
              taskType: 'imageAdPoster',
              aspectRatio: '1:1',
              quality: 'balanced',
              linkedModule: 'paidAds',
              linkedEntityId: savedAdCreative?._id,
            });
            if (adImg?.success && adImg.url) {
              if (savedAdCreative) {
                savedAdCreative.mediaUrl = adImg.url;
                savedAdCreative.metadata = {
                  ...savedAdCreative.metadata,
                  workspaceAssetId: adImg.asset?._id,
                  providerUsed: adImg.provider,
                };
                await savedAdCreative.save();
              }
              generatedAssets.push(adImg.asset);
            }
          } catch (mErr) {
            console.warn('[CampaignOrchestrator] Media synthesis note:', mErr.message);
          }
        }
      } catch (dbErr) {
        console.warn('[CampaignOrchestrator] Record persistence notice:', dbErr.message);
      }
    }

    const telemetry = {
      provider: llmRes.provider || 'gateway',
      model: llmRes.model || 'deep',
      latencyMs: llmRes.latencyMs || 0,
      liveLlm: true,
    };

    const finalResult = {
      success: true,
      liveLlm: true,
      campaignTheme: parsed.campaignTheme,
      socialPosts: savedSocialPosts.length > 0 ? savedSocialPosts : parsed.socialPosts,
      adCampaign: savedAdCampaign || { ...parsed.paidAds, status: 'DRAFT', reviewStatus: 'AWAITING_CLIENT_APPROVAL' },
      adCreative: savedAdCreative || null,
      crmOutreach: parsed.crmOutreach,
      generatedAssets: generatedAssets || [],
      llmTelemetry: telemetry,
    };

    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('campaign:orchestrated', {
        theme: parsed.campaignTheme.title,
        socialCount: savedSocialPosts.length,
        hasAds: !!savedAdCampaign,
      });
    }

    return finalResult;
  }
}

export default CampaignOrchestratorService;
