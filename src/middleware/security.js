import crypto from 'crypto';
import mongoose from 'mongoose';
import { verifyToken } from '../config/jwt.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';

/**
 * Escapes all RegExp metacharacters in untrusted user input so dynamic
 * MongoDB $regex or new RegExp(...) queries cannot trigger ReDoS or throw SyntaxError 500s.
 */
export function escapeRegExp(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively detects MongoDB operator keys ($...) and prototype-pollution keys
 * inside plain objects/arrays while allowing legitimate raw string values (e.g. "$50").
 */
export function findDangerousKey(obj, depth = 0, seen = new WeakSet()) {
  if (!obj || typeof obj !== 'object' || depth > 20) return null;
  if (Buffer.isBuffer(obj) || obj instanceof Date || obj instanceof RegExp) return null;
  if (seen.has(obj)) return null;
  seen.add(obj);

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      const hit = findDangerousKey(obj[i], depth + 1, seen);
      if (hit) return hit;
    }
    return null;
  }

  for (const key of Object.getOwnPropertyNames(obj)) {
    if (PROTOTYPE_POLLUTION_KEYS.has(key) || key.startsWith('$')) {
      return key;
    }
    let val;
    try {
      val = obj[key];
    } catch {
      continue;
    }
    const hit = findDangerousKey(val, depth + 1, seen);
    if (hit) return hit;
  }
  return null;
}

/**
 * Recursively strips disallowed $-operator and prototype-pollution keys in-place/copy.
 */
export function stripDangerousKeys(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 20) return obj;
  if (Buffer.isBuffer(obj) || obj instanceof Date || obj instanceof RegExp) return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => stripDangerousKeys(item, depth + 1));
  }

  const clean = {};
  for (const key of Object.keys(obj)) {
    if (PROTOTYPE_POLLUTION_KEYS.has(key) || key.startsWith('$')) {
      continue;
    }
    clean[key] = stripDangerousKeys(obj[key], depth + 1);
  }
  return clean;
}

/**
 * Express middleware: Reject NoSQL operator injections ($ne, $gt, $where, $regex, etc.)
 * and prototype pollution keys (__proto__, constructor, prototype) in req.body / req.query / req.params.
 */
export function noSqlInjectionGuard(req, res, next) {
  try {
    const locations = [
      { source: 'body', data: req.body },
      { source: 'query', data: req.query },
      { source: 'params', data: req.params },
    ];

    for (const loc of locations) {
      const dangerousKey = findDangerousKey(loc.data);
      if (dangerousKey) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_INPUT_OPERATOR',
          message: `Disallowed key detected in request ${loc.source}.`,
        });
      }
    }
    return next();
  } catch (err) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_INPUT',
      message: 'Malformed request payload.',
    });
  }
}

export const PRIVILEGED_MASS_ASSIGNMENT_FIELDS = Object.freeze([
  'role',
  'isSuperAdmin',
  'isPrimarySuperAdmin',
  'walletBalance',
  'walletBalanceUSD',
  'billingRegion',
  'billingCountry',
  'currency',
  'paymentGateway',
  'planTier',
  'subscription',
  'subscriptionStatus',
  'isVerified',
  'verified',
  'tokenVersion',
  'passwordHash',
  'ownerId',
  'ownerRole',
  'workspaceId',
]);

/**
 * Strips privileged fields from untrusted client payloads to prevent mass-assignment.
 */
export function stripMassAssignmentFields(payload = {}, extraBlocked = []) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  const blocked = new Set([...PRIVILEGED_MASS_ASSIGNMENT_FIELDS, ...extraBlocked]);
  const sanitized = {};
  for (const key of Object.keys(payload)) {
    if (PROTOTYPE_POLLUTION_KEYS.has(key) || key.startsWith('$') || blocked.has(key)) {
      continue;
    }
    sanitized[key] = payload[key];
  }
  return sanitized;
}

/**
 * Strict RBAC middleware: enforces DB/JWT-verified superadmin role.
 * Never trusts req.body.role, req.query.role, or client headers.
 */
export function requireSuperAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      code: 'AUTH_REQUIRED',
      message: 'Authentication required.',
    });
  }

  if (req.user.isActive === false || req.user.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN',
      error: 'FORBIDDEN_SUPERADMIN_REQUIRED',
      message: 'Access denied. Super Administrator privileges required.',
    });
  }

  return next();
}

