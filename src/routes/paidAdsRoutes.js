import express from 'express';
import mongoose from 'mongoose';
import { AdAccountConnection } from '../models/AdAccountConnection.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { AdRecommendation } from '../models/AdRecommendation.js';
import { AdOptimizationLog } from '../models/AdOptimizationLog.js';
import { Workspace } from '../models/Workspace.js';
import { AuditLog } from '../models/AuditLog.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { encryptSecret, maskSecret } from '../utils/secretVault.js';

const router = express.Router();

router.use(authMiddleware, verifyWorkspaceAccess('workspaceId'));

function computeAccountHealth(acct) {
  if (!acct?.isActive) return 'DISCONNECTED';
  if (!acct.accessToken) return 'ERROR';
  if (acct.tokenExpiresAt) {
    const msLeft = new Date(acct.tokenExpiresAt).getTime() - Date.now();
    if (msLeft <= 0) return 'EXPIRED';
    if (msLeft <= 7 * 24 * 60 * 60 * 1000) return 'EXPIRING_SOON';
  }
  return 'CONNECTED';
}

function maskAdAccount(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  obj.hasAccessToken = Boolean(obj.accessToken);
  obj.accessToken = obj.accessToken ? maskSecret(obj.accessToken) : '';
  obj.hasRefreshToken = Boolean(obj.refreshToken);
  obj.refreshToken = obj.refreshToken ? maskSecret(obj.refreshToken) : '';
  obj.healthStatus = computeAccountHealth(doc);
  return obj;
}

export function computeCampaignKpis(campaign) {
  const m = campaign.metrics || {};
  const spend = Number(m.spend || campaign.totalSpend || 0);
  const impressions = Number(m.impressions || 0);
  const reach = Number(m.reach || 0);
  const clicks = Number(m.clicks || 0);
  const leads = Number(m.leads || 0);
  const conversions = Number(m.conversions || 0);
  const revenue = Number(m.revenue || 0);

  const ctr = impressions > 0 ? +((clicks / impressions) * 100).toFixed(2) : Number(m.ctr || 0);
  const cpc = clicks > 0 ? +(spend / clicks).toFixed(2) : Number(m.cpc || 0);
  const cpm = impressions > 0 ? +((spend / impressions) * 1000).toFixed(2) : Number(m.cpm || 0);
  const cpl = leads > 0 ? +(spend / leads).toFixed(2) : Number(m.cpl || 0);
  const cpa = conversions > 0 ? +(spend / conversions).toFixed(2) : Number(m.cpa || 0);
  const roas = spend > 0 && revenue > 0 ? +(revenue / spend).toFixed(2) : Number(m.roas || 0);

  return { spend, impressions, reach, clicks, cpc, cpm, ctr, leads, cpl, conversions, cpa, revenue, roas };
}

async function logAdAction({ workspaceId, campaignId, ruleTriggered, actionTaken, previousValue = '', newValue = '', rationale = '', actorEmail = '' }) {
  try {
    await AdOptimizationLog.create({
      workspaceId,
      campaignId,
      ruleTriggered,
      actionTaken,
      previousValue: String(previousValue ?? ''),
      newValue: String(newValue ?? ''),
      rationale: rationale || actionTaken,
      timestamp: new Date(),
    });
    if (actorEmail) {
      await AuditLog.create({
        adminEmail: actorEmail,
        actionType: 'GOVERNANCE_UPDATED',
        targetWorkspaceId: workspaceId,
        details: `[PaidAds] ${ruleTriggered}: ${actionTaken}`,
        metadata: { campaignId, previousValue, newValue },
      });
    }
  } catch (err) {
    console.warn('[PaidAdsRoutes] Audit warning:', err.message);
  }
}

// ============================================================================
// A. INTEGRATIONS & AD ACCOUNT HEALTH (Meta & Google Ads)
// ============================================================================

