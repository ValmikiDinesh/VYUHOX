import express from 'express';
import mongoose from 'mongoose';
import { Workspace } from '../models/Workspace.js';
import { WorkspaceMembership, ROLE_PERMISSIONS, getEffectivePermissions } from '../models/WorkspaceMembership.js';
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
import { Quote } from '../models/Quote.js';
import { VerifiedReview } from '../models/VerifiedReview.js';
import { WorkspaceAsset } from '../models/WorkspaceAsset.js';
import { SeoAuditReport } from '../models/SeoAuditReport.js';
import { PlaybookExecutionLog } from '../models/PlaybookExecutionLog.js';
import { RevenuePlaybookConfig } from '../models/RevenuePlaybookConfig.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { authMiddleware, verifyWorkspaceAccess, requireSuperAdmin } from '../middleware/auth.js';
import { escapeRegExp } from '../middleware/security.js';
import { WalletLedgerService } from '../services/billing/WalletLedgerService.js';

const router = express.Router();

// GET /api/workspaces - List all workspaces enriched with metrics and actual features
router.get('/', authMiddleware, async (req, res) => {
  try {
    // Multi-tenant isolation: Superadmin inspects all; regular users receive owned workspace + ACTIVE WorkspaceMemberships
    const isSuperAdmin = req.user && (req.user.role === 'superadmin' || req.user.isSuperAdmin);
    let query = {};
    const membershipMap = new Map();
    if (!isSuperAdmin && req.user) {
      const [boundWs, activeMemberships] = await Promise.all([
        Workspace.find({
          $or: [
            ...(req.user.workspaceId ? [{ _id: req.user.workspaceId }] : []),
            ...(req.user._id ? [{ ownerId: req.user._id }] : []),
            ...(req.user.email ? [{ ownerEmail: req.user.email }] : []),
          ],
        }).select('_id').lean(),
        WorkspaceMembership.find({ userId: req.user._id, status: 'ACTIVE' }).select('workspaceId role permissions').lean(),
      ]);

      const wsIds = new Set();
      for (const w of boundWs) wsIds.add(w._id.toString());
      for (const m of activeMemberships) {
        const idStr = m.workspaceId.toString();
        wsIds.add(idStr);
        membershipMap.set(idStr, { role: m.role, permissions: getEffectivePermissions(m.role, m.permissions) });
      }
      query = wsIds.size > 0 ? { _id: { $in: Array.from(wsIds) } } : { _id: new mongoose.Types.ObjectId() };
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

        const wsMembership = membershipMap.get(ws._id.toString());
        const effectiveRole = isSuperAdmin
          ? 'superadmin'
          : (wsMembership?.role || (req.user?.role === 'workspace_owner' ? 'owner' : 'viewer'));
        const effectivePerms = isSuperAdmin
          ? ROLE_PERMISSIONS.owner
          : (wsMembership?.permissions || ROLE_PERMISSIONS[effectiveRole] || []);

        return {
          ...ws,
          membershipRole: effectiveRole,
          permissions: effectivePerms,
          dedicatedCallerId: ws.dedicatedCallerId || '',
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
      dedicatedCallerId: workspace.dedicatedCallerId || '',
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
    const assignedCallerId = dedicatedCallerId || '';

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
        primaryColor: '#18B77E',
        secondaryColor: '#10B981',
        companyName: name,
      },
    });

    // Link user to this workspace if not already linked
    if (req.user && req.user._id && !isSuperAdmin) {
      await User.findByIdAndUpdate(req.user._id, { workspaceId: workspace._id });
    }

    // Ensure owner WorkspaceMembership exists for unified RBAC & team management
    if (req.user && req.user._id) {
      await WorkspaceMembership.findOneAndUpdate(
        { workspaceId: workspace._id, userId: req.user._id },
        {
          $setOnInsert: {
            workspaceId: workspace._id,
            userId: req.user._id,
            email: (req.user.email || '').toLowerCase(),
            role: 'owner',
            permissions: ROLE_PERMISSIONS.owner,
            status: 'ACTIVE',
            joinedAt: new Date(),
          },
        },
        { upsert: true }
      );
    }

    // Initialize wallet at $0.00 (consistent with signup policy; credits added via verified checkout or admin adjustment)
    const wallet = await Wallet.create({
      workspaceId: workspace._id,
      balanceUSD: 0.0,
      transactions: [],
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
    if (req.body.autonomyLevel !== undefined) {
      const parsedLevel = typeof req.body.autonomyLevel === 'string'
        ? parseInt(req.body.autonomyLevel.replace(/^L/i, ''), 10)
        : Number(req.body.autonomyLevel);
      if (Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 5) {
        updateData.autonomyLevel = parsedLevel;
      }
    }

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
        gateway: 'MANUAL_SUPERADMIN',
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
      delQuotes,
      delReviews,
      delAssets,
      delSeoAudits,
      delPlaybookLogs,
      delPlaybookConfigs,
      delPaymentOrders,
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
      Quote.deleteMany({ workspaceId }),
      VerifiedReview.deleteMany({ workspaceId }),
      WorkspaceAsset.deleteMany({ workspaceId }),
      SeoAuditReport.deleteMany({ workspaceId }),
      PlaybookExecutionLog.deleteMany({ workspaceId }),
      RevenuePlaybookConfig.deleteMany({ workspaceId }),
      PaymentOrder.deleteMany({ workspaceId }),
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

/**
 * GET /api/workspaces/:id/pulse
 * End-to-End 6-Stage GTM Lifecycle Pulse, Readiness Telemetry & Deterministic Next-Best-Action.
 * Strictly scoped to authenticated workspaceId with zero fabricated metrics.
 */
router.get('/:id/pulse', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspaceId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    const wsObjectId = new mongoose.Types.ObjectId(workspaceId);
    const workspace = await Workspace.findById(wsObjectId).lean();
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const now = new Date();
    const [
      brain,
      activeStrategy,
      totalLeads,
      verifiedLeads,
      openConversations,
      unreadConversations,
      voiceCallsCount,
      integrationConfig,
      quotesCount,
      paidQuotesCount,
      upcomingBookings,
      reviewsCount,
      assetsCount,
      postsCount,
      activeCampaignsCount,
      totalCampaignsCount,
      latestSeoAudit,
      seoAuditsCount,
      wallet,
    ] = await Promise.all([
      BusinessBrain.findOne({ workspaceId: wsObjectId }).select('_id crawlEngineUsed visualBrandKit strategyPasses').lean(),
      GtmStrategy.findOne({ workspaceId: wsObjectId }).sort({ createdAt: -1 }).select('_id status targetUrl').lean(),
      Lead.countDocuments({ workspaceId: wsObjectId }),
      Lead.countDocuments({ workspaceId: wsObjectId, email: { $ne: '' } }),
      Conversation.countDocuments({ workspaceId: wsObjectId }),
      Conversation.countDocuments({ workspaceId: wsObjectId, unreadCount: { $gt: 0 } }),
      CallLog.countDocuments({ workspaceId: wsObjectId }),
      IntegrationConfig.findOne({ workspaceId: wsObjectId }).lean(),
      Quote.countDocuments({ workspaceId: wsObjectId }),
      Quote.countDocuments({ workspaceId: wsObjectId, status: 'PAID' }),
      Appointment.countDocuments({ workspaceId: wsObjectId, startTime: { $gte: now }, status: { $ne: 'CANCELLED' } }),
      VerifiedReview.countDocuments({ workspaceId: wsObjectId }),
      WorkspaceAsset.countDocuments({ workspaceId: wsObjectId, status: { $ne: 'DELETED' } }),
      SocialPost.countDocuments({ workspaceId: wsObjectId }),
      AdCampaign.countDocuments({ workspaceId: wsObjectId, status: 'ACTIVE' }),
      AdCampaign.countDocuments({ workspaceId: wsObjectId }),
      SeoAuditReport.findOne({ workspaceId: wsObjectId }).sort({ crawledAt: -1 }).select('technicalScore aeoAnalysis url crawledAt').lean(),
      SeoAuditReport.countDocuments({ workspaceId: wsObjectId }),
      Wallet.findOne({ workspaceId: wsObjectId }).select('balanceUSD').lean(),
    ]);

    const brainReady = Boolean(brain || activeStrategy || workspace.onboardingCompleted);
    const leadsReady = totalLeads > 0;
    const engagementReady = openConversations > 0 || voiceCallsCount > 0;
    const revenueReady = quotesCount > 0 || upcomingBookings > 0 || reviewsCount > 0;
    const creativeGrowthReady = assetsCount > 0 || postsCount > 0 || totalCampaignsCount > 0;
    const seoAeoReady = seoAuditsCount > 0;

    let connectedChannels = 0;
    if (integrationConfig) {
      if (integrationConfig.whatsapp?.accessToken || integrationConfig.whatsapp?.enabled) connectedChannels++;
      if (integrationConfig.smtp?.host || integrationConfig.resend?.apiKey) connectedChannels++;
      if (integrationConfig.twilio?.accountSid || integrationConfig.exotel?.apiKey) connectedChannels++;
    }

    const stages = [
      {
        id: 'brain_strategy',
        step: 1,
        title: 'Brand Brain & Strategy',
        shortLabel: 'Brain & Strategy',
        completed: brainReady,
        metric: brainReady ? '4-Pass Active' : 'Setup Pending',
        targetTab: brainReady ? 'strategy' : 'onboarding',
      },
      {
        id: 'waterfall_leads',
        step: 2,
        title: 'Waterfall Pipeline & CRM',
        shortLabel: 'Pipeline & CRM',
        completed: leadsReady,
        metric: `${totalLeads} Leads (${verifiedLeads} Verified)`,
        count: totalLeads,
        targetTab: 'leads',
      },
      {
        id: 'omnichannel_voice',
        step: 3,
        title: 'Omnichannel & Voice',
        shortLabel: 'Inbox & Voice',
        completed: engagementReady,
        metric: `${openConversations} Threads • ${voiceCallsCount} Calls`,
        count: openConversations + voiceCallsCount,
        targetTab: openConversations > 0 ? 'inbox' : 'voice',
      },
      {
        id: 'playbooks_quotes',
        step: 4,
        title: 'Playbooks, Quotes & Bookings',
        shortLabel: 'Revenue Playbooks',
        completed: revenueReady,
        metric: `${quotesCount} Quotes • ${upcomingBookings} Bookings`,
        count: quotesCount + upcomingBookings,
        targetTab: 'playbooks',
      },
      {
        id: 'creative_ads',
        step: 5,
        title: 'Creative & Paid Growth',
        shortLabel: 'Creative & Ads',
        completed: creativeGrowthReady,
        metric: `${assetsCount + postsCount} Creatives • ${activeCampaignsCount} Live Ads`,
        count: assetsCount + totalCampaignsCount,
        targetTab: assetsCount > 0 ? 'ads' : 'social',
      },
      {
        id: 'seo_aeo',
        step: 6,
        title: 'Organic SEO & AEO',
        shortLabel: 'SEO & AEO',
        completed: seoAeoReady,
        metric: latestSeoAudit
          ? `SEO ${latestSeoAudit.technicalScore ?? 0} • AEO ${latestSeoAudit.aeoAnalysis?.readinessScore ?? 0}`
          : '0 Audits Run',
        count: seoAuditsCount,
        targetTab: 'seo-aeo',
      },
    ];

    const completedCount = stages.filter((s) => s.completed).length;
    const readinessScore = Math.round((completedCount / stages.length) * 100);

    let nextBestAction = {
      stageId: 'command',
      title: 'Ask Sanjaya for Weekly Growth Optimization',
      description: 'All 6 GTM pillars have active telemetry. Review conversion velocity or launch a fresh multi-channel sprint.',
      ctaLabel: 'Open Sanjaya Co-Founder',
      targetTab: 'ai-company',
    };

    if (!brainReady) {
      nextBestAction = {
        stageId: 'brain_strategy',
        title: 'Train Your Business Brain & 4-Pass Strategy',
        description: 'Ingest your website URL, company brochure PDF, or 4-question founder interview to ground every AI executive.',
        ctaLabel: 'Launch 60s Onboarding',
        targetTab: 'onboarding',
      };
    } else if (!leadsReady) {
      nextBestAction = {
        stageId: 'waterfall_leads',
        title: 'Discover Verified Decision-Maker Leads',
        description: 'Run Waterfall Lead Discovery with MX email validation and ICP scoring tailored to your Business Brain.',
        ctaLabel: 'Open Lead Finder',
        targetTab: 'leads',
      };
    } else if (!engagementReady) {
      nextBestAction = {
        stageId: 'omnichannel_voice',
        title: 'Engage Prospects Across Inbox & Maya Voice',
        description: 'Start personalized outreach across WhatsApp, Email, Instagram/Messenger, or Maya sub-800ms Voice.',
        ctaLabel: 'Open Unified Inbox',
        targetTab: 'inbox',
      };
    } else if (!revenueReady) {
      nextBestAction = {
        stageId: 'playbooks_quotes',
        title: 'Activate Revenue Playbooks & Native Quotes',
        description: `Dispatch regional ${workspace.currency || 'INR'} payment-link quotes and automated follow-up sweeps.`,
        ctaLabel: 'Configure Playbooks',
        targetTab: 'playbooks',
      };
    } else if (!creativeGrowthReady) {
      nextBestAction = {
        stageId: 'creative_ads',
        title: 'Synthesize Brand Creatives & Paid Growth',
        description: 'Generate brand-grounded visuals, motion reels, and pre-flight validated Meta/Google/LinkedIn/Snapchat campaigns.',
        ctaLabel: 'Open Creative Studio',
        targetTab: 'social',
      };
    } else if (!seoAeoReady) {
      nextBestAction = {
        stageId: 'seo_aeo',
        title: 'Audit Technical SEO, JSON-LD & /llms.txt',
        description: 'Run a live crawl to generate copy-ready Schema.org structured data and AI Answer Engine visibility.',
        ctaLabel: 'Run SEO & AEO Crawl',
        targetTab: 'seo-aeo',
      };
    }

    return res.json({
      success: true,
      workspaceId,
      readinessScore,
      completedStages: completedCount,
      totalStages: stages.length,
      stages,
      nextBestAction,
      counters: {
        totalLeads,
        verifiedLeads,
        openConversations,
        unreadConversations,
        voiceCallsCount,
        connectedChannels,
        quotesCount,
        paidQuotesCount,
        upcomingBookings,
        reviewsCount,
        assetsCount,
        postsCount,
        activeCampaignsCount,
        totalCampaignsCount,
        seoAuditsCount,
        latestSeoScore: latestSeoAudit?.technicalScore ?? null,
        latestAeoScore: latestSeoAudit?.aeoAnalysis?.readinessScore ?? null,
        walletBalanceUSD: wallet?.balanceUSD ?? 0,
      },
      uiPreferences: workspace.uiPreferences || { theme: 'jade-titanium', density: 'comfortable' },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to compute workspace pulse.' });
  }
});

/**
 * GET /api/workspaces/:id/search?q=...
 * Live tenant-isolated global omnibar search across Leads, Conversations, Campaigns, Quotes, Social Posts & Assets.
 */
router.get('/:id/search', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspaceId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    if (!rawQuery) {
      return res.json({ success: true, query: '', results: [] });
    }

    const safePattern = escapeRegExp(rawQuery);
    const regex = new RegExp(safePattern, 'i');
    const wsObjectId = new mongoose.Types.ObjectId(workspaceId);

    const [leads, campaigns, quotes, posts, assets] = await Promise.all([
      Lead.find({
        workspaceId: wsObjectId,
        $or: [{ name: regex }, { company: regex }, { email: regex }, { phone: regex }, { title: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('_id name company email status icpScore')
        .lean(),
      AdCampaign.find({
        workspaceId: wsObjectId,
        $or: [{ campaignName: regex }, { name: regex }, { platform: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(4)
        .select('_id campaignName name platform status')
        .lean(),
      Quote.find({
        workspaceId: wsObjectId,
        $or: [{ quoteNumber: regex }, { title: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(4)
        .select('_id quoteNumber title totalAmount currency status')
        .lean(),
      SocialPost.find({
        workspaceId: wsObjectId,
        $or: [{ title: regex }, { caption: regex }, { platform: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(4)
        .select('_id title platform deliveryStatus')
        .lean(),
      WorkspaceAsset.find({
        workspaceId: wsObjectId,
        status: { $ne: 'DELETED' },
        $or: [{ originalName: regex }, { filename: regex }, { assetType: regex }],
      })
        .sort({ createdAt: -1 })
        .limit(4)
        .select('_id originalName filename assetType mimeType')
        .lean(),
    ]);

    const results = [
      ...leads.map((l) => ({
        id: `lead_${l._id}`,
        entityId: String(l._id),
        type: 'LEAD',
        category: 'Leads & CRM',
        title: l.name || 'Unnamed Lead',
        subtitle: [l.company, l.email].filter(Boolean).join(' • ') || 'CRM Prospect',
        badge: l.status || 'NEW',
        targetTab: 'leads',
      })),
      ...campaigns.map((c) => ({
        id: `campaign_${c._id}`,
        entityId: String(c._id),
        type: 'CAMPAIGN',
        category: 'Paid Growth',
        title: c.campaignName || c.name || 'Ad Campaign',
        subtitle: `${c.platform || 'MULTI'} Campaign`,
        badge: c.status || 'DRAFT',
        targetTab: 'ads',
      })),
      ...quotes.map((q) => ({
        id: `quote_${q._id}`,
        entityId: String(q._id),
        type: 'QUOTE',
        category: 'Quotes & Playbooks',
        title: `${q.quoteNumber || 'QUOTE'} — ${q.title || 'Proposal'}`,
        subtitle: `${q.currency || ''} ${Number(q.totalAmount || 0).toLocaleString()}`,
        badge: q.status || 'DRAFT',
        targetTab: 'playbooks',
      })),
      ...posts.map((p) => ({
        id: `post_${p._id}`,
        entityId: String(p._id),
        type: 'POST',
        category: 'Creative Studio',
        title: p.title || 'Social Post',
        subtitle: p.platform || 'Social',
        badge: p.deliveryStatus || 'DRAFT',
        targetTab: 'social',
      })),
      ...assets.map((a) => ({
        id: `asset_${a._id}`,
        entityId: String(a._id),
        type: 'ASSET',
        category: 'Media Vault',
        title: a.originalName || a.filename || 'Media Asset',
        subtitle: a.mimeType || a.assetType || 'Asset',
        badge: a.assetType || 'ASSET',
        targetTab: 'social',
      })),
    ];

    return res.json({
      success: true,
      query: rawQuery,
      total: results.length,
      results,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Workspace search failed.' });
  }
});

/**
 * PUT /api/workspaces/:id/preferences
 * Persists user/workspace visual theme and density preferences cleanly (mass-assignment proof).
 */
router.put('/:id/preferences', authMiddleware, verifyWorkspaceAccess('id'), async (req, res) => {
  try {
    const workspaceId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    const allowedThemes = new Set(['jade-titanium', 'ivory-daylight', 'sovereign-carbon']);
    const allowedDensities = new Set(['comfortable', 'compact']);

    const updates = { 'uiPreferences.updatedAt': new Date() };
    if (typeof req.body?.theme === 'string') {
      if (!allowedThemes.has(req.body.theme)) {
        return res.status(400).json({ success: false, message: 'Unsupported theme identifier.' });
      }
      updates['uiPreferences.theme'] = req.body.theme;
    }
    if (typeof req.body?.density === 'string') {
      if (!allowedDensities.has(req.body.density)) {
        return res.status(400).json({ success: false, message: 'Unsupported UI density.' });
      }
      updates['uiPreferences.density'] = req.body.density;
    }

    const updated = await Workspace.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(workspaceId) },
      { $set: updates },
      { new: true }
    ).select('_id uiPreferences');

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    return res.json({
      success: true,
      uiPreferences: updated.uiPreferences,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save UI preferences.' });
  }
});

export default router;
