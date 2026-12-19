/**
 * CreativeDirectorAgent.js
 * World-Class Strategic AI Creative Director & Multi-Platform Ad Synthesizer
 * 
 * CORE CAPABILITIES:
 * 1. Deep Business Intelligence & Cross-Module Analysis:
 *    - Ingests universal DNA, product/services catalog, crawled assets, lead intelligence,
 *      past ROAS telemetry, and sales call objections via UniversalBusinessContext.
 * 2. Strategic Research & SWOT Analysis:
 *    - Generates executive SWOT (Strengths, Weaknesses, Opportunities, Threats), competitor
 *      differentiation angles, target persona triggers, and psychological hooks.
 * 3. Purpose & Platform-Calibrated Schemas:
 *    - Meta Ads (Feed 1:1, Story/Reel 9:16): Primary text, headline, description, CTA, WhatsApp greeting, Instant Lead Form.
 *    - Google Ads (Search/PMax/Display 1.91:1, 1:1): Responsive Headlines (1-15), Descriptions (1-4), Sitelinks, Callouts.
 *    - LinkedIn Ads (1.91:1, 1:1): Executive B2B Intro, Value Proposition Headline, Enterprise CTA.
 * 4. Multi-Provider Visual Generation:
 *    - Crafts hyper-specific, purpose-tailored visual prompts and calls MultiProviderVisualGateway
 *      with rotating providers (Banana, Google Flow, Pollinations FLUX, HuggingFace, Fal, DALL-E)
 *      and video generation engines with zero-failure fallbacks.
 * 5. Multi-Variation Drafting with Client Approval:
 *    - Generates 3-5 distinct strategic variations (Pain-Agitate-Solve, Social Proof, Risk-Reversal Offer, Contrarian Angle)
 *    - Preserves drafts in AWAITING_CLIENT_APPROVAL state until explicitly authorized by the client.
 */

import { UniversalBusinessContext } from '../ai/UniversalBusinessContext.js';
import { LlmGatewayService } from '../ai/LlmGatewayService.js';
import { MediaGatewayService } from '../media/MediaGatewayService.js';
import { MultiProviderVisualGateway } from '../visual/MultiProviderVisualGateway.js';
import { CommercialVisualSynthesizer } from '../visual/CommercialVisualSynthesizer.js';
import { AdCampaign } from '../../models/AdCampaign.js';
import { AdCreative } from '../../models/AdCreative.js';
import { SocialPost } from '../../models/SocialPost.js';
import { AssetDeliveryService } from '../media/AssetDeliveryService.js';
import { AdPayloadSchemaValidator } from './AdPayloadSchemaValidator.js';

export class CreativeDirectorAgent {
  /**
   * Platform standard dimensions and visual specifications
   */
  static PLATFORM_SPECS = {
    META_FEED: {
      name: 'Meta Facebook & Instagram Feed',
      aspectRatio: '1:1',
      width: 1080,
      height: 1080,
      formatType: 'IMAGE',
      ctaOptions: ['LEARN_MORE', 'SIGN_UP', 'GET_OFFER', 'CONTACT_US', 'SEND_WHATSAPP_MESSAGE'],
      visualGuideline: 'High-contrast, scroll-stopping real-world focal point, vibrant lighting, emotional human reaction or product in action, zero generic stock look',
    },
    META_REEL: {
      name: 'Meta Instagram Reel & Stories',
      aspectRatio: '9:16',
      width: 1080,
      height: 1920,
      formatType: 'VIDEO',
      ctaOptions: ['WATCH_MORE', 'APPLY_NOW', 'BOOK_DEMO', 'SEND_WHATSAPP_MESSAGE'],
      visualGuideline: 'Fast-paced dynamic vertical motion, eye-level cinematic shot, bold hook overlay zone in top-third, thumb-stopping first 1.5 seconds',
    },
    GOOGLE_DISPLAY: {
      name: 'Google Display Network & PMax',
      aspectRatio: '1.91:1',
      width: 1200,
      height: 628,
      formatType: 'IMAGE',
      ctaOptions: ['VISIT_SITE', 'GET_QUOTE', 'DOWNLOAD_GUIDE', 'SCHEDULE_CALL'],
      visualGuideline: 'Clean commercial photography, generous negative space on left/right for Google dynamic text overlays, pristine brand lighting',
    },
    GOOGLE_SEARCH: {
      name: 'Google Responsive Search Ad (RSA)',
      aspectRatio: 'NONE',
      width: 0,
      height: 0,
      formatType: 'TEXT_RSA',
      ctaOptions: ['VISIT_SITE', 'CALL_NOW', 'BOOK_NOW'],
      visualGuideline: 'Text-driven high-intent search ads with 15 headlines and 4 descriptions',
    },
    LINKEDIN_SPONSORED: {
      name: 'LinkedIn Sponsored Content',
      aspectRatio: '1.91:1',
      width: 1200,
      height: 627,
      formatType: 'IMAGE',
      ctaOptions: ['REQUEST_DEMO', 'DOWNLOAD_WHITEPAPER', 'JOIN_WAITLIST'],
      visualGuideline: 'Forbes/Bloomberg executive boardroom realism, clean data visualizations, sleek dark-mode tech aesthetic, authoritative leadership tone',
    },
  };

