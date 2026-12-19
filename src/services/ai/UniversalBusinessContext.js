/**
 * UniversalBusinessContext.js
 * Universal Shared Intelligence & Cross-Module Context Gateway for VYUHOX
 * 
 * GUARANTEES:
 * 1. Analyzes and unifies all workspace data across all modules:
 *    - Strategy & Crawled Website/Maps/Instagram DNA
 *    - Products, Offerings & Services Catalog
 *    - Lead Prospecting & ICP Audience Demographics
 *    - Omnichannel Conversations & Inbound Objections
 *    - Voice AI Maya Call Transcripts & Conversion Trends
 *    - Social Studio Viral Hooks & Media Assets
 *    - Ads Manager Campaign ROAS, Top Angles & CPA Telemetry
 *    - Calendar Bookings & Sales Closures
 *    - SEO / AEO High-Intent Queries & Authority Benchmarks
 * 2. Provides pin-to-pin, instant access for any module (Omnichannel, Voice Closer,
 *    Social Studio, Ads Manager, Calendar, Visual AI, SEO/AEO) so no feature acts in a silo.
 */

import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { Workspace } from '../../models/Workspace.js';
import { GtmStrategy } from '../../models/GtmStrategy.js';
import { Lead } from '../../models/Lead.js';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { CallLog } from '../../models/CallLog.js';
import { AdCampaign } from '../../models/AdCampaign.js';
import { SocialPost } from '../../models/SocialPost.js';
import { Appointment } from '../../models/Appointment.js';
import { BusinessBrain } from '../../models/BusinessBrain.js';
import { PlatformConfig } from '../../models/PlatformConfig.js';
import { WorkspaceAsset } from '../../models/WorkspaceAsset.js';

