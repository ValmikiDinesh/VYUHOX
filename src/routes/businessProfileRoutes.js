import express from 'express';
import mongoose from 'mongoose';
import {
  BusinessProfile,
  ONBOARDING_STEP_KEYS,
  computeOnboardingProgress,
} from '../models/BusinessProfile.js';
import { BusinessBrain } from '../models/BusinessBrain.js';
import { Workspace } from '../models/Workspace.js';
import { authMiddleware, verifyWorkspaceAccess, requirePermission } from '../middleware/auth.js';

const router = express.Router();

const ALLOWED_MODEL_TYPES = new Set([
  'B2B',
  'B2C',
  'D2C',
  'MARKETPLACE',
  'SAAS',
  'AGENCY',
  'ONLINE',
  'OFFLINE',
  'HYBRID',
  'B2B_SERVICES',
  'OTHER',
]);

function mapToBrainOperatingModel(modelType) {
  const m = String(modelType || '').toUpperCase();
  if (m === 'OFFLINE') return 'OFFLINE';
  if (m === 'HYBRID') return 'HYBRID';
  if (m === 'B2B' || m === 'B2B_SERVICES' || m === 'AGENCY') return 'B2B_SERVICES';
  return 'ONLINE';
}

function cleanStringArray(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v || '').trim()).filter(Boolean).slice(0, 50);
  }
  if (typeof val === 'string') {
    return val
      .split(/,(?![^(]*\))/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
  }
  return undefined;
}

function normalizeUrl(val) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, 300);
}

/**
 * Syncs structured BusinessProfile data into Developer 1's single existing BusinessBrain
 * WITHOUT modifying BusinessBrain schema or creating duplicate BusinessBrain documents.
 */
