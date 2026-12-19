import mongoose from 'mongoose';

const qaLedgerSchema = new mongoose.Schema(
  {
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
    },
    leadName: {
      type: String,
      default: 'Anonymous Prospect',
    },
    channel: {
      type: String,
      default: 'OMNICHANNEL',
    },
    question: {
      type: String,
      required: true,
      trim: true,
    },
    exactAnswer: {
      type: String,
      required: true,
      trim: true,
    },
    sourceRound: {
      type: Number,
      default: 1,
    },
    sourceLevel: {
      type: String,
      default: 'L3_OMNICHANNEL',
    },
    confidenceScore: {
      type: Number,
      default: 0.95,
    },
    answeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const roundHistorySchema = new mongoose.Schema(
  {
    roundNumber: {
      type: Number,
      required: true,
    },
    accumulatedKnowledgeSummary: {
      type: String,
      default: '',
    },
    learnedFaqs: [
      {
        question: String,
        answer: String,
        sourceLevel: String,
        dateLearned: { type: Date, default: Date.now },
      },
    ],
    resolvedObjections: [
      {
        objection: String,
        counterScript: String,
        conversionRate: { type: Number, default: 0.8 },
      },
    ],
    marketInsights: [String],
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const businessBrainSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
    },
    currentRound: {
      type: Number,
      default: 1,
    },
    // Multi-Stage Real-Time Compounding Snapshots
    evolutionStages: {
      L1_dna: { type: mongoose.Schema.Types.Mixed, default: {} },
      L2_prospecting: { type: mongoose.Schema.Types.Mixed, default: {} },
      L3_omnichannel: { type: mongoose.Schema.Types.Mixed, default: {} },
      L4_mayaVoice: { type: mongoose.Schema.Types.Mixed, default: {} },
      L5_socialAds: { type: mongoose.Schema.Types.Mixed, default: {} },
      L6_growthDemos: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    // Multi-Dimensional Autonomous Strategy Training Pillars
    operatingModelType: {
      type: String,
      enum: ['ONLINE', 'OFFLINE', 'HYBRID', 'B2B_SERVICES'],
      default: 'ONLINE',
    },
    brainTrainingStatus: {
      type: String,
      default: 'TRAINED',
    },
    trainedProfile: { type: mongoose.Schema.Types.Mixed, default: {} },
    swotAnalysis: { type: mongoose.Schema.Types.Mixed, default: {} },
    companyCreationStrategy: { type: mongoose.Schema.Types.Mixed, default: {} },
    companyManagementStrategy: { type: mongoose.Schema.Types.Mixed, default: {} },
    offlinePlaybook: { type: mongoose.Schema.Types.Mixed, default: {} },
    onlinePlaybook: { type: mongoose.Schema.Types.Mixed, default: {} },
    businessWorkflows: { type: mongoose.Schema.Types.Mixed, default: {} },
    businessTargets: { type: mongoose.Schema.Types.Mixed, default: {} },
    googleAdsPlan: { type: mongoose.Schema.Types.Mixed, default: {} },
    metaAdsPlan: { type: mongoose.Schema.Types.Mixed, default: {} },
    seoAeoPlan: { type: mongoose.Schema.Types.Mixed, default: {} },
    socialPostingPlan: { type: mongoose.Schema.Types.Mixed, default: {} },
    // VYUHOX Master Multi-Intelligence Brain Link
    masterBrainSyncStatus: {
      type: String,
      default: 'CONNECTED_TO_VYUHOX_MASTER',
    },
    filteredNoiseList: [{ type: String }],
    lastTelemetryPushedAt: {
      type: Date,
      default: Date.now,
    },
    // Exact Discovered Products & Services (Directly Editable by Client on Dashboard)
    identifiedServices: [
      {
        name: { type: String, required: true },
        description: { type: String, default: '' },
        category: { type: String, default: 'Core Offering' },
        deliverable: { type: String, default: '' },
      },
    ],
    // High-Precision Buyer Targeting Matrix
    buyerTargeting: {
      whoWillBuy: { type: String, default: '' },
      whoCanBuy: { type: String, default: '' },
      toWhomToSell: [{ type: String }],
      whoWillBeInterested: { type: String, default: '' },
      buyingTriggers: [{ type: String }],
    },
    // Historical Knowledge Preserved Across All Rounds (R1, R2, R3...)
    roundsHistory: [roundHistorySchema],
    // Immutable Q&A Ledger: Every question ever asked by any lead and the exact business answer provided
    qaLedger: [qaLedgerSchema],
    // Global Compressed Persistent Memory string (combining all past rounds R1..Rn + active round levels)
    cumulativeMemoryText: {
      type: String,
      default: '',
    },
    totalLearnedFacts: {
      type: Number,
      default: 0,
    },
    totalQuestionsAnswered: {
      type: Number,
      default: 0,
    },
    accuracyScore: {
      type: Number,
      default: 98.5,
    },
    lastEvolvedAt: {
      type: Date,
      default: Date.now,
    },

    // -------------------------------------------------------------------------
    // WP-04.5C: Living Business Dossier, Memory & Autonomous Revenue Playbooks
    // -------------------------------------------------------------------------
    cofounderDossier: {
      businessModel: { type: String, default: '' },
      valueProposition: { type: String, default: '' },
      idealCustomerPsychology: { type: String, default: '' },
      unitEconomicsAssumptions: { type: String, default: '' },
      seasonalAndMarketDynamics: { type: String, default: '' },
      competitiveMoat: { type: String, default: '' },
      topGrowthLevers: [{ type: String }],
      funnelBottlenecks: [{ type: String }],
      roadmap30_60_90: {
        d30: { type: String, default: '' },
        d60: { type: String, default: '' },
        d90: { type: String, default: '' },
      },
      trainedAt: { type: Date, default: null },
      version: { type: Number, default: 1 },
    },

    cofounderMemory: {
      founderStyle: { type: String, default: 'analytical' },
      preferredLanguageStyle: { type: String, default: 'ENGLISH' },
      strategicDecisions: [
        {
          decision: { type: String, required: true },
          rationale: { type: String, default: '' },
          recordedAt: { type: Date, default: Date.now },
        },
      ],
      learnedBusinessFacts: [{ type: String }],
      openPriorities: [{ type: String }],
      lastUpgradedAt: { type: Date, default: null },
      conversationCount: { type: Number, default: 0 },
    },

    recommendedPlaybooks: [
      {
        playbookKey: { type: String, required: true },
        title: { type: String, required: true },
        priority: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'HIGH' },
        whyItFitsThisBusiness: { type: String, default: '' },
        primaryChannel: { type: String, default: 'OMNICHANNEL' },
        triggerSummary: { type: String, default: '' },
        enabled: { type: Boolean, default: false },
        recommendedAt: { type: Date, default: Date.now },
      },
    ],

    // -------------------------------------------------------------------------
    // WP-05: Brand Voice & Proof Library (Single Source of Truth)
    // -------------------------------------------------------------------------
    brandVoiceAndProof: {
      toneStyle: { type: String, default: 'Concise, authoritative B2B executive with warm human touch' },
      doRules: [{ type: String }],
      bannedWords: [{ type: String }],
      proofPoints: [
        {
          title: { type: String, default: '' },
          metric: { type: String, default: '' },
          metricOrOutcome: { type: String, default: '' },
          description: { type: String, default: '' },
          customerSegment: { type: String, default: '' },
          clientOrContext: { type: String, default: '' },
          story: { type: String, default: '' },
        },
      ],
      coreOffersAndPricing: [
        {
          name: { type: String, default: '' },
          offerName: { type: String, default: '' },
          price: { type: String, default: '' },
          priceSummary: { type: String, default: '' },
          deliverables: { type: String, default: '' },
          idealFor: { type: String, default: '' },
          guarantee: { type: String, default: '' },
        },
      ],
      commonObjections: [
        {
          objection: { type: String, default: '' },
          counterStrategy: { type: String, default: '' },
          preferredAngle: { type: String, default: '' },
        },
      ],
      updatedAt: { type: Date, default: Date.now },
    },

    // -------------------------------------------------------------------------
    // WP-05.5A: Visual Brand Kit (Single Source of Truth for Media & Creative AI)
    // -------------------------------------------------------------------------
    visualBrandKit: {
      logoAssetId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkspaceAsset', default: null },
      logoUrl: { type: String, default: '' },
      primaryColor: { type: String, default: '#06080D' },
      secondaryColor: { type: String, default: '#3B82F6' },
      accentColor: { type: String, default: '#10B981' },
      backgroundStyle: { type: String, default: 'dark_obsidian' },
      typographyStyle: { type: String, default: 'modern_geometric' },
      visualMood: { type: String, default: 'premium_executive' },
      photographyStyle: { type: String, default: 'editorial_studio' },
      referenceAssetIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'WorkspaceAsset' }],
      doNotShow: [{ type: String }],
      updatedAt: { type: Date, default: Date.now },
    },

    // -------------------------------------------------------------------------
    // WP-08A: 4-Pass Evidence-Backed Strategy Pipeline
    // -------------------------------------------------------------------------
    strategyPasses: {
      pass1CommercialReality: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      pass1UnitEconomics: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      pass2BuyerPsychology: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      pass3RevenueLeaks: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      pass4BattlePlan: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },
      synthesizedAt: { type: Date, default: null },
    },

    // -------------------------------------------------------------------------
    // WP-08A: Self-Learning Weekly Boardroom Flywheel Telemetry
    // -------------------------------------------------------------------------
    liveMarketProof: {
      totalPaidRevenue: { type: Number, default: 0 },
      paidQuotesCount: { type: Number, default: 0 },
      averageDealSize: { type: Number, default: 0 },
      verifiedReviewsCount: { type: Number, default: 0 },
      averageReviewRating: { type: Number, default: 0 },
      winningAdHooks: [{ type: String }],
      recordedCallObjections: [
        {
          objection: { type: String },
          count: { type: Number, default: 1 },
          resolutionRate: { type: Number, default: 0.8 },
        },
      ],
      leadReplyRatePercent: { type: Number, default: 0 },
      marketLearnings: [
        {
          fact: { type: String },
          learnedAt: { type: Date, default: Date.now },
          source: { type: String, default: 'WEEKLY_FLYWEEL' },
        },
      ],
      lastBriefingGeneratedAt: { type: Date, default: null },
    },

    // -------------------------------------------------------------------------
    // WP-08A: Crawl Provenance & 60-Second Founder Calibration Ground Truth
    // -------------------------------------------------------------------------
    crawlEngineUsed: {
      type: String,
      default: 'BUILTIN_MULTI_PAGE',
    },
    pagesCrawledCount: {
      type: Number,
      default: 1,
    },
    founderCalibration: {
      targetCities: [{ type: String }],
      targetLocations: [{ type: String }],
      averageDealSize: { type: Number, default: 0 },
      averageDealValue: { type: Number, default: 0 },
      targetIcpRole: { type: String, default: '' },
      targetIcpTitle: { type: String, default: '' },
      primaryValueProposition: { type: String, default: '' },
      icpKeywords: [{ type: String }],
      calibratedAt: { type: Date, default: null },
      calibratedBy: { type: String, default: '' },
    },

    // -------------------------------------------------------------------------
    // Fact Confidence, Approval Gates & Staleness Governance
    // -------------------------------------------------------------------------
    factLedger: [
      {
        claim: { type: String, required: true, trim: true },
        category: {
          type: String,
          enum: ['OFFERING', 'PRICING', 'CASE_STUDY', 'POLICY', 'OBJECTION', 'USP'],
          default: 'OFFERING',
        },
        sourceUrl: { type: String, default: '' },
        sourceType: { type: String, default: 'CRAWLED_PAGE' },
        confidenceScore: { type: Number, min: 0, max: 1, default: 0.85 },
        approvalStatus: {
          type: String,
          enum: ['APPROVED', 'PENDING_REVIEW', 'REJECTED'],
          default: 'APPROVED',
        },
        verifiedAt: { type: Date, default: Date.now },
        staleAfterDays: { type: Number, default: 90 },
        approvedBy: { type: String, default: 'SYSTEM' },
        approvedAt: { type: Date, default: Date.now },
      },
    ],
    stalenessPolicy: {
      maxAgeDays: { type: Number, default: 90 },
      minFactConfidence: { type: Number, min: 0, max: 1, default: 0.6 },
      blockStaleGeneration: { type: Boolean, default: false },
      lastRefreshedAt: { type: Date, default: Date.now },
    },
  },
  { timestamps: true }
);

export const BusinessBrain = mongoose.model('BusinessBrain', businessBrainSchema);
export default BusinessBrain;
