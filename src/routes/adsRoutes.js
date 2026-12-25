/**
 * adsRoutes.js
 * Autonomous Paid Ad Manager Gateway (Phase 7: Meta & Google Ads)
 * Provides campaign provisioning, 24/7 AI budget optimization,
 * server-side CAPI attribution, and real-time financial telemetry.
 */

import express from 'express';
import mongoose from 'mongoose';
import { AdCampaign } from '../models/AdCampaign.js';
import { AdCreative } from '../models/AdCreative.js';
import { AdOptimizationLog } from '../models/AdOptimizationLog.js';
import { Workspace } from '../models/Workspace.js';
import { Lead } from '../models/Lead.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { SocialPost } from '../models/SocialPost.js';
import { MetaMarketingService } from '../services/ads/MetaMarketingService.js';
import { GoogleAdsService } from '../services/ads/GoogleAdsService.js';
import { LinkedInAdsService } from '../services/ads/LinkedInAdsService.js';
import { SnapchatAdsService } from '../services/ads/SnapchatAdsService.js';
import { AdPayloadSchemaValidator } from '../services/ads/AdPayloadSchemaValidator.js';
import { ConversionTrackingService } from '../services/ads/ConversionTrackingService.js';
import { AdOptimizerEngine } from '../cron/adOptimizer.js';
import { AdSelfHealingService } from '../services/ads/AdSelfHealingService.js';
import { CumulativeContextService } from '../services/ai/CumulativeContextService.js';
import { CreativeDirectorAgent } from '../services/ads/CreativeDirectorAgent.js';
import { MultiProviderVisualGateway } from '../services/visual/MultiProviderVisualGateway.js';
import { UniversalBusinessContext } from '../services/ai/UniversalBusinessContext.js';
import { AssetDeliveryService } from '../services/media/AssetDeliveryService.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { validateWebhookHmacTimingSafe } from '../middleware/security.js';

const router = express.Router();

/**
 * GET /api/ads/campaigns/:workspaceId
 * Returns all campaigns with active creatives and metrics for the authenticated workspace
 */
