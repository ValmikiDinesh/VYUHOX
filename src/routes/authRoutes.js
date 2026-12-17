import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { signToken } from '../config/jwt.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Wallet } from '../models/Wallet.js';
import { authMiddleware } from '../middleware/auth.js';
import { EmailSequenceService } from '../services/messaging/EmailSequenceService.js';

const router = express.Router();

// In-memory rate limiting map for setup link resend requests (email -> timestamp)
const resendRateLimitMap = new Map();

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
    });

    const token = signToken({ userId: user._id, role: user.role, tokenVersion: user.tokenVersion || 0 });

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
      },
      workspace,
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

    const token = signToken({ userId: user._id, role: user.role, tokenVersion: user.tokenVersion || 0 });
    let workspace = null;
    if (user.workspaceId) {
      workspace = await Workspace.findById(user.workspaceId);
    }
    if (!workspace && user.role !== 'superadmin') {
      workspace = await Workspace.findOne({
        $or: [{ ownerId: user._id }, { ownerEmail: cleanEmail }],
      });
    }
    if (!workspace && user.role === 'superadmin') {
      workspace = await Workspace.findOne();
    }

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
      },
      workspace,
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
    let query = {};
    if (user && user.role !== 'superadmin') {
      if (user.workspaceId) {
        query = { _id: user.workspaceId };
      } else if (user.email) {
        query = { $or: [{ ownerId: user._id }, { ownerEmail: user.email }] };
      } else {
        query = { ownerId: user._id };
      }
    }

    let workspaces = await Workspace.find(query).sort({ createdAt: -1 });
    let activeWorkspace = null;

    if (req.workspaceId) {
      activeWorkspace = await Workspace.findById(req.workspaceId);
    }
    if (!activeWorkspace && user?.workspaceId) {
      activeWorkspace = await Workspace.findById(user.workspaceId);
    }
    if (!activeWorkspace && user?.email) {
      activeWorkspace = await Workspace.findOne({ $or: [{ ownerId: user._id }, { ownerEmail: user.email }] });
    }
    if (!activeWorkspace && workspaces.length > 0) {
      activeWorkspace = workspaces[0];
    }
    if (!activeWorkspace) {
      if (user && user.role === 'superadmin') {
        activeWorkspace = await Workspace.findOne().sort({ createdAt: -1 });
      } else if (user) {
        // Safe auto-creation of the user's isolated workspace if missing
        activeWorkspace = await Workspace.create({
          name: `${user.name || user.email.split('@')[0]}'s Workspace`,
          ownerId: user._id,
          ownerEmail: user.email,
          ownerName: user.name || '',
          operatingMode: 'AI_COMPANY',
        });
        await User.findByIdAndUpdate(user._id, { workspaceId: activeWorkspace._id });
        user.workspaceId = activeWorkspace._id;
      }
    }

    if (workspaces.length === 0 && activeWorkspace) {
      workspaces = [activeWorkspace];
    }

    let enrichedActiveWs = null;
    if (activeWorkspace) {
      const activeObj = activeWorkspace.toObject ? activeWorkspace.toObject() : activeWorkspace;
      enrichedActiveWs = {
        ...activeObj,
        dedicatedCallerId: activeObj.dedicatedCallerId || (activeObj.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
        ownerEmail: activeWorkspace.ownerEmail || user?.email || '',
        ownerName: activeWorkspace.ownerName || user?.name || '',
      };
    }

    const sanitizedWorkspaces = workspaces.map((w) => {
      const obj = w.toObject ? w.toObject() : w;
      return {
        ...obj,
        dedicatedCallerId: obj.dedicatedCallerId || (obj.baseCountry === 'IN' ? '+918047192837' : '+15129876543'),
      };
    });

    const resolvedWs = enrichedActiveWs || activeWorkspace;

    return res.json({
      success: true,
      user,
      role: user?.role || 'workspace_owner',
      isSuperAdmin: user?.role === 'superadmin',
      workspace: resolvedWs,
      workspaces: sanitizedWorkspaces,
      activeWorkspace: resolvedWs,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load authenticated profile' });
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

    targetUser.role = role;
    targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
    await targetUser.save();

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