export async function syncProfileToBusinessBrain(profile, workspace) {
  if (!profile || !workspace) return null;
  const workspaceId = workspace._id || profile.workspaceId;

  const targetLocations = [];
  if (profile.location?.city?.trim()) targetLocations.push(profile.location.city.trim());
  if (Array.isArray(profile.location?.targetTerritories)) {
    for (const t of profile.location.targetTerritories) {
      if (t && !targetLocations.includes(t)) targetLocations.push(t);
    }
  }
  if (targetLocations.length === 0 && profile.location?.country) {
    targetLocations.push(profile.location.country);
  }

  const identifiedServices = (profile.productsAndServices || [])
    .filter((p) => p?.name?.trim())
    .map((p) => ({
      name: p.name.trim(),
      description: p.description || '',
      category: p.category || 'Core Offering',
      deliverable: p.deliverable || '',
    }));

  const coreOffersAndPricing = (profile.pricing?.tiers || []).length > 0
    ? profile.pricing.tiers
        .filter((t) => t?.name?.trim())
        .map((t) => ({
          name: t.name.trim(),
          offerName: t.name.trim(),
          price: t.price || '',
          priceSummary: `${t.price || ''} ${t.billingInterval ? `/ ${t.billingInterval}` : ''}`.trim(),
          deliverables: t.features || '',
          idealFor: '',
          guarantee: '',
        }))
    : identifiedServices.map((s, idx) => ({
        name: s.name,
        offerName: s.name,
        price: profile.productsAndServices[idx]?.price || '',
        priceSummary: profile.productsAndServices[idx]?.price || profile.pricing?.summary || '',
        deliverables: s.deliverable || s.description || '',
        idealFor: profile.productsAndServices[idx]?.idealFor || '',
        guarantee: '',
      }));

  const icpTitles = profile.targetAudience?.icpTitles || [];
  const segments = profile.targetAudience?.segments || [];
  const avgDeal = Number(profile.pricing?.averageDealValue) || 0;
  const businessName = profile.businessName?.trim() || workspace.name || 'Workspace Business';
  const operatingModelType = mapToBrainOperatingModel(profile.businessModel?.type);

  const setFields = {
    businessName,
    operatingModelType,
    'buyerTargeting.whoWillBuy': icpTitles.join(', '),
    'buyerTargeting.whoCanBuy': segments.join(', '),
    'buyerTargeting.toWhomToSell': segments,
    'buyerTargeting.whoWillBeInterested': profile.targetAudience?.summary || '',
    'buyerTargeting.buyingTriggers': profile.targetAudience?.buyingTriggers || [],
    'founderCalibration.targetCities': targetLocations,
    'founderCalibration.targetLocations': targetLocations,
    'founderCalibration.averageDealSize': avgDeal,
    'founderCalibration.averageDealValue': avgDeal,
    'founderCalibration.targetIcpRole': icpTitles[0] || '',
    'founderCalibration.targetIcpTitle': icpTitles[0] || '',
    'founderCalibration.primaryValueProposition':
      profile.businessModel?.description || profile.tagline || profile.businessObjectives?.primaryGoal || '',
    'founderCalibration.icpKeywords': Array.from(new Set([...icpTitles, ...segments])).slice(0, 20),
    'founderCalibration.calibratedAt': new Date(),
    'cofounderDossier.businessModel': profile.businessModel?.description || profile.businessModel?.type || '',
    'cofounderDossier.valueProposition': profile.tagline || profile.businessObjectives?.primaryGoal || '',
    'cofounderDossier.idealCustomerPsychology':
      (profile.targetAudience?.painPoints || []).join('; ') || profile.targetAudience?.summary || '',
    'cofounderDossier.unitEconomicsAssumptions':
      profile.pricing?.summary || (avgDeal > 0 ? `Average deal value: ${profile.pricing?.currency || workspace.currency || 'INR'} ${avgDeal}` : ''),
    'cofounderDossier.roadmap30_60_90.d30': profile.businessObjectives?.target30Day || '',
    'cofounderDossier.roadmap30_60_90.d90': profile.businessObjectives?.target90Day || '',
    'brandVoiceAndProof.updatedAt': new Date(),
  };

  if (identifiedServices.length > 0) {
    setFields.identifiedServices = identifiedServices;
  }
  if (coreOffersAndPricing.length > 0) {
    setFields['brandVoiceAndProof.coreOffersAndPricing'] = coreOffersAndPricing;
  }
  if (profile.marketingRequirements?.brandTone?.trim()) {
    setFields['brandVoiceAndProof.toneStyle'] = profile.marketingRequirements.brandTone.trim();
  }

  // Strictly upsert the single BusinessBrain document keyed by unique workspaceId
  const brain = await BusinessBrain.findOneAndUpdate(
    { workspaceId },
    {
      $set: setFields,
      $setOnInsert: {
        workspaceId,
        currentRound: 1,
        brainTrainingStatus: 'PROFILE_SEEDED',
      },
    },
    { upsert: true, new: true }
  );

  profile.businessBrainId = brain._id;
  profile.lastSyncedToBrainAt = new Date();
  await profile.save();

  return brain;
}