  /**
   * Main Strategic Engine: Researches, conducts SWOT, crafts multi-variation ads, and generates visual creatives
   */
  static async planAndDraftCampaign({
    workspaceId,
    platform = 'META_FEED',
    objective = 'LEAD_GENERATION', // 'BRAND_AWARENESS' | 'LEAD_GENERATION' | 'CONVERSIONS' | 'WHATSAPP_LEADS'
    productFocus = '',
    customGoal = '',
    numVariations = 3,
    preferredVisualProvider = null,
    alsoDraftSocialPosts = false,
  }) {
    console.log(`[CreativeDirectorAgent] Initiating strategic ad campaign plan for workspace: ${workspaceId}, platform: ${platform}, objective: ${objective}`);

    // 1. Ingest 100% unified multi-dimensional business context
    const businessContext = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);
    if (businessContext?.isBrainStale && businessContext?.blockStaleGeneration) {
      const err = new Error(businessContext.brainStalenessReason || 'BusinessBrain facts are stale and require verification before generating paid campaigns.');
      err.code = 'STALE_BUSINESS_BRAIN';
      throw err;
    }
    const contextPrompt = UniversalBusinessContext.formatIntelligenceForPrompt(businessContext, 'ADS_MANAGER');

    const platformSpec = this.PLATFORM_SPECS[platform] || this.PLATFORM_SPECS.META_FEED;

