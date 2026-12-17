/**
 * seoToolsRoutes.js
 * Endpoints powering:
 * 1. Free Public Link-Magnet Tools (Spam Checker, ICP Calculator, DNS Lookup)
 * 2. Autonomous Digital PR & Journalist Pitching Hub
 * 3. AEO Schema & Perplexity/ChatGPT Citation Engine
 */

import express from 'express';
import dns from 'dns/promises';
import mongoose from 'mongoose';
import { authMiddleware, verifyWorkspaceAccess, requireSuperAdmin } from '../middleware/auth.js';
import { DigitalPrAgent } from '../services/seo/DigitalPrAgent.js';
import { AeoSchemaService } from '../services/seo/AeoSchemaService.js';
import { LiveSeoCrawlerService } from '../services/seo/LiveSeoCrawlerService.js';
import { AeoIntelligenceService } from '../services/seo/AeoIntelligenceService.js';
import { JournalistPitch } from '../models/JournalistPitch.js';
import { LlmGatewayService } from '../services/ai/LlmGatewayService.js';
import { Workspace } from '../models/Workspace.js';
import { SeoAuditReport } from '../models/SeoAuditReport.js';
import { VerifiedReview } from '../models/VerifiedReview.js';
import { SocialPost } from '../models/SocialPost.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { AdCreative } from '../models/AdCreative.js';
import { MediaGatewayService } from '../services/media/MediaGatewayService.js';

const router = express.Router();

// Common spam trigger words for cold email analysis
const SPAM_TRIGGERS = [
  '100% free', '100% satisfied', 'act now', 'apply now', 'as seen on', 'bad credit',
  'bargain', 'be your own boss', 'best price', 'big bucks', 'billion dollars', 'bonus',
  'buy direct', 'call now', 'cancel at any time', 'cash bonus', 'cash prize', 'certified',
  'cheap', 'claims', 'clearance', 'click here', 'click now', 'compare rates', 'congratulations',
  'cost', 'credit card offers', 'cures', 'dear friend', 'direct email', 'discount',
  'double your income', 'earn extra cash', 'earn money', 'eliminate debt', 'exclusive deal',
  'expect to earn', 'extra income', 'fast cash', 'financial freedom', 'free consultation',
  'free gift', 'free info', 'free membership', 'free preview', 'free sample', 'free trial',
  'full refund', 'get out of debt', 'get paid', 'giveaway', 'guaranteed', 'hidden assets',
  'hidden charges', 'income from home', 'increase sales', 'increase traffic', 'instant',
  'investment', 'join millions', 'limited time', 'lowest price', 'make money', 'million dollars',
  'miracle', 'money back', 'mortgage rates', 'multi-level marketing', 'no catch', 'no cost',
  'no credit check', 'no experience', 'no fees', 'no gimmick', 'no hidden costs', 'no obligation',
  'no purchase necessary', 'no risk', 'no strings attached', 'not spam', 'obligation', 'once in a lifetime',
  'one time', 'online marketing', 'open immediately', 'opportunity', 'order now', 'passwords',
  'pennies a day', 'potential earnings', 'prize', 'promise you', 'pure profit', 'refund',
  'remove', 'reverses aging', 'risk free', 'save big', 'save money', 'score', 'search engine listings',
  'see for yourself', 'send $', 'special promotion', 'supplies are limited', 'take action now',
  'terms and conditions', 'the best rates', 'unlimited', 'unsecured credit', 'urgent', 'valuable',
  'viagra', 'vicodin', 'warranty', 'weight loss', 'while supplies last', 'win', 'winner', 'winning',
  'work from home', 'you have been selected', 'your income',
];

/**
 * 1. POST /api/seo-tools/spam-checker
 * Free Link Magnet: Cold Email Deliverability & Spam Score Analyzer
 */
