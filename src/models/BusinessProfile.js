import mongoose from 'mongoose';

const productServiceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'Core Offering' },
    description: { type: String, trim: true, default: '' },
    price: { type: String, trim: true, default: '' },
    deliverable: { type: String, trim: true, default: '' },
    idealFor: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const pricingTierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: String, trim: true, default: '' },
    billingInterval: { type: String, trim: true, default: 'monthly' },
    features: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

/**
 * BusinessProfile — Developer 2 Structured Onboarding & Profile Model
 * Links 1:1 to Workspace and references (never duplicates) Developer 1's BusinessBrain.
 */
const businessProfileSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    businessBrainId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessBrain',
      default: null,
      index: true,
    },

    // Core identity
    businessName: { type: String, trim: true, default: '' },
    industry: { type: String, trim: true, default: '' },
    businessCategory: { type: String, trim: true, default: '' },
    tagline: { type: String, trim: true, default: '' },

    // Location
    location: {
      country: { type: String, trim: true, uppercase: true, default: 'IN' },
      state: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      targetTerritories: { type: [String], default: [] },
    },

    // Business Model
    businessModel: {
      type: {
        type: String,
        enum: ['B2B', 'B2C', 'D2C', 'MARKETPLACE', 'SAAS', 'AGENCY', 'ONLINE', 'OFFLINE', 'HYBRID', 'B2B_SERVICES', 'OTHER'],
        default: 'B2B_SERVICES',
      },
      description: { type: String, trim: true, default: '' },
    },

    // Products & Services
    productsAndServices: {
      type: [productServiceSchema],
      default: [],
    },

    // Pricing
    pricing: {
      currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
      averageDealValue: { type: Number, default: 0, min: 0 },
      summary: { type: String, trim: true, default: '' },
      tiers: { type: [pricingTierSchema], default: [] },
    },

    // Target Audience
    targetAudience: {
      icpTitles: { type: [String], default: [] },
      segments: { type: [String], default: [] },
      painPoints: { type: [String], default: [] },
      buyingTriggers: { type: [String], default: [] },
      summary: { type: String, trim: true, default: '' },
    },

    // Business Objectives
    businessObjectives: {
      primaryGoal: { type: String, trim: true, default: '' },
      target30Day: { type: String, trim: true, default: '' },
      target90Day: { type: String, trim: true, default: '' },
      monthlyLeadTarget: { type: Number, default: 0, min: 0 },
    },

    // Online Presence
    website: { type: String, trim: true, default: '' },
    socialMediaAccounts: {
      linkedin: { type: String, trim: true, default: '' },
      instagram: { type: String, trim: true, default: '' },
      facebook: { type: String, trim: true, default: '' },
      youtube: { type: String, trim: true, default: '' },
      x: { type: String, trim: true, default: '' },
      tiktok: { type: String, trim: true, default: '' },
    },

    // Marketing Requirements
    marketingRequirements: {
      channels: { type: [String], default: [] },
      monthlyBudget: { type: Number, default: 0, min: 0 },
      brandTone: { type: String, trim: true, default: '' },
      languages: { type: [String], default: ['English'] },
      notes: { type: String, trim: true, default: '' },
    },

    // Guided Onboarding Progress & Resume State
    onboardingProgress: {
      status: {
        type: String,
        enum: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'],
        default: 'NOT_STARTED',
      },
      currentStep: { type: Number, default: 1, min: 1, max: 5 },
      stepsCompleted: { type: [Number], default: [] },
      completionPercent: { type: Number, default: 0, min: 0, max: 100 },
      lastSavedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
    },

    lastSyncedToBrainAt: { type: Date, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const ONBOARDING_STEP_KEYS = [
  { step: 1, key: 'identity', label: 'Business Identity' },
  { step: 2, key: 'offerings', label: 'Offerings & Pricing' },
  { step: 3, key: 'audience', label: 'Target Audience' },
  { step: 4, key: 'presence', label: 'Website & Social' },
  { step: 5, key: 'marketing', label: 'Goals & Marketing' },
];

export function computeOnboardingProgress(profile) {
  const completed = new Set();

  const hasIdentity = Boolean(
    profile?.businessName?.trim() &&
    profile?.industry?.trim() &&
    (profile?.location?.city?.trim() || profile?.location?.country?.trim() || (profile?.location?.targetTerritories || []).length > 0) &&
    (profile?.businessModel?.type || profile?.businessModel?.description?.trim())
  );
  if (hasIdentity) completed.add(1);

  const hasOfferings = Boolean(
    (Array.isArray(profile?.productsAndServices) && profile.productsAndServices.some((p) => p?.name?.trim())) ||
    profile?.pricing?.summary?.trim() ||
    Number(profile?.pricing?.averageDealValue) > 0
  );
  if (hasOfferings) completed.add(2);

  const hasAudience = Boolean(
    (Array.isArray(profile?.targetAudience?.icpTitles) && profile.targetAudience.icpTitles.length > 0) ||
    (Array.isArray(profile?.targetAudience?.segments) && profile.targetAudience.segments.length > 0) ||
    profile?.targetAudience?.summary?.trim()
  );
  if (hasAudience) completed.add(3);

  const social = profile?.socialMediaAccounts || {};
  const hasSocial = Object.values(social).some((v) => typeof v === 'string' && v.trim().length > 0);
  const hasPresence = Boolean(profile?.website?.trim() || hasSocial);
  if (hasPresence) completed.add(4);

  const hasMarketing = Boolean(
    profile?.businessObjectives?.primaryGoal?.trim() ||
    (Array.isArray(profile?.marketingRequirements?.channels) && profile.marketingRequirements.channels.length > 0) ||
    profile?.marketingRequirements?.notes?.trim()
  );
  if (hasMarketing) completed.add(5);

  const stepsCompleted = Array.from(completed).sort((a, b) => a - b);
  const completionPercent = Math.round((stepsCompleted.length / 5) * 100);
  const existingStatus = profile?.onboardingProgress?.status;
  let status = 'NOT_STARTED';
  if (existingStatus === 'COMPLETED' && completionPercent >= 60) {
    status = 'COMPLETED';
  } else if (stepsCompleted.length > 0 || profile?.businessName?.trim()) {
    status = 'IN_PROGRESS';
  }

  return {
    stepsCompleted,
    completionPercent,
    status,
  };
}

export const BusinessProfile = mongoose.model('BusinessProfile', businessProfileSchema);
export default BusinessProfile;
