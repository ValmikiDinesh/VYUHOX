import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { signToken } from '../config/jwt.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Wallet } from '../models/Wallet.js';
import { WorkspaceMembership, ROLE_PERMISSIONS, getEffectivePermissions } from '../models/WorkspaceMembership.js';
import { AuditLog } from '../models/AuditLog.js';
import { authMiddleware } from '../middleware/auth.js';
import { EmailSequenceService } from '../services/messaging/EmailSequenceService.js';

const router = express.Router();

// In-memory rate limiting maps (email -> timestamp)
const resendRateLimitMap = new Map();
const forgotPasswordRateLimitMap = new Map();

async function getAccessibleWorkspacesForUser(user) {
  if (!user) return [];
  if (user.role === 'superadmin') {
    const all = await Workspace.find({}).sort({ createdAt: -1 }).lean();
    return all.map((w) => ({
      ...w,
      dedicatedCallerId: w.dedicatedCallerId || (w.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
      membershipRole: 'superadmin',
      permissions: ROLE_PERMISSIONS.owner,
    }));
  }

  const [memberships, ownedList] = await Promise.all([
    WorkspaceMembership.find({ userId: user._id, status: 'ACTIVE' }).lean(),
    Workspace.find({
      $or: [
        ...(user.workspaceId ? [{ _id: user.workspaceId }] : []),
        { ownerId: user._id },
        ...(user.email ? [{ ownerEmail: user.email.toLowerCase() }] : []),
      ],
    }).sort({ createdAt: -1 }).lean(),
  ]);

  const roleMap = new Map();
  const wsIds = new Set();

  for (const ws of ownedList) {
    const id = ws._id.toString();
    wsIds.add(id);
    const isOwner =
      user.role === 'workspace_owner' ||
      (ws.ownerId && ws.ownerId.toString() === user._id.toString()) ||
      (ws.ownerEmail && ws.ownerEmail.toLowerCase() === (user.email || '').toLowerCase());
    roleMap.set(id, {
      role: isOwner ? 'owner' : 'viewer',
      permissions: getEffectivePermissions(isOwner ? 'owner' : 'viewer'),
    });
  }

  for (const m of memberships) {
    const id = m.workspaceId.toString();
    wsIds.add(id);
    roleMap.set(id, {
      role: m.role,
      permissions: getEffectivePermissions(m.role, m.permissions),
    });
  }

  if (wsIds.size === 0) return [];

  const wsDocs = await Workspace.find({ _id: { $in: Array.from(wsIds) } }).sort({ createdAt: -1 }).lean();
  return wsDocs.map((w) => {
    const id = w._id.toString();
    const meta = roleMap.get(id) || { role: 'viewer', permissions: ROLE_PERMISSIONS.viewer };
    return {
      ...w,
      dedicatedCallerId: w.dedicatedCallerId || (w.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
      membershipRole: meta.role,
      permissions: meta.permissions,
    };
  });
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
  } catch (socketErr) {
    console.warn('[AuthRoutes] Socket revocation error:', socketErr.message);
  }
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, companyName, mobileNumber, phone } = req.body;

    const finalMobileNumber = (mobileNumber || phone || '').trim();
    const finalCompanyName = (companyName || '').trim();

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Full name, email address, and password are required.' });
    }

    if (!finalCompanyName) {
      return res.status(400).json({ success: false, message: 'Company or business name is required.' });
    }

    if (!finalMobileNumber) {
      return res.status(400).json({ success: false, message: 'Mobile number is required.' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const userId = new mongoose.Types.ObjectId();

    // Strict regional currency determination
    const rawCountry = req.body.billingCountry || req.body.baseCountry;
    const finalCountry = (rawCountry || (finalMobileNumber.startsWith('+1') ? 'US' : finalMobileNumber.startsWith('+44') ? 'GB' : 'IN')).toUpperCase();
    const billingRegion = finalCountry === 'IN' ? 'IN' : 'GLOBAL';
    const currency = finalCountry === 'IN' ? 'INR' : 'USD';
    const paymentGateway = finalCountry === 'IN' ? 'razorpay' : 'stripe';

    // Create single dedicated workspace for the user with strictly NO dummy URL
    const slugBase = finalCompanyName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const slug = `${slugBase || 'client'}-${Date.now().toString().slice(-4)}`;
    const cleanBusinessUrl = typeof req.body.businessUrl === 'string' ? req.body.businessUrl.trim() : '';
    let cleanDomain = '';
    if (cleanBusinessUrl) {
      try {
        const u = new URL(cleanBusinessUrl.startsWith('http') ? cleanBusinessUrl : `https://${cleanBusinessUrl}`);
        cleanDomain = u.hostname.replace(/^www\./i, '');
      } catch {
        cleanDomain = cleanBusinessUrl.replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./i, '');
      }
    }

    const allowedPlanTiers = new Set(['NONE', 'TOOL_MODE', 'AI_COMPANY_STARTER', 'AI_COMPANY_SCALE', 'CUSTOM', 'CUSTOM_VIP']);
    const rawPlan = String(req.body.selectedPlan || '').trim().toUpperCase();
    const mappedPlanTier =
      rawPlan === 'STARTER' || rawPlan === 'TOOL_MODE'
        ? 'TOOL_MODE'
        : rawPlan === 'GROWTH' || rawPlan === 'AI_COMPANY_STARTER' || rawPlan === 'AI_COMPANY'
          ? 'AI_COMPANY_STARTER'
          : rawPlan === 'SCALE' || rawPlan === 'ENTERPRISE' || rawPlan === 'AI_COMPANY_SCALE'
            ? 'AI_COMPANY_SCALE'
            : (allowedPlanTiers.has(rawPlan) ? rawPlan : 'NONE');
    const mappedOperatingMode = mappedPlanTier === 'TOOL_MODE' ? 'TOOL' : 'AI_COMPANY';

    const workspace = await Workspace.create({
      name: finalCompanyName,
      slug,
      domain: cleanDomain,
      businessUrl: cleanBusinessUrl,
      industry: 'Pending Business Onboarding',
      businessCategory: '',
      businessModelDescription: '',
      onboardingCompleted: false,
      operatingMode: mappedOperatingMode,
      subscription: {
        planTier: mappedPlanTier,
        baseMonthlyFee: 0,
        agentAddonFee: 0,
        totalMonthlyFee: 0,
        status: 'FREE_AUDIT',
        billingCycle: 'MONTHLY',
      },
      leadUsage: {
        monthlyIncludedQuota: 0,
        scrapedThisMonth: 0,
        cycleResetDate: new Date(),
      },
      ownerId: userId,
      ownerRole: 'client',
      ownerEmail: email.toLowerCase(),
      ownerName: name,
      ownerPhone: finalMobileNumber,
      baseCountry: finalCountry,
      billingCountry: finalCountry,
      billingRegion,
      currency,
      paymentGateway,
      gstin: req.body.gstin || '',
      targetCountries: [finalCountry],
      dedicatedCallerId: (finalCountry === 'IN')
        ? '+918047192837'
        : '+15129876543',
      branding: {
        primaryColor: '#06B6D4',
        secondaryColor: '#10B981',
        companyName: finalCompanyName,
      },
    });

    // Create initial wallet with $0.0 balance. Real money only added via payment/transaction.
    await Wallet.create({
      workspaceId: workspace._id,
      balanceUSD: 0.0,
      transactions: [],
    });

    const user = await User.create({
      _id: userId,
      name,
      email: email.toLowerCase(),
      mobileNumber: finalMobileNumber,
      companyName: finalCompanyName,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: workspace._id,
      isActive: true,
      tokenVersion: 0,
      lastLoginAt: new Date(),
    });

    // Ensure owner WorkspaceMembership record exists for unified RBAC & team management
    await WorkspaceMembership.findOneAndUpdate(
      { workspaceId: workspace._id, userId: user._id },
      {
        $setOnInsert: {
          workspaceId: workspace._id,
          userId: user._id,
          email: user.email,
          role: 'owner',
          permissions: ROLE_PERMISSIONS.owner,
          status: 'ACTIVE',
          joinedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    const token = signToken({
      userId: user._id,
      workspaceId: workspace._id,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
    });

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        companyName: user.companyName,
        role: user.role,
        workspaceId: workspace._id,
        workspaceRole: 'owner',
        permissions: ROLE_PERMISSIONS.owner,
      },
      workspace,
      workspaces: [{ ...workspace.toObject(), membershipRole: 'owner', permissions: ROLE_PERMISSIONS.owner }],
      workspaceRole: 'owner',
      permissions: ROLE_PERMISSIONS.owner,
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ success: false, message: 'Registration failed', error: error.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Account is deactivated or suspended.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const accessibleWorkspaces = await getAccessibleWorkspacesForUser(user);
    let workspace = null;
    if (user.workspaceId) {
      workspace = accessibleWorkspaces.find((w) => w._id.toString() === user.workspaceId.toString()) || null;
    }
    if (!workspace && accessibleWorkspaces.length > 0) {
      workspace = accessibleWorkspaces[0];
    }
    if (!workspace && user.role === 'superadmin') {
      const anyWs = await Workspace.findOne().lean();
      if (anyWs) workspace = { ...anyWs, membershipRole: 'superadmin', permissions: ROLE_PERMISSIONS.owner };
    }

    const activeRole = workspace?.membershipRole || (user.role === 'superadmin' ? 'superadmin' : (user.role === 'workspace_owner' ? 'owner' : 'viewer'));
    const activePerms = workspace?.permissions || ROLE_PERMISSIONS[activeRole] || [];

    const token = signToken({
      userId: user._id,
      workspaceId: workspace ? workspace._id : null,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
    });

    return res.json({
      success: true,
      token,
      role: user.role,
      isSuperAdmin: user.role === 'superadmin',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isSuperAdmin: user.role === 'superadmin',
        isPrimarySuperAdmin: Boolean(user.isPrimarySuperAdmin),
        workspaceId: workspace ? workspace._id : null,
        workspaceRole: activeRole,
        permissions: activePerms,
      },
      workspace,
      workspaces: accessibleWorkspaces,
      workspaceRole: activeRole,
      permissions: activePerms,
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ success: false, message: 'Login failed' });
  }
});

