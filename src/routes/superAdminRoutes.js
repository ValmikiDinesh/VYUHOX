import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Wallet } from '../models/Wallet.js';
import { WalletLedger } from '../models/WalletLedger.js';
import { Lead } from '../models/Lead.js';
import { CallLog } from '../models/CallLog.js';
import { Message } from '../models/Message.js';
import { LlmUsageLog } from '../models/LlmUsageLog.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';
import { BusinessProfile } from '../models/BusinessProfile.js';
import { PlatformConfig } from '../models/PlatformConfig.js';
import { AuditLog } from '../models/AuditLog.js';
import { OperationalAlert } from '../models/OperationalAlert.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { PaymentEvent } from '../models/PaymentEvent.js';
import { VoiceWebhookOutbox } from '../models/VoiceWebhookOutbox.js';
import { PlaybookExecutionLog } from '../models/PlaybookExecutionLog.js';
import { authMiddleware, requireSuperAdmin } from '../middleware/auth.js';
import { escapeRegExp } from '../middleware/security.js';

const router = express.Router();

// Hard Gate: ALL routes in this router strictly require authenticated Super Admin
router.use(authMiddleware, requireSuperAdmin);

const FEATURE_FLAG_KEYS = [
  'socialStudio',
  'adsOptimizer',
  'voiceCloser',
  'leadScraper',
  'seoAeoStudio',
  'revenuePlaybooks',
  'sanjayaVoiceCommander',
  'clientSelfSignup',
  'teamInvitations',
  'maintenanceMode',
];

async function writeAudit(req, { actionType, targetWorkspaceId = null, targetWorkspaceName = '', details = '', metadata = {} }) {
  try {
    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: req.user?.email || 'unknown@admin',
      adminName: req.user?.name || 'Super Admin',
      actionType,
      targetWorkspaceId,
      targetWorkspaceName,
      details,
      metadata,
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || '127.0.0.1',
    });
  } catch (err) {
    console.warn('[SuperAdminRoutes] Audit log write warning:', err.message);
  }
}

async function disconnectUserSockets(app, userIdStr, message) {
  const io = app?.get?.('io');
  if (!io || !userIdStr) return;
  try {
    const sockets = await io.fetchSockets();
    for (const s of sockets) {
      if (s.data?.userId === userIdStr) {
        s.emit('session:revoked', { message });
        s.disconnect(true);
      }
    }
  } catch (err) {
    console.warn('[SuperAdminRoutes] Socket revocation warning:', err.message);
  }
}

async function getGlobalConfig() {
  let cfg = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' });
  if (!cfg) {
    cfg = await PlatformConfig.create({ configKey: 'GLOBAL_CONFIG' });
  }
  return cfg;
}

// ============================================================================
// 1. ADMIN & USER MANAGEMENT (Primary Super Admin Protected)
// ============================================================================