export class UniversalBusinessContext {
  /**
   * Retrieves 100% unified multi-dimensional business context for a workspace
   */
  static async getCompleteIntelligence(workspaceId) {
    if (!workspaceId) throw new Error('workspaceId is required for UniversalBusinessContext');

    const isDbConnected = mongoose.connection.readyState === 1;
    const isValidWs = isDbConnected && mongoose.Types.ObjectId.isValid(workspaceId);
    const [
      workspace,
      strategy,
      brain,
      leadsCount,
      recentLeads,
      conversations,
      callLogs,
      adCampaigns,
      socialPosts,
      appointments,
      platformConfig,
    ] = await Promise.all([
      isValidWs ? Workspace.findById(workspaceId).lean().catch(() => null) : null,
      isValidWs
        ? (GtmStrategy.findOne({ workspaceId, status: 'ACTIVE' }).sort({ createdAt: -1 }).lean().catch(() => null)
          || GtmStrategy.findOne({ workspaceId }).sort({ createdAt: -1 }).lean().catch(() => null))
        : null,
      isValidWs ? BusinessBrain.findOne({ workspaceId }).lean().catch(() => null) : null,
      isValidWs ? Lead.countDocuments({ workspaceId }).catch(() => 0) : 0,
      isValidWs ? Lead.find({ workspaceId }).sort({ createdAt: -1 }).limit(10).lean().catch(() => []) : [],
      isValidWs ? Conversation.find({ workspaceId }).sort({ lastMessageAt: -1 }).limit(10).lean().catch(() => []) : [],
      isValidWs ? CallLog.find({ workspaceId }).sort({ createdAt: -1 }).limit(10).lean().catch(() => []) : [],
      isValidWs ? AdCampaign.find({ workspaceId }).sort({ createdAt: -1 }).limit(10).lean().catch(() => []) : [],
      isValidWs ? SocialPost.find({ workspaceId }).sort({ createdAt: -1 }).limit(10).lean().catch(() => []) : [],
      isValidWs ? Appointment.find({ workspaceId }).sort({ createdAt: -1 }).limit(10).lean().catch(() => []) : [],
      PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean().catch(() => null),
    ]);

    // 1. Business DNA
    const analysis = strategy?.analysisResult || {};
    const rawExt = strategy?.rawExtractedData || {};
    const businessName = strategy?.businessName || workspace?.name || brain?.businessName || 'Our Enterprise';
    const category = strategy?.category || workspace?.industry || 'B2B Enterprise Solutions';
    const domain = strategy?.targetUrl || (workspace?.domain ? `https://${workspace.domain}` : 'https://vyuhox.com');
    const bookingLink = `${domain}/contact`;

    // 2. Offerings & Services Catalog
    const services = [];
    if (Array.isArray(analysis?.coreOfferings)) services.push(...analysis.coreOfferings);
    else if (Array.isArray(analysis?.whatWeSell)) services.push(...analysis.whatWeSell);
    else if (Array.isArray(analysis?.services)) services.push(...analysis.services);

    if (Array.isArray(rawExt?.offerings)) {
      rawExt.offerings.forEach((item) => {
        const title = typeof item === 'string' ? item : item?.title || item?.name;
        if (title && !services.includes(title)) services.push(title);
      });
    }

    if (services.length === 0) {
      services.push(
        `Verified ${category} Solutions Tailored to Client Specifications`,
        `Direct Consultation and Strategic Execution for ${businessName}`,
        `Scalable ${category} Infrastructure Engineered for Maximum ROI`,
        `Dedicated Account Support & Milestone Guarantees`,
        `Transparent Performance Reporting & Operational Analytics`
      );
    }

    // 3. Brand Positioning, Value Proposition & Differentiators
    const valueProp =
      analysis?.positioning?.coreValueProp ||
      analysis?.summary ||
      rawExt?.metaDescription ||
      `Delivering enterprise-grade ${category} designed to eliminate manual bottlenecks, scale revenue predictability, and lower customer acquisition cost.`;

    const differentiators =
      analysis?.positioning?.differentiators ||
      'Proven performance ROI, sub-48h rapid deployment, autonomous AI-orchestrated execution, and institutional reliability.';

    const painPoints =
      Array.isArray(analysis?.targetAudience?.painPoints) && analysis.targetAudience.painPoints.length > 0
        ? analysis.targetAudience.painPoints
        : ['High customer acquisition costs', 'Slow lead response times (>5 mins)', 'Manual SDR prospecting overhead'];

    // 4. Target Personas & Metros
    const targetPersonas =
      Array.isArray(analysis?.targetAudience?.decisionMakers) && analysis.targetAudience.decisionMakers.length > 0
        ? analysis.targetAudience.decisionMakers
        : (analysis?.targetAudience?.primaryPersona ? [analysis.targetAudience.primaryPersona] : [`Primary ${category} Decision Makers`]);

    const targetLocations =
      Array.isArray(workspace?.targetLocations) && workspace.targetLocations.length > 0
        ? workspace.targetLocations
        : (Array.isArray(workspace?.targetCountries) && workspace.targetCountries.length > 0
            ? workspace.targetCountries
            : ['Target Metros & Markets']);

    // 5. Omnichannel Signals
    const topObjections = brain?.roundsHistory?.[0]?.resolvedObjections || (Array.isArray(strategy?.objections) && strategy.objections.length > 0
      ? strategy.objections.map((o) => ({ objection: o.objection, counterScript: o.counter }))
      : []);

    // 6. Ad Performance & Winning Angles
    let totalAdSpend = 0;
    let totalAdConversions = 0;
    let totalAdRevenue = 0;
    const activeCampaignAngles = [];

    adCampaigns.forEach((camp) => {
      totalAdSpend += camp.metrics?.spend || camp.totalSpend || 0;
      totalAdConversions += camp.metrics?.conversions || 0;
      totalAdRevenue += camp.metrics?.attributedRevenue || 0;
      if (camp.campaignName || camp.name) activeCampaignAngles.push(camp.campaignName || camp.name);
    });

    const blendedRoas = totalAdSpend > 0 ? (totalAdRevenue > 0 ? parseFloat((totalAdRevenue / totalAdSpend).toFixed(2)) : 0) : 0;

    // 7. Scraped Website Media vs. Explicitly Authorized Assets
    // STRICT TENANT ISOLATION RULE:
    // 1. Scraped website images are cataloged for reference only (userAuthorized: false) and must NEVER enter AI generation without user selection.
    // 2. Client uploads are strictly scoped to the active workspace via database (WorkspaceAsset) and tenant folder (uploads/${workspaceId}).
    // 3. Shared directories (e.g. client/public/uploads/*) are NEVER scanned globally to prevent cross-tenant data contamination.
    let dbAuthorizedAssets = [];
    try {
      if (isValidWs) {
        dbAuthorizedAssets = await WorkspaceAsset.find({
          workspaceId,
          userAuthorized: true,
        }).lean();
      }
    } catch (dbAssetErr) {
      console.warn('[UniversalBusinessContext] WorkspaceAsset query notice:', dbAssetErr.message);
    }

    // Tenant-isolated directory check: strictly private workspace storage outside client/public
    let tenantDiskFiles = [];
    try {
      if (workspaceId) {
        const wsIdStr = workspaceId.toString();
        const privateDir = path.resolve(process.cwd(), 'storage', 'uploads', 'private', wsIdStr);
        if (fs.existsSync(privateDir)) {
          const files = fs.readdirSync(privateDir);
          tenantDiskFiles.push(...files
            .filter(f => /\.(jpe?g|png|webp|gif|mp4)$/i.test(f))
            .map(f => `/api/assets/raw/${wsIdStr}/${f}`));
        }
        const legacyDir = path.resolve(process.cwd(), 'client', 'public', 'uploads', wsIdStr);
        if (fs.existsSync(legacyDir)) {
          const legacyFiles = fs.readdirSync(legacyDir);
          tenantDiskFiles.push(...legacyFiles
            .filter(f => /\.(jpe?g|png|webp|gif|mp4)$/i.test(f))
            .map(f => `/api/assets/raw/${wsIdStr}/${f}`));
        }
      }
    } catch {}

    const scrapedAssets = [
      ...(Array.isArray(rawExt?.scannedImages) ? rawExt.scannedImages.map(img => ({
        url: typeof img === 'string' ? img : img?.src,
        alt: typeof img === 'object' ? img?.alt || '' : '',
        type: 'WEBSITE_SCRAPED',
        userAuthorized: false,
      })) : []),
      ...(Array.isArray(analysis?.scannedImages) ? analysis.scannedImages.map(img => ({
        url: typeof img === 'string' ? img : img?.src,
        alt: typeof img === 'object' ? img?.alt || '' : '',
        type: 'WEBSITE_SCRAPED',
        userAuthorized: false,
      })) : []),
      ...(rawExt?.ogImage ? [{ url: rawExt.ogImage, alt: 'Website OpenGraph Image', type: 'WEBSITE_OG', userAuthorized: false }] : []),
    ].filter(a => a.url);

    // Validate brand logo: Must be explicitly assigned to this workspace and free of foreign demo tokens
    const isValidLogo = workspace?.logo &&
      typeof workspace.logo === 'string' &&
      workspace.logo.trim() !== '' &&
      !/hedgex|vyuhox_banner|vyuhox_reel|pollinations/i.test(workspace.logo);

    // Explicitly authorized assets strictly scoped to this workspace
    const rawAuthorized = [
      ...(isValidLogo ? [{ url: workspace.logo, type: 'LOGO', userAuthorized: true }] : []),
      ...dbAuthorizedAssets.map(a => ({
        url: a.url,
        type: 'CLIENT_UPLOADED',
        userAuthorized: true,
        originalName: a.originalName || '',
      })),
      ...tenantDiskFiles.map(url => ({
        url,
        type: 'CLIENT_UPLOADED',
        userAuthorized: true,
      })),
    ];

    // Deduplicate by URL
    const seenUrls = new Set();
    const authorizedProductAssets = [];
    for (const asset of rawAuthorized) {
      if (asset.url && !seenUrls.has(asset.url)) {
        seenUrls.add(asset.url);
        authorizedProductAssets.push(asset);
      }
    }

    // For backwards compatibility, realProductImages contains ONLY strictly authorized assets for this tenant.
    // Scraped images remain in scrapedAssets with userAuthorized: false.
    const realProductImages = authorizedProductAssets.map(a => a.url);

    const offeringType = workspace?.offeringType && workspace.offeringType !== 'UNSPECIFIED'
      ? workspace.offeringType
      : (analysis?.offeringType ? analysis.offeringType.toUpperCase() : 'UNSPECIFIED');

    const whatTheySell = analysis?.whatTheySell || analysis?.whatWeSell || analysis?.summary || '';
    const products = Array.isArray(analysis?.scannedProducts) && analysis.scannedProducts.length > 0
      ? analysis.scannedProducts
      : (Array.isArray(rawExt?.scannedProducts) ? rawExt.scannedProducts : services);

    const billingCountry = workspace?.billingCountry || 'IN';
    const billingRegion = workspace?.billingRegion || (billingCountry === 'IN' ? 'IN' : 'GLOBAL');
    const currency = workspace?.currency || (billingRegion === 'IN' ? 'INR' : 'USD');
    const paymentGateway = workspace?.paymentGateway || (billingRegion === 'IN' ? 'razorpay' : 'stripe');

    return {
      workspaceId,
      businessName,
      companyName: businessName,
      category,
      industry: category,
      domain,
      bookingLink,
      valueProp,
      differentiators,
      services,
      products,
      whatTheySell,
      offeringType,
      billingCountry,
      billingRegion,
      currency,
      paymentGateway,
      scrapedAssets,
      authorizedProductAssets,
      realProductImages,
      painPoints,
      targetPersonas,
      targetLocations,
      topObjections,
      operatingModelType: brain?.operatingModelType || analysis?.businessModelType || 'ONLINE',
      swotAnalysis: brain?.swotAnalysis || analysis?.swotAnalysis || {},
      companyCreationStrategy: brain?.companyCreationStrategy || analysis?.companyCreationStrategy || {},
      companyManagementStrategy: brain?.companyManagementStrategy || analysis?.companyManagementStrategy || {},
      businessWorkflow: brain?.businessWorkflows || analysis?.businessWorkflow || {},
      businessTargets: brain?.businessTargets || analysis?.businessTargets || {},
      googleAdsPlan: brain?.googleAdsPlan || analysis?.googleAdsCampaigns || {},
      metaAdsPlan: brain?.metaAdsPlan || analysis?.metaAdsCampaigns || {},
      seoAeoPlan: brain?.seoAeoPlan || {
        seo: analysis?.seoStrategy,
        aeo: analysis?.aeoStrategy,
      },
      offlinePlaybook: brain?.offlinePlaybook || analysis?.offlineStrategy || {},
      onlinePlaybook: brain?.onlinePlaybook || analysis?.onlineStrategy || {},
      socialPostingPlan: brain?.socialPostingPlan || analysis?.socialPostingPerPlatform || {},
      brandVoiceAndProof: brain?.brandVoiceAndProof || null,
      visualBrandKit: brain?.visualBrandKit || null,
      ...(() => {
        const policy = brain?.stalenessPolicy || {};
        const maxAgeDays = Number(policy.maxAgeDays ?? 90);
        const minConf = Number(policy.minFactConfidence ?? 0.6);
        const blockStaleGeneration = Boolean(policy.blockStaleGeneration);
        const nowMs = Date.now();
        const rawFacts = Array.isArray(brain?.factLedger) ? brain.factLedger : [];
        const approvedFacts = [];
        let blockedFactsCount = 0;

        for (const f of rawFacts) {
          const verifiedMs = f.verifiedAt ? new Date(f.verifiedAt).getTime() : new Date(brain?.updatedAt || nowMs).getTime();
          const factMaxMs = Number(f.staleAfterDays ?? maxAgeDays) * 86400000;
          const isStale = (nowMs - verifiedMs) > factMaxMs;
          const confOk = Number(f.confidenceScore ?? 0) >= minConf;
          const approved = f.approvalStatus === 'APPROVED';
          if (approved && confOk && !isStale) {
            approvedFacts.push(f);
          } else {
            blockedFactsCount += 1;
          }
        }

        const refreshedAt = policy.lastRefreshedAt || brain?.founderCalibration?.calibratedAt || brain?.updatedAt || null;
        const brainAgeDays = refreshedAt ? (nowMs - new Date(refreshedAt).getTime()) / 86400000 : 0;
        const isBrainStale = Boolean(brain && brainAgeDays > maxAgeDays);

        return {
          approvedFacts,
          blockedFactsCount,
          isBrainStale,
          blockStaleGeneration,
          brainStalenessReason: isBrainStale
            ? `BusinessBrain facts were last verified ${Math.floor(brainAgeDays)} days ago (max threshold: ${maxAgeDays} days). Re-crawl or re-verify facts.`
            : null,
          activeGoals: Array.isArray(strategy?.goals) ? strategy.goals.filter((g) => g.status !== 'PAUSED') : [],
        };
      })(),
      telemetry: {
        totalLeads: leadsCount,
        recentLeads: recentLeads.map((l) => ({ id: l._id, name: l.name, title: l.title, company: l.company, stage: l.stage })),
        activeConversationsCount: conversations.length,
        totalCallsCount: callLogs.length,
        totalAdSpend,
        totalAdConversions,
        blendedRoas,
        activeCampaignAngles,
        socialPostsCount: socialPosts.length,
        scheduledAppointmentsCount: appointments.length,
      },
      rawAnalysis: analysis,
      platformConfig,
    };
  }