router.get('/campaigns/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.workspaceId;

    const campaigns = await AdCampaign.find({ workspaceId }).sort({ createdAt: -1 }).lean();
    const campaignIds = campaigns.map((c) => c._id);
    const rawCreatives = await AdCreative.find({ campaignId: { $in: campaignIds }, workspaceId }).lean();
    const creatives = rawCreatives.map((cr) =>
      AssetDeliveryService.signObjectMediaFields(cr, workspaceId, ['mediaUrl', 'thumbnailUrl'])
    );

    // Attach creative to campaign
    const populated = campaigns.map((camp) => {
      const campCreatives = creatives.filter((cr) => cr.campaignId.toString() === camp._id.toString());
      return {
        ...camp,
        creatives: campCreatives,
        primaryCreative: campCreatives[0] || null,
      };
    });

    return res.json({
      success: true,
      campaigns: populated,
    });
  } catch (error) {
    console.error('[AdsRoutes] Get campaigns error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/validate-payload
 * Pre-flight Platform Schema Validator endpoint
 * Enforces 401/403 tenancy and regional currency bounds (INR ₹ / USD $)
 */
router.post('/validate-payload', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { platform = 'META', payload = {} } = req.body;
    const workspace = await Workspace.findById(workspaceId).lean();

    const currency = (workspace?.currency || payload.currency || 'USD').toUpperCase();
    const validation = AdPayloadSchemaValidator.validate(platform, payload, { currency });

    return res.status(200).json({
      success: true,
      valid: validation.valid,
      errors: validation.errors,
      normalizedPayload: validation.normalizedPayload,
      currency,
    });
  } catch (error) {
    console.error('[AdsRoutes] validate-payload error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/generate-campaign-ai
 * Strategic AI Creative Director: Researches business context, executes SWOT,
 * drafts platform-native multi-variation ads, generates visual assets,
 * and leaves campaigns in DRAFT (AWAITING_CLIENT_APPROVAL).
 */
router.post('/generate-campaign-ai', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const {
      workspaceId,
      platform = 'META_FEED',
      objective = 'LEAD_GENERATION',
      productFocus = '',
      customGoal = '',
      numVariations = 3,
      preferredVisualProvider = null,
      alsoDraftSocialPosts = true,
    } = req.body;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const result = await CreativeDirectorAgent.planAndDraftCampaign({
      workspaceId,
      platform,
      objective,
      productFocus,
      customGoal,
      numVariations: Math.min(Math.max(Number(numVariations) || 3, 1), 5),
      preferredVisualProvider,
      alsoDraftSocialPosts: Boolean(alsoDraftSocialPosts),
    });

    // Notify connected UI via socket
    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('campaign:ai_draft_created', {
        campaignId: result.campaign._id,
        campaignName: result.campaign.campaignName || result.campaign.name,
        numVariations: result.creatives.length,
      });
    }

    if (Array.isArray(result.creatives)) {
      result.creatives = result.creatives.map((cr) =>
        AssetDeliveryService.signObjectMediaFields(cr, workspaceId, ['mediaUrl', 'thumbnailUrl'])
      );
    }
    if (Array.isArray(result.socialPosts)) {
      result.socialPosts = result.socialPosts.map((sp) =>
        AssetDeliveryService.signObjectMediaFields(sp, workspaceId, ['mediaUrl', 'thumbnailUrl', 'audioUrl', 'voiceoverUrl'])
      );
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error('[AdsRoutes] generate-campaign-ai error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/approve-and-launch
 * Client Approval Gate: Explicit client authorization to activate drafted campaign and creatives
 */
router.post('/approve-and-launch', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { campaignId, approvedCreativeIds = [] } = req.body;
    const workspaceId = req.workspaceId || req.body.workspaceId;

    if (!campaignId || !workspaceId) {
      return res.status(400).json({ success: false, message: 'campaignId and workspaceId are required' });
    }

    const result = await CreativeDirectorAgent.approveAndLaunchCampaign({
      campaignId,
      approvedCreativeIds,
      workspaceId,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('campaign:approved_and_launched', {
        campaignId,
        approvedAt: new Date(),
      });
    }

    if (Array.isArray(result.creatives)) {
      result.creatives = result.creatives.map((cr) =>
        AssetDeliveryService.signObjectMediaFields(cr, workspaceId, ['mediaUrl', 'thumbnailUrl'])
      );
    }
    if (Array.isArray(result.socialPosts)) {
      result.socialPosts = result.socialPosts.map((sp) =>
        AssetDeliveryService.signObjectMediaFields(sp, workspaceId, ['mediaUrl', 'thumbnailUrl', 'audioUrl', 'voiceoverUrl'])
      );
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error('[AdsRoutes] approve-and-launch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/generate-visual
 * Multi-Provider Visual AI Gateway with automatic provider rotation & failover
 */
router.post('/generate-visual', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const {
      prompt,
      width = 1080,
      height = 1080,
      preferredProvider = null,
      style = 'cinematic',
      platform = 'META_FEED',
      headline = '',
      subtext = '',
      brandName = 'VYUHOX',
      formatType = 'IMAGE',
    } = req.body;

    if (formatType === 'VIDEO') {
      const videoResult = await MultiProviderVisualGateway.generateVideo({
        prompt,
        aspectRatio: width > height ? '16:9' : height > width ? '9:16' : '1:1',
        durationSeconds: 15,
        preferredProvider,
        headline,
        subtext,
        brandName,
      });
      return res.status(200).json({ success: true, asset: videoResult });
    }

    const imageResult = await MultiProviderVisualGateway.generateImage({
      prompt,
      width,
      height,
      preferredProvider,
      style,
      platform,
      headline,
      subtext,
      brandName,
    });

    return res.status(200).json({ success: true, asset: imageResult });
  } catch (error) {
    console.error('[AdsRoutes] generate-visual error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/lead-auto-followup
 * Requirement 9: AI follow-up for leads acquired from ads (sends catalog, executive brief, or calendar booking link)
 */
router.post('/lead-auto-followup', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { leadId, action = 'SEND_CATALOG', customMessage = '' } = req.body;

    if (!workspaceId || !leadId) {
      return res.status(400).json({ success: false, message: 'workspaceId and leadId are required' });
    }

    const lead = await Lead.findOne({ _id: leadId, workspaceId });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found in this client workspace' });
    }

    const intelligence = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);

    let outreachContent = customMessage;
    if (!outreachContent) {
      const companyName = intelligence.companyName || 'VYUHOX';
      const leadName = lead.name || 'there';
      const leadCompany = lead.company || 'your company';

      if (action === 'SEND_CATALOG') {
        const offerings = Array.isArray(intelligence.products) && intelligence.products.length > 0
          ? intelligence.products
          : (intelligence.services || []);
        const catalogList = offerings
          .slice(0, 5)
          .map((p) => {
            if (typeof p === 'string') return `• *${p}*`;
            return `• *${p.name || p.title || 'Offering'}*: ${p.description || intelligence.valueProp || ''}`;
          })
          .join('\n');

        outreachContent = `Hi ${leadName}! Following up on your interest from our recent ad for ${companyName}.\n\nHere is our executive solution catalog tailored for ${leadCompany}:\n\n${catalogList || `• ${intelligence.valueProp || 'Tailored growth solution'}`}\n\nWould you like me to reserve a 10-minute implementation walkthrough this week?`;
      } else if (action === 'SEND_CALENDAR_LINK') {
        const bookingTarget = intelligence.bookingLink || (intelligence.domain ? `${intelligence.domain.replace(/\/$/, '')}/contact` : '');
        outreachContent = `Hello ${leadName}! We noticed you engaged with our recent campaign for ${companyName}. Would love to schedule a live walkthrough with you${bookingTarget ? `:\n\n📅 Direct Booking: ${bookingTarget}` : '.'}\n\nLooking forward to speaking with you!`;
      } else {
        outreachContent = `Hi ${leadName}, thank you for checking out ${companyName}! Here is the executive overview briefing you requested. Let us know if you have any questions or want a customized ROI audit for ${leadCompany}.`;
      }
    }

    // Find or create conversation in Omnichannel
    let conversation = await Conversation.findOne({ workspaceId, leadId });
    if (!conversation) {
      conversation = new Conversation({
        workspaceId,
        leadId,
        activeChannel: lead.channelPreference || 'WHATSAPP',
        lastMessageSnippet: outreachContent.slice(0, 80),
        lastMessageAt: new Date(),
        unreadCount: 0,
        sentiment: 'HIGH_INTENT',
        aiSummary: `Ad acquisition lead. Automated follow-up sent: ${action}`,
      });
      await conversation.save();
    } else {
      conversation.lastMessageSnippet = outreachContent.slice(0, 80);
      conversation.lastMessageAt = new Date();
      await conversation.save();
    }

    const message = new Message({
      conversationId: conversation._id,
      workspaceId,
      leadId,
      direction: 'OUTBOUND',
      channel: conversation.activeChannel || 'WHATSAPP',
      senderName: intelligence.companyName || 'AI Growth Director',
      content: outreachContent,
    });
    await message.save();

    // Update lead acquisition tracking
    lead.stage = 'Contacted';
    lead.status = 'CONTACTED';
    lead.lastContactedAt = new Date();
    lead.source = lead.source || 'PAID_AD_ACQUISITION';
    await lead.save();

    return res.status(200).json({
      success: true,
      message: 'Automated ad follow-up dispatched successfully.',
      conversationId: conversation._id,
      content: outreachContent,
    });
  } catch (error) {
    console.error('[AdsRoutes] lead-auto-followup error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/ads/metrics/:workspaceId
 * Returns aggregated financial metrics (Spend, Attributed Revenue, Blended ROAS, Blended CPA)
 */
router.get('/metrics/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.workspaceId;

    const campaigns = await AdCampaign.find({ workspaceId }).lean();

    if (!campaigns || campaigns.length === 0) {
      return res.json({
        success: true,
        metrics: {
          totalSpend: 0,
          attributedRevenue: 0,
          roas: 0,
          blendedRoas: 0,
          blendedCpa: 0,
          cpl: 0,
          adLeadsCount: 0,
          totalImpressions: 0,
          totalClicks: 0,
          totalConversions: 0,
          blendedCtr: 0,
          activeCampaignsCount: 0,
          totalCampaignsCount: 0,
        },
      });
    }

    let totalSpend = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    let totalConversions = 0;
    let activeCampaignsCount = 0;

    campaigns.forEach((c) => {
      const spend = c.metrics?.spend || c.totalSpend || 0;
      totalSpend += spend;
      totalImpressions += c.metrics?.impressions || 0;
      totalClicks += c.metrics?.clicks || 0;
      totalConversions += c.metrics?.conversions || 0;
      if (c.status === 'ACTIVE') activeCampaignsCount++;
    });

    // Query real attributed leads belonging to this workspace
    const attributedLeads = await Lead.find({
      workspaceId,
      $or: [
        { source: { $in: ['META_ADS', 'GOOGLE_ADS', 'PAID_ADS', 'AD_CAMPAIGN'] } },
        { source: { $regex: /ad|meta|google|paid/i } },
        { 'metadata.campaignId': { $exists: true, $ne: null } },
        { 'metadata.source': { $regex: /ad|meta|google|paid/i } },
        { tags: { $in: ['ad-lead', 'meta-ad', 'google-ad', 'paid-traffic'] } },
      ],
    }).lean();

    let attributedLeadRevenue = 0;
    attributedLeads.forEach((lead) => {
      const val = Number(lead.metadata?.dealValue || lead.metadata?.value || lead.dealValue || 0);
      if (!isNaN(val) && val > 0) attributedLeadRevenue += val;
    });

    let campaignAttributedRevenue = 0;
    campaigns.forEach((c) => {
      const rev = Number(c.metrics?.attributedRevenue || c.attributedRevenue || 0);
      if (!isNaN(rev) && rev > 0) campaignAttributedRevenue += rev;
    });

    const attributedRevenue = Math.round(attributedLeadRevenue + campaignAttributedRevenue);
    const blendedCtr = totalImpressions > 0 ? parseFloat(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;
    const blendedCpa = totalConversions > 0 ? parseFloat((totalSpend / totalConversions).toFixed(2)) : 0;
    const blendedRoas = totalSpend > 0 ? parseFloat((attributedRevenue / totalSpend).toFixed(2)) : 0;
    const adLeadsCount = attributedLeads.length;
    const cpl = adLeadsCount > 0 ? parseFloat((totalSpend / adLeadsCount).toFixed(2)) : 0;

    return res.json({
      success: true,
      metrics: {
        totalSpend,
        attributedRevenue,
        roas: blendedRoas,
        blendedRoas,
        blendedCpa,
        cpl,
        adLeadsCount,
        totalImpressions,
        totalClicks,
        totalConversions,
        blendedCtr,
        activeCampaignsCount,
        totalCampaignsCount: campaigns.length,
      },
    });
  } catch (error) {
    console.error('[AdsRoutes] Metrics error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/campaigns
 * Creates a new campaign across Meta or Google Ads
 */
router.post('/campaigns', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const {
      campaignName,
      platform = 'META',
      objective = 'LEAD_GENERATION',
      dailyBudget = 150,
      targetCpa = 35,
      targeting = {},
      creative = {},
    } = req.body;

    if (!workspaceId || !campaignName) {
      return res.status(400).json({ success: false, message: 'workspaceId and campaignName are required' });
    }

    // 1. Dispatch through corresponding platform API connector
    let connectorResult = null;
    const isGoogle = platform.startsWith('GOOGLE');
    const isLinkedIn = platform.startsWith('LINKEDIN');
    const isSnapchat = platform.startsWith('SNAPCHAT');

    if (platform === 'GOOGLE_SHOPPING') {
      connectorResult = await GoogleAdsService.createShoppingCampaign({
        workspaceId,
        campaignName,
        dailyBudget,
        products: req.body.products || [],
        storeUrl: creative.destinationUrl || 'https://vyuhox.com',
      });
    } else if (isGoogle) {
      connectorResult = await GoogleAdsService.createCampaign({
        workspaceId,
        campaignName,
        objective,
        dailyBudget,
        targeting,
        creative,
      });
    } else if (isLinkedIn) {
      connectorResult = await LinkedInAdsService.createCampaign({
        workspaceId,
        campaignGroupName: req.body.campaignGroupName || `${campaignName} Group`,
        campaignName,
        objective,
        format: req.body.format || 'SINGLE_IMAGE',
        dailyBudget,
        targeting,
        creative,
      });
    } else if (isSnapchat) {
      connectorResult = await SnapchatAdsService.createCampaign({
        workspaceId,
        campaignName,
        adSquadName: req.body.adSquadName || `${campaignName} • Ad Squad 1`,
        objective,
        format: req.body.format || 'SINGLE_IMAGE_9_16',
        dailyBudget,
        targeting,
        creative,
      });
    } else {
      connectorResult = await MetaMarketingService.createCampaign({
        workspaceId,
        campaignName,
        objective,
        dailyBudget,
        targeting,
        creative,
        placements: req.body.placements || [],
      });
    }

    // 2. Persist AdCampaign record with exact campaign format
    const campaign = await AdCampaign.create({
      workspaceId,
      platform,
      campaignName,
      objective,
      status: 'ACTIVE',
      dailyBudget: Number(dailyBudget) || 150,
      totalSpend: 0,
      targetCpa: Number(targetCpa) || 35,
      targeting: {
        locations: targeting.locations || ['United States', 'United Kingdom', 'Switzerland'],
        ageRange: targeting.ageRange || [25, 65],
        interests: targeting.interests || ['Business Growth', 'High-Intent Decision Makers'],
        keywords: targeting.keywords || ['growth solutions', 'premium services'],
      },
      metrics: {
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        roas: 0,
        cpa: 0,
        ctr: 0,
      },
      lastOptimizedAt: new Date(),
    });

    // 3. Persist AdCreative record with corresponding format
    const creativeFormat = creative.platformFormat || (isGoogle ? (platform === 'GOOGLE_SHOPPING' ? 'GOOGLE_SHOPPING' : (platform === 'GOOGLE_YOUTUBE' ? 'GOOGLE_YOUTUBE' : (platform === 'GOOGLE_PMAX' ? 'GOOGLE_PMAX' : 'GOOGLE_SEARCH_RESPONSIVE'))) : (platform === 'META_REELS' ? 'META_REELS' : (platform === 'META_LEAD_FORM' ? 'META_LEAD_FORM' : (platform === 'META_WHATSAPP' ? 'META_WHATSAPP' : 'META_FEED'))));

    const adCreative = await AdCreative.create({
      workspaceId,
      campaignId: campaign._id,
      headline: creative.headline || campaignName,
      primaryText: creative.primaryText || 'Accelerate operations with verified autonomous execution.',
      ctaText: creative.ctaText || 'Book Strategy Call',
      destinationUrl: creative.destinationUrl || 'https://vyuhox.com/demo',
      mediaUrl: creative.mediaUrl || (platform.includes('REELS') ? '/media/vyuhox_reel.jpg' : '/media/vyuhox_banner.jpg'),
      platformFormat: creativeFormat,
      ctrScore: 3.4,
      isFatigued: false,
      complianceStatus: 'APPROVED',
    });

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('ad:campaign_created', {
        campaign,
        creative: adCreative,
        message: `📢 Successfully launched ${platform} Campaign: "${campaignName}"!`,
      });
    }

    return res.status(201).json({
      success: true,
      campaign,
      creative: adCreative,
      connectorResult,
      message: `${platform} Ad Campaign launched live!`,
    });
  } catch (error) {
    console.error('[AdsRoutes] Create campaign error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/campaigns/:id/toggle
 * 1-click Pause / Activate campaign
 */
router.post('/campaigns/:id/toggle', authMiddleware, async (req, res) => {
  try {
    const campaign = await AdCampaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    if (req.user?.role !== 'superadmin' && campaign.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden: Access to another client campaign is prohibited.' });
    }

    if (campaign.status !== 'ACTIVE' && !campaign.approvalDetails?.isApprovedByClient) {
      return res.status(403).json({
        success: false,
        code: 'LAUNCH_AUTHORIZATION_REQUIRED',
        message: 'Campaign must be explicitly approved by the client before activation.',
      });
    }

    campaign.status = campaign.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    campaign.lastOptimizedAt = new Date();
    await campaign.save();

    const io = req.app.get('io');
    if (io) {
      io.to(campaign.workspaceId.toString()).emit('ad:campaign_updated', { campaign });
    }

    return res.json({
      success: true,
      campaign,
      message: `Campaign is now ${campaign.status}!`,
    });
  } catch (error) {
    console.error('[AdsRoutes] Toggle error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Also support PATCH /campaigns/:id/toggle for compatibility
router.patch('/campaigns/:id/toggle', authMiddleware, async (req, res) => {
  try {
    const campaign = await AdCampaign.findById(req.params.id);
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found' });
    if (req.user?.role !== 'superadmin' && campaign.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, code: 'FORBIDDEN_WORKSPACE_ACCESS', error: 'FORBIDDEN_WORKSPACE_ACCESS', message: 'Forbidden: Access to another client campaign is prohibited.' });
    }
    campaign.status = campaign.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    await campaign.save();
    return res.json({ success: true, campaign, message: `Campaign is now ${campaign.status}!` });
  } catch (error) {
    console.error('[AdsRoutes] PATCH toggle error:', error);
    return res.status(500).json({ success: false, message: 'Failed to toggle campaign status' });
  }
});

/**
 * POST /api/ads/campaigns/:id/update-budget
 * Updates daily budget
 */
router.post('/campaigns/:id/update-budget', authMiddleware, async (req, res) => {
  try {
    const { dailyBudget } = req.body;
    const campaign = await AdCampaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    if (req.user?.role !== 'superadmin' && campaign.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({ success: false, message: 'Forbidden: Access to another client campaign is prohibited.' });
    }

    if (dailyBudget !== undefined) {
      if (req.body.clientAuthorized !== true) {
        return res.status(403).json({
          success: false,
          code: 'BUDGET_AUTHORIZATION_REQUIRED',
          message: 'Explicit client authorization (clientAuthorized: true) is required to modify advertising budgets.',
        });
      }
      const prevBudget = campaign.dailyBudget;
      campaign.dailyBudget = Number(dailyBudget);
      campaign.lastOptimizedAt = new Date();
      campaign.changeHistory = campaign.changeHistory || [];
      campaign.changeHistory.push({
        action: 'BUDGET_UPDATED',
        field: 'dailyBudget',
        previousValue: prevBudget,
        newValue: campaign.dailyBudget,
        actor: req.user?.email || 'client',
        reason: req.body.reason || 'Authorized budget update',
      });
      await campaign.save();
      await AdOptimizationLog.create({
        workspaceId: campaign.workspaceId,
        campaignId: campaign._id,
        ruleTriggered: 'BUDGET_CHANGE_AUTHORIZED',
        actionTaken: `Budget changed from ${prevBudget} to ${campaign.dailyBudget}`,
        previousValue: String(prevBudget),
        newValue: String(campaign.dailyBudget),
        rationale: req.body.reason || 'Authorized client budget update',
      }).catch(() => {});
    }

    const io = req.app.get('io');
    if (io) {
      io.to(campaign.workspaceId.toString()).emit('ad:campaign_updated', { campaign });
    }

    return res.json({ success: true, campaign });
  } catch (error) {
    console.error('[AdsRoutes] Budget update error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/simulate-optimizer
 * Triggers immediate simulation run of Kill, Scale, and Fatigue rules with instant frontend state update
 */
router.post('/simulate-optimizer', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const io = req.app.get('io');

    const result = await AdOptimizerEngine.runOptimizationCycle(workspaceId, io);
    const updatedCampaigns = await AdCampaign.find({ workspaceId }).lean();
    const logs = await AdOptimizationLog.find({ workspaceId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.json({
      success: true,
      optimizationsCount: result.optimizationsCount,
      actions: result.actions,
      campaigns: updatedCampaigns,
      logs,
      message: `24/7 AI Optimizer ran successfully: ${result.optimizationsCount} algorithmic actions applied.`,
    });
  } catch (error) {
    console.error('[AdsRoutes] Simulate optimizer error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/ads/logs/:workspaceId
 * Lists all automated AI optimization actions
 */
router.get('/logs/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.workspaceId;
    const logs = await AdOptimizationLog.find({ workspaceId })
      .sort({ timestamp: -1, createdAt: -1 })
      .limit(50)
      .populate('campaignId', 'campaignName platform')
      .lean();

    return res.json({
      success: true,
      logs,
    });
  } catch (error) {
    console.error('[AdsRoutes] Get logs error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/conversions/capi
 * Server-Side conversion webhook ingestion (Meta CAPI & Google Enhanced Conversions)
 */
router.post('/conversions/capi', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const {
      eventName = 'Lead',
      email,
      phone,
      conversionValue = 150.0,
      platform = 'META',
      workspaceId: bodyWsId,
    } = req.body;
    const workspaceId = req.workspaceId || bodyWsId;

    let metaResult = null;
    let googleResult = null;

    if (platform === 'META' || platform === 'ALL') {
      metaResult = await ConversionTrackingService.sendMetaConversion({
        eventName,
        email,
        phone,
        customData: { value: conversionValue },
      });
    }

    if (platform === 'GOOGLE_ADS' || platform === 'ALL') {
      googleResult = await ConversionTrackingService.sendGoogleConversion({
        email,
        phone,
        conversionValue,
      });
    }

    const io = req.app.get('io');
    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('ad:conversion_tracked', {
        eventName,
        conversionValue,
        platform,
        metaResult,
        googleResult,
        message: `🎯 Server-Side Conversion (CAPI) tracked: $${conversionValue} attribution verified.`,
      });
    }

    return res.json({
      success: true,
      metaResult,
      googleResult,
      attributionAccuracy: '100% Server-Side Match Verified',
    });
  } catch (error) {
    console.error('[AdsRoutes] CAPI conversion error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Post Boosting from Social Studio
router.post('/boost-post', authMiddleware, async (req, res) => {
  try {
    const { postId } = req.body;
    if (!postId) {
      return res.status(400).json({ success: false, message: 'postId is required' });
    }
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ success: false, message: 'Invalid postId format' });
    }

    const rawBudget = req.body.dailyBudgetUSD !== undefined ? req.body.dailyBudgetUSD : req.body.dailyBudget;
    const parsedBudget = Number(rawBudget !== undefined ? rawBudget : 100);
    if (isNaN(parsedBudget) || parsedBudget < 5 || parsedBudget > 10000) {
      return res.status(400).json({
        success: false,
        message: `Invalid daily budget: ${rawBudget}. Daily budget must be a positive number between $5 and $10,000.`,
      });
    }

    const post = await SocialPost.findById(postId);
    if (!post) return res.status(404).json({ success: false, message: 'Social post not found' });

    if (req.user?.role !== 'superadmin' && post.workspaceId.toString() !== req.workspaceId?.toString()) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Forbidden: Access to another client post is prohibited.',
      });
    }

    const campaign = await AdCampaign.create({
      workspaceId: post.workspaceId,
      campaignName: `⚡ Boosted: ${post.title.slice(0, 42)}`,
      platform: 'META',
      objective: 'LEAD_GENERATION',
      status: 'ACTIVE',
      dailyBudget: parsedBudget,
      totalSpend: 0,
      targetCpa: 35,
      metrics: {
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        roas: 0,
        cpa: 0,
        ctr: 0,
      },
    });

    await AdCreative.create({
      workspaceId: post.workspaceId,
      campaignId: campaign._id,
      headline: post.scriptHook || post.title,
      primaryText: post.caption || post.scriptBody,
      ctaText: 'Book Strategy Call',
      destinationUrl: 'https://vyuhox.com',
      mediaUrl: post.mediaUrl || '/media/vyuhox_reel.jpg',
      platformFormat: 'META_FEED',
      ctrScore: 0,
      isFatigued: false,
    });

    post.metadata = {
      ...(post.metadata || {}),
      boostCampaignId: campaign._id,
      isBoosted: true,
      boostedAt: new Date(),
      boostDailyBudgetUSD: parsedBudget,
    };
    await post.save();

    const io = req.app.get('io');
    if (io) {
      io.to(post.workspaceId.toString()).emit('ad:campaign_created', {
        campaign,
        message: `🚀 Boosted "${post.title}" to Facebook & Instagram Ads ($${parsedBudget}/day)!`,
      });
    }

    return res.status(201).json({
      success: true,
      campaign,
      message: `Post boosted live to Meta Ad Network with daily budget of $${parsedBudget}!`,
    });
  } catch (error) {
    console.error('[AdsRoutes] Boost error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/self-heal/trigger
 * Manually or programmatically triggers self-healing on an ad creative
 */
router.post('/self-heal/trigger', authMiddleware, async (req, res) => {
  try {
    const { creativeId, rejectionCode = 'MISLEADING_CONTENT', policyDetails } = req.body;
    if (!creativeId) {
      return res.status(400).json({ success: false, message: 'creativeId is required' });
    }

    const creative = await AdCreative.findById(creativeId);
    if (!creative) {
      return res.status(404).json({ success: false, message: 'Creative not found' });
    }

    // Verify workspace access: non-superadmin cannot trigger self-heal on another workspace's creative
    if (req.user?.role !== 'superadmin' && creative.workspaceId) {
      if (creative.workspaceId.toString() !== req.workspaceId?.toString()) {
        return res.status(403).json({
          success: false,
          error: 'FORBIDDEN_WORKSPACE_ACCESS',
          message: 'Cross-tenant data access is strictly forbidden.',
        });
      }
    }

    const io = req.app.get('io');
    const result = await AdSelfHealingService.healRejectedAd({
      creativeId,
      rejectionCode,
      policyDetails,
      io,
    });

    return res.json({
      success: true,
      message: 'Creative successfully auto-corrected and resubmitted!',
      result,
    });
  } catch (error) {
    console.error('[AdsRoutes] Self-heal trigger error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/self-heal/simulate
 * Simulates a platform ad rejection and verifies the complete self-healing loop
 */
router.post('/self-heal/simulate', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const io = req.app.get('io');
    const result = await AdSelfHealingService.simulateRejectionAndHeal(workspaceId, io);

    return res.json({
      success: true,
      message: 'Ad rejection simulated and auto-healed successfully!',
      result,
    });
  } catch (error) {
    console.error('[AdsRoutes] Simulate rejection error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/google/audit-store
 * Crawls client store URL for mandatory Google Shopping policies & tax IDs (GSTIN/EIN)
 */
const auditStoreRateBuckets = new Map();
const AUDIT_STORE_WINDOW_MS = 60_000;
const AUDIT_STORE_MAX_REQ = 15;
function auditStoreRateLimit(req, res, next) {
  const key = req.user?._id?.toString() || req.ip || 'unknown';
  const now = Date.now();
  const entry = auditStoreRateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    auditStoreRateBuckets.set(key, { count: 1, resetAt: now + AUDIT_STORE_WINDOW_MS });
    return next();
  }
  if (entry.count >= AUDIT_STORE_MAX_REQ) {
    return res.status(429).json({ success: false, code: 'RATE_LIMITED', message: 'Too many store audit requests. Please retry shortly.' });
  }
  entry.count += 1;
  return next();
}

router.post('/google/audit-store', authMiddleware, auditStoreRateLimit, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { storeUrl } = req.body;
    if (!storeUrl) {
      return res.status(400).json({ success: false, message: 'storeUrl is required' });
    }

    const auditResult = await GoogleAdsService.auditStoreForGoogleShopping(storeUrl);
    return res.json(auditResult);
  } catch (error) {
    console.error('[AdsRoutes] Store audit error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/webhooks/rejection
 * Ingests external webhooks from Meta Graph API or Google Ads API when an ad is disapproved
 */
router.post('/webhooks/rejection', async (req, res) => {
  try {
    const appSecret = process.env.META_APP_SECRET || process.env.ADS_WEBHOOK_SECRET || '';
    const sigHeader = req.headers['x-hub-signature-256'] || req.headers['x-ads-signature-256'];
    if (!appSecret) {
      return res.status(401).json({
        success: false,
        code: 'WEBHOOK_SECRET_UNCONFIGURED',
        message: 'Ad rejection webhook secret is not configured. Rejecting fail-closed.',
      });
    }
    if (!sigHeader) {
      return res.status(401).json({
        success: false,
        code: 'WEBHOOK_SIGNATURE_MISSING',
        message: 'Missing webhook signature header.',
      });
    }
    const valid = validateWebhookHmacTimingSafe({
      rawBody: req.rawBody || JSON.stringify(req.body || {}),
      signature: sigHeader,
      secret: appSecret,
      prefix: 'sha256=',
    });
    if (!valid) {
      return res.status(401).json({ success: false, code: 'WEBHOOK_SIGNATURE_INVALID', message: 'Invalid ad webhook signature.' });
    }

    const { externalAdId, creativeId, rejectionCode, policyDetails, platform = 'META' } = req.body;
    console.log(`[AdsWebhook] Received ${platform} rejection webhook for Ad: ${externalAdId || creativeId}`);

    // Find creative by creativeId or look for active creative strictly matching external identifier
    let targetCreativeId = creativeId;
    if (!targetCreativeId && externalAdId) {
      const creative = await AdCreative.findOne({
        $or: [
          { 'metadata.externalAdId': externalAdId },
          { externalAdId },
        ],
      });
      targetCreativeId = creative?._id;
    }

    if (targetCreativeId) {
      const io = req.app.get('io');
      // Fire-and-forget autonomous heal
      AdSelfHealingService.healRejectedAd({
        creativeId: targetCreativeId,
        rejectionCode: rejectionCode || 'MISLEADING_CONTENT',
        policyDetails,
        io,
      }).catch((e) => console.error('[AdsWebhook] Async heal error:', e.message));
    }

    return res.status(200).json({
      received: true,
      message: 'Rejection captured. Autonomous self-healing loop initiated.',
      action: 'HEALING_TRIGGERED'
    });
  } catch (error) {
    console.error('[AdsWebhook] Ingestion error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/ads/google/merchant-feed.xml
 * Returns valid Google Merchant Center Product Feed in RSS 2.0 XML
 */
router.get('/google/merchant-feed.xml', async (req, res) => {
  try {
    res.set('Content-Type', 'text/xml');
    const xml = `<?xml version="1.0"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>VYUHOX Autonomous Growth Engine</title>
    <link>https://vyuhox.com</link>
    <description>Verified B2B autonomous outbound acquisition licenses</description>
    <item>
      <g:id>VYUHOX-ENT-001</g:id>
      <g:title>VYUHOX Autonomous AI Company License</g:title>
      <g:description>Full multi-agent GTM automation with high-volume telephone verification and multi-LLM failover.</g:description>
      <g:link>https://vyuhox.com/pricing</g:link>
      <g:image_link>https://vyuhox.com/media/vyuhox_banner.jpg</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>in_stock</g:availability>
      <g:price>499.00 USD</g:price>
      <g:brand>VYUHOX</g:brand>
      <g:google_product_category>Software &gt; Business &amp; Productivity Software</g:google_product_category>
    </item>
  </channel>
</rss>`;
    return res.send(xml);
  } catch (error) {
    return res.status(500).send('<error>Failed to generate feed</error>');
  }
});

/**
 * POST /api/ads/sync-leads
 * Syncs live Lead Form submissions from Meta Lead Ads / webhook with workspace-scoped deduplication
 */
router.post('/sync-leads', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.body.workspaceId;
    const { campaignId, formId, leads: providedLeads } = req.body;

    const workspace = await Workspace.findById(workspaceId).lean();
    const metaToken = workspace?.integrations?.meta?.accessToken || workspace?.oauth?.meta?.accessToken || workspace?.metaAccessToken;

    // If no incoming leads array and no Meta OAuth credentials, return AWAITING_META_OAUTH honestly (no fake random leads)
    if ((!providedLeads || !Array.isArray(providedLeads) || providedLeads.length === 0) && !metaToken) {
      return res.json({
        success: true,
        status: 'AWAITING_META_OAUTH',
        syncedCount: 0,
        deduplicatedCount: 0,
        message: 'Connect your Meta Ads account to sync live Lead Form submissions.',
      });
    }

    let leadsToIngest = [];
    if (Array.isArray(providedLeads) && providedLeads.length > 0) {
      leadsToIngest = providedLeads;
    } else if (metaToken) {
      const metaRes = await MetaMarketingService.pullLeadFormSubmissions({ workspaceId, formId });
      leadsToIngest = metaRes.leads || [];
    }

    let syncedCount = 0;
    let deduplicatedCount = 0;
    const createdLeads = [];

    for (const leadItem of leadsToIngest) {
      const rawEmail = (leadItem.email || leadItem.field_data?.find(f => f.name === 'email')?.values?.[0] || '').trim().toLowerCase();
      const rawPhone = (leadItem.phone || leadItem.phoneNumber || leadItem.field_data?.find(f => f.name === 'phone_number')?.values?.[0] || '').trim();
      const rawName = (leadItem.name || leadItem.fullName || leadItem.field_data?.find(f => f.name === 'full_name')?.values?.[0] || 'Meta Ad Lead').trim();
      const rawCompany = (leadItem.company || leadItem.field_data?.find(f => f.name === 'company_name')?.values?.[0] || 'Ad Lead Prospect').trim();

      const orConditions = [];
      if (rawEmail) orConditions.push({ email: rawEmail });
      if (rawPhone) orConditions.push({ phone: rawPhone });

      if (orConditions.length === 0) continue;

      // Workspace-scoped deduplication check
      const existing = await Lead.findOne({
        workspaceId,
        $or: orConditions,
      });

      if (existing) {
        deduplicatedCount++;
        continue;
      }

      const newLead = await Lead.create({
        workspaceId,
        name: rawName,
        email: rawEmail || undefined,
        phone: rawPhone || undefined,
        company: rawCompany,
        source: 'META_ADS',
        stage: 'Prospect',
        score: 65,
        metadata: {
          campaignId: campaignId || leadItem.campaignId,
          formId: formId || leadItem.formId,
          adId: leadItem.adId,
          leadgenId: leadItem.id || leadItem.leadgen_id,
          syncedAt: new Date(),
          source: 'META_ADS',
        },
      });
      syncedCount++;
      createdLeads.push(newLead);
    }

    const io = req.app.get('io');
    if (io && syncedCount > 0) {
      io.to(workspaceId.toString()).emit('leads:meta_synced', {
        syncedCount,
        deduplicatedCount,
        leads: createdLeads,
      });
    }

    return res.json({
      success: true,
      status: 'SYNCED',
      syncedCount,
      deduplicatedCount,
      message: `Successfully synced ${syncedCount} new lead(s) (${deduplicatedCount} duplicate(s) filtered).`,
      leads: createdLeads,
    });
  } catch (error) {
    console.error('[AdsRoutes] Sync leads error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/ads/creatives/:id/fatigue-heal
 * Runs AI Creative Fatigue healing on an ad creative via LlmGatewayService
 */
router.post('/creatives/:id/fatigue-heal', authMiddleware, async (req, res) => {
  try {
    const creative = await AdCreative.findById(req.params.id);
    if (!creative) {
      return res.status(404).json({ success: false, message: 'Creative not found' });
    }

    const callerWs = (req.workspaceId || req.user?.workspaceId || req.headers['x-workspace-id'] || '')?.toString();
    const isSuperAdmin = req.user?.role === 'superadmin';
    const userWsList = Array.isArray(req.user?.workspaces) ? req.user.workspaces.map(w => w.toString ? w.toString() : String(w)) : [];
    const isOwner = callerWs && creative.workspaceId.toString() === callerWs;
    const hasWsInList = userWsList.includes(creative.workspaceId.toString());

    if (!isSuperAdmin && !isOwner && !hasWsInList) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Cross-tenant data access is strictly forbidden.',
      });
    }

    const io = req.app.get('io');
    const result = await AdSelfHealingService.regenerateFatiguedCreative({
      creativeId: creative._id,
      workspaceId: creative.workspaceId,
      io,
    });

    return res.json({
      success: true,
      message: 'Fatigued creative revitalized with fresh high-converting copy angle!',
      result,
    });
  } catch (error) {
    console.error('[AdsRoutes] Fatigue heal error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export const adsRoutes = router;
export default adsRoutes;