    // 2. Perform World-Class Strategic Research & SWOT Analysis via LLM Cascade
    const strategyPrompt = `
You are the world's most elite Chief Marketing Officer and Creative Director (ex-Ogilvy, ex-Wieden+Kennedy, ex-Performance Meta/Google Lead).
Analyze the business details below and produce a comprehensive, top-tier Advertising Strategy & SWOT Analysis before any creative is generated.

BUSINESS CONTEXT:
${contextPrompt}

CAMPAIGN PARAMETERS:
- Platform: ${platformSpec.name} (${platform})
- Campaign Objective: ${objective}
- Specific Product / Offer Focus: ${productFocus || 'Primary Core Business Offer'}
- Custom Goal / Directive: ${customGoal || 'Drive qualified, high-ticket leads with maximum ROAS'}
- Required Variations: ${numVariations}

TASK INSTRUCTIONS:
1. Conduct an in-depth SWOT Analysis tailored to paid acquisition:
   - Strengths (unbeatable features, social proof, unique tech, proprietary advantage)
   - Weaknesses (objections prospects have, skepticism, cost, unfamiliarity)
   - Opportunities (untapped audience segments, competitor gaps, high-converting angles)
   - Threats (ad fatigue, high CPCs, aggressive competitors, platform policy rejections)
2. Formulate 4 distinct Psychological Angles:
   - Angle A: Pain-Agitate-Solve (relentless focus on prospect friction & immediate relief)
   - Angle B: Proof & Case Study (concrete metrics, ROI claims, client outcomes)
   - Angle C: Irresistible Offer & Risk Reversal (guarantee, fast demo, free value, WhatsApp instant access)
   - Angle D: Contrarian Truth & Curiosity Hook (challenging conventional wisdom in this industry)
3. For each of the ${numVariations} requested variations, generate authentic platform-specific fields:
   - For Meta: primaryText (2-3 paragraphs with hook, bullet benefits, and CTA), headline (catchy, max 40 chars), description (subtext/urgency), callToAction (${platformSpec.ctaOptions.join(', ')}), whatsAppGreeting (if WhatsApp click-to-chat), instantFormQuestions (2-3 qualifying questions).
   - For Google: headlines (list of 5-10 headlines max 30 chars), descriptions (list of 3-4 descriptions max 90 chars), sitelinks (3-4 quick links), callouts (3-4 feature callouts).
   - For LinkedIn: introText (executive tone), headline, ctaText.
4. For each variation, design an elite commercial visual creative concept tailored specifically to whether this business is PRODUCT-BASED or SERVICE-BASED:
   - Identify Offering Model:
     * If PRODUCT-BASED (e.g. physical goods, eyewear, stationery suites, boxed invitations, apparel, cosmetics):
       Heroize the physical product. In "detailedVisualPrompt", specify macro product details, rich textures, materials, and luxury studio or lifestyle lighting.
       In "textOverlayBadge", include a punchy promotional badge (e.g. "100% BESPOKE", "LIMITED SUMMER DROP", "FROM ₹3,499", "50% OFF").
       In "textOverlayHeadline", give a bold product benefit (e.g. "Personalized Native Tongue Invitations" or "Polarized Italian Acetate").
     * If SERVICE-BASED (e.g. event planning, bespoke video production, SaaS, consulting):
       Highlight the client transformation, emotional relief, authority, or behind-the-scenes mastery.
       In "textOverlayBadge", provide an authority seal (e.g. "100% GUARANTEE", "TOP RATED", "VERIFIED BENCHMARK").
       In "textOverlayHeadline", present the bold transformation hook (e.g. "Never Miss An Elder's RSVP" or "Cut Acquisition Costs 42%").
       In "textOverlaySubtext", provide the concrete proof or urgency (e.g. "Sub-48h Delivery" or "Zero Technical Friction").

Return STRICTLY a JSON object with this exact structure:
{
  "campaignName": "string",
  "swotAnalysis": {
    "strengths": ["string"],
    "weaknesses": ["string"],
    "opportunities": ["string"],
    "threats": ["string"]
  },
  "competitiveMoat": "string",
  "targetAudienceSummary": "string",
  "psychologicalAngles": [
    { "name": "string", "coreTrigger": "string" }
  ],
  "variations": [
    {
      "variationIndex": 1,
      "strategicAngle": "PAIN_AGITATE_SOLVE",
      "headline": "string",
      "primaryText": "string",
      "description": "string",
      "callToAction": "string",
      "whatsAppGreeting": "string",
      "googleHeadlines": ["string"],
      "googleDescriptions": ["string"],
      "googleCallouts": ["string"],
      "instantFormQuestions": ["string"],
      "visualCreativeConcept": {
        "title": "string",
        "offeringModel": "PRODUCT | SERVICE | HYBRID",
        "detailedVisualPrompt": "string",
        "textOverlayBadge": "string",
        "textOverlayHeadline": "string",
        "textOverlaySubtext": "string",
        "ctaButtonLabel": "string",
        "suggestedFormat": "${platformSpec.formatType}"
      }
    }
  ]
}
`;