function applyProfilePatch(profile, body = {}) {
  if (typeof body.businessName === 'string') profile.businessName = body.businessName.trim().slice(0, 140);
  if (typeof body.industry === 'string') profile.industry = body.industry.trim().slice(0, 120);
  if (typeof body.businessCategory === 'string') profile.businessCategory = body.businessCategory.trim().slice(0, 120);
  if (typeof body.tagline === 'string') profile.tagline = body.tagline.trim().slice(0, 240);
  if (typeof body.website === 'string') profile.website = normalizeUrl(body.website);

  if (body.location && typeof body.location === 'object') {
    profile.location = profile.location || {};
    if (typeof body.location.country === 'string' && body.location.country.trim()) {
      profile.location.country = body.location.country.trim().toUpperCase().slice(0, 4);
    }
    if (typeof body.location.state === 'string') profile.location.state = body.location.state.trim().slice(0, 80);
    if (typeof body.location.city === 'string') profile.location.city = body.location.city.trim().slice(0, 80);
    const territories = cleanStringArray(body.location.targetTerritories);
    if (territories !== undefined) profile.location.targetTerritories = territories;
  }

  if (body.businessModel && typeof body.businessModel === 'object') {
    profile.businessModel = profile.businessModel || {};
    if (typeof body.businessModel.type === 'string') {
      const upper = body.businessModel.type.trim().toUpperCase();
      if (ALLOWED_MODEL_TYPES.has(upper)) profile.businessModel.type = upper;
    }
    if (typeof body.businessModel.description === 'string') {
      profile.businessModel.description = body.businessModel.description.trim().slice(0, 1500);
    }
  }

  if (Array.isArray(body.productsAndServices)) {
    profile.productsAndServices = body.productsAndServices
      .filter((item) => item && typeof item.name === 'string' && item.name.trim())
      .slice(0, 40)
      .map((item) => ({
        name: item.name.trim().slice(0, 120),
        category: String(item.category || 'Core Offering').trim().slice(0, 80),
        description: String(item.description || '').trim().slice(0, 500),
        price: String(item.price || '').trim().slice(0, 60),
        deliverable: String(item.deliverable || '').trim().slice(0, 240),
        idealFor: String(item.idealFor || '').trim().slice(0, 240),
      }));
  }

  if (body.pricing && typeof body.pricing === 'object') {
    profile.pricing = profile.pricing || {};
    if (body.pricing.averageDealValue !== undefined) {
      const n = Number(body.pricing.averageDealValue);
      if (Number.isFinite(n) && n >= 0) profile.pricing.averageDealValue = n;
    }
    if (typeof body.pricing.summary === 'string') {
      profile.pricing.summary = body.pricing.summary.trim().slice(0, 1000);
    }
    if (Array.isArray(body.pricing.tiers)) {
      profile.pricing.tiers = body.pricing.tiers
        .filter((t) => t && typeof t.name === 'string' && t.name.trim())
        .slice(0, 12)
        .map((t) => ({
          name: t.name.trim().slice(0, 80),
          price: String(t.price || '').trim().slice(0, 60),
          billingInterval: String(t.billingInterval || 'monthly').trim().slice(0, 40),
          features: String(t.features || '').trim().slice(0, 500),
        }));
    }
  }

  if (body.targetAudience && typeof body.targetAudience === 'object') {
    profile.targetAudience = profile.targetAudience || {};
    const icpTitles = cleanStringArray(body.targetAudience.icpTitles);
    if (icpTitles !== undefined) profile.targetAudience.icpTitles = icpTitles;
    const segments = cleanStringArray(body.targetAudience.segments);
    if (segments !== undefined) profile.targetAudience.segments = segments;
    const painPoints = cleanStringArray(body.targetAudience.painPoints);
    if (painPoints !== undefined) profile.targetAudience.painPoints = painPoints;
    const buyingTriggers = cleanStringArray(body.targetAudience.buyingTriggers);
    if (buyingTriggers !== undefined) profile.targetAudience.buyingTriggers = buyingTriggers;
    if (typeof body.targetAudience.summary === 'string') {
      profile.targetAudience.summary = body.targetAudience.summary.trim().slice(0, 1000);
    }
  }

  if (body.businessObjectives && typeof body.businessObjectives === 'object') {
    profile.businessObjectives = profile.businessObjectives || {};
    if (typeof body.businessObjectives.primaryGoal === 'string') {
      profile.businessObjectives.primaryGoal = body.businessObjectives.primaryGoal.trim().slice(0, 500);
    }
    if (typeof body.businessObjectives.target30Day === 'string') {
      profile.businessObjectives.target30Day = body.businessObjectives.target30Day.trim().slice(0, 500);
    }
    if (typeof body.businessObjectives.target90Day === 'string') {
      profile.businessObjectives.target90Day = body.businessObjectives.target90Day.trim().slice(0, 500);
    }
    if (body.businessObjectives.monthlyLeadTarget !== undefined) {
      const n = Number(body.businessObjectives.monthlyLeadTarget);
      if (Number.isFinite(n) && n >= 0) profile.businessObjectives.monthlyLeadTarget = Math.round(n);
    }
  }

  if (body.socialMediaAccounts && typeof body.socialMediaAccounts === 'object') {
    profile.socialMediaAccounts = profile.socialMediaAccounts || {};
    for (const key of ['linkedin', 'instagram', 'facebook', 'youtube', 'x', 'tiktok']) {
      if (typeof body.socialMediaAccounts[key] === 'string') {
        profile.socialMediaAccounts[key] = normalizeUrl(body.socialMediaAccounts[key]);
      }
    }
  }

  if (body.marketingRequirements && typeof body.marketingRequirements === 'object') {
    profile.marketingRequirements = profile.marketingRequirements || {};
    const channels = cleanStringArray(body.marketingRequirements.channels);
    if (channels !== undefined) profile.marketingRequirements.channels = channels;
    if (body.marketingRequirements.monthlyBudget !== undefined) {
      const n = Number(body.marketingRequirements.monthlyBudget);
      if (Number.isFinite(n) && n >= 0) profile.marketingRequirements.monthlyBudget = n;
    }
    if (typeof body.marketingRequirements.brandTone === 'string') {
      profile.marketingRequirements.brandTone = body.marketingRequirements.brandTone.trim().slice(0, 240);
    }
    const languages = cleanStringArray(body.marketingRequirements.languages);
    if (languages !== undefined) profile.marketingRequirements.languages = languages;
    if (typeof body.marketingRequirements.notes === 'string') {
      profile.marketingRequirements.notes = body.marketingRequirements.notes.trim().slice(0, 1500);
    }
  }

  if (Number.isInteger(body.currentStep) && body.currentStep >= 1 && body.currentStep <= 5) {
    profile.onboardingProgress = profile.onboardingProgress || {};
    profile.onboardingProgress.currentStep = body.currentStep;
  }
}

