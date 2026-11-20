/**
 * src/models/SeoAuditReport.js
 * 
 * WP-06: Persisted SEO & AEO Audit Report Model
 * Multi-tenant workspace scoped storage for live crawl results, deterministic scores,
 * AEO readiness intelligence, copy-ready JSON-LD schemas, /llms.txt, and topical content clusters.
 */

import mongoose from 'mongoose';

const seoAuditReportSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    crawledAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    technicalScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 0,
    },
    technicalMetrics: {
      httpStatus: { type: Number },
      finalUrl: { type: String },
      ttfbMs: { type: Number },
      isHttps: { type: Boolean, default: false },
      title: { type: String, default: '' },
      titleLength: { type: Number, default: 0 },
      metaDescription: { type: String, default: '' },
      metaDescriptionLength: { type: Number, default: 0 },
      canonicalUrl: { type: String, default: '' },
      hasViewport: { type: Boolean, default: false },
      openGraph: {
        ogTitle: { type: String, default: '' },
        ogDescription: { type: String, default: '' },
        ogImage: { type: String, default: '' },
      },
      twitterCard: {
        card: { type: String, default: '' },
        title: { type: String, default: '' },
        description: { type: String, default: '' },
      },
      h1Count: { type: Number, default: 0 },
      h1Headings: [{ type: String }],
      h2Count: { type: Number, default: 0 },
      h2Headings: [{ type: String }],
      totalImages: { type: Number, default: 0 },
      missingAltCount: { type: Number, default: 0 },
      internalLinksCount: { type: Number, default: 0 },
      externalLinksCount: { type: Number, default: 0 },
      wordCount: { type: Number, default: 0 },
      existingJsonLdTypes: [{ type: String }],
      robotsTxt: {
        found: { type: Boolean, default: false },
        gptBotBlocked: { type: Boolean, default: false },
        googleExtendedBlocked: { type: Boolean, default: false },
        perplexityBotBlocked: { type: Boolean, default: false },
        claudeBotBlocked: { type: Boolean, default: false },
      },
      sitemapXml: {
        found: { type: Boolean, default: false },
        url: { type: String, default: '' },
      },
      llmsTxt: {
        found: { type: Boolean, default: false },
        url: { type: String, default: '' },
      },
    },
    technicalIssues: [
      {
        code: { type: String, required: true },
        severity: {
          type: String,
          enum: ['CRITICAL', 'WARNING', 'PASS'],
          default: 'PASS',
        },
        title: { type: String, required: true },
        message: { type: String, required: true },
        evidence: { type: String, default: '' },
        scoreImpact: { type: Number, default: 0 },
      },
    ],
    aeoAnalysis: {
      readinessScore: { type: Number, default: 0 },
      summary: { type: String, default: '' },
      entityGaps: [{ type: String }],
      unansweredBuyerQuestions: [{ type: String }],
      priorityFixes: [{ type: String }],
      aiEngineVisibility: {
        chatGpt: { type: String, default: 'UNCERTAIN' },
        gemini: { type: String, default: 'UNCERTAIN' },
        perplexity: { type: String, default: 'UNCERTAIN' },
        claude: { type: String, default: 'UNCERTAIN' },
      },
    },
    jsonLdSchemas: [
      {
        schemaType: { type: String, required: true },
        title: { type: String, default: '' },
        schemaJson: { type: mongoose.Schema.Types.Mixed, default: {} },
      },
    ],
    llmsTxt: {
      content: { type: String, default: '' },
      characterCount: { type: Number, default: 0 },
    },
    contentClusters: [
      {
        pillarTopic: { type: String, required: true },
        clusterArticles: [{ type: String }],
        buyerQuestions: [{ type: String }],
        recommendedSocialPost: { type: mongoose.Schema.Types.Mixed, default: null },
        recommendedAdAngle: { type: mongoose.Schema.Types.Mixed, default: null },
      },
    ],
    localAuthoritySignals: {
      reviewCount: { type: Number, default: 0 },
      averageRating: { type: Number, default: null },
      source: { type: String, default: 'AWAITING_WP07_REVIEWS' },
    },
    llmTelemetry: {
      provider: { type: String, default: 'none' },
      model: { type: String, default: 'none' },
      latencyMs: { type: Number, default: 0 },
      liveLlm: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

seoAuditReportSchema.index({ workspaceId: 1, crawledAt: -1 });

export const SeoAuditReport = mongoose.model('SeoAuditReport', seoAuditReportSchema);
export default SeoAuditReport;