    let strategyResult = null;
    try {
      const llmOutput = await LlmGatewayService.execute({
        workspaceId,
        module: 'paidAds',
        tier: 'balanced',
        prompt: strategyPrompt,
        systemInstruction: 'You are an elite CMO and Ad Creative Strategist. Always respond with valid JSON.',
        jsonResponse: true,
        temperature: 0.3,
      });

      strategyResult = llmOutput.parsedJson 
        || (typeof llmOutput.text === 'string' ? JSON.parse(llmOutput.text) : null)
        || (typeof llmOutput.content === 'string' ? JSON.parse(llmOutput.content) : llmOutput.content);

      // Pre-Flight Schema Validator & Self-Repair on Generated Variations
      if (strategyResult && Array.isArray(strategyResult.variations)) {
        for (const variation of strategyResult.variations) {
          const resolvedHeadlines = variation.googleHeadlines || variation.headlines || [variation.headline, 'Schedule Consultation'];
          const resolvedDescriptions = variation.googleDescriptions || variation.descriptions || [variation.primaryText || variation.description, 'Direct founder advisory support.'];
          const check = AdPayloadSchemaValidator.validate(platform, {
            campaignName: strategyResult.campaignName || 'Campaign',
            objective,
            headline: variation.headline,
            headlines: resolvedHeadlines,
            descriptions: resolvedDescriptions,
            callToAction: variation.callToAction,
          }, { currency: businessContext?.currency || 'USD' });
          if (!check.valid) {
            if (platform.includes('GOOGLE') && variation.headline && variation.headline.length > 30) {
              variation.headline = variation.headline.substring(0, 30);
            }
            if (platform.includes('SNAP') && variation.headline && variation.headline.length > 34) {
              variation.headline = variation.headline.substring(0, 34);
            }
          }
        }
      }
    } catch (llmErr) {
      console.warn('[CreativeDirectorAgent] Primary LLM failed:', llmErr.message);
      const err = new Error(`LLM_UNAVAILABLE: Central AI LLM generation failed for ad campaign strategy. ${llmErr.message}`);
      err.code = 'LLM_UNAVAILABLE';
      err.liveLlm = false;
      throw err;
    }

    // 3. Generate Visual Assets (Images & Videos) for each variation using MultiProviderVisualGateway
    const variationsWithAssets = [];

