/**
 * src/config/jwt.js
 * Centralized JWT Configuration, Token Signing & Verification Service
 * 
 * Strict Multi-Tenant Security Standards:
 * 1. Fails closed in production if JWT_SECRET is missing or shorter than 32 characters.
 * 2. Provides designated, explicit test/development configuration to prevent accidental fallback in production.
 * 3. Enforces consistent verification across HTTP middleware and WebSocket handshakes.
 * 4. Never exposes or logs secret values.
 */

import jwt from 'jsonwebtoken';

const MIN_SECRET_LENGTH = 32;
// Explicit development / test secret (strictly blocked in production)
const DEV_TEST_FALLBACK_SECRET = 'vyuhox_dev_test_secret_key_minimum_32_characters_required!';

/**
 * Retrieves the active JWT secret.
 * Enforces strict fail-closed security in production.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error(
        '[SECURITY FATAL] Production startup aborted: JWT_SECRET environment variable is missing. A secure random key >= 32 characters is required.'
      );
    }
    return process.env.DEV_JWT_SECRET || DEV_TEST_FALLBACK_SECRET;
  }

  if (secret.length < MIN_SECRET_LENGTH) {
    if (isProduction) {
      throw new Error(
        `[SECURITY FATAL] Production startup aborted: JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters long (current length: ${secret.length}).`
      );
    }
  }

  return secret;
}

/**
 * Startup validation guard called before opening HTTP and WebSocket listeners.
 */
export function validateJwtConfiguration() {
  const secret = getJwtSecret();
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && secret === DEV_TEST_FALLBACK_SECRET) {
    throw new Error(
      '[SECURITY FATAL] Production startup aborted: Development fallback secret cannot be used in production environment.'
    );
  }

  return true;
}

/**
 * Standardized token signing helper
 */
export function signToken(payload, options = {}) {
  const secret = getJwtSecret();
  const signOptions = {
    expiresIn: '30d',
    ...options,
  };
  return jwt.sign(payload, secret, signOptions);
}

/**
 * Standardized token verification helper
 */
export function verifyToken(token) {
  const secret = getJwtSecret();
  try {
    return jwt.verify(token, secret);
  } catch (err) {
    // Legacy hardcoded secrets are strictly disallowed in production
    if (process.env.NODE_ENV !== 'production') {
      const legacySecrets = [
        'vyuhox_super_secret_jwt_key_2026_gtm_autonomous',
        'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!',
      ].filter((s) => s !== secret);

      for (const altSecret of legacySecrets) {
        try {
          return jwt.verify(token, altSecret);
        } catch (_) {}
      }
    }
    throw err;
  }
}