router.get('/accounts', async (req, res) => {
  try {
    const accounts = await AdAccountConnection.find({ workspaceId: req.workspaceId }).sort({ createdAt: -1 });
    return res.json({
      success: true,
      accounts: accounts.map(maskAdAccount),
      supportedPlatforms: ['META', 'GOOGLE'],
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load ad accounts.' });
  }
});

router.get('/accounts/health', async (req, res) => {
  try {
    const accounts = await AdAccountConnection.find({ workspaceId: req.workspaceId }).lean();
    const statuses = accounts.map((a) => ({
      id: a._id,
      platform: a.platform,
      accountId: a.accountId,
      accountName: a.accountName,
      accountType: a.accountType,
      status: computeAccountHealth(a),
      tokenExpiresAt: a.tokenExpiresAt,
      permissions: a.permissions,
    }));
    return res.json({
      success: true,
      summary: {
        total: statuses.length,
        connected: statuses.filter((s) => s.status === 'CONNECTED').length,
        expiringSoon: statuses.filter((s) => s.status === 'EXPIRING_SOON').length,
        expired: statuses.filter((s) => s.status === 'EXPIRED').length,
      },
      accounts: statuses,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to check ad account health.' });
  }
});

router.post('/accounts/connect', async (req, res) => {
  try {
    const {
      platform,
      accountId,
      accountName = '',
      accessToken,
      refreshToken = '',
      permissions = ['ads_read', 'ads_management'],
      expiresInDays = 60,
      accountType = 'SANDBOX_TEST',
      timezone = 'Asia/Kolkata',
    } = req.body || {};

    const normPlat = String(platform || '').toUpperCase();
    if (!['META', 'GOOGLE'].includes(normPlat)) {
      return res.status(400).json({ success: false, message: 'Only META and GOOGLE ad accounts are supported.' });
    }
    if (!accountId || !accessToken) {
      return res.status(400).json({ success: false, message: 'accountId and accessToken are required.' });
    }

    const ws = await Workspace.findById(req.workspaceId).select('currency').lean();
    const now = new Date();
    const tokenExpiresAt = new Date(now.getTime() + Math.max(Number(expiresInDays) || 60, -1) * 24 * 60 * 60 * 1000);

    const conn = await AdAccountConnection.findOneAndUpdate(
      { workspaceId: req.workspaceId, platform: normPlat, accountId: String(accountId).trim() },
      {
        $set: {
          accountName: String(accountName || `${normPlat} Account ${accountId}`).trim(),
          currency: ws?.currency || 'INR',
          timezone,
          accountType: accountType === 'LIVE' ? 'LIVE' : 'SANDBOX_TEST',
          permissions: Array.isArray(permissions) ? permissions : ['ads_read', 'ads_management'],
          accessToken: encryptSecret(String(accessToken).trim()),
          refreshToken: refreshToken ? encryptSecret(String(refreshToken).trim()) : '',
          tokenExpiresAt,
          healthStatus: tokenExpiresAt <= now ? 'EXPIRED' : 'CONNECTED',
          lastCheckedAt: now,
          lastError: '',
          isActive: true,
          connectedBy: req.user?.email || '',
        },
      },
      { upsert: true, new: true }
    );

    return res.status(201).json({ success: true, account: maskAdAccount(conn) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/accounts/:id/disconnect', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid account ID.' });
    }
    const updated = await AdAccountConnection.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspaceId },
      { $set: { isActive: false, accessToken: '', refreshToken: '', healthStatus: 'DISCONNECTED', lastCheckedAt: new Date() } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ success: false, message: 'Ad account not found.' });
    return res.json({ success: true, account: maskAdAccount(updated) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// B. CAMPAIGN CREATION, PREVIEW & EXPLICIT AUTHORIZATION
// ============================================================================

router.get('/campaigns', async (req, res) => {
  try {
    const campaigns = await AdCampaign.find({ workspaceId: req.workspaceId }).sort({ createdAt: -1 }).lean();
    return res.json({
      success: true,
      campaigns: campaigns.map((c) => ({ ...c, kpis: computeCampaignKpis(c) })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load campaigns.' });
  }
});

router.post('/campaigns', async (req, res) => {
  try {
    const {
      campaignName,
      platform = 'META',
      objective = 'LEAD_GENERATION',
      dailyBudget,
      targetCpa = 0,
      targeting = {},
      adCopy = {},
      landingPageUrl = '',
      schedule = {},
    } = req.body || {};

    if (!campaignName || !dailyBudget || Number(dailyBudget) <= 0) {
      return res.status(400).json({ success: false, message: 'campaignName and positive dailyBudget are required.' });
    }

    const ws = await Workspace.findById(req.workspaceId).select('currency').lean();
    const campaign = await AdCampaign.create({
      workspaceId: req.workspaceId,
      campaignName: String(campaignName).trim(),
      name: String(campaignName).trim(),
      platform,
      objective,
      status: 'DRAFT',
      reviewStatus: 'AWAITING_CLIENT_APPROVAL',
      approvalDetails: {
        isApprovedByClient: false,
        requiresClientPermission: true,
        permissionNote: 'Explicit client budget & launch authorization required before any spend.',
      },
      executionMode: 'DRAFT',
      dailyBudget: Number(dailyBudget),
      targetCpa: Number(targetCpa) || 0,
      targeting: {
        locations: Array.isArray(targeting.locations) ? targeting.locations : [],
        ageRange: Array.isArray(targeting.ageRange) ? targeting.ageRange : [21, 65],
        interests: Array.isArray(targeting.interests) ? targeting.interests : [],
        keywords: Array.isArray(targeting.keywords) ? targeting.keywords : [],
      },
      adCopy: {
        headline: String(adCopy.headline || '').trim(),
        primaryText: String(adCopy.primaryText || '').trim(),
        description: String(adCopy.description || '').trim(),
        cta: String(adCopy.cta || 'LEARN_MORE').trim(),
      },
      landingPageUrl: String(landingPageUrl || '').trim(),
      schedule: {
        startDate: schedule.startDate || null,
        endDate: schedule.endDate || null,
        timezone: schedule.timezone || 'UTC',
      },
      budgetApproval: {
        approvedBudget: 0,
        pendingBudget: Number(dailyBudget),
        currency: ws?.currency || 'INR',
      },
      changeHistory: [
        {
          action: 'CAMPAIGN_DRAFT_CREATED',
          field: 'status',
          previousValue: null,
          newValue: 'DRAFT',
          actor: req.user?.email || 'client',
          reason: 'Created in draft mode awaiting approval',
        },
      ],
    });

    return res.status(201).json({ success: true, campaign: { ...campaign.toObject(), kpis: computeCampaignKpis(campaign) } });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/campaigns/:id/preview', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid campaign ID.' });
    }
    const campaign = await AdCampaign.findOne({ _id: req.params.id, workspaceId: req.workspaceId }).lean();
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    const checklist = [
      { check: 'ad_copy_headline', passed: Boolean(campaign.adCopy?.headline) },
      { check: 'landing_page', passed: Boolean(campaign.landingPageUrl) },
      { check: 'targeting_locations', passed: (campaign.targeting?.locations || []).length > 0 },
      { check: 'budget_approved', passed: Boolean(campaign.budgetApproval?.approvedBudget > 0) },
      { check: 'launch_authorized', passed: Boolean(campaign.approvalDetails?.isApprovedByClient) },
    ];

    return res.json({
      success: true,
      preview: {
        campaign,
        kpis: computeCampaignKpis(campaign),
        estimatedMonthlyBudgetCap: +(Number(campaign.dailyBudget || 0) * 30).toFixed(2),
        checklist,
        readyToLaunch: checklist.every((c) => c.passed),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/campaigns/:id/approve-budget', async (req, res) => {
  try {
    const { approvedBudget, clientAuthorized, reason = 'Client budget approval' } = req.body || {};
    if (clientAuthorized !== true) {
      return res.status(403).json({
        success: false,
        code: 'BUDGET_AUTHORIZATION_REQUIRED',
        message: 'Explicit client authorization (clientAuthorized: true) is required to approve or modify advertising budgets.',
      });
    }
    const campaign = await AdCampaign.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    const prev = campaign.dailyBudget;
    const nextBudget = approvedBudget !== undefined ? Number(approvedBudget) : Number(campaign.dailyBudget);
    if (!Number.isFinite(nextBudget) || nextBudget <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive approvedBudget required.' });
    }

    campaign.dailyBudget = nextBudget;
    campaign.budgetApproval = {
      ...(campaign.budgetApproval?.toObject ? campaign.budgetApproval.toObject() : campaign.budgetApproval || {}),
      approvedBudget: nextBudget,
      pendingBudget: null,
      approvedBy: req.user?.email || 'client',
      approvedAt: new Date(),
    };
    campaign.changeHistory.push({
      action: 'BUDGET_APPROVED',
      field: 'dailyBudget',
      previousValue: prev,
      newValue: nextBudget,
      actor: req.user?.email || 'client',
      reason,
    });
    await campaign.save();

    await logAdAction({
      workspaceId: campaign.workspaceId,
      campaignId: campaign._id,
      ruleTriggered: 'BUDGET_CHANGE_AUTHORIZED',
      actionTaken: `Budget approved at ${nextBudget}/day`,
      previousValue: prev,
      newValue: nextBudget,
      rationale: reason,
      actorEmail: req.user?.email,
    });

    return res.json({ success: true, campaign });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/campaigns/:id/authorize-launch', async (req, res) => {
  try {
    const { clientAuthorized, executionMode = 'SANDBOX_TEST', reason = 'Client authorized launch' } = req.body || {};
    if (clientAuthorized !== true) {
      return res.status(403).json({
        success: false,
        code: 'LAUNCH_AUTHORIZATION_REQUIRED',
        message: 'Explicit client authorization (clientAuthorized: true) is required to launch a campaign.',
      });
    }
    const campaign = await AdCampaign.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    if (!campaign.budgetApproval?.approvedBudget || campaign.budgetApproval.approvedBudget <= 0) {
      return res.status(403).json({
        success: false,
        code: 'BUDGET_NOT_APPROVED',
        message: 'Campaign budget must be explicitly approved before launch.',
      });
    }

    const mode = executionMode === 'LIVE' ? 'LIVE' : 'SANDBOX_TEST';
    const prevStatus = campaign.status;
    campaign.status = 'ACTIVE';
    campaign.reviewStatus = 'APPROVED_BY_CLIENT';
    campaign.executionMode = mode;
    campaign.approvalDetails = {
      isApprovedByClient: true,
      approvedAt: new Date(),
      requiresClientPermission: true,
      permissionNote: `${mode} launch authorized by ${req.user?.email}`,
    };
    campaign.changeHistory.push({
      action: 'LAUNCH_AUTHORIZED',
      field: 'status',
      previousValue: prevStatus,
      newValue: 'ACTIVE',
      actor: req.user?.email || 'client',
      reason: `${reason} (${mode})`,
    });
    await campaign.save();

    await logAdAction({
      workspaceId: campaign.workspaceId,
      campaignId: campaign._id,
      ruleTriggered: 'CAMPAIGN_APPROVED_LAUNCH',
      actionTaken: `Campaign launched in ${mode} mode`,
      previousValue: prevStatus,
      newValue: 'ACTIVE',
      rationale: reason,
      actorEmail: req.user?.email,
    });

    return res.json({ success: true, executionMode: mode, campaign });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/campaigns/:id/pause', async (req, res) => {
  try {
    const campaign = await AdCampaign.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });
    const prev = campaign.status;
    campaign.status = 'PAUSED';
    campaign.changeHistory.push({
      action: 'PAUSED',
      field: 'status',
      previousValue: prev,
      newValue: 'PAUSED',
      actor: req.user?.email || 'client',
      reason: req.body?.reason || 'Paused by client',
    });
    await campaign.save();
    await logAdAction({
      workspaceId: campaign.workspaceId,
      campaignId: campaign._id,
      ruleTriggered: 'CAMPAIGN_PAUSED',
      actionTaken: 'Campaign paused',
      previousValue: prev,
      newValue: 'PAUSED',
      rationale: req.body?.reason || 'Paused by client',
      actorEmail: req.user?.email,
    });
    return res.json({ success: true, campaign });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/campaigns/:id/resume', async (req, res) => {
  try {
    const campaign = await AdCampaign.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });
    if (!campaign.approvalDetails?.isApprovedByClient) {
      return res.status(403).json({
        success: false,
        code: 'LAUNCH_AUTHORIZATION_REQUIRED',
        message: 'Unapproved campaigns cannot be resumed without launch authorization.',
      });
    }
    const prev = campaign.status;
    campaign.status = 'ACTIVE';
    campaign.changeHistory.push({
      action: 'RESUMED',
      field: 'status',
      previousValue: prev,
      newValue: 'ACTIVE',
      actor: req.user?.email || 'client',
      reason: req.body?.reason || 'Resumed by client',
    });
    await campaign.save();
    await logAdAction({
      workspaceId: campaign.workspaceId,
      campaignId: campaign._id,
      ruleTriggered: 'CAMPAIGN_RESUMED',
      actionTaken: 'Campaign resumed',
      previousValue: prev,
      newValue: 'ACTIVE',
      rationale: req.body?.reason || 'Resumed by client',
      actorEmail: req.user?.email,
    });
    return res.json({ success: true, campaign });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/campaigns/:id/history', async (req, res) => {
  try {
    const campaign = await AdCampaign.findOne({ _id: req.params.id, workspaceId: req.workspaceId })
      .select('campaignName changeHistory budgetApproval approvalDetails')
      .lean();
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found.' });
    const logs = await AdOptimizationLog.find({ workspaceId: req.workspaceId, campaignId: campaign._id })
      .sort({ timestamp: -1 })
      .limit(100)
      .lean();
    return res.json({ success: true, changeHistory: campaign.changeHistory || [], optimizationLogs: logs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// C & D. MONITORING, COMPARISONS & RECOMMENDATIONS (SEPARATED FROM ACTIONS)
// ============================================================================

router.get('/monitoring', async (req, res) => {
  try {
    const campaigns = await AdCampaign.find({ workspaceId: req.workspaceId }).lean();
    const totals = {
      spend: 0,
      impressions: 0,
      reach: 0,
      clicks: 0,
      leads: 0,
      conversions: 0,
      revenue: 0,
    };
    const comparison = campaigns.map((c) => {
      const k = computeCampaignKpis(c);
      totals.spend += k.spend;
      totals.impressions += k.impressions;
      totals.reach += k.reach;
      totals.clicks += k.clicks;
      totals.leads += k.leads;
      totals.conversions += k.conversions;
      totals.revenue += k.revenue;
      return {
        _id: c._id,
        campaignName: c.campaignName,
        platform: c.platform,
        status: c.status,
        executionMode: c.executionMode,
        dailyBudget: c.dailyBudget,
        ...k,
      };
    });

    const summary = {
      ...totals,
      spend: +totals.spend.toFixed(2),
      cpc: totals.clicks > 0 ? +(totals.spend / totals.clicks).toFixed(2) : 0,
      cpm: totals.impressions > 0 ? +((totals.spend / totals.impressions) * 1000).toFixed(2) : 0,
      ctr: totals.impressions > 0 ? +((totals.clicks / totals.impressions) * 100).toFixed(2) : 0,
      cpl: totals.leads > 0 ? +(totals.spend / totals.leads).toFixed(2) : 0,
      cpa: totals.conversions > 0 ? +(totals.spend / totals.conversions).toFixed(2) : 0,
      roas: totals.spend > 0 && totals.revenue > 0 ? +(totals.revenue / totals.spend).toFixed(2) : 0,
    };

    return res.json({ success: true, summary, comparison });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/recommendations', async (req, res) => {
  try {
    const [all, logs] = await Promise.all([
      AdRecommendation.find({ workspaceId: req.workspaceId }).sort({ createdAt: -1 }).limit(100).lean(),
      AdOptimizationLog.find({ workspaceId: req.workspaceId }).sort({ timestamp: -1 }).limit(100).lean(),
    ]);
    return res.json({
      success: true,
      // Explicitly separate unexecuted recommendations from executed actions
      recommendations: all.filter((r) => !r.isExecuted),
      executedActions: all.filter((r) => r.isExecuted),
      auditLogs: logs,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/recommendations/generate', async (req, res) => {
  try {
    const campaigns = await AdCampaign.find({ workspaceId: req.workspaceId }).lean();
    const created = [];

    for (const c of campaigns) {
      const k = computeCampaignKpis(c);
      if (k.impressions >= 1000 && k.ctr < 1.0) {
        const rec = await AdRecommendation.create({
          workspaceId: req.workspaceId,
          campaignId: c._id,
          type: 'CREATIVE',
          severity: 'HIGH',
          title: `Refresh ad creative for "${c.campaignName}"`,
          rationale: `Observed CTR is ${k.ctr}% across ${k.impressions} impressions (below 1.0% benchmark). Recommendation only — no changes executed.`,
          currentValue: { ctr: k.ctr, headline: c.adCopy?.headline || '' },
          proposedValue: { action: 'TEST_NEW_HEADLINE_AND_VISUAL' },
          status: 'PENDING',
          isExecuted: false,
        });
        created.push(rec);
      }
      if (k.spend > 0 && c.targetCpa > 0 && k.cpa > c.targetCpa * 1.4) {
        const proposedBudget = Math.max(10, Math.round(c.dailyBudget * 0.75));
        const rec = await AdRecommendation.create({
          workspaceId: req.workspaceId,
          campaignId: c._id,
          type: 'BUDGET',
          severity: 'HIGH',
          title: `Reduce daily budget for "${c.campaignName}"`,
          rationale: `Observed CPA (${k.cpa}) exceeds target CPA (${c.targetCpa}) by >40%. Requires explicit client authorization to execute.`,
          currentValue: { dailyBudget: c.dailyBudget, cpa: k.cpa },
          proposedValue: { dailyBudget: proposedBudget },
          status: 'PENDING',
          isExecuted: false,
        });
        created.push(rec);
      }
      if (k.roas >= 3.0 && k.conversions >= 3) {
        const proposedBudget = Math.round(c.dailyBudget * 1.2);
        const rec = await AdRecommendation.create({
          workspaceId: req.workspaceId,
          campaignId: c._id,
          type: 'BUDGET',
          severity: 'MEDIUM',
          title: `Scale winning campaign "${c.campaignName}" by 20%`,
          rationale: `Observed ROAS is ${k.roas}x with ${k.conversions} conversions. Proposed budget increase requires client approval.`,
          currentValue: { dailyBudget: c.dailyBudget, roas: k.roas },
          proposedValue: { dailyBudget: proposedBudget },
          status: 'PENDING',
          isExecuted: false,
        });
        created.push(rec);
      }
    }

    return res.status(201).json({
      success: true,
      note: 'Recommendations generated only. Zero budgets or campaigns were modified.',
      recommendations: created,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/recommendations/:id/approve-execute', async (req, res) => {
  try {
    const { authorized } = req.body || {};
    if (authorized !== true) {
      return res.status(403).json({
        success: false,
        code: 'CLIENT_AUTHORIZATION_REQUIRED',
        message: 'Explicit client authorization (authorized: true) is required to execute any optimization recommendation.',
      });
    }

    const rec = await AdRecommendation.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!rec) return res.status(404).json({ success: false, message: 'Recommendation not found.' });
    if (rec.isExecuted) {
      return res.json({ success: true, duplicate: true, recommendation: rec });
    }

    const campaign = await AdCampaign.findOne({ _id: rec.campaignId, workspaceId: req.workspaceId });
    if (!campaign) return res.status(404).json({ success: false, message: 'Linked campaign not found.' });

    const prevBudget = campaign.dailyBudget;
    if (rec.type === 'BUDGET' && rec.proposedValue?.dailyBudget) {
      const nextBudget = Number(rec.proposedValue.dailyBudget);
      campaign.dailyBudget = nextBudget;
      campaign.budgetApproval = {
        ...(campaign.budgetApproval?.toObject ? campaign.budgetApproval.toObject() : campaign.budgetApproval || {}),
        approvedBudget: nextBudget,
        pendingBudget: null,
        approvedBy: req.user?.email || 'client',
        approvedAt: new Date(),
      };
      campaign.changeHistory.push({
        action: 'RECOMMENDATION_EXECUTED',
        field: 'dailyBudget',
        previousValue: prevBudget,
        newValue: nextBudget,
        actor: req.user?.email || 'client',
        reason: rec.title,
      });
      await campaign.save();
    }

    rec.status = 'EXECUTED';
    rec.isExecuted = true;
    rec.reviewedBy = req.user?.email || 'client';
    rec.reviewedAt = new Date();
    rec.executedBy = req.user?.email || 'client';
    rec.executedAt = new Date();
    await rec.save();

    await logAdAction({
      workspaceId: campaign.workspaceId,
      campaignId: campaign._id,
      ruleTriggered: 'RECOMMENDATION_EXECUTED',
      actionTaken: rec.title,
      previousValue: prevBudget,
      newValue: campaign.dailyBudget,
      rationale: rec.rationale,
      actorEmail: req.user?.email,
    });

    return res.json({ success: true, recommendation: rec, campaign });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/recommendations/:id/reject', async (req, res) => {
  try {
    const rec = await AdRecommendation.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspaceId, isExecuted: false },
      { $set: { status: 'REJECTED', reviewedBy: req.user?.email || 'client', reviewedAt: new Date() } },
      { new: true }
    );
    if (!rec) return res.status(404).json({ success: false, message: 'Pending recommendation not found.' });
    return res.json({ success: true, recommendation: rec });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

export default router;