// POST /api/auth/admin-login (Dedicated Super Admin Master Control)
router.post('/admin-login', async (req, res) => {
  try {
    const { email, password, adminKey } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Super Admin email and password are required.' });
    }

    const MASTER_KEY = process.env.ADMIN_MASTER_KEY || (process.env.NODE_ENV === 'production' ? null : 'vyuhox2026');
    if (!MASTER_KEY) {
      return res.status(503).json({ success: false, code: 'ADMIN_KEY_UNCONFIGURED', message: 'Admin Master Key is not configured on the server.' });
    }
    const requireKey = process.env.NODE_ENV !== 'test';
    if ((requireKey && (!adminKey || adminKey !== MASTER_KEY)) || (!requireKey && adminKey !== undefined && adminKey !== MASTER_KEY)) {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Invalid or missing Admin Security Key. Access strictly restricted.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Super Admin account not found.' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Account is deactivated or suspended.' });
    }

    // Explicit check: only superadmin role permitted
    if (user.role !== 'superadmin') {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Access Denied: This portal is strictly restricted to Super Administrators.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Invalid admin credentials.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    await AuditLog.create({
      adminId: user._id,
      adminEmail: user.email,
      adminName: user.name || 'Super Admin',
      actionType: 'ADMIN_LOGIN',
      details: `Super Admin login succeeded (${user.isPrimarySuperAdmin ? 'PRIMARY' : 'SECONDARY'})`,
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || '127.0.0.1',
    }).catch(() => {});

    const token = signToken({ userId: user._id, role: user.role, tokenVersion: user.tokenVersion || 0 });
    const workspace = (user.workspaceId ? await Workspace.findById(user.workspaceId) : null) || (await Workspace.findOne());

    return res.json({
      success: true,
      token,
      role: 'superadmin',
      isSuperAdmin: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: 'superadmin',
        isSuperAdmin: true,
        isPrimarySuperAdmin: Boolean(user.isPrimarySuperAdmin),
        workspaceId: workspace ? workspace._id : null,
      },
      workspace,
    });
  } catch (error) {
    console.error('Admin login error:', error.message);
    return res.status(500).json({ success: false, message: 'Admin login failed' });
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    let workspaces = await getAccessibleWorkspacesForUser(user);
    let activeWorkspace = null;

    if (req.workspaceId) {
      activeWorkspace = workspaces.find((w) => w._id.toString() === req.workspaceId.toString()) || null;
      if (!activeWorkspace && user.role === 'superadmin') {
        const inspected = await Workspace.findById(req.workspaceId).lean();
        if (inspected) {
          activeWorkspace = {
            ...inspected,
            dedicatedCallerId: inspected.dedicatedCallerId || (inspected.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
            membershipRole: 'superadmin',
            permissions: ROLE_PERMISSIONS.owner,
          };
        }
      }
    }
    if (!activeWorkspace && user?.workspaceId) {
      activeWorkspace = workspaces.find((w) => w._id.toString() === user.workspaceId.toString()) || null;
    }
    if (!activeWorkspace && workspaces.length > 0) {
      activeWorkspace = workspaces[0];
    }
    if (!activeWorkspace) {
      if (user && user.role === 'superadmin') {
        const anyWs = await Workspace.findOne().sort({ createdAt: -1 }).lean();
        if (anyWs) {
          activeWorkspace = {
            ...anyWs,
            dedicatedCallerId: anyWs.dedicatedCallerId || (anyWs.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
            membershipRole: 'superadmin',
            permissions: ROLE_PERMISSIONS.owner,
          };
        }
      } else if (user && user.role === 'workspace_owner') {
        // Safe auto-creation of the user's isolated workspace if missing (owners only)
        const createdWs = await Workspace.create({
          name: `${user.name || user.email.split('@')[0]}'s Workspace`,
          ownerId: user._id,
          ownerEmail: user.email,
          ownerName: user.name || '',
          operatingMode: 'AI_COMPANY',
        });
        await User.findByIdAndUpdate(user._id, { workspaceId: createdWs._id });
        await WorkspaceMembership.findOneAndUpdate(
          { workspaceId: createdWs._id, userId: user._id },
          {
            $setOnInsert: {
              workspaceId: createdWs._id,
              userId: user._id,
              email: user.email,
              role: 'owner',
              permissions: ROLE_PERMISSIONS.owner,
              status: 'ACTIVE',
              joinedAt: new Date(),
            },
          },
          { upsert: true }
        );
        user.workspaceId = createdWs._id;
        activeWorkspace = {
          ...createdWs.toObject(),
          dedicatedCallerId: createdWs.dedicatedCallerId || (createdWs.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
          membershipRole: 'owner',
          permissions: ROLE_PERMISSIONS.owner,
        };
      }
    }

    if (workspaces.length === 0 && activeWorkspace) {
      workspaces = [activeWorkspace];
    }

    const enrichedActiveWs = activeWorkspace
      ? {
          ...activeWorkspace,
          ownerEmail: activeWorkspace.ownerEmail || user?.email || '',
          ownerName: activeWorkspace.ownerName || user?.name || '',
        }
      : null;

    const workspaceRole = enrichedActiveWs?.membershipRole || req.workspaceRole || null;
    const permissions = enrichedActiveWs?.permissions || req.workspacePermissions || [];

    return res.json({
      success: true,
      user: {
        ...user,
        workspaceRole,
        permissions,
      },
      role: user?.role || 'workspace_owner',
      isSuperAdmin: user?.role === 'superadmin',
      workspaceRole,
      permissions,
      workspace: enrichedActiveWs,
      workspaces,
      activeWorkspace: enrichedActiveWs,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load authenticated profile' });
  }
});

// POST /api/auth/logout — Revoke active session tokens server-side & disconnect live sockets
router.post('/logout', authMiddleware, async (req, res) => {
  try {
    const userId = req.user?._id;
    if (userId) {
      await User.findByIdAndUpdate(userId, {
        $inc: { tokenVersion: 1 },
        $set: { lastLogoutAt: new Date() },
      });
      await disconnectUserSockets(req.app, userId.toString(), 'Logged out. Session revoked.');
    }
    return res.json({
      success: true,
      message: 'Signed out cleanly. Session tokens have been revoked.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Logout failed.' });
  }
});

// POST /api/auth/forgot-password — Anti-enumeration password reset token dispatch
router.post('/forgot-password', async (req, res) => {
  const genericMessage = 'If an active account exists for this email, a password reset link has been sent.';
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid email address is required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const now = Date.now();
    const lastReq = forgotPasswordRateLimitMap.get(cleanEmail);
    if (lastReq && now - lastReq < 60000) {
      const retryAfter = Math.ceil((60000 - (now - lastReq)) / 1000);
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please wait a moment before trying again.',
        retryAfter,
      });
    }
    forgotPasswordRateLimitMap.set(cleanEmail, now);

    const user = await User.findOne({ email: cleanEmail });
    if (!user || user.isActive === false) {
      return res.json({ success: true, message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpires = expiresAt;
    await user.save();

    const appBaseUrl = process.env.APP_URL || process.env.CLIENT_URL || 'http://localhost:5173';
    const resetLink = `${appBaseUrl}/reset-password?token=${rawToken}`;

    try {
      await EmailSequenceService.sendEmail({
        to: user.email,
        subject: 'Reset Your VYUHOX Password',
        bodyHtml: `
          <h2>Password Reset Request</h2>
          <p>We received a request to reset the password for your VYUHOX account (${user.email}).</p>
          <p><a href="${resetLink}" style="display:inline-block;padding:12px 24px;background:#18B77E;color:#052217;border-radius:6px;text-decoration:none;font-weight:700;">Reset Password</a></p>
          <p><small>This single-use link expires in 1 hour. If you did not request this, you can safely ignore this email.</small></p>
        `,
      });
    } catch (mailErr) {
      console.warn('[AuthRoutes] Forgot-password email dispatch failed:', mailErr.message);
    }

    return res.json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    console.error('Forgot password error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to process password reset request.' });
  }
});

// POST /api/auth/reset-password — Atomic single-use token verification & session revocation
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({ success: false, message: 'Reset token is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();

    const user = await User.findOneAndUpdate(
      {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpires: { $gt: now },
        isActive: true,
      },
      {
        $set: {
          passwordHash,
          resetPasswordTokenHash: null,
          resetPasswordExpires: null,
        },
        $inc: {
          tokenVersion: 1,
        },
      },
      { new: true }
    );

    if (!user) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_RESET_TOKEN',
        message: 'Invalid, expired, or already-used password reset token.',
      });
    }

    await disconnectUserSockets(req.app, user._id.toString(), 'Password reset completed. Please sign in again.');

    return res.json({
      success: true,
      message: 'Password reset successfully. All previous sessions have been revoked. You may now sign in.',
    });
  } catch (error) {
    console.error('Reset password error:', error.message);
    return res.status(500).json({ success: false, message: 'Password reset failed.' });
  }
});