async function getOrCreateProfile(workspaceId) {
  let profile = await BusinessProfile.findOne({ workspaceId });
  const workspace = await Workspace.findById(workspaceId).lean();
  const existingBrain = await BusinessBrain.findOne({ workspaceId })
    .select('_id businessName operatingModelType identifiedServices buyerTargeting founderCalibration brandVoiceAndProof cofounderDossier brainTrainingStatus lastEvolvedAt')
    .lean();

  if (!profile && workspace) {
    profile = await BusinessProfile.create({
      workspaceId,
      businessBrainId: existingBrain?._id || null,
      businessName: workspace.name || '',
      industry: workspace.industry === 'Pending Business Onboarding' ? '' : (workspace.industry || ''),
      businessCategory: workspace.businessCategory || '',
      tagline: workspace.tagLine || '',
      website: workspace.businessUrl || '',
      location: {
        country: workspace.baseCountry || workspace.billingCountry || 'IN',
        state: '',
        city: '',
        targetTerritories: existingBrain?.founderCalibration?.targetLocations || workspace.targetCountries || [],
      },
      businessModel: {
        type: 'B2B_SERVICES',
        description: workspace.businessModelDescription || existingBrain?.cofounderDossier?.businessModel || '',
      },
      pricing: {
        currency: workspace.currency || 'INR',
        averageDealValue: existingBrain?.founderCalibration?.averageDealValue || existingBrain?.founderCalibration?.averageDealSize || 0,
        summary: '',
        tiers: [],
      },
      targetAudience: {
        icpTitles: existingBrain?.founderCalibration?.targetIcpTitle
          ? [existingBrain.founderCalibration.targetIcpTitle]
          : [],
        segments: existingBrain?.buyerTargeting?.toWhomToSell || [],
        painPoints: [],
        buyingTriggers: existingBrain?.buyerTargeting?.buyingTriggers || [],
        summary: existingBrain?.buyerTargeting?.whoWillBeInterested || '',
      },
      productsAndServices: (existingBrain?.identifiedServices || []).map((s) => ({
        name: s.name,
        category: s.category || 'Core Offering',
        description: s.description || '',
        deliverable: s.deliverable || '',
      })),
    });
    const computed = computeOnboardingProgress(profile);
    profile.onboardingProgress = {
      status: workspace.onboardingCompleted ? 'COMPLETED' : computed.status,
      currentStep: 1,
      stepsCompleted: computed.stepsCompleted,
      completionPercent: computed.completionPercent,
      lastSavedAt: profile.updatedAt || new Date(),
      completedAt: workspace.onboardingCompleted ? (profile.updatedAt || new Date()) : null,
    };
    await profile.save();
  }

  return { profile, workspace, existingBrain };
}