/**
 * Validates HMAC signatures in constant time without throwing on malformed headers or buffers.
 */
export function validateWebhookHmacTimingSafe({
  rawBody,
  signature,
  secret,
  algorithm = 'sha256',
  prefix = '',
  encoding = 'hex',
}) {
  if (!secret || !signature || rawBody === undefined || rawBody === null) {
    return false;
  }

  try {
    const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
    let sigStr = String(signature).trim();
    if (prefix && sigStr.startsWith(prefix)) {
      sigStr = sigStr.slice(prefix.length).trim();
    }
    if (!sigStr) return false;

    const expected = crypto.createHmac(algorithm, secret).update(bodyBuffer).digest(encoding);
    const sigBuf = Buffer.from(sigStr, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');

    if (sigBuf.length !== expectedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(sigBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Scrubs stack traces, MongoDB connection strings, filesystem paths, password hashes,
 * JWTs, and API keys from any error string before logging/responding.
 */
export function sanitizeErrorMessage(rawMessage, fallback = 'Internal Server Error') {
  if (!rawMessage) return fallback;
  let msg = String(rawMessage);

  // Drop multi-line stack traces
  msg = msg.split(/\r?\n\s+at\s+/)[0].trim();

  // Scrub connection strings, file paths, tokens, secrets, password hashes
  msg = msg
    .replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, '[REDACTED_DB_URI]')
    .replace(/[A-Za-z]:\\[^\s:'")]+/g, '[REDACTED_PATH]')
    .replace(/(?:\/(?:home|Users|var|opt|srv|app|tmp|etc|c)\/[^\s:'")]+)/gi, '[REDACTED_PATH]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, '[REDACTED_JWT]')
    .replace(/(passwordHash|jwt_secret|apiKey|api_key|secretKey|client_secret|access_token|rzp_live|rzp_test|sk_live|sk_test)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    .replace(/\b(?:sk_live_|sk_test_|rzp_live_|rzp_test_|whsec_|AIza)[A-Za-z0-9_-]{8,}/g, '[REDACTED_KEY]');

  return msg || fallback;
}

/**
 * Hardened global Express error handler: guarantees no stack traces, DB URIs,
 * file paths, passwordHash, or secret leakage in HTTP JSON error responses.
 */
export function globalErrorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = Number(err?.statusCode || err?.status) || 500;
  let code = err?.code && typeof err.code === 'string' ? err.code : 'INTERNAL_SERVER_ERROR';

  if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
  } else if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
  }

  const safeLogMsg = sanitizeErrorMessage(err?.message || String(err));
  console.error(`[Server Error] ${req.method} ${req.originalUrl} (${statusCode}):`, safeLogMsg);

  const isInternal = statusCode >= 500;
  const responseMessage = isInternal
    ? 'Internal Server Error'
    : sanitizeErrorMessage(err?.message, 'Request failed');

  return res.status(statusCode).json({
    success: false,
    code,
    message: responseMessage,
  });
}

/**
 * Configures strict JWT handshake auth and MongoDB-verified room ownership for Socket.IO.
 */
export function configureSocketServer(io) {
  io.use(async (socket, next) => {
    try {
      let token = socket.handshake.auth?.token || socket.handshake.headers?.authorization;
      if (token && typeof token === 'string' && token.startsWith('Bearer ')) {
        token = token.slice(7);
      }

      if (!token) {
        return next(new Error('AUTH_REQUIRED: Authentication required. No token provided.'));
      }

      let decoded;
      try {
        decoded = verifyToken(token);
      } catch (tokenErr) {
        const code = tokenErr?.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
        return next(new Error(`${code}: Invalid or expired token.`));
      }

      if (!decoded || !decoded.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
        return next(new Error('TOKEN_INVALID: Invalid session token.'));
      }

      const user = await User.findById(decoded.userId).select('-passwordHash').lean();
      if (!user) {
        return next(new Error('TOKEN_INVALID: User not found or session expired.'));
      }

      if (user.isActive === false) {
        return next(new Error('FORBIDDEN: Account has been deactivated or suspended.'));
      }

      const userTokenVersion = user.tokenVersion || 0;
      if (decoded.tokenVersion !== undefined && decoded.tokenVersion < userTokenVersion) {
        return next(new Error('TOKEN_INVALID: Session has been revoked. Please log in again.'));
      }

      let verifiedWorkspaceId = null;
      if (user.workspaceId && mongoose.Types.ObjectId.isValid(user.workspaceId)) {
        const ws = await Workspace.findById(user.workspaceId).select('_id').lean();
        if (ws) {
          verifiedWorkspaceId = ws._id.toString();
        }
      }

      socket.data.user = user;
      socket.data.userId = user._id.toString();
      socket.data.role = user.role;
      socket.data.workspaceId = verifiedWorkspaceId;

      return next();
    } catch (err) {
      return next(new Error(`AUTH_ERROR: ${sanitizeErrorMessage(err?.message)}`));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.role === 'superadmin') {
      socket.join('superadmin_feed');
    }

    const handleJoinWorkspace = async (payload, ack) => {
      const reply = (res) => {
        if (typeof ack === 'function') ack(res);
      };

      const rawWs =
        typeof payload === 'object' && payload !== null ? payload.workspaceId || payload.id : payload;
      if (!rawWs || typeof rawWs !== 'string') {
        socket.emit('error:forbidden', {
          success: false,
          code: 'FORBIDDEN',
          message: 'Workspace ID is required.',
        });
        return reply({ success: false, code: 'FORBIDDEN' });
      }

      const requestedWs = rawWs.trim();

      if (requestedWs === 'superadmin_feed') {
        if (socket.data.role !== 'superadmin') {
          socket.emit('error:forbidden', {
            success: false,
            code: 'FORBIDDEN',
            message: 'Security & Privacy Policy Violation: superadmin_feed is strictly reserved for superadmin users.',
          });
          return reply({ success: false, code: 'FORBIDDEN' });
        }
        socket.join('superadmin_feed');
        return reply({ success: true, room: 'superadmin_feed' });
      }

      if (!mongoose.Types.ObjectId.isValid(requestedWs)) {
        socket.emit('error:forbidden', {
          success: false,
          code: 'FORBIDDEN',
          message: 'Invalid workspace identifier.',
        });
        return reply({ success: false, code: 'FORBIDDEN' });
      }

      try {
        const [freshUser, targetWs] = await Promise.all([
          User.findById(socket.data.userId).select('role workspaceId isActive').lean(),
          Workspace.findById(requestedWs).select('_id ownerId').lean(),
        ]);

        if (!freshUser || freshUser.isActive === false || !targetWs) {
          socket.emit('error:forbidden', {
            success: false,
            code: 'FORBIDDEN',
            message: 'Security & Privacy Policy Violation: Workspace access denied.',
          });
          return reply({ success: false, code: 'FORBIDDEN' });
        }

        const isSuperadmin = freshUser.role === 'superadmin';
        const isAssignedMember =
          freshUser.workspaceId && freshUser.workspaceId.toString() === targetWs._id.toString();
        const isOwner =
          targetWs.ownerId && targetWs.ownerId.toString() === socket.data.userId;

        if (!isSuperadmin && !isAssignedMember && !isOwner) {
          console.warn(
            `[SECURITY] Socket ${socket.id} (user ${socket.data.userId}) attempted unauthorized join to workspace ${requestedWs}`
          );
          socket.emit('error:forbidden', {
            success: false,
            code: 'FORBIDDEN',
            message: 'Security & Privacy Policy Violation: Cross-tenant room subscription is strictly forbidden.',
          });
          return reply({ success: false, code: 'FORBIDDEN' });
        }

        const roomId = targetWs._id.toString();
        socket.join(roomId);
        return reply({ success: true, room: roomId });
      } catch (err) {
        socket.emit('error:forbidden', {
          success: false,
          code: 'FORBIDDEN',
          message: 'Workspace authorization check failed.',
        });
        return reply({ success: false, code: 'FORBIDDEN' });
      }
    };

    const handleLeaveWorkspace = (payload) => {
      const rawWs =
        typeof payload === 'object' && payload !== null ? payload.workspaceId || payload.id : payload;
      if (rawWs) {
        socket.leave(String(rawWs));
      }
    };

    // Support both canonical camelCase and snake_case event names
    socket.on('joinWorkspace', handleJoinWorkspace);
    socket.on('join_workspace', handleJoinWorkspace);
    socket.on('leaveWorkspace', handleLeaveWorkspace);
    socket.on('leave_workspace', handleLeaveWorkspace);
    socket.on('disconnect', () => {});
  });
}

/**
 * Sets hardened HTTP security headers across all Express responses.
 * Enables HSTS strictly in production HTTPS deployments.
 */
export function securityHeadersMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-XSS-Protection', '0');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  return next();
}
