import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    domain: {
      type: String,
      trim: true,
      default: '',
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    industry: {
      type: String,
      trim: true,
      default: 'B2B',
    },
    businessCategory: {
      type: String,
      trim: true,
      default: '',
    },
    businessModelDescription: {
      type: String,
      trim: true,
      default: '',
    },
    tagLine: {
      type: String,
      trim: true,
      default: '',
    },
    offeringType: {
      type: String,
      enum: ['PRODUCT', 'SERVICE', 'BOTH', 'UNSPECIFIED'],
      default: 'UNSPECIFIED',
    },
    businessUrl: {
      type: String,
      trim: true,
      default: '',
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    ownerEmail: {
      type: String,
      trim: true,
      default: '',
    },
    ownerName: {
      type: String,
      trim: true,
      default: '',
    },
    ownerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    dedicatedCallerId: {
      type: String,
      trim: true,
      default: '',
    },
    baseCountry: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'IN',
    },
    targetCountries: {
      type: [String],
      default: ['IN'],
    },
    byocEnabled: {
      type: Boolean,
      default: false,
    },
    operatingMode: {
      type: String,
      enum: ['TOOL', 'AI_COMPANY'],
      default: 'AI_COMPANY',
    },
    autonomyLevel: {
      type: Number,
      default: 2,
      min: 1,
      max: 5,
    },
    governance: {
      emergencyStop: { type: Boolean, default: false },
      maxSingleActionUSD: { type: Number, default: 25 },
      maxDailySpendUSD: { type: Number, default: 100 },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      updatedAt: { type: Date, default: Date.now },
    },
    logo: {
      type: String,
      default: '',
    },
    branding: {
      primaryColor: { type: String, default: '#06B6D4' },
      secondaryColor: { type: String, default: '#10B981' },
      companyName: { type: String, default: '' },
    },
    currentStrategyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GtmStrategy',
      default: null,
    },
    aeoAutoPilot: {
      type: Boolean,
      default: false,
    },
    hiredAgents: [
      {
        agentRole: {
          type: String,
          enum: ['CMO', 'SDR', 'VOICE_CLOSER', 'CFO', 'CUSTOMER_SUCCESS', 'CEO'],
          required: true,
        },
        name: { type: String, default: '' },
        monthlyCost: { type: Number, default: 39 },
        active: { type: Boolean, default: true },
        hiredAt: { type: Date, default: Date.now },
      },
    ],
    subscription: {
      planTier: {
        type: String,
        enum: ['NONE', 'TOOL_MODE', 'AI_COMPANY_STARTER', 'AI_COMPANY_SCALE', 'CUSTOM', 'CUSTOM_VIP'],
        default: 'NONE',
      },
      baseMonthlyFee: { type: Number, default: 0 },
      agentAddonFee: { type: Number, default: 0 },
      totalMonthlyFee: { type: Number, default: 0 },
      status: { type: String, default: 'FREE_AUDIT' },
      billingCycle: { type: String, default: 'MONTHLY' },
      nextBillingDate: { type: Date },
    },
    leadUsage: {
      monthlyIncludedQuota: { type: Number, default: 0 },
      scrapedThisMonth: { type: Number, default: 0 },
      cycleResetDate: { type: Date, default: Date.now },
    },
    scrapedLeadsCount: {
      type: Number,
      default: 0,
    },
    lastRecrawledAt: {
      type: Date,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);
export default Workspace;
