import mongoose from 'mongoose';

const adCampaignSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    platform: {
      type: String,
      enum: [
        'META',
        'GOOGLE',
        'LINKEDIN',
        'SNAPCHAT',
        'GOOGLE_ADS',
        'LINKEDIN_ADS',
        'SNAPCHAT_ADS',
        'META_FACEBOOK',
        'INSTAGRAM_REELS',
        'META_FEED',
        'META_REELS',
        'META_LEAD_FORM',
        'META_WHATSAPP',
        'META_CATALOG',
        'GOOGLE_SEARCH',
        'GOOGLE_SHOPPING',
        'GOOGLE_PMAX',
        'GOOGLE_YOUTUBE',
        'GOOGLE_DISPLAY',
      ],
      default: 'META',
      index: true,
    },
    campaignName: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
    },
    objective: {
      type: String,
      enum: [
        'LEAD_GENERATION',
        'CONVERSIONS',
        'TRAFFIC',
        'VIDEO_VIEWS',
        'CATALOG_SALES',
        'SHOPPING',
        'WHATSAPP_CONVERSATIONS',
        'BRAND_AWARENESS',
        'OUTCOME_AWARENESS',
        'OUTCOME_TRAFFIC',
        'OUTCOME_ENGAGEMENT',
        'OUTCOME_LEADS',
        'OUTCOME_APP_PROMOTION',
        'OUTCOME_SALES',
        'WEBSITE_VISITS',
        'ENGAGEMENT',
        'LEADS',
        'SALES',
        'AWARENESS_AND_ENGAGEMENT',
      ],
      default: 'LEAD_GENERATION',
    },
    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED', 'DISAPPROVED', 'HEALING'],
      default: 'DRAFT',
      index: true,
    },
    reviewStatus: {
      type: String,
      enum: ['AWAITING_CLIENT_APPROVAL', 'APPROVED_BY_CLIENT', 'REJECTED_BY_CLIENT', 'PUBLISHED'],
      default: 'AWAITING_CLIENT_APPROVAL',
      index: true,
    },
    approvalDetails: {
      isApprovedByClient: { type: Boolean, default: false },
      approvedAt: { type: Date },
      requiresClientPermission: { type: Boolean, default: true },
      permissionNote: { type: String },
    },
    strategyBrief: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    dailyBudget: {
      type: Number,
      required: true,
      default: 150,
    },
    totalSpend: {
      type: Number,
      default: 0,
    },
    targetCpa: {
      type: Number,
      default: 35, // Target Cost per Acquisition ($)
    },
    targeting: {
      locations: { type: [String], default: ['United States', 'United Kingdom', 'Switzerland', 'Singapore'] },
      ageRange: { type: [Number], default: [25, 65] },
      interests: { type: [String], default: ['Business Growth', 'Luxury Lifestyle', 'High-Intent Decision Makers', 'Quality Products'] },
      keywords: { type: [String], default: ['premium products', 'luxury bespoke solutions', 'verified client services'] },
    },
    metrics: {
      spend: { type: Number, default: 0 },
      impressions: { type: Number, default: 0 },
      reach: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      leads: { type: Number, default: 0 },
      conversions: { type: Number, default: 0 },
      revenue: { type: Number, default: 0 },
      cpc: { type: Number, default: 0 },
      cpm: { type: Number, default: 0 },
      cpl: { type: Number, default: 0 },
      roas: { type: Number, default: 0 }, // Return on Ad Spend (0 when no spend/revenue)
      cpa: { type: Number, default: 0 }, // Cost per acquisition
      ctr: { type: Number, default: 0 }, // Click through rate %
    },
    adCopy: {
      headline: { type: String, default: '' },
      primaryText: { type: String, default: '' },
      description: { type: String, default: '' },
      cta: { type: String, default: 'LEARN_MORE' },
    },
    landingPageUrl: {
      type: String,
      default: '',
    },
    schedule: {
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      timezone: { type: String, default: 'UTC' },
    },
    executionMode: {
      type: String,
      enum: ['DRAFT', 'SANDBOX_TEST', 'LIVE'],
      default: 'DRAFT',
    },
    budgetApproval: {
      approvedBudget: { type: Number, default: 0 },
      pendingBudget: { type: Number, default: null },
      approvedBy: { type: String, default: null },
      approvedAt: { type: Date, default: null },
      currency: { type: String, default: 'INR' },
    },
    changeHistory: [
      {
        action: { type: String, required: true },
        field: { type: String, default: '' },
        previousValue: { type: mongoose.Schema.Types.Mixed, default: null },
        newValue: { type: mongoose.Schema.Types.Mixed, default: null },
        actor: { type: String, default: 'SYSTEM' },
        reason: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    lastOptimizedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Virtuals / aliases for compatibility
adCampaignSchema.virtual('dailyBudgetUSD').get(function () {
  return this.dailyBudget;
}).set(function (v) {
  this.dailyBudget = v;
});

adCampaignSchema.virtual('totalSpendUSD').get(function () {
  return this.totalSpend || this.metrics?.spend || 0;
}).set(function (v) {
  this.totalSpend = v;
  if (!this.metrics) this.metrics = {};
  this.metrics.spend = v;
});

adCampaignSchema.set('toJSON', { virtuals: true });
adCampaignSchema.set('toObject', { virtuals: true });

export const AdCampaign = mongoose.model('AdCampaign', adCampaignSchema);
export default AdCampaign;