// GET /api/admin/users
router.get('/users', async (req, res) => {
  try {
    const { role, isActive, search } = req.query || {};
    const filter = {};
    if (role && ['superadmin', 'workspace_owner', 'member'].includes(role)) filter.role = role;
    if (isActive === 'true') filter.isActive = true;
    if (isActive === 'false') filter.isActive = false;
    if (search && typeof search === 'string' && search.trim()) {
      const re = new RegExp(escapeRegExp(search.trim()), 'i');
      filter.$or = [{ name: re }, { email: re }, { companyName: re }];
    }

    const users = await User.find(filter)
      .select('-passwordHash -setupTokenHash -resetPasswordTokenHash')
      .sort({ isPrimarySuperAdmin: -1, createdAt: -1 })
      .limit(250)
      .lean();

    const wsIds = Array.from(new Set(users.map((u) => u.workspaceId).filter(Boolean).map(String)));
    const workspaces = wsIds.length > 0
      ? await Workspace.find({ _id: { $in: wsIds } }).select('name status billingRegion currency').lean()
      : [];
    const wsMap = new Map(workspaces.map((w) => [String(w._id), w]));

    const enriched = users.map((u) => ({
      ...u,
      workspace: u.workspaceId ? wsMap.get(String(u.workspaceId)) || null : null,
    }));

    return res.json({
      success: true,
      users: enriched,
      total: enriched.length,
      callerIsPrimarySuperAdmin: Boolean(req.user?.isPrimarySuperAdmin),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load users.' });
  }
});

// POST /api/admin/users — Only Primary Super Admin may provision secondary superadmin accounts
router.post('/users', async (req, res) => {
  try {
    if (!req.user?.isPrimarySuperAdmin) {
      return res.status(403).json({
        success: false,
        code: 'PRIMARY_SUPERADMIN_REQUIRED',
        message: 'Only the Primary Super Admin can create administrator accounts.',
      });
    }

    const { name, email, password, role = 'superadmin' } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    if (typeof password !== 'string' || password.length < 10) {
      return res.status(400).json({ success: false, message: 'Admin password must be at least 10 characters long.' });
    }
    if (!['superadmin', 'workspace_owner', 'member'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail }).lean();
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await User.create({
      name: String(name).trim().slice(0, 80),
      email: cleanEmail,
      passwordHash,
      role,
      isPrimarySuperAdmin: false, // Strictly never allow creating a second Primary Super Admin
      isActive: true,
      tokenVersion: 0,
    });

    await writeAudit(req, {
      actionType: 'ADMIN_USER_CREATED',
      details: `Created user ${created.email} with role ${created.role}`,
      metadata: { targetUserId: created._id, role: created.role, email: created.email },
    });

    return res.status(201).json({
      success: true,
      user: {
        _id: created._id,
        name: created.name,
        email: created.email,
        role: created.role,
        isActive: created.isActive,
        isPrimarySuperAdmin: false,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to create user.' });
  }
});

// PATCH /api/admin/users/:userId/status — Suspend or reactivate user account
router.patch('/users/:userId/status', async (req, res) => {
  try {
    const { userId } = req.params;
    const { isActive, reason = '' } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });

    if (target.isPrimarySuperAdmin && isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'PRIMARY_SUPERADMIN_PROTECTED',
        message: 'Security Policy Violation: The Primary Super Admin account cannot be suspended or deactivated.',
      });
    }

    if (target.role === 'superadmin' && !req.user.isPrimarySuperAdmin && String(target._id) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        code: 'PRIMARY_SUPERADMIN_REQUIRED',
        message: 'Only the Primary Super Admin can suspend or activate other administrators.',
      });
    }

    const prevStatus = target.isActive;
    target.isActive = Boolean(isActive);
    if (target.isActive === false) {
      target.tokenVersion = (target.tokenVersion || 0) + 1;
    }
    await target.save();

    if (target.isActive === false) {
      await disconnectUserSockets(req.app, String(target._id), 'Account suspended by platform administration.');
    }

    await writeAudit(req, {
      actionType: 'USER_STATUS_CHANGED',
      targetWorkspaceId: target.workspaceId || null,
      details: `User ${target.email} status changed: ${prevStatus ? 'ACTIVE' : 'SUSPENDED'} -> ${target.isActive ? 'ACTIVE' : 'SUSPENDED'}${reason ? ` (${reason})` : ''}`,
      metadata: { targetUserId: target._id, previousIsActive: prevStatus, newIsActive: target.isActive, reason },
    });

    return res.json({
      success: true,
      user: {
        _id: target._id,
        email: target.email,
        name: target.name,
        role: target.role,
        isActive: target.isActive,
        isPrimarySuperAdmin: Boolean(target.isPrimarySuperAdmin),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update user status.' });
  }
});

// PATCH /api/admin/users/:userId/role — Primary Super Admin only
router.patch('/users/:userId/role', async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }
    if (!['superadmin', 'workspace_owner', 'member'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified.' });
    }

    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ success: false, message: 'User not found.' });

    if (target.isPrimarySuperAdmin && role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        code: 'PRIMARY_SUPERADMIN_PROTECTED',
        message: 'Security Policy Violation: The Primary Super Admin cannot be demoted.',
      });
    }

    if (!req.user.isPrimarySuperAdmin) {
      return res.status(403).json({
        success: false,
        code: 'PRIMARY_SUPERADMIN_REQUIRED',
        message: 'Only the Primary Super Admin can alter user roles.',
      });
    }

    const prevRole = target.role;
    target.role = role;
    target.tokenVersion = (target.tokenVersion || 0) + 1;
    await target.save();

    await disconnectUserSockets(req.app, String(target._id), 'Role updated. Please re-authenticate.');

    await writeAudit(req, {
      actionType: 'USER_ROLE_CHANGED',
      targetWorkspaceId: target.workspaceId || null,
      details: `User ${target.email} role changed: ${prevRole} -> ${role}`,
      metadata: { targetUserId: target._id, previousRole: prevRole, newRole: role },
    });

    return res.json({
      success: true,
      user: {
        _id: target._id,
        email: target.email,
        role: target.role,
        isPrimarySuperAdmin: Boolean(target.isPrimarySuperAdmin),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update user role.' });
  }
});

