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
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    suspendedReason: {
      type: String,
      trim: true,
      default: '',
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    suspendedBy: {
      type: String,
      trim: true,
      default: '',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    ownerRole: {
      type: String,
      enum: ['client', 'superadmin'],
      default: 'client',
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
    billingCountry: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'IN',
    },
    billingRegion: {
      type: String,
      enum: ['IN', 'GLOBAL'],
      default: 'IN',
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    paymentGateway: {
      type: String,
      enum: ['razorpay', 'stripe'],
      default: 'razorpay',
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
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
      primaryColor: { type: String, default: '#18B77E' },
      secondaryColor: { type: String, default: '#10B981' },
      companyName: { type: String, default: '' },
    },
    uiPreferences: {
      theme: {
        type: String,
        enum: ['jade-titanium', 'ivory-daylight', 'sovereign-carbon'],
        default: 'jade-titanium',
      },
      density: {
        type: String,
        enum: ['comfortable', 'compact'],
        default: 'comfortable',
      },
      updatedAt: { type: Date, default: Date.now },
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

// Pre-save hook: ensure strict regional currency and payment gateway alignment
workspaceSchema.pre('save', function (next) {
  const country = (this.billingCountry || this.baseCountry || 'IN').toUpperCase();
  this.billingCountry = country;
  if (country === 'IN') {
    this.billingRegion = 'IN';
    this.currency = 'INR';
    this.paymentGateway = 'razorpay';
  } else {
    this.billingRegion = 'GLOBAL';
    this.currency = 'USD';
    this.paymentGateway = 'stripe';
  }
  next();
});

// Partial unique index: 1 client account = 1 business workspace lock
workspaceSchema.index(
  { ownerId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      ownerRole: 'client',
      ownerId: { $type: 'objectId' },
    },
  }
);

// Idempotent static normalizer helper
workspaceSchema.statics.normalizeRegionAndCurrency = function (doc) {
  if (!doc) return doc;
  const country = (doc.billingCountry || doc.baseCountry || 'IN').toUpperCase();
  doc.billingCountry = country;
  if (country === 'IN') {
    doc.billingRegion = 'IN';
    doc.currency = 'INR';
    doc.paymentGateway = 'razorpay';
  } else {
    doc.billingRegion = 'GLOBAL';
    doc.currency = 'USD';
    doc.paymentGateway = 'stripe';
  }
  return doc;
};

export const Workspace = mongoose.model('Workspace', workspaceSchema);
export default Workspace;