    for (let i = 0; i < (strategyResult.variations || []).length; i++) {
      const variation = strategyResult.variations[i];
      const visualConcept = variation.visualCreativeConcept || {};

      console.log(`[CreativeDirectorAgent] Generating visual asset for Variation #${i + 1} (${platformSpec.aspectRatio}) via MultiProviderVisualGateway...`);

      // 1. Resolve authentic product images from business context (crawled assets, uploaded media)
      const realProductImage = CommercialVisualSynthesizer.resolveProductImage(businessContext, i);

      // 2. Synthesize Dynamic, Product-Centric or Outcome-Oriented Visual Prompt (Zero hardcoding)
      const dynamicVisualPrompt = (visualConcept.detailedVisualPrompt && visualConcept.detailedVisualPrompt.length > 25 && !/headline|click|buy now|guarantee|stop losing/i.test(visualConcept.detailedVisualPrompt))
        ? visualConcept.detailedVisualPrompt
        : CommercialVisualSynthesizer.synthesizeDynamicVisualPrompt({
            businessContext,
            strategicAngle: variation.strategicAngle,
            variationIndex: i,
            platform,
            customProductFocus: productFocus,
          });

      // 3. Synthesize Tasteful Strategic Agency Layout Elements (Badges, Overlays, CTA)
      const layout = CommercialVisualSynthesizer.synthesizeAgencyLayoutElements({
        businessContext,
        variation: {
          ...variation,
          textOverlayBadge: visualConcept.textOverlayBadge,
          headline: visualConcept.textOverlayHeadline || variation.headline,
          description: visualConcept.textOverlaySubtext || variation.description,
          callToAction: visualConcept.ctaButtonLabel || variation.callToAction,
        },
        variationIndex: i,
      });

      let assetResult = null;
      let mediaAssetDoc = null;
      let mediaStatus = 'READY';

      try {
        if (platformSpec.formatType === 'VIDEO') {
          const videoRes = await MediaGatewayService.generateVideoReel({
            workspaceId,
            prompt: `${dynamicVisualPrompt}, commercial advertising video`,
            durationSeconds: 15,
            aspectRatio: platformSpec.aspectRatio === '1:1' ? '1:1' : '9:16',
            preferredProvider: preferredVisualProvider || null,
            linkedModule: 'paidAds',
          });
          mediaAssetDoc = videoRes.videoAsset || videoRes.asset;
          if (mediaAssetDoc) {
            assetResult = {
              mediaUrl: mediaAssetDoc.url || mediaAssetDoc.originalUrl,
              thumbnailUrl: mediaAssetDoc.thumbnailUrl || mediaAssetDoc.url || mediaAssetDoc.originalUrl,
              provider: mediaAssetDoc.providerUsed || 'runway',
              providerName: mediaAssetDoc.providerUsed || 'Runway Dev',
              isAiGenerated: true,
              aspectRatio: platformSpec.aspectRatio,
              mediaType: 'VIDEO',
              workspaceAssetId: mediaAssetDoc._id,
              mediaStatus: 'READY',
            };
          } else {
            const fallbackVideo = await MultiProviderVisualGateway.generateVideo({
              prompt: `${dynamicVisualPrompt}, commercial advertising video`,
              aspectRatio: platformSpec.aspectRatio === '1:1' ? '1:1' : '9:16',
              durationSeconds: 15,
              headline: layout.headline || variation.headline,
              subtext: layout.description || variation.description,
              brandName: businessContext.companyName || 'Brand',
              preferredProvider: preferredVisualProvider,
              productImageUrl: realProductImage || null,
            });
            assetResult = {
              mediaUrl: fallbackVideo.videoUrl || fallbackVideo.thumbnailUrl || realProductImage || null,
              thumbnailUrl: fallbackVideo.thumbnailUrl || realProductImage || null,
              provider: fallbackVideo.provider || 'AUTONOMOUS_HTML5_REEL',
              providerName: fallbackVideo.providerName || 'Multi-Provider Visual Fallback',
              isAiGenerated: fallbackVideo.isAiGenerated === true,
              requestedProvider: preferredVisualProvider || 'AUTO_ROTATE',
              aspectRatio: platformSpec.aspectRatio,
              mediaType: 'VIDEO',
              fallbackReason: videoRes.error || 'Video provider quota fallback',
              mediaStatus: (fallbackVideo.videoUrl || fallbackVideo.thumbnailUrl || realProductImage) ? 'READY' : (videoRes.code || 'MEDIA_PROVIDER_UNAVAILABLE'),
            };
          }
        } else {
          const imgRes = await MediaGatewayService.generateImage({
            workspaceId,
            prompt: `${dynamicVisualPrompt}, award-winning commercial advertising photography, pristine lighting`,
            taskType: 'imageAdPoster',
            aspectRatio: platformSpec.aspectRatio || '1:1',
            preferredProvider: preferredVisualProvider || null,
            linkedModule: 'paidAds',
          });
          mediaAssetDoc = imgRes.asset;
          if (mediaAssetDoc) {
            assetResult = {
              mediaUrl: mediaAssetDoc.url || mediaAssetDoc.originalUrl,
              thumbnailUrl: mediaAssetDoc.thumbnailUrl || mediaAssetDoc.url || mediaAssetDoc.originalUrl,
              provider: mediaAssetDoc.providerUsed || 'gemini',
              providerName: mediaAssetDoc.providerUsed || 'Gemini Image',
              isAiGenerated: true,
              aspectRatio: platformSpec.aspectRatio,
              mediaType: 'IMAGE',
              workspaceAssetId: mediaAssetDoc._id,
              mediaStatus: 'READY',
            };
          } else {
            const fallbackImg = await MultiProviderVisualGateway.generateImage({
              prompt: dynamicVisualPrompt,
              width: platformSpec.width || 1080,
              height: platformSpec.height || 1080,
              preferredProvider: preferredVisualProvider || (realProductImage ? 'CURATED_COMMERCIAL_PHOTO' : 'DYNAMIC_VECTOR_GRAPHIC'),
              platform,
              headline: layout.headline || variation.headline,
              subtext: layout.description || variation.description,
              brandName: businessContext.companyName || 'Brand',
              productImageUrl: realProductImage || null,
              badgeText: layout.textOverlayBadge || visualConcept.textOverlayBadge || '',
              ctaLabel: layout.callToAction || variation.callToAction || 'Learn More',
              businessContext,
            });
            assetResult = {
              mediaUrl: fallbackImg.imageUrl || realProductImage || null,
              thumbnailUrl: fallbackImg.imageUrl || realProductImage || null,
              provider: fallbackImg.provider || 'Guaranteed_Failover_Vector',
              providerName: fallbackImg.providerName || 'Brand Visual Fallback',
              isAiGenerated: fallbackImg.isAiGenerated === true,
              requestedProvider: preferredVisualProvider || 'AUTO_ROTATE',
              aspectRatio: platformSpec.aspectRatio,
              mediaType: 'IMAGE',
              rotationLogs: fallbackImg.rotationLogs || [],
              fallbackReason: imgRes.error || fallbackImg.fallbackReason || 'Primary media quota exhausted',
              mediaStatus: (fallbackImg.imageUrl || realProductImage) ? 'READY' : (imgRes.code || 'MEDIA_PROVIDER_UNAVAILABLE'),
            };
          }
        }
      } catch (mediaErr) {
        console.warn('[CreativeDirectorAgent] MediaGatewayService error, trying MultiProviderVisualGateway:', mediaErr.message);
        try {
          const safeFallback = platformSpec.formatType === 'VIDEO'
            ? await MultiProviderVisualGateway.generateVideo({
                prompt: dynamicVisualPrompt,
                aspectRatio: platformSpec.aspectRatio === '1:1' ? '1:1' : '9:16',
                headline: layout.headline || variation.headline,
                subtext: layout.description || variation.description,
                brandName: businessContext.companyName || 'Brand',
                productImageUrl: realProductImage || null,
              })
            : await MultiProviderVisualGateway.generateImage({
                prompt: dynamicVisualPrompt,
                width: platformSpec.width || 1080,
                height: platformSpec.height || 1080,
                preferredProvider: preferredVisualProvider || (realProductImage ? 'CURATED_COMMERCIAL_PHOTO' : 'DYNAMIC_VECTOR_GRAPHIC'),
                platform,
                headline: layout.headline || variation.headline,
                subtext: layout.description || variation.description,
                brandName: businessContext.companyName || 'Brand',
                productImageUrl: realProductImage || null,
                badgeText: layout.textOverlayBadge || visualConcept.textOverlayBadge || '',
                ctaLabel: layout.callToAction || variation.callToAction || 'Learn More',
                businessContext,
              });
          const resolvedUrl = safeFallback.imageUrl || safeFallback.videoUrl || safeFallback.thumbnailUrl || realProductImage || null;
          assetResult = {
            mediaUrl: resolvedUrl,
            thumbnailUrl: safeFallback.thumbnailUrl || resolvedUrl,
            provider: safeFallback.provider || 'Guaranteed_Failover_Vector',
            providerName: safeFallback.providerName || 'Brand Visual Fallback',
            isAiGenerated: safeFallback.isAiGenerated === true,
            aspectRatio: platformSpec.aspectRatio,
            mediaType: platformSpec.formatType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
            fallbackReason: mediaErr.message,
            mediaStatus: resolvedUrl ? 'READY' : 'MEDIA_PROVIDER_UNAVAILABLE',
          };
        } catch (fbErr) {
          mediaStatus = mediaErr.code || 'MEDIA_PROVIDER_UNAVAILABLE';
          assetResult = {
            mediaUrl: realProductImage || null,
            thumbnailUrl: realProductImage || null,
            provider: realProductImage ? 'Authorized_Product_Asset' : 'NONE',
            providerName: realProductImage ? 'Workspace Product Asset' : 'Unavailable',
            isAiGenerated: false,
            aspectRatio: platformSpec.aspectRatio,
            mediaType: platformSpec.formatType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
            fallbackReason: mediaErr.message,
            mediaStatus: realProductImage ? 'READY' : mediaStatus,
          };
        }
      }

      variationsWithAssets.push({
        ...variation,
        visualAsset: {
          mediaType: platformSpec.formatType,
          mediaUrl: assetResult.mediaUrl,
          thumbnailUrl: assetResult.thumbnailUrl,
          provider: assetResult.provider,
          providerName: assetResult.providerName,
          isAiGenerated: assetResult.isAiGenerated === true,
          requestedProvider: assetResult.requestedProvider || preferredVisualProvider || 'AUTO_ROTATE',
          fallbackReason: assetResult.fallbackReason || null,
          aspectRatio: platformSpec.aspectRatio,
          width: assetResult.width || platformSpec.width,
          height: assetResult.height || platformSpec.height,
          rotationLogs: assetResult.rotationLogs || [],
          workspaceAssetId: assetResult.workspaceAssetId || null,
          mediaStatus: assetResult.mediaStatus || mediaStatus,
        },
      });
    }

