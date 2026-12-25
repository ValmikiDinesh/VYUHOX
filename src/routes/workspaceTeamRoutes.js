import express from 'express';
import mongoose from 'mongoose';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { signToken } from '../config/jwt.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import {
  WorkspaceMembership,
  ROLE_PERMISSIONS,
  INVITABLE_ROLES,
  getEffectivePermissions,
} from '../models/WorkspaceMembership.js';
import { WorkspaceInvitation } from '../models/WorkspaceInvitation.js';
import {
  authMiddleware,
  verifyWorkspaceAccess,
  requirePermission,
  resolveWorkspaceAccess,
} from '../middleware/auth.js';
import { EmailSequenceService } from '../services/messaging/EmailSequenceService.js';

const router = express.Router();

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * GET /api/workspaces/invitations/preview?token=...
 * Public read-only preview of a workspace invitation. Never exposes raw token or internal lists.
 */
router.get('/invitations/preview', async (req, res) => {
  try {
    const rawToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
    if (!rawToken) {
      return res.status(400).json({ success: false, message: 'Invitation token is required.' });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const invite = await WorkspaceInvitation.findOne({ tokenHash }).lean();

    if (!invite) {
      return res.status(404).json({ success: false, code: 'INVITE_NOT_FOUND', message: 'Invitation not found.' });
    }
    if (invite.status === 'REVOKED') {
      return res.status(410).json({ success: false, code: 'INVITE_REVOKED', message: 'This invitation has been revoked.' });
    }
    if (invite.status === 'ACCEPTED') {
      return res.status(410).json({ success: false, code: 'INVITE_ACCEPTED', message: 'This invitation has already been accepted.' });
    }
    if (invite.expiresAt < new Date()) {
      return res.status(410).json({ success: false, code: 'INVITE_EXPIRED', message: 'This invitation has expired.' });
    }

    const [workspace, existingUser] = await Promise.all([
      Workspace.findById(invite.workspaceId).select('name industry currency').lean(),
      User.findOne({ email: invite.email }).select('_id email name').lean(),
    ]);

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace no longer exists.' });
    }

    return res.json({
      success: true,
      invitation: {
        email: invite.email,
        name: invite.name || '',
        role: invite.role,
        expiresAt: invite.expiresAt,
        workspaceName: workspace.name,
        workspaceIndustry: workspace.industry || '',
        accountExists: Boolean(existingUser),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to preview invitation.' });
  }
});

/**
 * POST /api/workspaces/invitations/accept
 * Accepts a workspace invitation.
 * - If account already exists: verifies authenticated user OR requires matching credentials (password).
 * - If new account: requires name + strong password to register as 'member'.
 */
router.post('/invitations/accept', async (req, res) => {
  try {
    const { token, name, password } = req.body || {};
    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({ success: false, message: 'Invitation token is required.' });
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const now = new Date();

    const invite = await WorkspaceInvitation.findOne({
      tokenHash,
      status: 'PENDING',
      expiresAt: { $gt: now },
    });

    if (!invite) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_INVITATION',
        message: 'Invalid, expired, revoked, or already-accepted invitation.',
      });
    }

    const workspace = await Workspace.findById(invite.workspaceId);
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace no longer exists.' });
    }

    let user = await User.findOne({ email: invite.email });

    if (!user) {
      if (!password || typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a password (at least 8 characters) to create your account.',
        });
      }
      if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
        return res.status(400).json({
          success: false,
          message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
        });
      }

      const displayName = (name || invite.name || invite.email.split('@')[0]).trim();
      const passwordHash = await bcrypt.hash(password, 12);
      user = await User.create({
        name: displayName,
        email: invite.email,
        passwordHash,
        role: 'member',
        workspaceId: workspace._id,
        isActive: true,
        tokenVersion: 0,
        lastLoginAt: now,
      });
    } else {
      if (user.isActive === false) {
        return res.status(403).json({ success: false, message: 'This account is deactivated.' });
      }
      // Require either a valid password or matching Authorization bearer session
      let verified = false;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const { verifyToken } = await import('../config/jwt.js');
          const decoded = verifyToken(authHeader.split(' ')[1]);
          if (decoded?.userId && decoded.userId.toString() === user._id.toString()) {
            verified = true;
          }
        } catch {
          verified = false;
        }
      }
      if (!verified && typeof password === 'string' && password.length > 0) {
        verified = await user.comparePassword(password);
      }
      if (!verified) {
        return res.status(401).json({
          success: false,
          code: 'AUTH_REQUIRED_FOR_INVITE',
          message: 'An account with this email already exists. Sign in or provide your password to accept.',
        });
      }
      if (!user.workspaceId) {
        user.workspaceId = workspace._id;
      }
      user.lastLoginAt = now;
      await user.save();
    }

    // Atomic invite consumption to prevent replay
    const consumed = await WorkspaceInvitation.findOneAndUpdate(
      { _id: invite._id, status: 'PENDING', expiresAt: { $gt: now } },
      { $set: { status: 'ACCEPTED', acceptedAt: now, acceptedBy: user._id } },
      { new: true }
    );
    if (!consumed) {
      return res.status(409).json({
        success: false,
        code: 'INVITE_ALREADY_CONSUMED',
        message: 'This invitation has already been used.',
      });
    }

    const membership = await WorkspaceMembership.findOneAndUpdate(
      { workspaceId: workspace._id, userId: user._id },
      {
        $set: {
          email: user.email,
          role: invite.role,
          permissions: ROLE_PERMISSIONS[invite.role] || ROLE_PERMISSIONS.viewer,
          status: 'ACTIVE',
          invitedBy: invite.invitedBy,
        },
        $setOnInsert: {
          joinedAt: now,
        },
      },
      { upsert: true, new: true }
    );

    const jwtToken = signToken({
      userId: user._id,
      workspaceId: workspace._id,
      role: user.role,
      tokenVersion: user.tokenVersion || 0,
    });

    const perms = getEffectivePermissions(membership.role, membership.permissions);

    return res.json({
      success: true,
      message: `Joined ${workspace.name} as ${membership.role}.`,
      token: jwtToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        workspaceId: workspace._id,
        workspaceRole: membership.role,
        permissions: perms,
      },
      workspace,
      membership,
    });
  } catch (error) {
    console.error('[WorkspaceTeam AcceptInvite Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to accept invitation.' });
  }
});

