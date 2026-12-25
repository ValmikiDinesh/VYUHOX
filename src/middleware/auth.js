import mongoose from 'mongoose';
import { verifyToken } from '../config/jwt.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import {
  WorkspaceMembership,
  ROLE_PERMISSIONS,
  getEffectivePermissions,
} from '../models/WorkspaceMembership.js';
import { requireSuperAdmin as _requireSuperAdmin, sanitizeErrorMessage } from './security.js';

export const requireSuperAdmin = _requireSuperAdmin;
export { ROLE_PERMISSIONS, getEffectivePermissions };

const ALL_PERMISSIONS = Array.from(new Set(ROLE_PERMISSIONS.owner));

/**
 * Resolves the user's effective role & permissions for a specific workspace.
 * Never weakens tenant isolation: returns null if the user has no access.
 */
export async function resolveWorkspaceAccess(user, workspaceId) {
  if (!user || !workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
    return null;
  }

  const wsIdStr = workspaceId.toString();

  if (user.role === 'superadmin') {
    return {
      workspaceId: wsIdStr,
      role: 'superadmin',
      permissions: ALL_PERMISSIONS,
      source: 'superadmin',
    };
  }

  // 1. Direct active WorkspaceMembership check (supports owners & invited multi-workspace members)
  const membership = await WorkspaceMembership.findOne({
    workspaceId: wsIdStr,
    userId: user._id,
    status: 'ACTIVE',
  })
    .select('role permissions status')
    .lean();

  if (membership) {
    return {
      workspaceId: wsIdStr,
      role: membership.role,
      permissions: getEffectivePermissions(membership.role, membership.permissions),
      source: 'membership',
    };
  }

  // 2. Backwards compatibility for pre-Phase-1 workspaces without a WorkspaceMembership doc yet
  const userWsId = user.workspaceId ? user.workspaceId.toString() : null;
  if (userWsId === wsIdStr) {
    const ws = await Workspace.findById(wsIdStr).select('ownerId ownerEmail').lean();
    if (ws) {
      const isOwner =
        user.role === 'workspace_owner' ||
        (ws.ownerId && ws.ownerId.toString() === user._id.toString()) ||
        (ws.ownerEmail && ws.ownerEmail.toLowerCase() === (user.email || '').toLowerCase());
      const fallbackRole = isOwner ? 'owner' : 'viewer';
      return {
        workspaceId: wsIdStr,
        role: fallbackRole,
        permissions: getEffectivePermissions(fallbackRole),
        source: 'legacy_bound',
      };
    }
    return {
      workspaceId: wsIdStr,
      role: user.role === 'workspace_owner' ? 'owner' : 'viewer',
      permissions: getEffectivePermissions(user.role === 'workspace_owner' ? 'owner' : 'viewer'),
      source: 'legacy_bound',
    };
  }

  // 3. Check direct ownership record even if user.workspaceId is pointing elsewhere
  const ownedWs = await Workspace.findOne({
    _id: wsIdStr,
    $or: [
      { ownerId: user._id },
      ...(user.email ? [{ ownerEmail: user.email.toLowerCase() }] : []),
    ],
  })
    .select('_id')
    .lean();

  if (ownedWs) {
    return {
      workspaceId: wsIdStr,
      role: 'owner',
      permissions: getEffectivePermissions('owner'),
      source: 'ownership',
    };
  }

  return null;
}

export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    let token = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required. No token provided.',
      });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      const code = err?.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
      return res.status(401).json({
        success: false,
        code,
        message: 'Invalid or expired token',
      });
    }

    if (!decoded || !decoded.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'User not found or session expired.',
      });
    }

    const user = await User.findById(decoded.userId).select('-passwordHash').lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'User not found or session expired.',
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: 'Account has been deactivated or suspended.',
      });
    }

    const userTokenVersion = user.tokenVersion || 0;
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion < userTokenVersion) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Session has been revoked. Please log in again.',
      });
    }

    req.user = user;

    // Strict Multi-Tenant Isolation Enforcement with WorkspaceMembership support
    const headerWsId = req.headers['x-workspace-id'];
    const tokenWsId = decoded.workspaceId ? decoded.workspaceId.toString() : null;
    const userWsId = user.workspaceId ? user.workspaceId.toString() : null;

    if (user.role === 'superadmin') {
      req.workspaceId = (headerWsId && mongoose.Types.ObjectId.isValid(headerWsId))
        ? headerWsId.toString()
        : (tokenWsId || userWsId || null);
      req.workspaceRole = 'superadmin';
      req.workspacePermissions = ALL_PERMISSIONS;
      req.workspace = req.workspaceId ? { _id: req.workspaceId } : null;
      return next();
    }

    let resolvedAccess = null;

    // If caller specifies x-workspace-id header, only honor it if user has verified ownership or ACTIVE membership
    if (headerWsId && mongoose.Types.ObjectId.isValid(headerWsId)) {
      resolvedAccess = await resolveWorkspaceAccess(user, headerWsId);
    }

    // Fallback to active token workspaceId (from workspace switch) or user.workspaceId
    if (!resolvedAccess && tokenWsId) {
      resolvedAccess = await resolveWorkspaceAccess(user, tokenWsId);
    }
    if (!resolvedAccess && userWsId) {
      resolvedAccess = await resolveWorkspaceAccess(user, userWsId);
    }

    // Fallback to first active membership if user has no primary workspaceId set
    if (!resolvedAccess) {
      const firstMembership = await WorkspaceMembership.findOne({
        userId: user._id,
        status: 'ACTIVE',
      })
        .sort({ joinedAt: 1 })
        .select('workspaceId role permissions')
        .lean();

      if (firstMembership) {
        resolvedAccess = {
          workspaceId: firstMembership.workspaceId.toString(),
          role: firstMembership.role,
          permissions: getEffectivePermissions(firstMembership.role, firstMembership.permissions),
          source: 'membership',
        };
      }
    }

    req.workspaceId = resolvedAccess ? resolvedAccess.workspaceId : null;
    req.workspaceRole = resolvedAccess ? resolvedAccess.role : null;
    req.workspacePermissions = resolvedAccess ? resolvedAccess.permissions : [];
    req.workspace = req.workspaceId ? { _id: req.workspaceId } : null;

    // Enforce Workspace Suspension strictly for non-superadmin sessions
    if (req.workspaceId && mongoose.Types.ObjectId.isValid(req.workspaceId)) {
      const wsState = await Workspace.findById(req.workspaceId).select('status suspendedReason').lean();
      if (wsState && wsState.status === 'SUSPENDED') {
        return res.status(403).json({
          success: false,
          code: 'WORKSPACE_SUSPENDED',
          message: wsState.suspendedReason
            ? `Workspace is suspended: ${wsState.suspendedReason}`
            : 'Workspace has been suspended by platform administration.',
        });
      }
    }

    next();
  } catch (error) {
    console.error('[AuthMiddleware Error]:', sanitizeErrorMessage(error?.message || String(error)));
    return res.status(503).json({
      success: false,
      code: 'AUTH_SERVICE_UNAVAILABLE',
      message: 'Authentication verification temporarily unavailable.',
    });
  }
};