    // 4. Create and Save Draft Ad Campaign & Creatives in MongoDB (Status: AWAITING_CLIENT_APPROVAL)
    const validCampaignName = strategyResult.campaignName || `[AI Draft] ${businessContext.companyName || 'Campaign'} - ${platform} (${objective})`;
    const validPlatform = platform.startsWith('GOOGLE') ? 'GOOGLE_ADS' : 'META';

    const campaignDoc = new AdCampaign({
      workspaceId,
      campaignName: validCampaignName,
      name: validCampaignName,
      platform: validPlatform,
      objective,
      status: 'DRAFT', // Client must approve before launch!
      reviewStatus: 'AWAITING_CLIENT_APPROVAL',
      dailyBudget: 25.0,
      totalSpend: 0,
      targetAudience: {
        summary: strategyResult.targetAudienceSummary || 'High-intent B2B decision makers & consumers',
        locations: Array.isArray(businessContext.targetCountries) && businessContext.targetCountries.length > 0
          ? businessContext.targetCountries
          : (businessContext.billingRegion === 'IN' ? ['IN'] : ['US', 'GB', 'CA', 'AU']),
        interests: [businessContext.industry || 'Technology', 'Business Growth'],
      },
      strategyBrief: {
        swotAnalysis: strategyResult.swotAnalysis,
        competitiveMoat: strategyResult.competitiveMoat,
        psychologicalAngles: strategyResult.psychologicalAngles,
        generatedAt: new Date(),
      },
      approvalDetails: {
        isApprovedByClient: false,
        requiresClientPermission: true,
        permissionNote: 'Awaiting client review of generated copy, strategy, and visual creatives before live ad spend activation.',
      },
    });