// ============================================================================
// 2. CLIENT & WORKSPACE MANAGEMENT (Zero Hardcoded Data)
// ============================================================================

// GET /api/admin/clients
router.get('/clients', async (req, res) => {
  try {
    const owners = await User.find({ role: 'workspace_owner' })
      .select('-passwordHash -setupTokenHash -resetPasswordTokenHash')
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();

    const wsIds = owners.map((o) => o.workspaceId).filter(Boolean);
    const [workspaces, wallets, leadAgg, profileDocs] = await Promise.all([
      wsIds.length ? Workspace.find({ _id: { $in: wsIds } }).lean() : [],
      wsIds.length ? Wallet.find({ workspaceId: { $in: wsIds } }).select('workspaceId balanceUSD').lean() : [],
      wsIds.length ? Lead.aggregate([{ $match: { workspaceId: { $in: wsIds } } }, { $group: { _id: '$workspaceId', count: { $sum: 1 } } }]) : [],
      wsIds.length ? BusinessProfile.find({ workspaceId: { $in: wsIds } }).select('workspaceId onboardingProgress').lean() : [],
    ]);

    const wsMap = new Map(workspaces.map((w) => [String(w._id), w]));
    const walletMap = new Map(wallets.map((w) => [String(w.workspaceId), w.balanceUSD || 0]));
    const leadMap = new Map(leadAgg.map((l) => [String(l._id), l.count]));
    const profileMap = new Map(profileDocs.map((p) => [String(p.workspaceId), p.onboardingProgress]));

    const clients = owners.map((o) => {
      const ws = o.workspaceId ? wsMap.get(String(o.workspaceId)) : null;
      const wsIdStr = ws ? String(ws._id) : null;
      return {
        userId: o._id,
        name: o.name,
        email: o.email,
        companyName: o.companyName || ws?.name || '',
        isActive: o.isActive !== false,
        lastLoginAt: o.lastLoginAt || null,
        createdAt: o.createdAt,
        workspace: ws
          ? {
              _id: ws._id,
              name: ws.name,
              status: ws.status || 'ACTIVE',
              billingRegion: ws.billingRegion,
              currency: ws.currency,
              operatingMode: ws.operatingMode,
              planTier: ws.subscription?.planTier || 'NONE',
              subscriptionStatus: ws.subscription?.status || 'FREE_AUDIT',
              onboardingCompleted: Boolean(ws.onboardingCompleted),
              onboardingProgress: profileMap.get(wsIdStr) || null,
              leadCount: leadMap.get(wsIdStr) || 0,
              walletBalanceUSD: walletMap.get(wsIdStr) || 0,
            }
          : null,
      };
    });

    return res.json({ success: true, clients, total: clients.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load clients.' });
  }
});

// GET /api/admin/workspaces
router.get('/workspaces', async (req, res) => {
  try {
    const { status, billingRegion, planTier, search } = req.query || {};
    const filter = {};
    if (status && ['ACTIVE', 'SUSPENDED', 'ARCHIVED'].includes(status)) {
      if (status === 'ACTIVE') {
        filter.$or = [{ status: 'ACTIVE' }, { status: { $exists: false } }, { status: null }];
      } else {
        filter.status = status;
      }
    }
    if (billingRegion && ['IN', 'GLOBAL'].includes(billingRegion)) filter.billingRegion = billingRegion;
    if (planTier) filter['subscription.planTier'] = planTier;
    if (search && typeof search === 'string' && search.trim()) {
      const re = new RegExp(escapeRegExp(search.trim()), 'i');
      filter.$and = [...(filter.$and || []), { $or: [{ name: re }, { ownerEmail: re }, { industry: re }] }];
    }

    const workspaces = await Workspace.find(filter).sort({ createdAt: -1 }).limit(250).lean();
    const wsIds = workspaces.map((w) => w._id);

    const [wallets, leadAgg, callAgg, memberAgg] = await Promise.all([
      wsIds.length ? Wallet.find({ workspaceId: { $in: wsIds } }).select('workspaceId balanceUSD').lean() : [],
      wsIds.length ? Lead.aggregate([{ $match: { workspaceId: { $in: wsIds } } }, { $group: { _id: '$workspaceId', count: { $sum: 1 } } }]) : [],
      wsIds.length ? CallLog.aggregate([{ $match: { workspaceId: { $in: wsIds } } }, { $group: { _id: '$workspaceId', count: { $sum: 1 } } }]) : [],
      wsIds.length ? WorkspaceMembership.aggregate([{ $match: { workspaceId: { $in: wsIds }, status: 'ACTIVE' } }, { $group: { _id: '$workspaceId', count: { $sum: 1 } } }]) : [],
    ]);

    const walletMap = new Map(wallets.map((w) => [String(w.workspaceId), w.balanceUSD || 0]));
    const leadMap = new Map(leadAgg.map((x) => [String(x._id), x.count]));
    const callMap = new Map(callAgg.map((x) => [String(x._id), x.count]));
    const memberMap = new Map(memberAgg.map((x) => [String(x._id), x.count]));

    const enriched = workspaces.map((ws) => {
      const id = String(ws._id);
      return {
        ...ws,
        status: ws.status || 'ACTIVE',
        walletBalanceUSD: walletMap.get(id) || 0,
        leadCount: leadMap.get(id) || 0,
        callCount: callMap.get(id) || 0,
        memberCount: memberMap.get(id) || 0,
      };
    });

    return res.json({ success: true, workspaces: enriched, total: enriched.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load workspaces.' });
  }
});

// PATCH /api/admin/workspaces/:id/status — Suspend / Activate / Archive workspace
router.patch('/workspaces/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason = '' } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID.' });
    }
    if (!['ACTIVE', 'SUSPENDED', 'ARCHIVED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be ACTIVE, SUSPENDED, or ARCHIVED.' });
    }

    const ws = await Workspace.findById(id);
    if (!ws) return res.status(404).json({ success: false, message: 'Workspace not found.' });

    const prevStatus = ws.status || 'ACTIVE';
    ws.status = status;
    if (status === 'SUSPENDED') {
      ws.suspendedReason = String(reason || 'Suspended by platform administration').slice(0, 300);
      ws.suspendedAt = new Date();
      ws.suspendedBy = req.user.email;
    } else if (status === 'ACTIVE') {
      ws.suspendedReason = '';
      ws.suspendedAt = null;
      ws.suspendedBy = '';
    }
    await ws.save();

    // Disconnect active socket clients bound to suspended workspace
    if (status === 'SUSPENDED') {
      const io = req.app?.get?.('io');
      if (io) {
        try {
          io.to(String(ws._id)).emit('workspace:suspended', { message: ws.suspendedReason });
        } catch {
          // ignore
        }
      }
    }

    await writeAudit(req, {
      actionType: 'WORKSPACE_STATUS_CHANGED',
      targetWorkspaceId: ws._id,
      targetWorkspaceName: ws.name,
      details: `Workspace "${ws.name}" status changed: ${prevStatus} -> ${status}${reason ? ` (${reason})` : ''}`,
      metadata: { previousStatus: prevStatus, newStatus: status, reason },
    });

    return res.json({ success: true, workspace: ws });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update workspace status.' });
  }
});

