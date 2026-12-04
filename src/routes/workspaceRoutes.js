import express from 'express';
import mongoose from 'mongoose';
import { Workspace } from '../models/Workspace.js';
import { Wallet } from '../models/Wallet.js';
import { Lead } from '../models/Lead.js';
import { User } from '../models/User.js';
import { GtmStrategy } from '../models/GtmStrategy.js';
import { BusinessBrain } from '../models/BusinessBrain.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { CallLog } from '../models/CallLog.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { AdCreative } from '../models/AdCreative.js';
import { AdOptimizationLog } from '../models/AdOptimizationLog.js';
import { AgentActivityLog } from '../models/AgentActivityLog.js';
import { AiBriefing } from '../models/AiBriefing.js';
import { CeoBriefing } from '../models/CeoBriefing.js';
import { Appointment } from '../models/Appointment.js';
import { CalendarConfig } from '../models/CalendarConfig.js';
import { DncRecord } from '../models/DncRecord.js';
import { DomainWarmup } from '../models/DomainWarmup.js';
import { DripSequence } from '../models/DripSequence.js';
import { IntegrationConfig } from '../models/IntegrationConfig.js';
import { JournalistPitch } from '../models/JournalistPitch.js';
import { SocialAccountConfig } from '../models/SocialAccountConfig.js';
import { SocialPost } from '../models/SocialPost.js';
import { VoiceAgentConfig } from '../models/VoiceAgentConfig.js';
import { A2PRegistration } from '../models/A2PRegistration.js';
import { AuditLog } from '../models/AuditLog.js';
import { authMiddleware, verifyWorkspaceAccess, requireSuperAdmin } from '../middleware/auth.js';
import { WalletLedgerService } from '../services/billing/WalletLedgerService.js';

const router = express.Router();