router.post('/spam-checker', async (req, res) => {
  try {
    const { emailText, subject = '' } = req.body;
    if (!emailText || typeof emailText !== 'string') {
      return res.status(400).json({ success: false, message: 'emailText string is required' });
    }

    const fullContent = `${subject} ${emailText}`.toLowerCase();
    const foundTriggers = [];

    SPAM_TRIGGERS.forEach((phrase) => {
      if (fullContent.includes(phrase)) {
        foundTriggers.push(phrase);
      }
    });

    // Score deduction: starts at 100, drops by 8 points per trigger
    const deduction = foundTriggers.length * 8;
    const score = Math.max(10, 100 - deduction);

    let deliverabilityRating = 'EXCELLENT';
    if (score < 50) deliverabilityRating = 'HIGH_SPAM_RISK';
    else if (score < 75) deliverabilityRating = 'MODERATE_RISK';
    else if (score < 90) deliverabilityRating = 'GOOD';

    // Quick suggestions
    const suggestions = [];
    if (foundTriggers.length > 0) {
      suggestions.push(`Replace trigger words like "${foundTriggers.slice(0, 3).join('", "')}" with consultative business language.`);
    }
    if (subject.length > 60) {
      suggestions.push('Shorten subject line to under 50 characters to improve mobile inbox preview.');
    }
    if (!emailText.includes('?') && !emailText.toLowerCase().includes('time')) {
      suggestions.push('Add a soft, low-friction call-to-action (e.g. "Open to exploring this next Tuesday?").');
    }

    return res.json({
      success: true,
      deliverabilityScore: score,
      rating: deliverabilityRating,
      triggersFoundCount: foundTriggers.length,
      triggersFound: foundTriggers,
      wordCount: emailText.split(/\s+/).filter(Boolean).length,
      suggestions,
      poweredByCta: 'Automate high-deliverability cold email sequences with VYUHOX Caleb SDR',
    });
  } catch (error) {
    console.error('[SeoTools] Spam checker error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 2. POST /api/seo-tools/icp-calculator
 * Free Link Magnet: ICP Buyer Persona & Budget Calculator
 */
router.post('/icp-calculator', async (req, res) => {
  try {
    const { industry, productDescription = '' } = req.body;
    if (!industry) {
      return res.status(400).json({ success: false, message: 'industry keyword is required' });
    }

    const prompt = `
You are the VYUHOX Autonomous ICP Strategy Architect.
INDUSTRY: "${industry}"
PRODUCT: "${productDescription || industry}"

TASK:
Deduce exactly 3 high-probability Ideal Customer Profile (ICP) buyer personas who have budget and urgency to buy in this space.

OUTPUT STRICT JSON:
{
  "industry": "${industry}",
  "personas": [
    {
      "personaTitle": "e.g. VP of Engineering at Series B Fintechs",
      "painPoint": "Specific operational bottleneck",
      "urgencyLevel": "HIGH",
      "estimatedAcv": "$15,000 - $35,000 / yr",
      "decisionMakerJobTitles": ["CTO", "Head of Platform", "VP Engineering"],
      "recommendedOutreachChannel": "Email + Voice AI Speed-to-Lead"
    }
  ]
}
`;

    let resultJson = null;
    try {
      const llmRes = await LlmGatewayService.execute({
        workspaceId: req.user?.workspaceId || null,
        module: 'seoAeo',
        tier: 'balanced',
        prompt,
        systemInstruction: 'You are an elite B2B enterprise sales strategist. Output strictly valid JSON.',
        jsonResponse: true,
        temperature: 0.2,
      });
      if (llmRes?.text) {
        resultJson = JSON.parse(llmRes.text.replace(/```json|```/g, '').trim());
      }
    } catch (e) {
      console.warn('[SeoTools] ICP calculator error:', e.message);
    }

    if (!resultJson || !resultJson.personas) {
      return res.status(503).json({
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        message: 'Central AI LLM calculation is currently unavailable. Please try again.',
      });
    }

    return res.json({
      success: true,
      ...resultJson,
      poweredByCta: 'Prospect and close these exact ICP personas autonomously with VYUHOX',
    });
  } catch (error) {
    console.error('[SeoTools] ICP calculator error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 3. POST /api/seo-tools/dns-lookup
 * Free Link Magnet: Domain MX, SPF, DKIM & DMARC Deliverability Tester
 */
router.post('/dns-lookup', async (req, res) => {
  try {
    let { domain } = req.body;
    if (!domain) {
      return res.status(400).json({ success: false, message: 'domain is required' });
    }

    // Clean domain
    domain = domain.replace(/https?:\/\//i, '').replace(/\/.*$/, '').trim();

    let mxRecords = [];
    let txtRecords = [];
    let hasSpf = false;
    let hasDmarc = false;

    try {
      mxRecords = await dns.resolveMx(domain);
    } catch (e) {
      console.warn(`[DnsTester] MX resolution error for ${domain}:`, e.message);
    }

    try {
      txtRecords = await dns.resolveTxt(domain);
      const flatTxt = txtRecords.flat().join(' ');
      hasSpf = flatTxt.toLowerCase().includes('v=spf1');
    } catch (e) {
      console.warn(`[DnsTester] TXT resolution error for ${domain}:`, e.message);
    }

    try {
      const dmarcTxt = await dns.resolveTxt(`_dmarc.${domain}`);
      const flatDmarc = dmarcTxt.flat().join(' ');
      hasDmarc = flatDmarc.toLowerCase().includes('v=dmarc1');
    } catch (e) {
      hasDmarc = false;
    }

    const hasMx = mxRecords.length > 0;
    let healthScore = 20;
    if (hasMx) healthScore += 30;
    if (hasSpf) healthScore += 25;
    if (hasDmarc) healthScore += 25;

    let status = 'HEALTHY';
    if (healthScore < 50) status = 'POOR_DELIVERABILITY';
    else if (healthScore < 80) status = 'NEEDS_OPTIMIZATION';

    return res.json({
      success: true,
      domain,
      healthScore,
      status,
      hasMx,
      mxCount: mxRecords.length,
      primaryMx: mxRecords[0]?.exchange || 'None detected',
      hasSpf,
      hasDmarc,
      recommendations: [
        !hasMx && 'Configure mail exchange (MX) records before sending cold outbound.',
        !hasSpf && 'Add a valid SPF record (v=spf1 include:...) to prevent email spoofing.',
        !hasDmarc && 'Publish a DMARC policy (_dmarc.domain) to comply with Google & Yahoo 2026 bulk sender guidelines.',
      ].filter(Boolean),
      poweredByCta: 'Protect your domain and scale cold outreach with VYUHOX Deliverability Guard',
    });
  } catch (error) {
    console.error('[SeoTools] DNS lookup error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 4. GET /api/seo-tools/aeo-pack/:workspaceId
 * Returns the complete AEO Optimization Pack for a client workspace
 */
router.get('/aeo-pack/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const aeoPack = await AeoSchemaService.generateClientAeoPack(workspaceId);
    return res.json({ success: true, aeoPack });
  } catch (error) {
    console.error('[SeoTools] AEO pack error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 5. GET /api/seo-tools/master-schema
 * Returns VYUHOX's Master JSON-LD Schema
 */
router.get('/master-schema', (req, res) => {
  const schema = AeoSchemaService.getMasterVyuhoxSchema();
  return res.json({ success: true, schema });
});

/**
 * 6. Digital PR Endpoints
 */
router.get('/digital-pr/pitches', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const ws = workspaceId ? await Workspace.findById(workspaceId).lean() : null;
    await DigitalPrAgent.syncOpportunities(ws);
    const pitches = await JournalistPitch.find({ workspaceId }).sort({ createdAt: -1 });
    return res.json({ success: true, pitches });
  } catch (error) {
    console.error('[SeoTools] Digital PR fetch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/digital-pr/generate-pitch', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { pitchId, founderInfo } = req.body;
    const workspaceId = req.workspaceId;
    if (!pitchId) return res.status(400).json({ success: false, message: 'pitchId required' });
    const ws = workspaceId ? await Workspace.findById(workspaceId).lean() : null;
    const pitch = await DigitalPrAgent.generatePitchQuote(pitchId, founderInfo, ws);
    return res.json({ success: true, pitch });
  } catch (error) {
    console.error('[SeoTools] Generate pitch error:', error);
    const status = error.message?.includes('not found') ? 404 : 500;
    return res.status(status).json({ success: false, message: error.message });
  }
});

router.post('/digital-pr/submit', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { pitchId } = req.body;
    if (!pitchId) return res.status(400).json({ success: false, message: 'pitchId required' });
    const pitch = await DigitalPrAgent.submitPitch(pitchId, req.workspaceId);
    return res.json({ success: true, pitch });
  } catch (error) {
    console.error('[SeoTools] Submit pitch error:', error);
    const status = error.message?.includes('not found') ? 404 : 500;
    return res.status(status).json({ success: false, message: error.message });
  }
});

router.post('/digital-pr/mark-accepted', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { pitchId, backlinkUrl } = req.body;
    if (!pitchId) return res.status(400).json({ success: false, message: 'pitchId required' });
    const pitch = await DigitalPrAgent.markAccepted(pitchId, backlinkUrl, req.workspaceId);
    return res.json({ success: true, pitch });
  } catch (error) {
    console.error('[SeoTools] Mark accepted error:', error);
    const status = error.message?.includes('not found') ? 404 : 500;
    return res.status(status).json({ success: false, message: error.message });
  }
});

/**
 * 7. POST /api/seo-tools/auto-pilot/toggle
 * Toggle 24/7 Autonomous AI Auto-Pilot for SEO/AEO
 */
router.post('/auto-pilot/toggle', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { enabled } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId is required' });
    const ws = await Workspace.findById(workspaceId);
    if (!ws) return res.status(404).json({ success: false, message: 'Workspace not found' });
    ws.aeoAutoPilot = enabled !== undefined ? enabled : !ws.aeoAutoPilot;
    await ws.save();
    return res.json({
      success: true,
      autoPilot: ws.aeoAutoPilot,
      message: ws.aeoAutoPilot
        ? '24/7 Autonomous AI Auto-Pilot Activated! VYUHOX engine & AI LLM continuously optimize your citations, schema & digital PR 24/7.'
        : 'Autonomous AI Auto-Pilot paused. Switched to on-demand mode.',
    });
  } catch (error) {
    console.error('[SeoTools] Toggle auto-pilot error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 8. POST /api/seo-tools/one-click-launch
 * 1-Click Launch AI SEO & AEO Engine
 */
router.post('/one-click-launch', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) return res.status(400).json({ success: false, message: 'workspaceId is required' });
    const ws = await Workspace.findById(workspaceId);
    if (!ws) return res.status(404).json({ success: false, message: 'Workspace not found' });

    const aeoPack = await AeoSchemaService.generateClientAeoPack(workspaceId);
    await DigitalPrAgent.syncOpportunities(ws);

    return res.json({
      success: true,
      launchedAt: new Date().toISOString(),
      aeoPack,
      message: '🚀 AI SEO & AEO Engine successfully launched! Dynamic JSON-LD schema injected, sitemap indexed with AI search crawlers, and high-DR journalist pitches drafted.',
    });
  } catch (error) {
    console.error('[SeoTools] One click launch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ---------------------------------------------------------------------------
// WP-06: Autonomous SEO & AEO Studio Endpoints
// ---------------------------------------------------------------------------

/**
 * 9. POST /api/seo/audit or /api/seo-tools/audit
 * Runs live SSRF-safe crawl + live LLM AEO synthesis, persists SeoAuditReport,
 * and returns full technical + AEO pack + llmTelemetry.
 */
router.post('/audit', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    let { url } = req.body;

    if (!url || typeof url !== 'string' || !url.trim()) {
      const ws = await Workspace.findById(workspaceId).lean();
      url = ws?.businessUrl || ws?.domain || ws?.website || null;
      if (!url) {
        return res.status(400).json({
          success: false,
          code: 'URL_REQUIRED',
          message: 'Website URL is required for SEO & AEO audit.',
        });
      }
    }

    url = url.trim();

    // 1. Live SSRF-Hardened Technical Crawl
    let crawlResult = null;
    try {
      crawlResult = await LiveSeoCrawlerService.crawlWebsite(url);
    } catch (crawlErr) {
      if (crawlErr.code === 'INVALID_OR_BLOCKED_URL') {
        return res.status(400).json({
          success: false,
          code: 'INVALID_OR_BLOCKED_URL',
          error: 'INVALID_OR_BLOCKED_URL',
          message: crawlErr.message || 'Target URL is invalid or targets a restricted network address.',
          details: crawlErr.message,
        });
      }
      return res.status(422).json({
        success: false,
        code: 'CRAWL_FAILED',
        message: crawlErr.message || 'Failed to crawl website.',
      });
    }

    // 2. Synthesize AEO Pack with LLM Gateway
    let aeoResult = null;
    try {
      aeoResult = await AeoIntelligenceService.synthesizeAeoPack({
        workspaceId,
        crawlResult,
      });
    } catch (aeoErr) {
      console.warn('[SeoRoutes] AEO synthesis error:', aeoErr.message);
      aeoResult = {
        success: false,
        liveLlm: false,
        code: 'LLM_UNAVAILABLE',
        error: aeoErr.message,
      };
    }

    // 3. Persist SeoAuditReport (compute real WP-07 VerifiedReview authority signals)
    const isDbConnected = mongoose.connection.readyState === 1;
    let savedReport = null;
    let localAuthoritySignals = {
      reviewCount: 0,
      averageRating: null,
      source: 'AWAITING_WP07_REVIEWS',
    };

    if (isDbConnected) {
      const reviewStats = await VerifiedReview.aggregate([
        { $match: { workspaceId: new mongoose.Types.ObjectId(String(workspaceId)), verified: true } },
        { $group: { _id: '$workspaceId', reviewCount: { $sum: 1 }, averageRating: { $avg: '$rating' } } },
      ]);
      if (reviewStats?.[0]?.reviewCount > 0) {
        localAuthoritySignals = {
          reviewCount: reviewStats[0].reviewCount,
          averageRating: parseFloat(reviewStats[0].averageRating.toFixed(2)),
          source: 'WP07_VERIFIED_REVIEWS',
        };
      }
    }

    const reportData = {
      workspaceId,
      url: crawlResult.url,
      crawledAt: crawlResult.crawledAt || new Date(),
      technicalScore: crawlResult.technicalScore,
      technicalMetrics: crawlResult.technicalMetrics,
      technicalIssues: crawlResult.technicalIssues,
      aeoAnalysis: aeoResult?.success ? aeoResult.aeoAnalysis : null,
      jsonLdSchemas: aeoResult?.success ? aeoResult.jsonLdSchemas : [],
      llmsTxt: aeoResult?.success ? aeoResult.llmsTxt : { content: '', characterCount: 0 },
      contentClusters: aeoResult?.success ? aeoResult.contentClusters : [],
      localAuthoritySignals,
      llmTelemetry: aeoResult?.llmTelemetry || {
        provider: 'none',
        model: 'none',
        latencyMs: 0,
        liveLlm: false,
      },
    };

    if (isDbConnected) {
      savedReport = await SeoAuditReport.create(reportData);
    } else {
      savedReport = { _id: new mongoose.Types.ObjectId(), ...reportData };
    }

    const liveLlm = Boolean(aeoResult?.success && aeoResult?.liveLlm);

    return res.status(201).json({
      success: true,
      liveLlm,
      code: liveLlm ? 'AUDIT_COMPLETE' : 'LLM_UNAVAILABLE',
      audit: savedReport,
      report: savedReport,
      crawlResult,
      aeoPack: aeoResult?.success ? aeoResult : null,
      llmTelemetry: savedReport.llmTelemetry,
      message: liveLlm
        ? 'Complete live technical SEO & AEO audit generated successfully.'
        : 'Technical crawl succeeded, but AI AEO synthesis was unavailable due to upstream LLM outage.',
    });
  } catch (error) {
    console.error('[SeoRoutes] /audit error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 10. GET /api/seo/audits/:workspaceId
 * Lists workspace-scoped historical SEO & AEO audit reports.
 */
router.get('/audits/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const limit = Math.min(50, parseInt(req.query.limit, 10) || 20);
    const audits = await SeoAuditReport.find({ workspaceId })
      .sort({ crawledAt: -1 })
      .limit(limit)
      .lean();

    return res.json({
      success: true,
      audits,
      total: audits.length,
    });
  } catch (error) {
    console.error('[SeoRoutes] GET /audits error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 11. POST /api/seo/audits/:auditId/generate-cluster-campaign
 * Takes a selected topical content cluster from an audit and creates real DRAFT Social Studio posts
 * and an AdCampaign DRAFT in MongoDB (strictly enforcing multi-tenant isolation).
 */
router.post('/audits/:auditId/generate-cluster-campaign', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const auditId = req.params.auditId;
    const { clusterIndex = 0 } = req.body;

    if (!mongoose.Types.ObjectId.isValid(auditId)) {
      return res.status(400).json({ success: false, message: 'Invalid audit ID format' });
    }

    // Strict multi-tenant isolation check
    const audit = await SeoAuditReport.findOne({ _id: auditId, workspaceId });
    if (!audit) {
      // Check if audit belongs to another workspace -> 403 Forbidden
      const otherAudit = await SeoAuditReport.findById(auditId).select('workspaceId').lean();
      if (otherAudit) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_WORKSPACE_ACCESS',
          message: 'Access to cross-tenant audit report is forbidden.',
        });
      }
      return res.status(404).json({ success: false, message: 'Audit report not found' });
    }

    const clusters = audit.contentClusters || [];
    const idx = typeof clusterIndex === 'number' ? clusterIndex : parseInt(clusterIndex, 10);
    if (isNaN(idx) || idx < 0 || idx >= clusters.length || !clusters[idx]) {
      return res.status(400).json({
        success: false,
        code: 'CLUSTER_NOT_FOUND',
        error: 'CLUSTER_NOT_FOUND',
        message: 'No content cluster available at the specified index',
      });
    }
    const cluster = clusters[idx];

    const createdPosts = [];

    // 1. Create Social Posts in DRAFT status
    const socialDrafts = [
      {
        workspaceId,
        title: cluster.recommendedSocialPost?.title || `${cluster.pillarTopic} - Pillar Breakdown`,
        type: cluster.recommendedSocialPost?.type || 'CAROUSEL',
        platform: cluster.recommendedSocialPost?.platform || 'LINKEDIN',
        scriptHook: cluster.recommendedSocialPost?.scriptHook || `Why ${cluster.pillarTopic} is redefining how buyers choose solutions.`,
        caption: cluster.recommendedSocialPost?.caption || `Deep dive into ${cluster.pillarTopic}. Covering: ${(cluster.clusterArticles || []).join(', ')}.`,
        hashtags: cluster.recommendedSocialPost?.hashtags || ['#SEO', '#AI', '#B2B'],
        status: 'DRAFT',
        reviewStatus: 'AWAITING_CLIENT_APPROVAL',
        contentCluster: cluster.pillarTopic,
      },
    ];

    if (cluster.clusterArticles && cluster.clusterArticles.length > 0) {
      for (const articleTitle of cluster.clusterArticles.slice(0, 2)) {
        socialDrafts.push({
          workspaceId,
          title: articleTitle,
          type: 'TEXT_THREAD',
          platform: 'TWITTER',
          scriptHook: `Key takeaway on: ${articleTitle}`,
          caption: `${articleTitle} - Essential insights for modern decision makers.`,
          hashtags: ['#Growth', '#Strategy'],
          status: 'DRAFT',
          reviewStatus: 'AWAITING_CLIENT_APPROVAL',
          contentCluster: cluster.pillarTopic,
        });
      }
    }

    for (const draft of socialDrafts) {
      const post = await SocialPost.create(draft);
      createdPosts.push(post);
    }

    // 2. Optionally create Paid Ad Campaign & Ad Creative in DRAFT status
    let createdAdCampaign = null;
    let createdAdCreative = null;
    if (cluster.recommendedAdAngle) {
      createdAdCampaign = await AdCampaign.create({
        workspaceId,
        campaignName: `${cluster.pillarTopic} - AEO Inbound Push`,
        name: `${cluster.pillarTopic} - AEO Inbound Push`,
        platform: 'META',
        objective: 'LEAD_GENERATION',
        status: 'DRAFT',
        reviewStatus: 'AWAITING_CLIENT_APPROVAL',
        dailyBudget: 50,
        strategyBrief: {
          theme: cluster.pillarTopic,
          headline: cluster.recommendedAdAngle.headline || `Mastering ${cluster.pillarTopic}`,
          primaryText: cluster.recommendedAdAngle.primaryText || `Explore comprehensive insights on ${cluster.pillarTopic}.`,
          cta: cluster.recommendedAdAngle.callToAction || 'LEARN_MORE',
          sourceAuditId: audit._id.toString(),
        },
        approvalDetails: {
          isApprovedByClient: false,
          requiresClientPermission: true,
          permissionNote: 'AEO Content Cluster ad campaign created in DRAFT. Awaiting founder authorization.',
        },
      });

      createdAdCreative = await AdCreative.create({
        workspaceId,
        campaignId: createdAdCampaign._id,
        headline: cluster.recommendedAdAngle.headline || `Mastering ${cluster.pillarTopic}`,
        primaryText: cluster.recommendedAdAngle.primaryText || `Explore comprehensive insights on ${cluster.pillarTopic}.`,
        bodyCopy: cluster.recommendedAdAngle.primaryText || `Explore comprehensive insights on ${cluster.pillarTopic}.`,
        callToAction: cluster.recommendedAdAngle.callToAction || 'LEARN_MORE',
        status: 'DRAFT',
        approvalDetails: {
          isApprovedByClient: false,
          requiresClientPermission: true,
          permissionNote: 'AEO Content Cluster ad creative created in DRAFT. Awaiting founder authorization.',
        },
      });
    }

    return res.status(201).json({
      success: true,
      cluster: cluster.pillarTopic,
      socialPostId: createdPosts[0]?._id,
      createdPosts,
      adCampaignId: createdAdCampaign?._id,
      createdAdCampaign,
      adCreativeId: createdAdCreative?._id,
      createdAdCreative,
      message: `Successfully drafted ${createdPosts.length} social post(s)${createdAdCampaign ? ' and 1 ad campaign' : ''} in MongoDB.`,
    });
  } catch (error) {
    console.error('[SeoRoutes] Generate cluster campaign error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * 12. POST /api/seo/audits/:auditId/generate-media
 * Generates durable 16:9 og:image / topic cluster infographic via MediaGatewayService,
 * links to WorkspaceAsset, attaches to SeoAuditReport, and returns ready-to-embed ImageObject JSON-LD.
 */
router.post('/audits/:auditId/generate-media', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const auditId = req.params.auditId;
    const { topic = '', prompt = '' } = req.body;

    if (!mongoose.Types.ObjectId.isValid(auditId)) {
      return res.status(400).json({ success: false, message: 'Invalid audit ID format' });
    }

    // Strict multi-tenant isolation
    const audit = await SeoAuditReport.findOne({ _id: auditId, workspaceId });
    if (!audit) {
      const foreignAudit = await SeoAuditReport.findById(auditId).select('workspaceId').lean();
      if (foreignAudit) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_WORKSPACE_ACCESS',
          message: 'Access to cross-tenant audit report is forbidden.',
        });
      }
      return res.status(404).json({ success: false, message: 'Audit report not found' });
    }

    const mediaPrompt = prompt || `High-authority editorial infographic and social share image for: "${topic || audit.url}". Technical excellence, structured schema graphics, professional executive aesthetic.`;

    const mediaResult = await MediaGatewayService.generateImage({
      workspaceId,
      prompt: mediaPrompt,
      taskType: 'ogShareCard',
      aspectRatio: '16:9',
      quality: 'balanced',
      linkedModule: 'seoAeo',
      linkedEntityId: audit._id,
    });

    if (!mediaResult.success) {
      return res.status(503).json({
        success: false,
        code: mediaResult.code || 'MEDIA_PROVIDER_UNAVAILABLE',
        error: mediaResult.error || 'Failed to generate SEO media asset.',
      });
    }

    // Embed ImageObject Schema
    const imageObjectSchema = {
      '@context': 'https://schema.org',
      '@type': 'ImageObject',
      contentUrl: mediaResult.url || mediaResult.asset?.url || mediaResult.asset?.originalUrl,
      thumbnailUrl: mediaResult.url || mediaResult.asset?.url || mediaResult.asset?.originalUrl,
      caption: topic || `Editorial infographic for ${audit.url}`,
      representativeOfPage: true,
      encodingFormat: mediaResult.asset?.mimeType || 'image/png',
      width: '1200',
      height: '630',
    };

    // Update OpenGraph image
    if (audit.technicalMetrics) {
      if (!audit.technicalMetrics.openGraph) audit.technicalMetrics.openGraph = {};
      audit.technicalMetrics.openGraph.ogImage = mediaResult.url || mediaResult.asset?.url || mediaResult.asset?.originalUrl;
    }

    // Attach to audit report
    audit.jsonLdSchemas = audit.jsonLdSchemas || [];
    audit.jsonLdSchemas.push({
      schemaType: 'ImageObject',
      title: 'SEO OpenGraph & Rich Result Image',
      schemaJson: imageObjectSchema,
    });
    await audit.save();

    return res.status(200).json({
      success: true,
      asset: mediaResult.asset,
      url: mediaResult.url || mediaResult.asset?.url || mediaResult.asset?.originalUrl,
      jsonLdImageObject: imageObjectSchema,
      imageObjectSchema,
      message: 'Successfully generated and persisted SEO media asset.',
    });
  } catch (error) {
    console.error('[SeoRoutes] Generate media error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export const seoToolsRoutes = router;
export default seoToolsRoutes;