export const requireAuth = authMiddleware;

/**
 * verifyWorkspaceAccess
 * Multi-Tenant Data Leakage Prevention Barrier:
 * Ensures non-superadmin clients can NEVER access, query, or mutate another tenant's data.
 * Allows verified invited WorkspaceMembership members to access their authorized workspace.
 */
export const verifyWorkspaceAccess = (paramKey = 'workspaceId') => {
  return async (req, res, next) => {
    try {
      const targetWsId =
        req.params?.[paramKey] ||
        req.body?.[paramKey] ||
        req.query?.[paramKey] ||
        req.headers?.['x-workspace-id'];

      // Superadmin has master oversight across all tenant accounts
      if (req.user?.role === 'superadmin') {
        if (targetWsId) {
          req.workspaceId = targetWsId.toString();
        }
        req.workspaceRole = 'superadmin';
        req.workspacePermissions = ALL_PERMISSIONS;
        return next();
      }

      // If caller explicitly targets a workspace ID, verify authorization against THAT target
      if (targetWsId) {
        const targetStr = targetWsId.toString();
        if (targetStr !== req.workspaceId?.toString()) {
          const access = await resolveWorkspaceAccess(req.user, targetStr);
          if (!access) {
            return res.status(403).json({
              success: false,
              code: 'FORBIDDEN_WORKSPACE_ACCESS',
              error: 'FORBIDDEN_WORKSPACE_ACCESS',
              message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
            });
          }
          req.workspaceId = access.workspaceId;
          req.workspaceRole = access.role;
          req.workspacePermissions = access.permissions;
          req.workspace = { _id: access.workspaceId };
        }
      }

      // Non-superadmin clients must have an active workspace bound to their session
      if (!req.workspaceId) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN_WORKSPACE_ACCESS',
          error: 'FORBIDDEN_WORKSPACE_ACCESS',
          message: 'Security & Privacy Policy Violation: No authenticated workspace bound to session.',
        });
      }

      // Force downstream queries, params, and bodies to use the verified authenticated workspace ID
      if (req.params && req.params[paramKey]) req.params[paramKey] = req.workspaceId;
      if (req.body && req.body[paramKey]) req.body[paramKey] = req.workspaceId;
      if (req.query && req.query[paramKey]) req.query[paramKey] = req.workspaceId;

      return next();
    } catch (err) {
      return res.status(503).json({
        success: false,
        code: 'AUTH_SERVICE_UNAVAILABLE',
        message: 'Workspace authorization verification temporarily unavailable.',
      });
    }
  };
};

/**
 * requireRole(...allowedRoles)
 * Checks global role ('superadmin') or resolved workspaceRole ('owner', 'admin', 'manager', 'sdr', 'analyst', 'viewer').
 */
export const requireRole = (...allowedRoles) => {
  const allowed = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      });
    }
    if (req.user.role === 'superadmin') return next();
    if (allowed.has(req.user.role) || (req.workspaceRole && allowed.has(req.workspaceRole))) {
      return next();
    }
    return res.status(403).json({
      success: false,
      code: 'INSUFFICIENT_ROLE',
      message: `Access denied. Required role: ${Array.from(allowed).join(', ')}.`,
    });
  };
};

/**
 * requirePermission(permission)
 * Enforces fine-grained RBAC permission against the active workspace membership.
 */
export const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      });
    }
    if (req.user.role === 'superadmin') return next();
    const perms = Array.isArray(req.workspacePermissions) ? req.workspacePermissions : [];
    if (perms.includes(permission)) return next();
    return res.status(403).json({
      success: false,
      code: 'INSUFFICIENT_PERMISSION',
      message: `Access denied. Missing required permission: ${permission}.`,
    });
  };
};