    await campaignDoc.save();

    // 5. Save all AdCreative variations linked to this campaign
    const creativeDocs = [];
    for (const varItem of variationsWithAssets) {
      const creative = new AdCreative({
        campaignId: campaignDoc._id,
        workspaceId,
        headline: varItem.headline,
        primaryText: varItem.primaryText || varItem.headline,
        bodyCopy: varItem.primaryText || varItem.headline,
        description: varItem.description,
        callToAction: varItem.callToAction || 'LEARN_MORE',
        mediaType: varItem.visualAsset.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
        mediaUrl: varItem.visualAsset.mediaUrl || '',
        thumbnailUrl: varItem.visualAsset.thumbnailUrl || '',
        aspectRatio: varItem.visualAsset.aspectRatio,
        platform,
        status: 'DRAFT',
        approvalStatus: 'PENDING_CLIENT_REVIEW',
        metadata: {
          strategicAngle: varItem.strategicAngle,
          whatsAppGreeting: varItem.whatsAppGreeting,
          googleHeadlines: varItem.googleHeadlines || [],
          googleDescriptions: varItem.googleDescriptions || [],
          instantFormQuestions: varItem.instantFormQuestions || [],
          providerUsed: varItem.visualAsset.providerName,
          actualProvider: varItem.visualAsset.provider,
          requestedProvider: varItem.visualAsset.requestedProvider,
          isAiGenerated: varItem.visualAsset.isAiGenerated,
          fallbackReason: varItem.visualAsset.fallbackReason,
          workspaceAssetId: varItem.visualAsset.workspaceAssetId || null,
          mediaStatus: varItem.visualAsset.mediaStatus || (varItem.visualAsset.mediaUrl ? 'READY' : 'MEDIA_PROVIDER_UNAVAILABLE'),
        },
      });

      await creative.save();
      creativeDocs.push(creative);
    }

    // 6. Optional Companion Organic Social Posts seeded from generated creatives & BusinessBrain
    const createdSocialPosts = [];
    if (alsoDraftSocialPosts && creativeDocs.length > 0) {
      const socialPlatforms = ['INSTAGRAM', 'LINKEDIN'];
      for (let sIdx = 0; sIdx < Math.min(2, creativeDocs.length); sIdx++) {
        const cr = creativeDocs[sIdx];
        const sPlatform = socialPlatforms[sIdx % socialPlatforms.length];
        try {
          const post = await SocialPost.create({
            workspaceId,
            platform: sPlatform,
            type: cr.mediaType === 'VIDEO' ? 'REEL' : 'STATIC_GRAPHIC',
            title: `${cr.headline} (${sPlatform})`,
            scriptHook: cr.headline,
            scriptBody: cr.primaryText || cr.description || '',
            scriptCta: cr.callToAction || 'Learn More',
            mediaUrl: cr.mediaUrl || '',
            thumbnailUrl: cr.thumbnailUrl || cr.mediaUrl || '',
            caption: `${cr.headline}\n\n${cr.primaryText || cr.description || ''}`,
            status: 'DRAFT',
            deliveryStatus: 'DRAFT',
          });
          createdSocialPosts.push(post);
        } catch (spErr) {
          console.warn('[CreativeDirectorAgent] Companion SocialPost draft notice:', spErr.message);
        }
      }
    }