/**
 * POST /api/workspaces/:id/switch
 * Switches the authenticated user's active workspace context ONLY if they own it or hold an ACTIVE membership.
 * Returns a fresh workspace-bound JWT without modifying the user's underlying account ownership lock.
 */
router.post('/:id/switch', authMiddleware, async (req, res) => {
  try {
    const targetWsId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(targetWsId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspace ID.' });
    }

    const access = await resolveWorkspaceAccess(req.user, targetWsId);
    if (!access) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'You do not have access to this workspace.',
      });
    }

    const workspace = await Workspace.findById(targetWsId).lean();
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    const token = signToken({
      userId: req.user._id,
      workspaceId: workspace._id,
      role: req.user.role,
      tokenVersion: req.user.tokenVersion || 0,
    });

    return res.json({
      success: true,
      token,
      workspace: {
        ...workspace,
        membershipRole: access.role,
        permissions: access.permissions,
      },
      workspaceRole: access.role,
      permissions: access.permissions,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to switch workspace.' });
  }
});

/**
 * GET /api/workspaces/:id/members
 * Returns all active & suspended members for the workspace + role permission matrix.
 */
router.get('/:id/members', authMiddleware, verifyWorkspaceAccess('id'), requirePermission('team:read'), async (req, res) => {
  try {
    const workspaceId = req.params.id;
    const [workspace, memberships] = await Promise.all([
      Workspace.findById(workspaceId).select('ownerId ownerEmail ownerName name').lean(),
      WorkspaceMembership.find({ workspaceId }).sort({ joinedAt: 1 }).lean(),
    ]);

    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    const userIds = memberships.map((m) => m.userId);
    if (workspace.ownerId) userIds.push(workspace.ownerId);

    const users = await User.find({ _id: { $in: userIds } })
      .select('name email role isActive lastLoginAt')
      .lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    const members = memberships.map((m) => {
      const u = userMap.get(m.userId.toString());
      return {
        id: m._id,
        userId: m.userId,
        name: u?.name || m.email.split('@')[0],
        email: u?.email || m.email,
        role: m.role,
        permissions: getEffectivePermissions(m.role, m.permissions),
        status: m.status,
        joinedAt: m.joinedAt,
        lastLoginAt: u?.lastLoginAt || null,
        isOwner: m.role === 'owner' || (workspace.ownerId && m.userId.toString() === workspace.ownerId.toString()),
      };
    });

    // Ensure pre-Phase-1 owner appears in the list even if membership wasn't backfilled
    if (workspace.ownerId && !members.some((m) => m.userId.toString() === workspace.ownerId.toString())) {
      const ownerUser = userMap.get(workspace.ownerId.toString());
      members.unshift({
        id: `owner_${workspace.ownerId}`,
        userId: workspace.ownerId,
        name: ownerUser?.name || workspace.ownerName || 'Workspace Owner',
        email: ownerUser?.email || workspace.ownerEmail || '',
        role: 'owner',
        permissions: ROLE_PERMISSIONS.owner,
        status: 'ACTIVE',
        joinedAt: workspace.createdAt || null,
        lastLoginAt: ownerUser?.lastLoginAt || null,
        isOwner: true,
      });
    }

    return res.json({
      success: true,
      members,
      invitableRoles: INVITABLE_ROLES,
      rolePermissions: ROLE_PERMISSIONS,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load workspace members.' });
  }
});

/**
 * PATCH /api/workspaces/:id/members/:memberId/role
 */
router.patch('/:id/members/:memberId/role', authMiddleware, verifyWorkspaceAccess('id'), requirePermission('team:manage'), async (req, res) => {
  try {
    const { id: workspaceId, memberId } = req.params;
    const { role } = req.body || {};

    if (!INVITABLE_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Must be one of: ${INVITABLE_ROLES.join(', ')}.`,
      });
    }
    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({ success: false, message: 'Invalid member ID.' });
    }

    const membership = await WorkspaceMembership.findOne({ _id: memberId, workspaceId });
    if (!membership) {
      return res.status(404).json({ success: false, message: 'Team member not found.' });
    }
    if (membership.role === 'owner') {
      return res.status(403).json({
        success: false,
        code: 'OWNER_PROTECTED',
        message: 'Workspace owner role cannot be changed.',
      });
    }

    membership.role = role;
    membership.permissions = [...ROLE_PERMISSIONS[role]];
    await membership.save();

    return res.json({
      success: true,
      message: `Member role updated to ${role}.`,
      member: {
        id: membership._id,
        userId: membership.userId,
        email: membership.email,
        role: membership.role,
        permissions: membership.permissions,
        status: membership.status,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update member role.' });
  }
});

/**
 * DELETE /api/workspaces/:id/members/:memberId
 */
router.delete('/:id/members/:memberId', authMiddleware, verifyWorkspaceAccess('id'), requirePermission('team:manage'), async (req, res) => {
  try {
    const { id: workspaceId, memberId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({ success: false, message: 'Invalid member ID.' });
    }

    const membership = await WorkspaceMembership.findOne({ _id: memberId, workspaceId });
    if (!membership) {
      return res.status(404).json({ success: false, message: 'Team member not found.' });
    }
    if (membership.role === 'owner') {
      return res.status(403).json({
        success: false,
        code: 'OWNER_PROTECTED',
        message: 'Workspace owner cannot be removed.',
      });
    }

    await WorkspaceMembership.deleteOne({ _id: membership._id });

    // If the removed user's primary workspaceId was this workspace, clear it and revoke stale tokens
    const removedUser = await User.findById(membership.userId);
    if (removedUser && removedUser.workspaceId?.toString() === workspaceId.toString()) {
      removedUser.workspaceId = null;
      removedUser.tokenVersion = (removedUser.tokenVersion || 0) + 1;
      await removedUser.save();
    }

    return res.json({
      success: true,
      message: 'Team member removed from workspace.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to remove team member.' });
  }
});

/**
 * GET /api/workspaces/:id/invitations
 */
router.get('/:id/invitations', authMiddleware, verifyWorkspaceAccess('id'), requirePermission('team:read'), async (req, res) => {
  try {
    const workspaceId = req.params.id;
    const invitations = await WorkspaceInvitation.find({ workspaceId })
      .select('-tokenHash')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, invitations });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load invitations.' });
  }
});

/**
 * POST /api/workspaces/:id/invitations
 */
router.post('/:id/invitations', authMiddleware, verifyWorkspaceAccess('id'), requirePermission('team:manage'), async (req, res) => {
  try {
    const workspaceId = req.params.id;
    const { email, name, role } = req.body || {};

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, message: 'A valid email address is required.' });
    }
    const cleanEmail = email.toLowerCase().trim();
    const targetRole = INVITABLE_ROLES.includes(role) ? role : 'viewer';

    const workspace = await Workspace.findById(workspaceId).lean();
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found.' });
    }

    // Prevent inviting an already active member
    const existingMember = await WorkspaceMembership.findOne({
      workspaceId,
      email: cleanEmail,
      status: 'ACTIVE',
    }).lean();
    if (existingMember) {
      return res.status(409).json({
        success: false,
        message: 'This user is already an active member of this workspace.',
      });
    }

    // Revoke any prior pending invite for the same email in this workspace
    await WorkspaceInvitation.updateMany(
      { workspaceId, email: cleanEmail, status: 'PENDING' },
      { $set: { status: 'REVOKED' } }
    );

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const invitation = await WorkspaceInvitation.create({
      workspaceId,
      email: cleanEmail,
      name: typeof name === 'string' ? name.trim().slice(0, 80) : '',
      role: targetRole,
      tokenHash,
      invitedBy: req.user._id,
      status: 'PENDING',
      expiresAt,
    });

    const appBaseUrl = process.env.APP_URL || process.env.CLIENT_URL || 'http://localhost:5173';
    const inviteLink = `${appBaseUrl}/accept-invite?token=${rawToken}`;

    try {
      await EmailSequenceService.sendEmail({
        to: cleanEmail,
        subject: `You are invited to join ${workspace.name} on VYUHOX`,
        bodyHtml: `
          <h2>Workspace Invitation</h2>
          <p>${req.user.name || 'A workspace administrator'} invited you to join <strong>${workspace.name}</strong> as <strong>${targetRole}</strong>.</p>
          <p><a href="${inviteLink}" style="display:inline-block;padding:12px 24px;background:#18B77E;color:#052217;border-radius:6px;text-decoration:none;font-weight:700;">Accept Invitation</a></p>
          <p><small>This invitation expires in 7 days.</small></p>
        `,
      });
    } catch (mailErr) {
      console.warn('[WorkspaceTeam] Invite email dispatch failed:', mailErr.message);
    }

    return res.status(201).json({
      success: true,
      message: `Invitation sent to ${cleanEmail} as ${targetRole}.`,
      invitation: {
        _id: invitation._id,
        workspaceId: invitation.workspaceId,
        email: invitation.email,
        name: invitation.name,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      },
      // Include raw inviteLink only in non-production environments for easy local/QA onboarding
      ...(process.env.NODE_ENV !== 'production' ? { inviteLink } : {}),
    });
  } catch (error) {
    console.error('[WorkspaceTeam Invite Error]:', error.message);
    return res.status(500).json({ success: false, message: 'Failed to create invitation.' });
  }
});

/**
 * DELETE /api/workspaces/:id/invitations/:inviteId
 */
router.delete('/:id/invitations/:inviteId', authMiddleware, verifyWorkspaceAccess('id'), requirePermission('team:manage'), async (req, res) => {
  try {
    const { id: workspaceId, inviteId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(inviteId)) {
      return res.status(400).json({ success: false, message: 'Invalid invitation ID.' });
    }

    const updated = await WorkspaceInvitation.findOneAndUpdate(
      { _id: inviteId, workspaceId, status: 'PENDING' },
      { $set: { status: 'REVOKED' } },
      { new: true }
    ).select('-tokenHash');

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Pending invitation not found.' });
    }

    return res.json({
      success: true,
      message: 'Invitation revoked.',
      invitation: updated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to revoke invitation.' });
  }
});

export default router;