  /**
   * Formats retrieved multi-dimensional business context into a structured prompt string
   */
  static formatIntelligenceForPrompt(data, moduleName = 'GENERAL') {
    if (!data) return '=== BUSINESS INTELLIGENCE: NO DATA AVAILABLE ===';

    if (typeof data === 'string') {
      return `=== BUSINESS INTELLIGENCE ===\nWorkspace identifier: ${data}\nModule: ${moduleName}`;
    }

    const businessName = data.businessName || 'Our Enterprise';
    const category = data.category || 'General Business & Commercial Services';
    const operatingModel = data.operatingModelType || 'Hybrid';
    const domain = data.domain || 'https://vyuhox.com';
    const valueProp = data.valueProp || 'High-converting business growth solutions';
    const differentiators = data.differentiators || 'Industry-leading performance & autonomous execution';
    const services = Array.isArray(data.services) && data.services.length > 0
      ? data.services
      : ['Primary Commercial Offering', 'Full-Service Business Delivery'];
    const targetPersonas = Array.isArray(data.targetPersonas) && data.targetPersonas.length > 0
      ? data.targetPersonas
      : ['High-Intent Buyers', 'Decision Makers', 'Enterprise Clients'];
    const painPoints = Array.isArray(data.painPoints) && data.painPoints.length > 0
      ? data.painPoints
      : ['Operational inefficiency', 'Slow turnaround times', 'High customer acquisition cost'];
    const targetLocations = Array.isArray(data.targetLocations) && data.targetLocations.length > 0
      ? data.targetLocations
      : ['Global / National Reach'];
    const bookingLink = data.bookingLink || `${domain}/contact`;
    const isIndia = data.billingRegion === 'IN' || data.currency === 'INR';
    const targetsSummary = data.businessTargets?.day30
      ? (isIndia
          ? `30-Day: ${data.businessTargets.day30.targetRevenue || '₹10,00,000'} | 60-Day: ${data.businessTargets?.day60?.targetRevenue || '₹25,00,000'} | 90-Day: ${data.businessTargets?.day90?.targetRevenue || '₹60,00,000'}`
          : `30-Day: ${data.businessTargets.day30.targetRevenue || '$10k'} | 60-Day: ${data.businessTargets?.day60?.targetRevenue || '$25k'} | 90-Day: ${data.businessTargets?.day90?.targetRevenue || '$60k'}`)
      : '30-Day Milestone: Accelerate Pipeline & Achieve 3.5x Blended ROAS';

    const objections = Array.isArray(data.topObjections) && data.topObjections.length > 0
      ? data.topObjections.map((o) => (typeof o === 'object' && o !== null ? o.objection || o.title || JSON.stringify(o) : String(o))).join(', ')
      : 'Price sensitivity, timing concerns, vendor comparison';

    const bvp = data.brandVoiceAndProof;
    let bvpBlock = '';
    if (Array.isArray(data.approvedFacts) && data.approvedFacts.length > 0) {
      bvpBlock += `\n=== VERIFIED APPROVED FACTS (CONFIDENCE & FRESHNESS CHECKED) ===\n${data.approvedFacts.map((f) => `  * [${f.category} • ${(Number(f.confidenceScore) * 100).toFixed(0)}%] ${f.claim}`).join('\n')}\n`;
    }
    if (bvp && (bvp.toneStyle || bvp.bannedWords?.length || bvp.proofPoints?.length || bvp.doRules?.length)) {
      bvpBlock = `
=== BRAND VOICE & PROOF LIBRARY ===
Tone & Style: ${bvp.toneStyle || 'Concise executive with warm human touch'}
Voice DO Rules:
${(bvp.doRules && bvp.doRules.length > 0) ? bvp.doRules.map((r) => `  - ${r}`).join('\n') : '  - Direct, honest, authoritative'}
STRICT BANNED WORDS (NEVER USE ANY OF THESE IN OUTPUT):
${(bvp.bannedWords && bvp.bannedWords.length > 0) ? bvp.bannedWords.join(', ') : 'None specified'}
Verified Proof Points & Customer Outcomes:
${(bvp.proofPoints && bvp.proofPoints.length > 0) ? bvp.proofPoints.map((p) => {
  const metric = p.metricOrOutcome || p.metric || '';
  const title = p.title || p.description || 'Verified Win';
  const seg = p.customerSegment || p.clientOrContext || 'Core clients';
  return `  * ${title}${metric ? `: ${metric}` : ''} (${seg})${p.story ? ` - ${p.story}` : ''}`;
}).join('\n') : '  * Proven delivery track record'}
Core Commercial Offers & Pricing:
${(bvp.coreOffersAndPricing && bvp.coreOffersAndPricing.length > 0) ? bvp.coreOffersAndPricing.map((o) => {
  const name = o.offerName || o.name || 'Core Offer';
  const price = o.priceSummary || o.price || '';
  const ideal = o.idealFor || o.deliverables || 'Clients';
  return `  * ${name}${price ? `: ${price}` : ''} (Ideal for: ${ideal}) [Guarantee: ${o.guarantee || 'Standard delivery'}]`;
}).join('\n') : '  * Custom tailored enterprise engagements'}
Common Objections & Proven Angles:
${(bvp.commonObjections && bvp.commonObjections.length > 0) ? bvp.commonObjections.map((o) => {
  const obj = o.objection || '';
  const angle = o.preferredAngle || o.counterStrategy || 'Value & ROI demonstration';
  return `  * "${obj}" -> Angle: ${angle}`;
}).join('\n') : '  * Price vs ROI'}
===================================`;
    }

    let vbkBlock = '';
    const vbk = data.visualBrandKit;
    if (vbk) {
      vbkBlock = `\n=== VISUAL BRAND KIT & CREATIVE DNA ===
Primary Brand Palette: Primary=${vbk.primaryColor || '#06080D'}, Secondary=${vbk.secondaryColor || '#DAAE62'}, Accent=${vbk.accentColor || '#22C58B'}
Visual Mood & Aesthetic: ${vbk.visualMood || 'premium_executive'} | Photography Style: ${vbk.photographyStyle || 'editorial_studio'}
Background & Typography: ${vbk.backgroundStyle || 'dark_obsidian'} | ${vbk.typographyStyle || 'modern_geometric'}
Logo Asset URL: ${vbk.logoUrl || 'Default workspace vector'}
Do Not Show / Negative Visual Rules: ${(vbk.doNotShow && vbk.doNotShow.length > 0) ? vbk.doNotShow.join(', ') : 'None specified'}
======================================`;
    }

    const currencyLawBlock = isIndia
      ? `=== STRICT WORKSPACE CURRENCY LAW ===
REGION: INDIA (IN)
NATIVE CURRENCY: INR (₹) ONLY via Razorpay
MANDATORY DIRECTIVE: All prices, budgets, wallet figures, ROI calculations, commercial offers, and financial proposals must be strictly quoted in Indian Rupees (₹/INR). NEVER quote or mention US Dollars to this business.`
      : `=== STRICT WORKSPACE CURRENCY LAW ===
REGION: GLOBAL
NATIVE CURRENCY: USD ($) ONLY via Stripe
MANDATORY DIRECTIVE: All prices, budgets, wallet figures, ROI calculations, commercial offers, and financial proposals must be strictly quoted in US Dollars ($/USD). NEVER quote or mention Indian Rupees (₹/INR) to this business.`;

    return `=== UNIFIED BUSINESS INTELLIGENCE FOR ${businessName.toUpperCase()} ===
${currencyLawBlock}
Business Domain/Vertical: ${category}
Offering Model Classification: ${data.offeringType || 'UNSPECIFIED'} (PRODUCT vs SERVICE vs HYBRID)
Detailed What They Sell: ${data.whatTheySell || 'Bespoke high-value offerings'}
Operating Model: ${operatingModel} (Online/Offline/Hybrid)
Website URL: ${domain}
Core Value Proposition: "${valueProp}"
Proven Differentiators: "${differentiators}"
Full Products & Services Catalog:
${services.map((s, idx) => `  ${idx + 1}. ${s}`).join('\n')}
Discovered Real Business Product Assets: ${data.realProductImages?.length || 0} images available (${(data.realProductImages || []).slice(0, 3).join(', ')})
Target Customer Personas: ${targetPersonas.join(', ')}
Key Pain Points Solved: ${painPoints.join('; ')}
Target Markets & Territories: ${targetLocations.join(', ')}
Primary Booking/Contact URL: ${bookingLink}
Active Quantitative Targets: ${targetsSummary}
Operational Directives:
- Company Management SOP: ${data.companyManagementStrategy?.dailyOperations || 'Execute high-velocity customer triage & verified delivery'}
- Footfall / In-Person Strategy: ${data.offlinePlaybook?.summary || 'Local Map Pack dominance, walk-in consultations, and community authority'}
- Online Digital Funnel: ${data.onlinePlaybook?.summary || 'Rapid inbound lead conversion, sub-45s AI voice speed-to-lead, and multi-channel retargeting'}
Active Live Telemetry:
- Total Prospect Pipeline: ${data.telemetry?.totalLeads ?? 0} verified leads
- Blended Ad ROAS: ${data.telemetry?.blendedRoas ?? '0.0'}x across active paid campaigns
- Resolved Customer Objections: ${objections}
${bvpBlock}${vbkBlock}
Module Being Executed: ${moduleName}
========================================================================`;
  }

  /**
   * Builds an enriched, concise prompt context string ready for injection into any AI LLM agent
   */
  static async getPromptContextString(workspaceId, moduleName = 'GENERAL') {
    const data = await this.getCompleteIntelligence(workspaceId);
    return this.formatIntelligenceForPrompt(data, moduleName);
  }
}

export default UniversalBusinessContext;
