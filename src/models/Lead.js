import mongoose from 'mongoose';

const leadSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    company: {
      type: String,
      trim: true,
      default: '',
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'UNVERIFIED', 'RISKY', 'DISPOSABLE', 'PHONE_VERIFIED'],
      default: 'UNVERIFIED',
    },
    emailType: {
      type: String,
      enum: ['DIRECT_CORPORATE', 'GENERIC_ROLE', 'DISPOSABLE', 'INVALID'],
      default: 'DIRECT_CORPORATE',
      index: true,
    },
    linkedinUrl: {
      type: String,
      trim: true,
      default: '',
    },
    icpScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 75,
      index: true,
    },
    icpMatchReason: {
      type: String,
      default: '',
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    whatsappEligible: {
      type: Boolean,
      default: false,
    },
    dataQualityBadges: [
      {
        type: String,
      },
    ],
    phoneLineType: {
      type: String,
      default: 'CELLULAR',
    },
    catchAllPassed: {
      type: Boolean,
      default: true,
    },
    readyForMayaVoice: {
      type: Boolean,
      default: true,
    },
    dncStatus: {
      type: String,
      default: 'ACTIVE',
      index: true,
    },
    optedOut: {
      type: Boolean,
      default: false,
    },
    dnc: {
      type: Boolean,
      default: false,
    },
    consent: {
      marketingOptIn: { type: Boolean, default: false },
      marketingOptInAt: { type: Date, default: null },
      marketingSource: { type: String, default: '' },
      utilityOptIn: { type: Boolean, default: true },
      utilityOptInAt: { type: Date, default: null },
      dltTemplateId: { type: String, default: '' },
      optedOutAt: { type: Date, default: null },
      optOutChannel: { type: String, default: '' },
    },
    mxHost: {
      type: String,
      default: '',
    },
    stage: {
      type: String,
      enum: ['Prospect', 'Contacted', 'Qualified', 'Demo_Booked', 'Won', 'Lost'],
      default: 'Prospect',
      index: true,
    },
    score: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
    },
    source: {
      type: String,
      default: 'Scraper',
    },
    dealValue: {
      type: Number,
      default: 0,
    },
    entityRole: {
      type: String,
      enum: ['BUYER', 'SELLER', 'HYBRID_TRADER', 'DECISION_MAKER', 'UNSPECIFIED'],
      default: 'BUYER',
      index: true,
    },
    tradeDetails: {
      hsCodes: [{ type: String }],
      products: [{ type: String }],
      verificationAudit: { type: String, default: '' },
      roleConfidenceScore: { type: Number, default: 85 },
    },
    channels: {
      whatsapp: { type: String, default: '' },
      telegram: { type: String, default: '' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      linkedin: { type: String, default: '' },
      twitter: { type: String, default: '' },
      instagram: { type: String, default: '' },
      facebook: { type: String, default: '' },
    },
    notes: {
      type: String,
      default: '',
    },
    tags: [
      {
        type: String,
        trim: true,
      },
    ],
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    lastContactedAt: {
      type: Date,
      default: null,
    },
    // --- Phase 6: Full CRM Lifecycle, Attribution, Intelligence & Automation ---
    sourceChannel: {
      type: String,
      enum: ['WEBSITE_FORM', 'AD_META', 'AD_GOOGLE', 'SOCIAL_DM', 'WHATSAPP', 'MANUAL', 'API', 'VOICE', 'SCRAPER', 'REFERRAL', 'IMPORT'],
      default: 'SCRAPER',
      index: true,
    },
    sourceAttribution: {
      campaign: { type: String, default: '' },
      utmSource: { type: String, default: '' },
      utmMedium: { type: String, default: '' },
      utmCampaign: { type: String, default: '' },
      formId: { type: String, default: '' },
      externalId: { type: String, default: '' },
    },
    requirements: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      assignedAt: { type: Date, default: null },
    },
    customerIntent: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW', 'UNKNOWN'],
      default: 'UNKNOWN',
      index: true,
    },
    priority: {
      type: String,
      enum: ['URGENT', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
      index: true,
    },
    qualification: {
      status: {
        type: String,
        enum: ['UNQUALIFIED', 'IN_PROGRESS', 'QUALIFIED', 'DISQUALIFIED'],
        default: 'UNQUALIFIED',
        index: true,
      },
      budget: { type: String, default: '' },
      authority: { type: String, default: '' },
      need: { type: String, default: '' },
      timeline: { type: String, default: '' },
      qualifiedBy: { type: String, default: null },
      qualifiedAt: { type: Date, default: null },
    },
    followUp: {
      dueAt: { type: Date, default: null, index: true },
      note: { type: String, default: '' },
      status: {
        type: String,
        enum: ['NONE', 'SCHEDULED', 'COMPLETED', 'OVERDUE', 'ESCALATED'],
        default: 'NONE',
        index: true,
      },
      reminderSentAt: { type: Date, default: null },
      escalatedAt: { type: Date, default: null },
    },
    convertedAt: {
      type: Date,
      default: null,
    },
    activityHistory: [
      {
        type: {
          type: String,
          required: true,
        },
        message: { type: String, required: true },
        actor: { type: String, default: 'SYSTEM' },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

leadSchema.index({ workspaceId: 1, email: 1 });
leadSchema.index({ workspaceId: 1, phone: 1 });

export const Lead = mongoose.model('Lead', leadSchema);
export default Lead;