// GET /api/workspaces - List all workspaces enriched with metrics and actual features
router.get('/', authMiddleware, async (req, res) => {
  try {
    // Multi-tenant isolation: Superadmin can inspect all, client owners receive strictly their single bound workspace
    const isSuperAdmin = req.user && (req.user.role === 'superadmin' || req.user.isSuperAdmin);
    let query = {};
    if (!isSuperAdmin && req.user) {
      const boundWs = await Workspace.findOne({
        $or: [
          ...(req.user.workspaceId ? [{ _id: req.user.workspaceId }] : []),
          ...(req.user._id ? [{ ownerId: req.user._id }] : []),
          ...(req.user.email ? [{ ownerEmail: req.user.email }] : []),
        ],
      });
      query = boundWs ? { _id: boundWs._id } : (req.user.workspaceId ? { _id: req.user.workspaceId } : { _id: new mongoose.Types.ObjectId() });
    }

    const rawWorkspaces = await Workspace.find(query).sort({ createdAt: -1 }).lean();

    const workspaces = await Promise.all(
      rawWorkspaces.map(async (ws) => {
        const [leadCount, scrapedLeadsCount, wallet, ownerUser] = await Promise.all([
          Lead.countDocuments({ workspaceId: ws._id }),
          Lead.countDocuments({ workspaceId: ws._id, source: 'Scraper' }),
          Wallet.findOne({ workspaceId: ws._id }).lean(),
          User.findOne({ workspaceId: ws._id }).lean(),
        ]);

        const hiredCount = ws.hiredAgents ? ws.hiredAgents.filter((a) => a.active).length : 0;
        const txs = wallet?.transactions || [];

        const totalPaidUSD = +txs
          .filter((t) => t.type === 'CREDIT' || t.type === 'BONUS')
          .reduce((acc, t) => acc + (t.amountUSD || 0), 0)
          .toFixed(2);

        const totalSpentUSD = +txs
          .filter((t) => t.type === 'DEBIT')
          .reduce((acc, t) => acc + (t.amountUSD || 0), 0)
          .toFixed(2);

        return {
          ...ws,
          dedicatedCallerId: ws.dedicatedCallerId || (ws.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
          ownerEmail: ws.ownerEmail || ownerUser?.email || '',
          ownerName: ws.ownerName || ownerUser?.name || '',
          leadCount: leadCount || 0,
          scrapedLeadsCount: scrapedLeadsCount || 0,
          walletBalanceUSD: wallet ? wallet.balanceUSD : 0,
          totalPaidUSD,
          totalSpentUSD,
          recentTransactions: txs.slice(-5).reverse(),
          hiredAgentsCount: hiredCount,
          features: {
            speedToLeadVoice: true,
            omnichannelComms: true,
            leadScraper: true,
            aiCSuite: ws.operatingMode === 'AI_COMPANY' || hiredCount > 0,
            socialStudio: ws.operatingMode === 'AI_COMPANY' || (ws.hiredAgents || []).some((a) => a.agentRole === 'CMO' && a.active),
            adOptimizer: ws.operatingMode === 'AI_COMPANY' || (ws.hiredAgents || []).some((a) => a.agentRole === 'CMO' && a.active),
            financialRevOps: ws.operatingMode === 'AI_COMPANY' || (ws.hiredAgents || []).some((a) => a.agentRole === 'CFO' && a.active),
          },
        };
      })
    );

    return res.json({ success: true, workspaces });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/workspaces/:id - Get single workspace
router.get('/:id', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspace = await Workspace.findById(req.params.id);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }
    const [wallet, ownerUser] = await Promise.all([
      Wallet.findOne({ workspaceId: workspace._id }),
      User.findOne({ workspaceId: workspace._id }).lean(),
    ]);
    const enrichedWs = {
      ...workspace.toObject(),
      dedicatedCallerId: workspace.dedicatedCallerId || (workspace.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
      ownerEmail: workspace.ownerEmail || ownerUser?.email || '',
      ownerName: workspace.ownerName || ownerUser?.name || '',
    };
    return res.json({ success: true, workspace: enrichedWs, wallet });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/workspaces - Create new workspace
router.post('/', authMiddleware, async (req, res) => {
  try {
    const isSuperAdmin = req.user && (req.user.role === 'superadmin' || req.user.isSuperAdmin);

    // Strict 1:1 Client-to-Business Lock (Layer 2 - API Level)
    if (!isSuperAdmin && req.user) {
      const existingWorkspace = await Workspace.findOne({
        $or: [
          ...(req.user.workspaceId ? [{ _id: req.user.workspaceId }] : []),
          ...(req.user._id ? [{ ownerId: req.user._id }] : []),
          ...(req.user.email ? [{ ownerEmail: req.user.email }] : []),
        ],
      });
      if (existingWorkspace) {
        return res.status(403).json({
          success: false,
          code: 'SINGLE_WORKSPACE_LIMIT_REACHED',
          error: 'Each client account is strictly limited to one business workspace. Register a separate account to manage another business.',
        });
      }
    }

    const { name, industry, domain, operatingMode, branding, businessCategory, businessModelDescription, dedicatedCallerId, baseCountry, billingCountry, gstin } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Workspace name is required' });
    }

    const finalCountry = (billingCountry || baseCountry || 'IN').toUpperCase();
    const slugBase = name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;
    const assignedCallerId = dedicatedCallerId || (finalCountry === 'IN' ? '+918047192837' : '+15129876543');

    const workspace = await Workspace.create({
      name,
      domain: domain || '',
      slug,
      industry: industry || 'B2B',
      businessCategory: businessCategory || '',
      businessModelDescription: businessModelDescription || '',
      operatingMode: operatingMode || 'AI_COMPANY',
      baseCountry: finalCountry,
      billingCountry: finalCountry,
      billingRegion: finalCountry === 'IN' ? 'IN' : 'GLOBAL',
      currency: finalCountry === 'IN' ? 'INR' : 'USD',
      paymentGateway: finalCountry === 'IN' ? 'razorpay' : 'stripe',
      gstin: gstin || '',
      dedicatedCallerId: assignedCallerId,
      ownerId: req.user ? req.user._id : null,
      ownerRole: isSuperAdmin ? 'superadmin' : 'client',
      ownerEmail: req.user ? req.user.email : '',
      ownerName: req.user ? req.user.name : '',
      branding: branding || {
        primaryColor: '#06B6D4',
        secondaryColor: '#10B981',
        companyName: name,
      },
    });

    // Link user to this workspace if not already linked
    if (req.user && req.user._id && !isSuperAdmin) {
      await User.findByIdAndUpdate(req.user._id, { workspaceId: workspace._id });
    }

    // Initialize wallet
    const wallet = await Wallet.create({
      workspaceId: workspace._id,
      balanceUSD: 50.0,
      transactions: [
        {
          type: 'BONUS',
          amountUSD: 50.0,
          description: 'New Workspace Launch Credits',
          referenceId: `NEW_WS_${Date.now()}`,
        },
      ],
    });

    return res.status(201).json({ success: true, workspace, wallet });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.ownerId) {
      return res.status(403).json({
        success: false,
        code: 'SINGLE_WORKSPACE_LIMIT_REACHED',
        error: 'Each client account is strictly limited to one business workspace. Register a separate account to manage another business.',
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/workspaces/:id - Update workspace details
router.put('/:id', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const isSuperAdmin = req.user && (req.user.role === 'superadmin' || req.user.isSuperAdmin);
    const existing = await Workspace.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    // Strict Mutation Guard: Clients can NEVER mutate privileged tenancy/billing/role fields
    if (!isSuperAdmin) {
      if (
        (req.body.currency && req.body.currency !== existing.currency) ||
        (req.body.billingRegion && req.body.billingRegion !== existing.billingRegion) ||
        (req.body.paymentGateway && req.body.paymentGateway !== existing.paymentGateway)
      ) {
        return res.status(403).json({
          success: false,
          code: 'REGION_CURRENCY_LOCKED',
          error: 'Workspace regional currency and payment gateway are immutable for client accounts.',
        });
      }
    }

    const { name, industry, domain, operatingMode, branding, logo, businessCategory, businessModelDescription, gstin } = req.body;
    const updateData = {};

    if (name !== undefined && typeof name === 'string') updateData.name = name;
    if (industry !== undefined && typeof industry === 'string') updateData.industry = industry;
    if (domain !== undefined && typeof domain === 'string') updateData.domain = domain;
    if (businessCategory !== undefined && typeof businessCategory === 'string') updateData.businessCategory = businessCategory;
    if (businessModelDescription !== undefined && typeof businessModelDescription === 'string') updateData.businessModelDescription = businessModelDescription;
    if (operatingMode && ['TOOL', 'AI_COMPANY'].includes(operatingMode)) updateData.operatingMode = operatingMode;
    if (logo !== undefined && typeof logo === 'string') updateData.logo = logo;
    if (branding && typeof branding === 'object' && !Array.isArray(branding)) updateData.branding = branding;
    if (gstin !== undefined && typeof gstin === 'string') updateData.gstin = gstin;
    if (req.body.byocEnabled !== undefined) updateData.byocEnabled = Boolean(req.body.byocEnabled);
    if (req.body.ownerPhone !== undefined && typeof req.body.ownerPhone === 'string') updateData.ownerPhone = req.body.ownerPhone;
    if (req.body.dedicatedCallerId !== undefined && typeof req.body.dedicatedCallerId === 'string') updateData.dedicatedCallerId = req.body.dedicatedCallerId;

    if (isSuperAdmin) {
      if (req.body.baseCountry !== undefined) updateData.baseCountry = req.body.baseCountry;
      if (req.body.billingCountry !== undefined) updateData.billingCountry = req.body.billingCountry;
      if (req.body.billingRegion !== undefined) updateData.billingRegion = req.body.billingRegion;
      if (req.body.currency !== undefined) updateData.currency = req.body.currency;
      if (req.body.paymentGateway !== undefined) updateData.paymentGateway = req.body.paymentGateway;
    }

    const workspace = await Workspace.findByIdAndUpdate(req.params.id, updateData, { new: true });
    return res.json({ success: true, workspace });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/workspaces/:id/billing-region - Super Admin override endpoint for billing region
router.put('/:id/billing-region', authMiddleware, async (req, res) => {
  try {
    const isSuperAdmin = req.user && (req.user.role === 'superadmin' || req.user.isSuperAdmin);
    if (!isSuperAdmin) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_SUPERADMIN_REQUIRED',
        message: 'Only Super Admin can override tenant billing region and currency.',
      });
    }

    const { billingCountry, billingRegion, currency, paymentGateway } = req.body;
    const targetCountry = (billingCountry || (billingRegion === 'IN' ? 'IN' : 'US')).toUpperCase();
    const targetRegion = billingRegion || (targetCountry === 'IN' ? 'IN' : 'GLOBAL');
    const targetCurrency = currency || (targetRegion === 'IN' ? 'INR' : 'USD');
    const targetGateway = paymentGateway || (targetRegion === 'IN' ? 'razorpay' : 'stripe');

    const workspace = await Workspace.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          billingCountry: targetCountry,
          billingRegion: targetRegion,
          currency: targetCurrency,
          paymentGateway: targetGateway,
          baseCountry: targetCountry,
        },
      },
      { new: true }
    );

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    // Audit log
    await AuditLog.create({
      adminEmail: req.user.email,
      adminName: req.user.name || 'Super Admin',
      actionType: 'BILLING_REGION_OVERRIDE',
      targetWorkspaceId: workspace._id,
      targetWorkspaceName: workspace.name,
      details: `Super Admin overrode billing region to ${targetRegion} (${targetCountry}, ${targetCurrency}, ${targetGateway})`,
      metadata: {
        newCountry: targetCountry,
        newRegion: targetRegion,
        newCurrency: targetCurrency,
        newGateway: targetGateway,
      },
    }).catch(() => null);

    return res.json({ success: true, workspace });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/workspaces/:id/operating-mode - Toggle operating mode
router.patch('/:id/operating-mode', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const { operatingMode } = req.body;
    if (!['TOOL', 'AI_COMPANY'].includes(operatingMode)) {
      return res.status(400).json({ success: false, message: 'Invalid operatingMode. Must be TOOL or AI_COMPANY.' });
    }

    const workspace = await Workspace.findByIdAndUpdate(
      req.params.id,
      { operatingMode },
      { new: true }
    );

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    // Emit socket event if io is attached
    if (req.app.get('io')) {
      req.app.get('io').to(req.params.id).emit('operatingModeUpdated', {
        workspaceId: workspace._id,
        operatingMode: workspace.operatingMode,
      });
    }

    return res.json({ success: true, workspace });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/workspaces/:id/superadmin-manage - Master control for superadmin over workspace features
router.patch('/:id/superadmin-manage', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { operatingMode, planTier, hiredAgents, addCreditsUSD } = req.body;
    const updateObj = {};

    if (operatingMode) updateObj.operatingMode = operatingMode;
    if (planTier) {
      updateObj['subscription.planTier'] = planTier;
    }
    if (hiredAgents && Array.isArray(hiredAgents)) {
      updateObj.hiredAgents = hiredAgents;
    }

    const workspace = await Workspace.findByIdAndUpdate(req.params.id, updateObj, { new: true });
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    let updatedWallet = null;
    if (addCreditsUSD && Number(addCreditsUSD) > 0) {
      const refId = `ADMIN_GRANT_${workspace._id}_${Date.now()}`;
      const creditResult = await WalletLedgerService.recordCredit({
        workspaceId: workspace._id,
        amountUSD: Number(addCreditsUSD),
        description: 'Super Admin Courtesy Credit Grant',
        referenceId: refId,
        gateway: 'SUPERADMIN_DIRECT',
        actorType: 'SUPERADMIN',
        actorId: req.user._id,
        metadata: { actorEmail: req.user.email },
      });
      updatedWallet = creditResult.wallet || (await Wallet.findOne({ workspaceId: workspace._id }));
    }

    return res.json({ success: true, workspace, wallet: updatedWallet });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/workspaces/:id/stats - Workspace dashboard metrics
router.get('/:id/stats', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId || req.params.id;
    const [totalLeads, leadsByStage, wallet] = await Promise.all([
      Lead.countDocuments({ workspaceId }),
      Lead.aggregate([
        { $match: { workspaceId: new (await import('mongoose')).default.Types.ObjectId(workspaceId) } },
        { $group: { _id: '$stage', count: { $sum: 1 } } },
      ]),
      Wallet.findOne({ workspaceId }),
    ]);

    const stageCounts = {
      Prospect: 0,
      Contacted: 0,
      Qualified: 0,
      Demo_Booked: 0,
      Won: 0,
      Lost: 0,
    };

    leadsByStage.forEach((item) => {
      if (item._id && stageCounts[item._id] !== undefined) {
        stageCounts[item._id] = item.count;
      }
    });

    const wonLeads = stageCounts.Won || 0;
    const conversionRate = totalLeads > 0 ? ((wonLeads / totalLeads) * 100).toFixed(1) : 0;
    const pipelineValue = (stageCounts.Qualified * 1200) + (stageCounts.Demo_Booked * 3500) + (stageCounts.Won * 8500);

    return res.json({
      success: true,
      stats: {
        totalLeads,
        stageCounts,
        conversionRate,
        pipelineValue,
        walletBalance: wallet ? wallet.balanceUSD : 0,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/workspaces/:id/purge-account
 * Completely deletes all MongoDB documents related to a client workspace
 * (Workspaces, GTM Strategies, BusinessBrain, Leads, Conversations, Messages, CallLogs, Ads, Appointments, etc.)
 * Resets the account completely so it can be re-onboarded cleanly.
 */
router.delete('/:id/purge-account', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspaceId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    // Permission check: only superadmin or the workspace owner can purge
    if (req.user && req.user.role !== 'superadmin' && req.user.workspaceId?.toString() !== workspaceId) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only purge your own workspace' });
    }

    const ws = await Workspace.findById(workspaceId);
    if (!ws) {
      return res.status(404).json({ success: false, message: 'Workspace not found in database' });
    }

    const wsName = ws.name;

    // Concurrently purge all linked collections in MongoDB Atlas
    const [
      delStrategy,
      delBrain,
      delLeads,
      delConv,
      delMessages,
      delCalls,
      delAds,
      delCreatives,
      delAdLogs,
      delAgentLogs,
      delBriefings,
      delCeoBriefings,
      delAppointments,
      delCalConfig,
      delDnc,
      delWarmup,
      delDrips,
      delIntegrations,
      delPitches,
      delSocialConfigs,
      delSocialPosts,
      delVoiceConfigs,
      delA2P,
      delWallet,
      delWorkspace,
    ] = await Promise.all([
      GtmStrategy.deleteMany({ workspaceId }),
      BusinessBrain.deleteMany({ workspaceId }),
      Lead.deleteMany({ workspaceId }),
      Conversation.deleteMany({ workspaceId }),
      Message.deleteMany({ workspaceId }),
      CallLog.deleteMany({ workspaceId }),
      AdCampaign.deleteMany({ workspaceId }),
      AdCreative.deleteMany({ workspaceId }),
      AdOptimizationLog.deleteMany({ workspaceId }),
      AgentActivityLog.deleteMany({ workspaceId }),
      AiBriefing.deleteMany({ workspaceId }),
      CeoBriefing.deleteMany({ workspaceId }),
      Appointment.deleteMany({ workspaceId }),
      CalendarConfig.deleteMany({ workspaceId }),
      DncRecord.deleteMany({ workspaceId }),
      DomainWarmup.deleteMany({ workspaceId }),
      DripSequence.deleteMany({ workspaceId }),
      IntegrationConfig.deleteMany({ workspaceId }),
      JournalistPitch.deleteMany({ workspaceId }),
      SocialAccountConfig.deleteMany({ workspaceId }),
      SocialPost.deleteMany({ workspaceId }),
      VoiceAgentConfig.deleteMany({ workspaceId }),
      A2PRegistration.deleteMany({ workspaceId }),
      Wallet.deleteMany({ workspaceId }),
      Workspace.deleteOne({ _id: workspaceId }),
    ]);

    // Unbind any linked non-superadmin User so they can be reassigned or re-onboard
    await User.updateMany(
      { workspaceId, role: { $ne: 'superadmin' } },
      { $set: { workspaceId: null, onboardingCompleted: false } }
    );

    console.log(`[WorkspaceRoutes] 🗑️ PURGED all MongoDB Atlas records for workspace "${wsName}" (${workspaceId})`);

    return res.json({
      success: true,
      message: `Successfully purged all MongoDB data for workspace "${wsName}". You can now re-onboard from scratch.`,
      purgedSummary: {
        workspaceName: wsName,
        workspaceId,
        strategies: delStrategy.deletedCount,
        businessBrain: delBrain.deletedCount,
        leads: delLeads.deletedCount,
        conversations: delConv.deletedCount,
        messages: delMessages.deletedCount,
        callLogs: delCalls.deletedCount,
        adCampaigns: delAds.deletedCount,
        adCreatives: delCreatives.deletedCount,
        adLogs: delAdLogs.deletedCount,
        agentLogs: delAgentLogs.deletedCount,
        briefings: delBriefings.deletedCount + delCeoBriefings.deletedCount,
        appointments: delAppointments.deletedCount,
        wallet: delWallet.deletedCount,
        workspace: delWorkspace.deletedCount,
      },
    });
  } catch (error) {
    console.error('[WorkspaceRoutes] Purge workspace error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/workspaces/:id/reset-onboarding
 * Resets the onboarding status and strategy while keeping the workspace structure
 * (Ideal for re-running URL crawling, strategy generation, and AI workforce setup)
 */
router.post('/:id/reset-onboarding', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspaceId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    if (req.user && req.user.role !== 'superadmin' && req.user.workspaceId?.toString() !== workspaceId) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const ws = await Workspace.findById(workspaceId);
    if (!ws) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    // Delete active strategy and reset brain
    await Promise.all([
      GtmStrategy.deleteMany({ workspaceId }),
      BusinessBrain.deleteMany({ workspaceId }),
      Lead.deleteMany({ workspaceId }),
      Conversation.deleteMany({ workspaceId }),
      Message.deleteMany({ workspaceId }),
      CallLog.deleteMany({ workspaceId }),
    ]);

    // Reset workspace flags
    ws.onboardingCompleted = false;
    ws.currentStrategyId = null;
    ws.businessUrl = '';
    ws.industry = '';
    ws.businessCategory = '';
    ws.businessModelDescription = '';
    ws.tagLine = '';
    await ws.save();

    return res.json({
      success: true,
      message: `Workspace "${ws.name}" has been reset. Onboarding is unlocked for re-testing.`,
      workspace: ws,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
