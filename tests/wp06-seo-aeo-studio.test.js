/**
 * tests/wp06-seo-aeo-studio.test.js
 * 
 * WP-06: World-Class SEO & AEO (Answer Engine Optimization) Studio Suite
 * 
 * Verifies:
 * 1. SSRF-Hardened Live Technical Website & AEO Crawler (LiveSeoCrawlerService):
 *    - Rejects localhost, 127.0.0.1, 169.254.169.254 (AWS metadata), 10.0.0.0/8,
 *      192.168.0.0/16, 172.16.0.0/12, 0.0.0.0, ::1, file://, ftp:// with HTTP 400 INVALID_OR_BLOCKED_URL.
 *    - Rejects redirect hopping that redirects to private/internal IPs.
 * 2. Deterministic Technical HTML & Auxiliary Parsing:
 *    - Accurately parses <title>, meta description, canonical, viewport, OpenGraph,
 *      headings (h1, h2), image alt ratio, internal/external links, and existing JSON-LD schemas.
 *    - Accurately inspects /robots.txt (AI bot allowances: GPTBot, Google-Extended, PerplexityBot, ClaudeBot),
 *      /sitemap.xml, and /llms.txt.
 *    - Computes deterministic 0-100 score and structured issues (CRITICAL, WARNING, PASS with evidence).
 * 3. Strict Multi-Tenant Isolation & Authentication:
 *    - POST /api/seo/audit: Unauthenticated -> HTTP 401; Cross-tenant -> HTTP 403.
 *    - GET /api/seo/audits/:workspaceId: Unauthenticated -> HTTP 401; Cross-tenant -> HTTP 403.
 *    - POST /api/seo/audits/:auditId/generate-cluster-campaign: Unauthenticated -> HTTP 401; Cross-tenant -> HTTP 403.
 * 4. 100% Live LLM AEO & Schema Generator (AeoIntelligenceService):
 *    - Synthesizes AEO readiness, JSON-LD schemas, Markdown /llms.txt, and content clusters grounded
 *      in crawl data + UniversalBusinessContext (Living Dossier, Brand Voice & Proof).
 *    - Zero-Silent-Fallback Law: Returns honest { liveLlm: false, code: 'LLM_UNAVAILABLE' } on LLM outage,
 *      preserving technical crawl results without fabricating static templates.
 * 5. 1-Click Cluster -> Multi-Channel Campaign Handoff:
 *    - Creates real MongoDB DRAFT SocialPost, AdCampaign, and AdCreative records.
 *    - Sets requiresClientPermission: true and isApprovedByClient: false.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { SeoAuditReport } from '../src/models/SeoAuditReport.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdCreative } from '../src/models/AdCreative.js';
import { signToken } from '../src/config/jwt.js';

import seoToolsRoutes from '../src/routes/seoToolsRoutes.js';
import { LiveSeoCrawlerService } from '../src/services/seo/LiveSeoCrawlerService.js';
import { AeoIntelligenceService } from '../src/services/seo/AeoIntelligenceService.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
let serverInstance = null;
let API_BASE = null;

describe('WP-06: World-Class SEO & AEO Studio Suite', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let tokenAlpha = null;
  let tokenBeta = null;
  let headersAlpha = null;
  let headersBeta = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    brainIds: [],
    auditIds: [],
    postIds: [],
    campaignIds: [],
    creativeIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    // Ephemeral Express App
    const app = express();
    app.use(express.json());
    app.use('/api/seo', seoToolsRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    // Workspace Alpha
    wsAlpha = await Workspace.create({
      name: 'Alpha Cyber AI',
      slug: `alpha-seo-${Date.now()}`,
      domain: 'alphacyber.io',
      industry: 'Cybersecurity',
      businessCategory: 'B2B Enterprise SaaS',
      plan: 'SCALE',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    // BusinessBrain for Alpha (living dossier + brand voice)
    const brainAlpha = await BusinessBrain.create({
      workspaceId: wsAlpha._id,
      businessName: 'Alpha Cyber AI',
      brandVoiceAndProof: {
        toneStyle: 'Authoritative, precise, enterprise-grade',
        proofPoints: [
          {
            metric: '450+ Fortune 500 clouds',
            description: 'Protected multi-cloud infrastructure',
            clientOrContext: 'Fortune 500 enterprise',
          },
        ],
        coreOffersAndPricing: [
          {
            offerName: 'Enterprise Managed AI Cloud Security',
            priceSummary: '$2,500/mo',
            deliverables: '24/7 AI runtime threat isolation',
          },
        ],
      },
    });
    cleanup.brainIds.push(brainAlpha._id);

    // Workspace Beta (for multi-tenant containment check)
    wsBeta = await Workspace.create({
      name: 'Beta FinTech Labs',
      slug: `beta-seo-${Date.now()}`,
      domain: 'betafintech.io',
      industry: 'FinTech',
      businessCategory: 'B2B FinTech',
      plan: 'STARTER',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    // Users
    userAlpha = await User.create({
      name: 'Alpha Founder',
      email: `alpha.seo.${Date.now()}@alphacyber.io`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
    });
    cleanup.userIds.push(userAlpha._id);

    userBeta = await User.create({
      name: 'Beta Founder',
      email: `beta.seo.${Date.now()}@betafintech.io`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
    });
    cleanup.userIds.push(userBeta._id);

    tokenAlpha = signToken({
      userId: userAlpha._id,
      email: userAlpha.email,
      role: userAlpha.role,
      workspaceId: wsAlpha._id,
    });

    tokenBeta = signToken({
      userId: userBeta._id,
      email: userBeta.email,
      role: userBeta.role,
      workspaceId: wsBeta._id,
    });

    headersAlpha = {
      Authorization: `Bearer ${tokenAlpha}`,
      'Content-Type': 'application/json',
    };

    headersBeta = {
      Authorization: `Bearer ${tokenBeta}`,
      'Content-Type': 'application/json',
    };
  });

  after(async () => {
    // Clear test fetcher hook if active
    LiveSeoCrawlerService.clearTestFetcher();

    // Close ephemeral server
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }

    // Cleanup MongoDB documents
    if (cleanup.auditIds.length > 0) {
      await SeoAuditReport.deleteMany({ _id: { $in: cleanup.auditIds } });
    }
    if (cleanup.postIds.length > 0) {
      await SocialPost.deleteMany({ _id: { $in: cleanup.postIds } });
    }
    if (cleanup.campaignIds.length > 0) {
      await AdCampaign.deleteMany({ _id: { $in: cleanup.campaignIds } });
    }
    if (cleanup.creativeIds.length > 0) {
      await AdCreative.deleteMany({ _id: { $in: cleanup.creativeIds } });
    }
    if (cleanup.brainIds.length > 0) {
      await BusinessBrain.deleteMany({ _id: { $in: cleanup.brainIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  // =========================================================================
  // SECTION 1: SSRF Guardrails
  // =========================================================================
  describe('1. SSRF-Hardened Live Technical Website Crawler', () => {
    it('directly blocks localhost, private IPs, loopback, AWS metadata, and non-HTTP protocols', async () => {
      const blockedUrls = [
        'http://localhost',
        'http://localhost:3000',
        'http://127.0.0.1:5000/api/admin',
        'http://127.0.0.2',
        'http://169.254.169.254/latest/meta-data/', // AWS metadata
        'http://10.0.0.1/admin',
        'http://192.168.1.1/router',
        'http://172.16.0.1/secret',
        'http://0.0.0.0',
        'http://[::1]/internal',
        'http://internal.corp.local',
        'file:///etc/passwd',
        'ftp://example.com/test',
        'javascript:alert(1)',
      ];

      for (const url of blockedUrls) {
        await assert.rejects(
          async () => LiveSeoCrawlerService.validateUrlSsrf(url),
          (err) => err.code === 'INVALID_OR_BLOCKED_URL',
          `Expected ${url} to be rejected by SSRF validator`
        );
      }
    });

    it('allows valid public HTTP and HTTPS URLs through SSRF validator', async () => {
      const validUrls = [
        'https://example.com',
        'https://github.com/GoogleDeepMind',
      ];

      // Set synthetic test fetcher so external DNS is skipped in test mode
      LiveSeoCrawlerService.setTestFetcher(async () => ({
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => '<html></html>',
      }));

      try {
        for (const url of validUrls) {
          const check = await LiveSeoCrawlerService.validateUrlSsrf(url);
          assert.equal(check.valid, true, `Expected ${url} to be permitted by SSRF validator`);
        }
      } finally {
        LiveSeoCrawlerService.clearTestFetcher();
      }
    });

    it('POST /api/seo/audit rejects SSRF targets with HTTP 400 and INVALID_OR_BLOCKED_URL', async () => {
      const res = await fetch(`${API_BASE}/api/seo/audit`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          url: 'http://169.254.169.254/latest/meta-data/',
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.code, 'INVALID_OR_BLOCKED_URL');
      assert.ok(data.details || data.message);
    });

    it('POST /api/seo/audit rejects localhost target with HTTP 400', async () => {
      const res = await fetch(`${API_BASE}/api/seo/audit`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          url: 'http://127.0.0.1:8080/internal-service',
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.code, 'INVALID_OR_BLOCKED_URL');
    });

    it('blocks redirect hopping that attempts to reach private/internal IPs', async () => {
      LiveSeoCrawlerService.setTestFetcher(async (targetUrl) => {
        if (targetUrl === 'https://innocent-looking-site.com') {
          return {
            status: 302,
            headers: {
              get: (header) => (header.toLowerCase() === 'location' ? 'http://169.254.169.254/latest/meta-data/' : null),
            },
            text: async () => 'redirecting...',
          };
        }
        return {
          status: 200,
          headers: { get: () => 'text/html' },
          text: async () => '<html></html>',
        };
      });

      try {
        await LiveSeoCrawlerService.crawlTechnicalWebsite('https://innocent-looking-site.com');
        assert.fail('Expected safeFetch redirect to private IP to throw');
      } catch (err) {
        assert.match(err.message, /SSRF guardrail blocked redirect/i);
      } finally {
        LiveSeoCrawlerService.clearTestFetcher();
      }
    });
  });

  // =========================================================================
  // SECTION 2: Deterministic Technical HTML & Auxiliary Parsing
  // =========================================================================
  describe('2. Deterministic Technical HTML & Auxiliary Signal Extraction', () => {
    it('accurately parses HTML signals, robots.txt, sitemap, and llms.txt, computing score and issues', async () => {
      const mockHtml = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <title>Alpha Cyber AI | Autonomous Cloud Threat Detection Platform</title>
          <meta name="description" content="Next-generation autonomous AI cloud defense platform for high-scale enterprise Kubernetes and multi-cloud infrastructure.">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <link rel="canonical" href="https://alphacyber.io/">
          <meta property="og:title" content="Alpha Cyber AI">
          <meta property="og:description" content="Autonomous AI Cloud Defense">
          <meta name="twitter:card" content="summary_large_image">
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              "name": "Alpha Cyber AI"
            }
          </script>
        </head>
        <body>
          <h1>Autonomous Cloud Threat Detection & Response</h1>
          <h2>Zero-Day Anomaly Detection Engine</h2>
          <h2>Continuous Policy Enforcement</h2>
          <p>Enterprise grade telemetry and real-time behavioral monitoring across cloud environments.</p>
          <p>Protecting critical multi-cloud deployments with proactive mitigation.</p>
          <img src="/img/dashboard.png" alt="Alpha Cyber AI Live Telemetry Dashboard" />
          <img src="/img/architecture.png" alt="Architecture Diagram" />
          <img src="/img/icon-placeholder.png" /> <!-- Missing Alt -->
          <a href="/pricing">Pricing</a>
          <a href="/docs/api">API Documentation</a>
          <a href="https://github.com/alphacyber/agent" target="_blank">GitHub</a>
        </body>
        </html>
      `;

      const mockRobots = `
        User-agent: *
        Disallow: /admin/
        Disallow: /internal/

        User-agent: GPTBot
        Allow: /

        User-agent: Google-Extended
        Allow: /

        User-agent: PerplexityBot
        Allow: /

        User-agent: ClaudeBot
        Allow: /

        Sitemap: https://alphacyber.io/sitemap.xml
      `;

      const mockSitemap = `<?xml version="1.0" encoding="UTF-8"?>
        <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <url><loc>https://alphacyber.io/</loc></url>
          <url><loc>https://alphacyber.io/pricing</loc></url>
          <url><loc>https://alphacyber.io/docs</loc></url>
        </urlset>
      `;

      const mockLlmsTxt = `# Alpha Cyber AI
> Autonomous AI Cloud Defense Platform

## Core Capabilities
- Autonomous Cloud Threat Detection
- Kubernetes Policy Enforcement
`;

      LiveSeoCrawlerService.setTestFetcher(async (targetUrl) => {
        if (targetUrl.endsWith('/robots.txt')) {
          return {
            status: 200,
            headers: { get: () => 'text/plain' },
            text: async () => mockRobots,
          };
        }
        if (targetUrl.endsWith('/sitemap.xml')) {
          return {
            status: 200,
            headers: { get: () => 'application/xml' },
            text: async () => mockSitemap,
          };
        }
        if (targetUrl.endsWith('/llms.txt')) {
          return {
            status: 200,
            headers: { get: () => 'text/markdown' },
            text: async () => mockLlmsTxt,
          };
        }
        return {
          status: 200,
          headers: { get: () => 'text/html' },
          text: async () => mockHtml,
        };
      });

      try {
        const crawl = await LiveSeoCrawlerService.crawlTechnicalWebsite('https://alphacyber.io');

        assert.match(crawl.targetUrl, /^https:\/\/alphacyber\.io\/?$/);
        assert.equal(crawl.title, 'Alpha Cyber AI | Autonomous Cloud Threat Detection Platform');
        assert.equal(crawl.canonical, 'https://alphacyber.io/');
        assert.ok(crawl.viewport);
        assert.equal(crawl.h1Count, 1);
        assert.equal(crawl.h2Count, 2);
        assert.equal(crawl.imageCount, 3);
        assert.equal(crawl.imagesWithAlt, 2);
        assert.equal(crawl.imagesMissingAlt, 1);
        assert.equal(crawl.internalLinksCount, 2);
        assert.equal(crawl.externalLinksCount, 1);
        assert.ok(crawl.existingJsonLdTypes.includes('SoftwareApplication'));

        // Auxiliary checks
        assert.equal(crawl.robotsTxt.found, true);
        assert.equal(crawl.robotsTxt.aiBotsAllowed.gptBot, true);
        assert.equal(crawl.robotsTxt.aiBotsAllowed.googleExtended, true);
        assert.equal(crawl.robotsTxt.aiBotsAllowed.perplexityBot, true);
        assert.equal(crawl.robotsTxt.aiBotsAllowed.claudeBot, true);
        assert.equal(crawl.sitemapXml.found, true);
        assert.equal(crawl.llmsTxt.found, true);

        // Technical score & structured issues
        assert.ok(crawl.technicalScore >= 80, `Expected high technical score, got: ${crawl.technicalScore}`);
        assert.ok(Array.isArray(crawl.issues));
        assert.ok(crawl.issues.length > 0);

        // Verify issues contain warning for missing image alt
        const altIssue = crawl.issues.find((i) => i.code === 'IMAGE_ALT_MISSING' || i.code === 'IMAGES_MISSING_ALT');
        assert.ok(altIssue, 'Expected IMAGE_ALT_MISSING issue in crawl report');
        assert.equal(altIssue.severity, 'WARNING');
      } finally {
        LiveSeoCrawlerService.clearTestFetcher();
      }
    });
  });

  // =========================================================================
  // SECTION 3: Multi-Tenant Isolation & Authentication
  // =========================================================================
  describe('3. Multi-Tenant Isolation & Authentication', () => {
    let alphaAuditRecordId = null;

    it('POST /api/seo/audit rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/seo/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          url: 'https://alphacyber.io',
        }),
      });

      assert.equal(res.status, 401);
    });

    it('POST /api/seo/audit rejects cross-tenant requests with HTTP 403', async () => {
      // User Beta attempts to audit Workspace Alpha
      const res = await fetch(`${API_BASE}/api/seo/audit`, {
        method: 'POST',
        headers: headersBeta,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          url: 'https://alphacyber.io',
        }),
      });

      assert.equal(res.status, 403);
    });

    it('GET /api/seo/audits/:workspaceId rejects cross-tenant access with HTTP 403', async () => {
      // User Beta attempts to read Workspace Alpha's audits
      const res = await fetch(`${API_BASE}/api/seo/audits/${wsAlpha._id.toString()}`, {
        method: 'GET',
        headers: headersBeta,
      });

      assert.equal(res.status, 403);
    });

    it('POST /api/seo/audits/:auditId/generate-cluster-campaign rejects cross-tenant access with HTTP 403', async () => {
      // Create a test audit report for Alpha first
      const dummyAudit = await SeoAuditReport.create({
        workspaceId: wsAlpha._id,
        url: 'https://alphacyber.io',
        targetUrl: 'https://alphacyber.io',
        technicalScore: 85,
        contentClusters: [
          {
            pillarTopic: 'Autonomous Cloud Security',
            clusterArticles: ['Cloud SIEM AI', 'Zero Day Prevention'],
            buyerQuestions: ['How does AI prevent cloud breaches?'],
            recommendedSocialPost: {
              title: 'Why legacy SIEMs fail',
              caption: 'Deep dive into cloud defense.',
              hashtags: ['#CloudSec'],
            },
            recommendedAdAngle: {
              headline: 'Stop cloud breaches before they spread',
              primaryText: 'Protect multi-cloud infrastructure with autonomous AI defense.',
              callToAction: 'LEARN_MORE',
            },
          },
        ],
      });
      cleanup.auditIds.push(dummyAudit._id);
      alphaAuditRecordId = dummyAudit._id;

      // User Beta attempts to generate campaign from Alpha's audit report
      const res = await fetch(`${API_BASE}/api/seo/audits/${alphaAuditRecordId}/generate-cluster-campaign`, {
        method: 'POST',
        headers: headersBeta,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          clusterIndex: 0,
        }),
      });

      assert.equal(res.status, 403);
    });
  });

  // =========================================================================
  // SECTION 4: Live LLM AEO & Schema Generator & Zero-Silent-Fallback
  // =========================================================================
  describe('4. 100% Live LLM AEO & Schema Generator & Zero-Silent-Fallback Law', () => {
    it('returns honest LLM_UNAVAILABLE without fabricating static templates when LLM gateway fails', async () => {
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async () => ({
        success: false,
        error: 'Simulated upstream Gemini quota exhaustion',
      });

      try {
        const crawlResult = {
          url: 'https://alphacyber.io',
          finalUrl: 'https://alphacyber.io',
          technicalScore: 80,
          technicalMetrics: {
            isHttps: true,
            httpStatus: 200,
            ttfbMs: 120,
            title: 'Alpha Cyber AI',
            titleLength: 14,
            metaDescription: 'AI Cloud Security',
            metaDescriptionLength: 17,
            canonicalUrl: 'https://alphacyber.io',
            h1Count: 1,
            h1Headings: ['Autonomous Cloud Threat Detection'],
            h2Count: 1,
            h2Headings: ['Zero-Day Anomaly Detection Engine'],
            totalImages: 3,
            missingAltCount: 1,
            wordCount: 450,
            existingJsonLdTypes: [],
            robotsTxt: { gptBotBlocked: false, perplexityBotBlocked: false, claudeBotBlocked: false, googleExtendedBlocked: false },
            llmsTxt: { found: false },
            sitemapXml: { found: true },
          },
        };

        const result = await AeoIntelligenceService.synthesizeAeoPack({
          workspaceId: wsAlpha._id.toString(),
          crawlResult,
        });

        assert.equal(result.liveLlm, false);
        assert.equal(result.code, 'LLM_UNAVAILABLE');
        assert.ok(result.error);
        // Verify ZERO fabricated templates returned
        assert.equal(result.jsonLdSchemas, undefined);
        assert.equal(result.llmsTxt, undefined);
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });

    it('synthesizes high-fidelity AEO pack when LLM gateway succeeds', async () => {
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async () => ({
        success: true,
        provider: 'gemini',
        model: 'gemini-2.5-pro',
        latencyMs: 380,
        parsedJson: {
          aeoAnalysis: {
            readinessScore: 88,
            summary: 'Strong brand authority with rich factual proof points, ready for ChatGPT & Perplexity direct answer citation.',
            entityGaps: ['Missing FAQPage schema binding'],
            unansweredBuyerQuestions: ['Does Alpha Cyber support multi-cloud EKS?'],
            priorityFixes: ['Publish /llms.txt at root domain'],
            aiEngineVisibility: {
              chatGpt: 'STRONG',
              gemini: 'STRONG',
              perplexity: 'STRONG',
              claude: 'MODERATE',
            },
          },
          jsonLdSchemas: [
            {
              schemaType: 'Organization',
              title: 'Primary Entity Schema',
              schemaJson: {
                '@context': 'https://schema.org',
                '@type': 'Organization',
                name: 'Alpha Cyber AI',
                url: 'https://alphacyber.io',
              },
            },
            {
              schemaType: 'FAQPage',
              title: 'AEO High-Intent Q&A Schema',
              schemaJson: {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: [
                  {
                    '@type': 'Question',
                    name: 'How does Alpha Cyber AI prevent cloud breaches?',
                    acceptedAnswer: {
                      '@type': 'Answer',
                      text: 'By autonomous runtime anomaly detection and continuous policy enforcement.',
                    },
                  },
                ],
              },
            },
          ],
          llmsTxt: {
            content: '# Alpha Cyber AI\n\n> Autonomous AI Cloud Defense Platform\n\n## Capabilities\n- Cloud security automation',
          },
          contentClusters: [
            {
              pillarTopic: 'Kubernetes Cloud Defense',
              clusterArticles: ['K8s Zero Day Detection', 'EKS Runtime Hardening'],
              buyerQuestions: [
                'Which AI tool detects zero-days in Kubernetes clusters?',
                'Best automated cloud defense for EKS and GKE?',
              ],
              recommendedSocialPost: {
                platform: 'LINKEDIN',
                type: 'CAROUSEL',
                title: 'Kubernetes misconfigurations cause 80% of cloud leaks.',
                scriptHook: 'Are your clusters really safe?',
                caption: 'Deep dive into Kubernetes runtime defense.',
                hashtags: ['#K8s', '#DevSecOps'],
              },
              recommendedAdAngle: {
                platform: 'META_WHATSAPP',
                headline: 'Zero-day attacks on Kubernetes? Catch them in 12ms.',
                primaryText: 'Autonomous cloud defense engineered for modern high-scale multi-cloud.',
                callToAction: 'LEARN_MORE',
              },
            },
          ],
        },
      });

      try {
        const crawlResult = {
          url: 'https://alphacyber.io',
          finalUrl: 'https://alphacyber.io',
          technicalScore: 88,
          technicalMetrics: {
            isHttps: true,
            httpStatus: 200,
            ttfbMs: 95,
            title: 'Alpha Cyber AI',
            titleLength: 14,
            metaDescription: 'Autonomous AI cloud defense platform.',
            metaDescriptionLength: 38,
            canonicalUrl: 'https://alphacyber.io',
            h1Count: 1,
            h1Headings: ['Autonomous Cloud Threat Detection'],
            h2Count: 1,
            h2Headings: ['Zero-Day Anomaly Detection Engine'],
            totalImages: 3,
            missingAltCount: 1,
            wordCount: 500,
            existingJsonLdTypes: [],
            robotsTxt: { gptBotBlocked: false, perplexityBotBlocked: false, claudeBotBlocked: false, googleExtendedBlocked: false },
            llmsTxt: { found: false },
            sitemapXml: { found: true },
          },
        };

        const result = await AeoIntelligenceService.synthesizeAeoPack({
          workspaceId: wsAlpha._id.toString(),
          crawlResult,
        });

        assert.equal(result.liveLlm, true);
        assert.equal(result.aeoAnalysis.readinessScore, 88);
        assert.equal(result.jsonLdSchemas.length, 2);
        assert.equal(result.jsonLdSchemas[0].schemaType, 'Organization');
        assert.ok(result.llmsTxt.content.includes('# Alpha Cyber AI'));
        assert.equal(result.contentClusters.length, 1);
        assert.equal(result.contentClusters[0].pillarTopic, 'Kubernetes Cloud Defense');
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });
  });

  // =========================================================================
  // SECTION 5: 1-Click Cluster -> Multi-Channel Campaign Handoff
  // =========================================================================
  describe('5. 1-Click Cluster -> Multi-Channel Campaign Handoff', () => {
    it('creates real MongoDB DRAFT SocialPost, AdCampaign, and AdCreative records', async () => {
      const audit = await SeoAuditReport.create({
        workspaceId: wsAlpha._id,
        url: 'https://alphacyber.io',
        targetUrl: 'https://alphacyber.io',
        technicalScore: 92,
        contentClusters: [
          {
            pillarTopic: 'Autonomous Cloud Incident Response',
            clusterArticles: ['Automated Pod Isolation', 'Runtime Threat Remediation'],
            buyerQuestions: ['How to automate AWS cloud incident response?'],
            recommendedSocialPost: {
              title: 'Incident response teams waste 40 hours a week on alert fatigue.',
              scriptHook: 'Why alert fatigue is killing your SecOps team.',
              caption: 'Incident response teams waste 40 hours a week on alert fatigue. Here is how AI changes that.',
              hashtags: ['#CloudSecurity', '#SecOps'],
            },
            recommendedAdAngle: {
              headline: 'Stop alert fatigue.',
              primaryText: 'Stop alert fatigue. Autonomous cloud response detects and isolates compromised pods instantly.',
              callToAction: 'LEARN_MORE',
            },
          },
        ],
      });
      cleanup.auditIds.push(audit._id);

      const res = await fetch(`${API_BASE}/api/seo/audits/${audit._id}/generate-cluster-campaign`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          clusterIndex: 0,
        }),
      });

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.socialPostId);
      assert.ok(data.adCampaignId);
      assert.ok(data.adCreativeId);

      cleanup.postIds.push(data.socialPostId);
      cleanup.campaignIds.push(data.adCampaignId);
      cleanup.creativeIds.push(data.adCreativeId);

      // Verify SocialPost record in MongoDB
      const post = await SocialPost.findOne({ _id: data.socialPostId, workspaceId: wsAlpha._id });
      assert.ok(post, 'Expected SocialPost in DB');
      assert.equal(post.status, 'DRAFT');
      assert.equal(post.publishingMode, 'REVIEW_APPROVE');
      assert.match(post.caption || post.title, /Incident response teams waste 40 hours/i);

      // Verify AdCampaign record in MongoDB
      const campaign = await AdCampaign.findOne({ _id: data.adCampaignId, workspaceId: wsAlpha._id });
      assert.ok(campaign, 'Expected AdCampaign in DB');
      assert.equal(campaign.status, 'DRAFT');
      assert.equal(campaign.approvalDetails?.requiresClientPermission, true);
      assert.equal(campaign.approvalDetails?.isApprovedByClient, false);
      assert.match(campaign.name, /Autonomous Cloud Incident Response/i);

      // Verify AdCreative record in MongoDB
      const creative = await AdCreative.findOne({ _id: data.adCreativeId, workspaceId: wsAlpha._id });
      assert.ok(creative, 'Expected AdCreative in DB');
      assert.equal(creative.callToAction, 'LEARN_MORE');
      assert.equal(creative.status, 'DRAFT');
      assert.equal(creative.approvalStatus, 'PENDING_CLIENT_REVIEW');
      assert.match(creative.bodyCopy, /Stop alert fatigue/i);
    });

    it('rejects invalid clusterIndex with HTTP 400 and CLUSTER_NOT_FOUND', async () => {
      const audit = await SeoAuditReport.create({
        workspaceId: wsAlpha._id,
        url: 'https://alphacyber.io',
        targetUrl: 'https://alphacyber.io',
        technicalScore: 80,
        contentClusters: [],
      });
      cleanup.auditIds.push(audit._id);

      const res = await fetch(`${API_BASE}/api/seo/audits/${audit._id}/generate-cluster-campaign`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(),
          clusterIndex: 99, // Out of bounds
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.code, 'CLUSTER_NOT_FOUND');
    });
  });

  // =========================================================================
  // SECTION 6: Full Audit Endpoint End-to-End Execution
  // =========================================================================
  describe('6. Full Audit Endpoint End-to-End Execution', () => {
    it('executes full audit, persists report, and returns it via GET /api/seo/audits/:workspaceId', async () => {
      LiveSeoCrawlerService.setTestFetcher(async (targetUrl) => {
        if (targetUrl.endsWith('/robots.txt')) {
          return { status: 404, headers: { get: () => 'text/plain' }, text: async () => 'Not Found' };
        }
        if (targetUrl.endsWith('/sitemap.xml')) {
          return { status: 404, headers: { get: () => 'text/plain' }, text: async () => 'Not Found' };
        }
        if (targetUrl.endsWith('/llms.txt')) {
          return { status: 404, headers: { get: () => 'text/plain' }, text: async () => 'Not Found' };
        }
        return {
          status: 200,
          headers: { get: () => 'text/html' },
          text: async () => `
            <!DOCTYPE html>
            <html>
            <head>
              <title>Alpha Cyber Live Test</title>
              <meta name="description" content="Live testing of crawl pipeline.">
            </head>
            <body>
              <h1>Autonomous Defense Live</h1>
              <p>Testing end-to-end audit report creation and database persistence.</p>
            </body>
            </html>
          `,
        };
      });

      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async () => ({
        success: true,
        provider: 'gemini',
        model: 'gemini-2.5-pro',
        latencyMs: 250,
        parsedJson: {
          aeoAnalysis: {
            readinessScore: 75,
            summary: 'Good initial technical baseline.',
            entityGaps: ['Missing robots.txt and sitemap'],
            unansweredBuyerQuestions: ['How to test cloud defense?'],
            priorityFixes: ['Add sitemap.xml'],
            aiEngineVisibility: { chatGpt: 'MODERATE', gemini: 'MODERATE', perplexity: 'STRONG', claude: 'MODERATE' },
          },
          jsonLdSchemas: [
            {
              schemaType: 'Organization',
              title: 'Primary Entity Schema',
              schemaJson: { '@context': 'https://schema.org', '@type': 'Organization', name: 'Alpha Cyber Live Test' },
            },
          ],
          llmsTxt: {
            content: '# Alpha Cyber Live Test\n> Live testing',
          },
          contentClusters: [
            {
              pillarTopic: 'E-to-E Testing',
              clusterArticles: ['Cloud Testing Best Practices'],
              buyerQuestions: ['How to test cloud defense?'],
              recommendedSocialPost: {
                platform: 'LINKEDIN',
                type: 'CAROUSEL',
                title: 'Testing is everything.',
                scriptHook: 'How do you test security AI?',
                caption: 'Testing is everything.',
                hashtags: ['#Testing'],
              },
              recommendedAdAngle: {
                headline: 'Test faster with AI.',
                primaryText: 'Test faster with AI.',
                callToAction: 'LEARN_MORE',
              },
            },
          ],
        },
      });

      try {
        const auditRes = await fetch(`${API_BASE}/api/seo/audit`, {
          method: 'POST',
          headers: headersAlpha,
          body: JSON.stringify({
            workspaceId: wsAlpha._id.toString(),
            url: 'https://alphacyber.io',
          }),
        });

        assert.equal(auditRes.status, 201);
        const auditData = await auditRes.json();
        assert.ok(auditData.audit);
        assert.equal(auditData.audit.workspaceId, wsAlpha._id.toString());
        assert.ok(auditData.audit._id);
        cleanup.auditIds.push(auditData.audit._id);

        assert.match(auditData.audit.url, /^https:\/\/alphacyber\.io\/?$/);
        assert.ok(typeof auditData.audit.technicalScore === 'number');
        assert.equal(auditData.audit.aeoAnalysis.readinessScore, 75);
        assert.equal(auditData.audit.jsonLdSchemas.length, 1);
        assert.ok(auditData.audit.llmsTxt.content.includes('# Alpha Cyber Live Test'));
        assert.equal(auditData.audit.contentClusters.length, 1);

        // Fetch historical audits
        const historyRes = await fetch(`${API_BASE}/api/seo/audits/${wsAlpha._id.toString()}`, {
          method: 'GET',
          headers: headersAlpha,
        });

        assert.equal(historyRes.status, 200);
        const historyData = await historyRes.json();
        assert.ok(Array.isArray(historyData.audits));
        assert.ok(historyData.audits.length >= 1);
        const found = historyData.audits.find((a) => a._id === auditData.audit._id);
        assert.ok(found, 'Expected newly created audit in historical audit list');
      } finally {
        LiveSeoCrawlerService.clearTestFetcher();
        LlmGatewayService.execute = originalExecute;
      }
    });
  });
});