    return {
      success: true,
      campaign: campaignDoc,
      creatives: creativeDocs,
      socialPosts: createdSocialPosts,
      strategy: strategyResult,
      message: createdSocialPosts.length > 0
        ? `Strategic campaign (${creativeDocs.length} ad creatives) and ${createdSocialPosts.length} organic social post drafts generated from BusinessBrain.`
        : `Strategic campaign and ${creativeDocs.length} variations generated and drafted. Awaiting client review and permission before launch.`,
    };
  }

  /**
   * Client launches or approves the campaign & its creatives
   */
  static async approveAndLaunchCampaign({ campaignId, approvedCreativeIds = [], workspaceId }) {
    const campaign = await AdCampaign.findOne({ _id: campaignId, workspaceId });
    if (!campaign) {
      throw new Error('Campaign not found');
    }

    // Update campaign status to ACTIVE
    campaign.status = 'ACTIVE';
    campaign.reviewStatus = 'APPROVED_BY_CLIENT';
    campaign.approvalDetails = {
      isApprovedByClient: true,
      approvedAt: new Date(),
      requiresClientPermission: false,
    };
    await campaign.save();

    // Activate approved creatives strictly scoped to workspace
    if (approvedCreativeIds.length > 0) {
      await AdCreative.updateMany(
        { _id: { $in: approvedCreativeIds }, campaignId, workspaceId },
        { status: 'ACTIVE', approvalStatus: 'CLIENT_APPROVED' }
      );
      // Pause or keep unapproved ones as draft
      await AdCreative.updateMany(
        { _id: { $nin: approvedCreativeIds }, campaignId, workspaceId },
        { status: 'PAUSED', approvalStatus: 'REJECTED_OR_SKIPPED' }
      );
    } else {
      // Approve all creatives by default if no subset specified
      await AdCreative.updateMany(
        { campaignId, workspaceId },
        { status: 'ACTIVE', approvalStatus: 'CLIENT_APPROVED' }
      );
    }

    // Export and publish approved creative media for external ad delivery
    try {
      const activeCreatives = await AdCreative.find({ campaignId, workspaceId, status: 'ACTIVE' });
      for (const creative of activeCreatives) {
        if (creative.mediaUrl && (creative.mediaUrl.includes('/api/assets/') || creative.mediaUrl.includes(`/uploads/${workspaceId}/`))) {
          const pubRes = await AssetDeliveryService.publishAsset(creative.mediaUrl, workspaceId);
          if (pubRes.success && pubRes.publishedUrl) {
            creative.mediaUrl = pubRes.publishedUrl;
            await creative.save();
          }
        }
      }
    } catch (pubErr) {
      console.warn('[CreativeDirectorAgent] Notice during creative asset publishing:', pubErr.message);
    }

    console.log(`[CreativeDirectorAgent] Campaign ${campaignId} successfully approved by client and transitioned to ACTIVE status.`);

    return {
      success: true,
      campaign,
      message: 'Campaign authorized by client and live autonomous ad delivery activated.',
    };
  }

  generateCreativesForWorkspace(opts) {
    return CreativeDirectorAgent.planAndDraftCampaign(opts);
  }

  static generateCreativesForWorkspace(opts) {
    return CreativeDirectorAgent.planAndDraftCampaign(opts);
  }

  analyzeCreativeStrategy(opts) {
    return CreativeDirectorAgent.planAndDraftCampaign({ ...opts, numVariations: 1 }).then(r => r.strategy?.swotAnalysis || r.strategy);
  }

  static analyzeCreativeStrategy(opts) {
    return CreativeDirectorAgent.planAndDraftCampaign({ ...opts, numVariations: 1 }).then(r => r.strategy?.swotAnalysis || r.strategy);
  }
}