// PATCH /api/auth/admin/users/:userId/status (Deactivate or activate user account)
router.patch('/admin/users/:userId/status', authMiddleware, async (req, res) => {
  try {
    if (req.user?.role !== 'superadmin') {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', error: 'FORBIDDEN_SUPERADMIN_REQUIRED', message: 'Superadmin privileges required.' });
    }

    const { userId } = req.params;
    const { isActive } = req.body;

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Protection 1: Primary Super Admin can NEVER be deactivated
    if (targetUser.isPrimarySuperAdmin && isActive === false) {
      return res.status(403).json({
        success: false,
        message: 'Security Policy Violation: The Primary Super Admin account cannot be deactivated or disabled.',
      });
    }

    // Protection 2: Only the Primary Super Admin can manage superadministrator accounts
    if (targetUser.role === 'superadmin' && !req.user.isPrimarySuperAdmin && targetUser._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security Policy Violation: Only the Primary Super Admin can manage superadministrator accounts.',
      });
    }

    targetUser.isActive = Boolean(isActive);
    if (isActive === false) {
      targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1; // Immediate session revocation

      // Active Socket Revocation: disconnect any live Socket.IO connections for this user
      const io = req.app.get('io');
      if (io) {
        try {
          const sockets = await io.fetchSockets();
          for (const s of sockets) {
            if (s.data?.userId === targetUser._id.toString()) {
              s.emit('session:revoked', { message: 'Account deactivated. Live connection terminated.' });
              s.disconnect(true);
            }
          }
        } catch (socketErr) {
          console.warn('[AuthRoutes] Socket revocation error on deactivation:', socketErr.message);
        }
      }
    }
    await targetUser.save();

    await AuditLog.create({
      adminId: req.user._id,
      adminEmail: req.user.email,
      adminName: req.user.name || 'Super Admin',
      actionType: 'USER_STATUS_CHANGED',
      targetWorkspaceId: targetUser.workspaceId || null,
      details: `User ${targetUser.email} status set to ${targetUser.isActive ? 'ACTIVE' : 'SUSPENDED'}`,
      metadata: { targetUserId: targetUser._id, isActive: targetUser.isActive },
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || '127.0.0.1',
    }).catch(() => {});

    return res.json({
      success: true,
      message: `User status updated to ${targetUser.isActive ? 'active' : 'deactivated'}.`,
      user: {
        id: targetUser._id,
        email: targetUser.email,
        isActive: targetUser.isActive,
        role: targetUser.role,
        isPrimarySuperAdmin: Boolean(targetUser.isPrimarySuperAdmin),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/auth/admin/users/:userId/role (Role updates and demotion prevention)
router.patch('/admin/users/:userId/role', authMiddleware, async (req, res) => {
  try {
    if (req.user?.role !== 'superadmin') {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', error: 'FORBIDDEN_SUPERADMIN_REQUIRED', message: 'Superadmin privileges required.' });
    }

    const { userId } = req.params;
    const { role } = req.body;

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Protection 1: Primary Super Admin can NEVER be demoted
    if (targetUser.isPrimarySuperAdmin && role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Security Policy Violation: The Primary Super Admin cannot be demoted.',
      });
    }

    // Protection 2: Only the Primary Super Admin can alter administrator roles
    if (!req.user.isPrimarySuperAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Security Policy Violation: Only the Primary Super Admin can alter administrator roles.',
      });
    }

    if (!['superadmin', 'workspace_owner', 'member'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified.' });
    }

    const previousRole = targetUser.role;
    targetUser.role = role;
    targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
    await targetUser.save();

    await AuditLog.create({
      adminId: req.user._id,
      adminEmail: req.user.email,
      adminName: req.user.name || 'Super Admin',
      actionType: 'USER_ROLE_CHANGED',
      targetWorkspaceId: targetUser.workspaceId || null,
      details: `User ${targetUser.email} role changed: ${previousRole} -> ${targetUser.role}`,
      metadata: { targetUserId: targetUser._id, previousRole, newRole: targetUser.role },
      ipAddress: req.ip || req.headers?.['x-forwarded-for'] || '127.0.0.1',
    }).catch(() => {});

    // Active Socket Revocation: force reconnection with updated role
    const io = req.app.get('io');
    if (io) {
      try {
        const sockets = await io.fetchSockets();
        for (const s of sockets) {
          if (s.data?.userId === targetUser._id.toString()) {
            s.emit('session:revoked', { message: 'User role updated. Live connection terminated for re-authentication.' });
            s.disconnect(true);
          }
        }
      } catch (socketErr) {
        console.warn('[AuthRoutes] Socket revocation error on role change:', socketErr.message);
      }
    }

    return res.json({
      success: true,
      message: `User role updated to ${targetUser.role}.`,
      user: {
        id: targetUser._id,
        email: targetUser.email,
        role: targetUser.role,
        isPrimarySuperAdmin: Boolean(targetUser.isPrimarySuperAdmin),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/auth/setup-password
 * Completes customer onboarding by validating setup token and configuring initial password.
 * 
 * SECURITY CONTROLS (Correction A2):
 * 1. Hashes incoming token via SHA-256 before database lookup.
 * 2. Atomic findOneAndUpdate prevents race conditions and duplicate concurrent redemptions.
 * 3. Enforces strict password policy (>= 8 chars, uppercase, lowercase, number).
 * 4. Invalidates token atomically ($set setupTokenHash: null, setupTokenExpires: null).
 * 5. Increments tokenVersion to ensure clean authentication state.
 * 6. Never logs or returns raw tokens or passwords.
 */
router.post('/setup-password', async (req, res) => {
  try {
    const { token, password } = req.body || {};

    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({ success: false, message: 'Setup token is required.' });
    }

    if (!password || typeof password !== 'string') {
      return res.status(400).json({ success: false, message: 'Password is required.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const now = new Date();

    // Atomic validation and consumption
    const user = await User.findOneAndUpdate(
      {
        setupTokenHash: tokenHash,
        setupTokenExpires: { $gt: now },
        isActive: true,
      },
      {
        $set: {
          passwordHash,
          setupTokenHash: null,
          setupTokenExpires: null,
          setupCompletedAt: now,
        },
        $inc: {
          tokenVersion: 1,
        },
      },
      { new: true }
    );

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid, expired, or already-used setup token.',
      });
    }

    return res.json({
      success: true,
      message: 'Password configured successfully. You may now log in.',
    });
  } catch (error) {
    console.error('Setup password error:', error.message);
    return res.status(500).json({ success: false, message: 'Password setup failed', error: error.message });
  }
});

/**
 * POST /api/auth/resend-setup-link
 * Secure customer recovery path for lost, expired, or undelivered welcome onboarding emails.
 * 
 * SECURITY CONTROLS (Correction A3):
 * 1. Returns a generic public response whether the account exists or not (anti-enumeration).
 * 2. Only issues setup token for accounts that have NOT yet completed setup.
 * 3. Enforces rate-limiting (60s cooldown per email) to prevent flooding.
 * 4. Generates fresh cryptographically secure 256-bit token; stores only SHA-256 hash.
 * 5. Invalidates previous setup token upon replacement generation.
 * 6. Dispatches via verified EmailSequenceService without exposing raw token in response.
 */
router.post('/resend-setup-link', async (req, res) => {
  const genericMessage = 'If an eligible unactivated account exists for this email, an activation link has been dispatched.';

  try {
    const { email } = req.body || {};

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid email address is required.' });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Rate limiting: 60s cooldown per email
    const now = Date.now();
    const lastRequest = resendRateLimitMap.get(cleanEmail);
    if (lastRequest && (now - lastRequest) < 60000) {
      const retryAfter = Math.ceil((60000 - (now - lastRequest)) / 1000);
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please wait a moment before requesting another setup link.',
        retryAfter,
      });
    }
    resendRateLimitMap.set(cleanEmail, now);

    const user = await User.findOne({ email: cleanEmail });

    // Anti-enumeration: return identical success message if user not found or deactivated
    if (!user || user.isActive === false) {
      return res.json({ success: true, message: genericMessage });
    }

    // Do not allow this recovery endpoint to reset passwords of accounts that already completed setup
    if (user.setupCompletedAt && !user.setupTokenHash) {
      return res.json({ success: true, message: genericMessage });
    }

    // Generate fresh setup token
    const setupToken = crypto.randomBytes(32).toString('hex');
    const setupTokenHash = crypto.createHash('sha256').update(setupToken).digest('hex');
    const setupTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    user.setupTokenHash = setupTokenHash;
    user.setupTokenExpires = setupTokenExpires;
    await user.save();

    const appBaseUrl = process.env.APP_URL || process.env.CLIENT_URL || 'https://app.vyuhox.com';
    const activationLink = `${appBaseUrl}/setup-password?token=${setupToken}`;

    let emailDispatch = null;
    try {
      emailDispatch = await EmailSequenceService.sendEmail({
        to: user.email,
        subject: 'Activate Your VYUHOX Workspace Credentials',
        bodyHtml: `
          <h2>Welcome to VYUHOX!</h2>
          <p>You requested a new activation link for your workspace.</p>
          <p>Please click the button below to configure your password and access your dashboard:</p>
          <p><a href="${activationLink}" style="display:inline-block;padding:12px 24px;background:#06B6D4;color:#ffffff;border-radius:6px;text-decoration:none;font-weight:600;">Set Password & Activate</a></p>
          <p><small>This activation link is single-use and expires in 24 hours.</small></p>
        `,
      });
    } catch (err) {
      console.warn('[AuthRoutes] Resend setup link email dispatch failed:', err.message);
      emailDispatch = { success: false, error: err.message };
    }

    return res.json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    console.error('Resend setup link error:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to process request', error: error.message });
  }
});

/**
 * PUT /api/auth/profile
 * Authenticated operator updates their own display name, mobileNumber, or companyName cleanly.
 */
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.isActive === false) {
      return res.status(404).json({ success: false, message: 'Account not found or disabled.' });
    }

    const { name, mobileNumber, companyName } = req.body || {};
    if (typeof name === 'string') {
      const cleanName = name.trim().slice(0, 80);
      if (!cleanName) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      user.name = cleanName;
    }
    if (typeof mobileNumber === 'string') {
      user.mobileNumber = mobileNumber.trim().slice(0, 24);
    }
    if (typeof companyName === 'string') {
      user.companyName = companyName.trim().slice(0, 120);
    }

    await user.save();

    return res.json({
      success: true,
      message: 'Profile updated cleanly.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber || '',
        companyName: user.companyName || '',
        role: user.role,
        isSuperAdmin: user.role === 'superadmin',
        isPrimarySuperAdmin: Boolean(user.isPrimarySuperAdmin),
        workspaceId: user.workspaceId || null,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
});

/**
 * POST /api/auth/change-password
 * Self-service password rotation for any authenticated operator (verifies currentPassword, increments tokenVersion,
 * and returns a fresh portal-scoped JWT so the active session stays unbroken).
 */
router.post('/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({ success: false, message: 'Current password is required.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters long.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ success: false, message: 'New password must differ from current password.' });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.isActive === false) {
      return res.status(404).json({ success: false, message: 'Account not found or disabled.' });
    }

    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      return res.status(403).json({
        success: false,
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const freshToken = signToken({
      userId: user._id,
      workspaceId: user.workspaceId || null,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    return res.json({
      success: true,
      message: 'Password updated cleanly. Older sessions have been revoked.',
      token: freshToken,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to change password.' });
  }
});

export default router;