function formatBrainSummary(brain) {
  if (!brain) return null;
  return {
    id: brain._id,
    businessName: brain.businessName,
    operatingModelType: brain.operatingModelType,
    brainTrainingStatus: brain.brainTrainingStatus,
    identifiedServicesCount: Array.isArray(brain.identifiedServices) ? brain.identifiedServices.length : 0,
    lastEvolvedAt: brain.lastEvolvedAt || brain.updatedAt || null,
  };
}

// GET /api/business-profile
router.get('/', authMiddleware, verifyWorkspaceAccess('workspaceId'), requirePermission('profile:read'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId.' });
    }

    const { profile, workspace, existingBrain } = await getOrCreateProfile(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    return res.json({
      success: true,
      profile,
      steps: ONBOARDING_STEP_KEYS,
      onboardingCompleted: Boolean(workspace.onboardingCompleted),
      businessBrain: formatBrainSummary(existingBrain),
    });
  } catch (error) {
    console.error('[BusinessProfile GET Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to load business profile.' });
  }
});

// PUT /api/business-profile — Save full or partial profile, recompute progress & sync to BusinessBrain
router.put('/', authMiddleware, verifyWorkspaceAccess('workspaceId'), requirePermission('profile:write'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { profile, workspace } = await getOrCreateProfile(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    applyProfilePatch(profile, req.body || {});
    profile.pricing = profile.pricing || {};
    profile.pricing.currency = workspace.currency || profile.pricing.currency || 'INR';
    profile.updatedBy = req.user._id;

    const computed = computeOnboardingProgress(profile);
    profile.onboardingProgress = {
      ...(profile.onboardingProgress?.toObject ? profile.onboardingProgress.toObject() : profile.onboardingProgress || {}),
      stepsCompleted: computed.stepsCompleted,
      completionPercent: computed.completionPercent,
      status: profile.onboardingProgress?.status === 'COMPLETED' ? 'COMPLETED' : computed.status,
      lastSavedAt: new Date(),
    };

    await profile.save();

    // Update core Workspace metadata (never modifies locked currency/region/gateway)
    const wsUpdate = {};
    if (profile.businessName) wsUpdate.name = profile.businessName;
    if (profile.industry) wsUpdate.industry = profile.industry;
    if (profile.businessCategory) wsUpdate.businessCategory = profile.businessCategory;
    if (profile.tagline) wsUpdate.tagLine = profile.tagline;
    if (profile.businessModel?.description) wsUpdate.businessModelDescription = profile.businessModel.description;
    if (profile.website) {
      wsUpdate.businessUrl = profile.website;
      try {
        const u = new URL(profile.website.startsWith('http') ? profile.website : `https://${profile.website}`);
        wsUpdate.domain = u.hostname.replace(/^www\./i, '');
      } catch {
        // leave domain unchanged if invalid URL format
      }
    }
    if (Object.keys(wsUpdate).length > 0) {
      await Workspace.findByIdAndUpdate(workspaceId, { $set: wsUpdate });
    }

    // Sync into Developer 1's single existing BusinessBrain
    const shouldSync = req.body?.syncBrain !== false;
    const brain = shouldSync ? await syncProfileToBusinessBrain(profile, workspace) : null;

    return res.json({
      success: true,
      message: 'Business profile saved and synchronized.',
      profile,
      progress: profile.onboardingProgress,
      businessBrain: brain ? formatBrainSummary(brain) : null,
    });
  } catch (error) {
    console.error('[BusinessProfile PUT Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to save business profile.' });
  }
});