// ============================================================================
// 3. SUBSCRIPTION VISIBILITY & USAGE MONITORING (Live DB Aggregations)
// ============================================================================

// GET /api/admin/subscriptions
router.get('/subscriptions', async (req, res) => {
  try {
    const [workspaces, recentOrders] = await Promise.all([
      Workspace.find({})
        .select('name ownerEmail billingRegion currency subscription status createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      PaymentOrder.find({})
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const byPlanTier = {};
    const byStatus = {};
    let totalMonthlyFeeUSD = 0;
    let totalMonthlyFeeINR = 0;

    for (const ws of workspaces) {
      const tier = ws.subscription?.planTier || 'NONE';
      const subStatus = ws.subscription?.status || 'FREE_AUDIT';
      byPlanTier[tier] = (byPlanTier[tier] || 0) + 1;
      byStatus[subStatus] = (byStatus[subStatus] || 0) + 1;
      const fee = Number(ws.subscription?.totalMonthlyFee) || 0;
      if (ws.currency === 'INR') totalMonthlyFeeINR += fee;
      else totalMonthlyFeeUSD += fee;
    }

    return res.json({
      success: true,
      summary: {
        totalWorkspaces: workspaces.length,
        byPlanTier,
        byStatus,
        activeMonthlyRecurringINR: +totalMonthlyFeeINR.toFixed(2),
        activeMonthlyRecurringUSD: +totalMonthlyFeeUSD.toFixed(2),
      },
      subscriptions: workspaces,
      recentOrders,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load subscriptions.' });
  }
});

// GET /api/admin/usage
router.get('/usage', async (req, res) => {
  try {
    const days = Math.min(Math.max(Number(req.query?.days) || 30, 1), 365);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      leadsCreated,
      callsCount,
      messagesCount,
      llmUsageAgg,
      ledgerAgg,
      topWorkspacesAgg,
    ] = await Promise.all([
      Lead.countDocuments({ createdAt: { $gte: since } }),
      CallLog.countDocuments({ createdAt: { $gte: since } }),
      Message.countDocuments({ createdAt: { $gte: since } }),
      LlmUsageLog.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: '$provider',
            requests: { $sum: 1 },
            totalTokens: { $sum: { $ifNull: ['$totalTokens', 0] } },
            estimatedCostUSD: { $sum: { $ifNull: ['$estimatedCostUSD', 0] } },
          },
        },
      ]),
      WalletLedger.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            totalAmountUSD: { $sum: { $ifNull: ['$amountUSD', 0] } },
          },
        },
      ]),
      Lead.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$workspaceId', leadsCreated: { $sum: 1 } } },
        { $sort: { leadsCreated: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const topWsIds = topWorkspacesAgg.map((t) => t._id).filter(Boolean);
    const topWsDocs = topWsIds.length
      ? await Workspace.find({ _id: { $in: topWsIds } }).select('name billingRegion currency').lean()
      : [];
    const topWsMap = new Map(topWsDocs.map((w) => [String(w._id), w]));

    return res.json({
      success: true,
      windowDays: days,
      since,
      totals: {
        leadsCreated,
        callsCount,
        messagesCount,
      },
      llmByProvider: llmUsageAgg,
      walletLedgerByType: ledgerAgg,
      topWorkspaces: topWorkspacesAgg.map((t) => ({
        workspaceId: t._id,
        workspaceName: topWsMap.get(String(t._id))?.name || 'Workspace',
        leadsCreated: t.leadsCreated,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load usage telemetry.' });
  }
});

// ============================================================================
// 4. FEATURE AVAILABILITY CONTROLS
// ============================================================================

// GET /api/admin/feature-flags
router.get('/feature-flags', async (req, res) => {
  try {
    const cfg = await getGlobalConfig();
    return res.json({
      success: true,
      featureFlags: cfg.featureFlags || {},
      availableKeys: FEATURE_FLAG_KEYS,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load feature flags.' });
  }
});

// PUT /api/admin/feature-flags
router.put('/feature-flags', async (req, res) => {
  try {
    const incoming = req.body?.featureFlags || req.body || {};
    const cfg = await getGlobalConfig();
    const prev = cfg.featureFlags?.toObject ? cfg.featureFlags.toObject() : { ...(cfg.featureFlags || {}) };
    const next = { ...prev };
    const changed = {};

    for (const key of FEATURE_FLAG_KEYS) {
      if (typeof incoming[key] === 'boolean') {
        if (prev[key] !== incoming[key]) {
          changed[key] = { from: prev[key], to: incoming[key] };
        }
        next[key] = incoming[key];
      }
    }

    next.updatedAt = new Date();
    next.updatedBy = req.user.email;
    cfg.featureFlags = next;
    await cfg.save();

    await writeAudit(req, {
      actionType: 'FEATURE_FLAGS_UPDATED',
      details: `Updated feature flags: ${Object.keys(changed).length > 0 ? Object.keys(changed).join(', ') : 'no changes'}`,
      metadata: { changed, resultingFlags: next },
    });

    return res.json({ success: true, featureFlags: cfg.featureFlags, changed });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update feature flags.' });
  }
});

// ============================================================================
// 5. PLATFORM HEALTH, FAILED JOBS, WEBHOOKS & BILLING EXCEPTIONS
// ============================================================================

// GET /api/admin/health
router.get('/health', async (req, res) => {
  try {
    const startPing = Date.now();
    const mongoReady = mongoose.connection?.readyState === 1;
    let mongoPingMs = null;
    if (mongoReady) {
      await mongoose.connection.db.admin().ping();
      mongoPingMs = Date.now() - startPing;
    }

    const io = req.app?.get?.('io');
    let connectedSockets = 0;
    if (io?.fetchSockets) {
      try {
        connectedSockets = (await io.fetchSockets()).length;
      } catch {
        connectedSockets = 0;
      }
    }

    const [
      cfg,
      openAlertsCount,
      criticalAlertsCount,
      failedOutboxCount,
      failedPlaybooksCount,
      failedWebhooksCount,
      billingExceptionsCount,
      suspendedWorkspacesCount,
    ] = await Promise.all([
      getGlobalConfig(),
      OperationalAlert.countDocuments({ status: 'OPEN' }),
      OperationalAlert.countDocuments({ status: 'OPEN', severity: 'CRITICAL' }),
      VoiceWebhookOutbox.countDocuments({ status: { $in: ['FAILED', 'DEAD_LETTER'] } }),
      PlaybookExecutionLog.countDocuments({ status: { $in: ['FAILED_LLM_UNAVAILABLE', 'BLOCKED_KILL_SWITCH'] } }),
      PaymentEvent.countDocuments({ status: 'FAILED', reconciled: { $ne: true } }),
      PaymentOrder.countDocuments({ status: { $in: ['FAILED', 'EXPIRED'] } }),
      Workspace.countDocuments({ status: 'SUSPENDED' }),
    ]);

    const mem = process.memoryUsage();
    const status = !mongoReady
      ? 'DEGRADED'
      : criticalAlertsCount > 0 || cfg.featureFlags?.maintenanceMode
      ? 'ATTENTION'
      : 'HEALTHY';

    return res.json({
      success: true,
      status,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: {
        connected: mongoReady,
        name: mongoose.connection?.name || null,
        pingMs: mongoPingMs,
      },
      memory: {
        rssMB: +(mem.rss / 1024 / 1024).toFixed(1),
        heapUsedMB: +(mem.heapUsed / 1024 / 1024).toFixed(1),
        heapTotalMB: +(mem.heapTotal / 1024 / 1024).toFixed(1),
      },
      realtime: {
        connectedSockets,
      },
      controls: {
        maintenanceMode: Boolean(cfg.featureFlags?.maintenanceMode),
        circuitBreakers: cfg.circuitBreakers || {},
      },
      counters: {
        openAlertsCount,
        criticalAlertsCount,
        failedOutboxCount,
        failedPlaybooksCount,
        failedWebhooksCount,
        billingExceptionsCount,
        suspendedWorkspacesCount,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Health check failed.' });
  }
});

// GET /api/admin/failed-jobs
router.get('/failed-jobs', async (req, res) => {
  try {
    const [outboxFailures, playbookFailures, paymentFailures] = await Promise.all([
      VoiceWebhookOutbox.find({ status: { $in: ['FAILED', 'DEAD_LETTER'] } })
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean(),
      PlaybookExecutionLog.find({ status: { $in: ['FAILED_LLM_UNAVAILABLE', 'BLOCKED_KILL_SWITCH'] } })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      PaymentEvent.find({ status: 'FAILED' })
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const jobs = [
      ...outboxFailures.map((x) => ({
        id: x._id,
        source: 'voice_outbox',
        workspaceId: x.workspaceId,
        status: x.status,
        attempts: x.attempts || 0,
        error: x.lastError || 'Unknown outbox failure',
        retryable: true,
        timestamp: x.updatedAt || x.createdAt,
        summary: `Voice outbox call ${x.callId}`,
      })),
      ...playbookFailures.map((x) => ({
        id: x._id,
        source: 'playbook',
        workspaceId: x.workspaceId,
        status: x.status,
        attempts: 1,
        error: x.status === 'BLOCKED_KILL_SWITCH' ? 'Blocked by circuit breaker' : 'LLM unavailable',
        retryable: false,
        timestamp: x.createdAt,
        summary: `Playbook ${x.playbookKey} (${x.channel})`,
      })),
      ...paymentFailures.map((x) => ({
        id: x._id,
        source: 'payment_event',
        workspaceId: x.workspaceId,
        status: x.status,
        attempts: 1,
        error: x.errorMessage || 'Payment webhook processing failed',
        retryable: false,
        timestamp: x.updatedAt || x.createdAt,
        summary: `${x.provider} ${x.eventType}`,
      })),
    ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return res.json({
      success: true,
      jobs,
      counts: {
        total: jobs.length,
        voiceOutbox: outboxFailures.length,
        playbooks: playbookFailures.length,
        paymentEvents: paymentFailures.length,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load failed jobs.' });
  }
});

// POST /api/admin/failed-jobs/:source/:id/retry
router.post('/failed-jobs/:source/:id/retry', async (req, res) => {
  try {
    const { source, id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid job ID.' });
    }
    if (source !== 'voice_outbox') {
      return res.status(400).json({ success: false, message: 'Only voice_outbox jobs support direct re-queueing.' });
    }

    const updated = await VoiceWebhookOutbox.findOneAndUpdate(
      { _id: id, status: { $in: ['FAILED', 'DEAD_LETTER'] } },
      { $set: { status: 'PENDING', claimToken: null, leaseExpiresAt: null } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Failed voice outbox job not found.' });
    }

    await writeAudit(req, {
      actionType: 'FAILED_JOB_RETRIED',
      targetWorkspaceId: updated.workspaceId,
      details: `Re-queued voice_outbox job ${updated.callId} for retry`,
      metadata: { source, jobId: updated._id, callId: updated.callId },
    });

    return res.json({ success: true, job: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to retry job.' });
  }
});

// GET /api/admin/webhooks
router.get('/webhooks', async (req, res) => {
  try {
    const { provider, status } = req.query || {};
    const peFilter = {};
    if (provider && ['STRIPE', 'RAZORPAY', 'TEST_GATEWAY'].includes(provider)) peFilter.provider = provider;
    if (status && ['PENDING', 'PROCESSED', 'FAILED', 'IGNORED', 'DUPLICATE'].includes(status)) peFilter.status = status;

    const [paymentSummary, voiceSummary, recentPaymentEvents, recentVoiceOutbox] = await Promise.all([
      PaymentEvent.aggregate([
        { $group: { _id: { provider: '$provider', status: '$status' }, count: { $sum: 1 } } },
      ]),
      VoiceWebhookOutbox.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      PaymentEvent.find(peFilter)
        .select('-payload')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      VoiceWebhookOutbox.find({})
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
    ]);

    return res.json({
      success: true,
      paymentSummary,
      voiceSummary,
      recentPaymentEvents,
      recentVoiceOutbox,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load webhook monitoring data.' });
  }
});

// GET /api/admin/billing-exceptions
router.get('/billing-exceptions', async (req, res) => {
  try {
    const staleCutoff = new Date(Date.now() - 60 * 60 * 1000); // > 1h stuck in CREATED
    const [failedEvents, stuckOrders, negativeWallets] = await Promise.all([
      PaymentEvent.find({
        status: { $in: ['FAILED', 'DUPLICATE'] },
      })
        .select('-payload')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      PaymentOrder.find({
        $or: [
          { status: { $in: ['FAILED', 'EXPIRED'] } },
          { status: 'CREATED', createdAt: { $lt: staleCutoff } },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Wallet.find({ balanceUSD: { $lt: 0 } })
        .select('workspaceId balanceUSD updatedAt')
        .lean(),
    ]);

    return res.json({
      success: true,
      summary: {
        unreconciledEvents: failedEvents.filter((e) => !e.reconciled).length,
        stuckOrFailedOrders: stuckOrders.length,
        negativeWallets: negativeWallets.length,
      },
      failedEvents,
      stuckOrders,
      negativeWallets,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load billing exceptions.' });
  }
});

// POST /api/admin/billing-exceptions/:eventId/reconcile
router.post('/billing-exceptions/:eventId/reconcile', async (req, res) => {
  try {
    const { eventId } = req.params;
    const { note = '' } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ success: false, message: 'Invalid payment event ID.' });
    }

    const evt = await PaymentEvent.findByIdAndUpdate(
      eventId,
      { $set: { reconciled: true } },
      { new: true }
    ).select('-payload');

    if (!evt) return res.status(404).json({ success: false, message: 'Payment event not found.' });

    await writeAudit(req, {
      actionType: 'BILLING_EXCEPTION_RECONCILED',
      targetWorkspaceId: evt.workspaceId || null,
      details: `Reconciled ${evt.provider} event ${evt.gatewayEventId}${note ? `: ${note}` : ''}`,
      metadata: { eventId: evt._id, gatewayEventId: evt.gatewayEventId, provider: evt.provider, note },
    });

    return res.json({ success: true, event: evt });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to reconcile billing exception.' });
  }
});

// ============================================================================
// 6. FILTERABLE AUDIT LOGS & OPERATIONAL ALERTS
// ============================================================================

// GET /api/admin/audit-logs
router.get('/audit-logs', async (req, res) => {
  try {
    const { actionType, adminEmail, targetWorkspaceId, limit = 100 } = req.query || {};
    const filter = {};
    if (actionType && typeof actionType === 'string') filter.actionType = actionType;
    if (adminEmail && typeof adminEmail === 'string') filter.adminEmail = new RegExp(escapeRegExp(adminEmail.trim()), 'i');
    if (targetWorkspaceId && mongoose.Types.ObjectId.isValid(targetWorkspaceId)) filter.targetWorkspaceId = targetWorkspaceId;

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(Number(limit) || 100, 1), 500))
      .lean();

    return res.json({ success: true, logs, total: logs.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load audit logs.' });
  }
});

// GET /api/admin/alerts
router.get('/alerts', async (req, res) => {
  try {
    const { status, severity, category } = req.query || {};
    const filter = {};
    if (status && ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(status)) filter.status = status;
    if (severity && ['INFO', 'WARNING', 'CRITICAL'].includes(severity)) filter.severity = severity;
    if (category) filter.category = category;

    const alerts = await OperationalAlert.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    return res.json({
      success: true,
      alerts,
      openCount: alerts.filter((a) => a.status === 'OPEN').length,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load operational alerts.' });
  }
});

// POST /api/admin/alerts
router.post('/alerts', async (req, res) => {
  try {
    const { severity = 'WARNING', category = 'HEALTH', title, message, workspaceId = null, metadata = {} } = req.body || {};
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Alert title and message are required.' });
    }

    const alert = await OperationalAlert.create({
      severity: ['INFO', 'WARNING', 'CRITICAL'].includes(severity) ? severity : 'WARNING',
      category,
      title: String(title).trim().slice(0, 160),
      message: String(message).trim().slice(0, 1000),
      workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
      source: 'SUPER_ADMIN',
      createdBy: req.user.email,
      metadata,
    });

    await writeAudit(req, {
      actionType: 'ALERT_CREATED',
      targetWorkspaceId: alert.workspaceId,
      details: `[${alert.severity}] ${alert.title}`,
      metadata: { alertId: alert._id, category: alert.category },
    });

    return res.status(201).json({ success: true, alert });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to create operational alert.' });
  }
});

// PATCH /api/admin/alerts/:id/status
router.patch('/alerts/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, resolutionNote = '' } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid alert ID.' });
    }
    if (!['OPEN', 'ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid alert status.' });
    }

    const alert = await OperationalAlert.findById(id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });

    alert.status = status;
    if (status === 'ACKNOWLEDGED') {
      alert.acknowledgedBy = req.user.email;
      alert.acknowledgedAt = new Date();
    } else if (status === 'RESOLVED') {
      alert.resolvedBy = req.user.email;
      alert.resolvedAt = new Date();
      alert.resolutionNote = String(resolutionNote || '').slice(0, 500);
    }
    await alert.save();

    await writeAudit(req, {
      actionType: status === 'RESOLVED' ? 'ALERT_RESOLVED' : 'ALERT_ACKNOWLEDGED',
      targetWorkspaceId: alert.workspaceId || null,
      details: `Alert "${alert.title}" marked ${status}${resolutionNote ? `: ${resolutionNote}` : ''}`,
      metadata: { alertId: alert._id, status, resolutionNote },
    });

    return res.json({ success: true, alert });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to update alert status.' });
  }
});

export default router;
