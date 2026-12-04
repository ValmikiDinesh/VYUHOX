import mongoose from 'mongoose';
import { verifyToken } from '../config/jwt.js';
import { User } from '../models/User.js';
import { requireSuperAdmin as _requireSuperAdmin, sanitizeErrorMessage } from './security.js';

export const requireSuperAdmin = _requireSuperAdmin;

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

    // Strict Multi-Tenant Isolation Enforcement:
    const requestedWsId = req.headers['x-workspace-id'];
    const userWsId = user.workspaceId ? user.workspaceId.toString() : null;

    if (requestedWsId && requestedWsId !== userWsId) {
      if (user.role === 'superadmin') {
        // Superadmin has omniscient administrative oversight to inspect or act on any workspace
        req.workspaceId = requestedWsId;
      } else {
        // Regular clients (workspace_owner, member) are STRICTLY locked to their own workspace
        req.workspaceId = userWsId;
      }
    } else {
      req.workspaceId = userWsId || (user.role === 'superadmin' ? requestedWsId : null);
    }

    req.workspace = req.workspaceId ? { _id: req.workspaceId } : null;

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
 * Super Admin can access or act on any specified tenant without mixing data.
 */
export const verifyWorkspaceAccess = (paramKey = 'workspaceId') => {
  return (req, res, next) => {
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
      return next();
    }

    // Non-superadmin clients must have an active workspace bound to their user account
    if (!req.workspaceId) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Security & Privacy Policy Violation: No authenticated workspace bound to session.',
      });
    }

    // If client attempts to query or inject another client's workspace ID, block immediately
    if (targetWsId && targetWsId.toString() !== req.workspaceId.toString()) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
      });
    }

    // Force downstream queries, params, and bodies to use the verified authenticated workspace ID
    if (req.workspaceId) {
      if (req.params && req.params[paramKey]) req.params[paramKey] = req.workspaceId;
      if (req.body && req.body[paramKey]) req.body[paramKey] = req.workspaceId;
      if (req.query && req.query[paramKey]) req.query[paramKey] = req.workspaceId;
    }

    next();
  };
};