// PATCH /api/business-profile/step — Partial step save for incomplete onboarding & resume
router.patch('/step', authMiddleware, verifyWorkspaceAccess('workspaceId'), requirePermission('profile:write'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { step, data } = req.body || {};
    const stepNum = Number(step);
    if (!Number.isInteger(stepNum) || stepNum < 1 || stepNum > 5) {
      return res.status(400).json({ success: false, message: 'Valid step number (1-5) is required.' });
    }

    const { profile, workspace } = await getOrCreateProfile(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    applyProfilePatch(profile, { ...(data || {}), currentStep: stepNum });
    profile.pricing = profile.pricing || {};
    profile.pricing.currency = workspace.currency || profile.pricing.currency || 'INR';
    profile.updatedBy = req.user._id;

    const computed = computeOnboardingProgress(profile);
    profile.onboardingProgress = {
      ...(profile.onboardingProgress?.toObject ? profile.onboardingProgress.toObject() : profile.onboardingProgress || {}),
      currentStep: stepNum,
      stepsCompleted: computed.stepsCompleted,
      completionPercent: computed.completionPercent,
      status: profile.onboardingProgress?.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
      lastSavedAt: new Date(),
    };

    await profile.save();

    return res.json({
      success: true,
      message: `Step ${stepNum} saved. You can resume anytime.`,
      profile,
      progress: profile.onboardingProgress,
    });
  } catch (error) {
    console.error('[BusinessProfile PATCH /step Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to save onboarding step.' });
  }
});

// POST /api/business-profile/complete — Finalize guided onboarding & sync to BusinessBrain
router.post('/complete', authMiddleware, verifyWorkspaceAccess('workspaceId'), requirePermission('profile:write'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { profile, workspace } = await getOrCreateProfile(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      applyProfilePatch(profile, req.body);
    }

    if (!profile.businessName?.trim()) {
      return res.status(400).json({ success: false, message: 'Business name is required to complete onboarding.' });
    }
    if (!profile.industry?.trim()) {
      return res.status(400).json({ success: false, message: 'Industry is required to complete onboarding.' });
    }

    const computed = computeOnboardingProgress(profile);
    const now = new Date();
    profile.onboardingProgress = {
      status: 'COMPLETED',
      currentStep: 5,
      stepsCompleted: computed.stepsCompleted,
      completionPercent: Math.max(computed.completionPercent, 40),
      lastSavedAt: now,
      completedAt: now,
    };
    profile.updatedBy = req.user._id;
    await profile.save();

    const updatedWorkspace = await Workspace.findByIdAndUpdate(
      workspaceId,
      {
        $set: {
          name: profile.businessName,
          industry: profile.industry,
          businessCategory: profile.businessCategory || '',
          businessModelDescription: profile.businessModel?.description || '',
          tagLine: profile.tagline || '',
          businessUrl: profile.website || '',
          onboardingCompleted: true,
        },
      },
      { new: true }
    );

    const brain = await syncProfileToBusinessBrain(profile, updatedWorkspace || workspace);

    return res.json({
      success: true,
      message: 'Onboarding completed and synced to Business Brain.',
      profile,
      workspace: updatedWorkspace,
      businessBrain: formatBrainSummary(brain),
    });
  } catch (error) {
    console.error('[BusinessProfile COMPLETE Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to complete onboarding.' });
  }
});

// POST /api/business-profile/sync-brain — Manual re-sync to existing BusinessBrain
router.post('/sync-brain', authMiddleware, verifyWorkspaceAccess('workspaceId'), requirePermission('profile:write'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { profile, workspace } = await getOrCreateProfile(workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    const brain = await syncProfileToBusinessBrain(profile, workspace);
    return res.json({
      success: true,
      message: 'Synchronized profile into existing Business Brain.',
      businessBrain: formatBrainSummary(brain),
      lastSyncedToBrainAt: profile.lastSyncedToBrainAt,
    });
  } catch (error) {
    console.error('[BusinessProfile SYNC Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to sync with Business Brain.' });
  }
});

export default router;
