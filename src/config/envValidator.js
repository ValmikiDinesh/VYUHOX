/**
 * src/config/envValidator.js
 * Production fail-closed environment validator and unified CORS policy builder.
 * Never logs or exposes secret values; prints variable names only.
 */

import { ObjectStorageService } from '../services/storage/ObjectStorageService.js';

const WEAK_JWT_SECRETS = new Set([
  'vyuhox_jwt_secret',
  'vyuhox_jwt_secret_2026',
  'dev_secret',
  'changeme',
  'secret',
  'jwt_secret',
  'your_jwt_secret_here',
  'test_jwt_secret',
]);

const WEAK_ENCRYPTION_KEYS = new Set([
  'vyuhox_llm_master_encryption_key_2026_aes256gcm!',
  'changeme',
  'default_key',
  'encryption_key',
  'your_32_char_encryption_key',
]);

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];

export function normalizeOrigin(raw = '') {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\/+$/, '');
}

export function parseCorsOrigins(env = process.env) {
  const rawList = [
    env.CORS_ORIGINS || '',
    env.FRONTEND_URL || '',
    env.APP_URL || '',
  ]
    .filter(Boolean)
    .join(',');

  const parsed = rawList
    .split(',')
    .map((item) => normalizeOrigin(item))
    .filter(Boolean);

  return [...new Set(parsed)];
}

/**
 * Unified Express + Socket.IO CORS origin validator.
 * In production: strictly permits only origins listed in CORS_ORIGINS (never '*').
 * In development/test: allows configured origins + localhost:5173 dev server origins.
 */
export function createCorsOriginValidator(envOverride = null) {
  return (origin, callback) => {
    const env = envOverride || process.env;

    // Requests without an Origin header (healthcheck probes, curl, webhooks, mobile clients)
    if (!origin) {
      return callback(null, true);
    }

    const cleanOrigin = normalizeOrigin(origin);
    const configuredOrigins = parseCorsOrigins(env);
    const isProd = env.NODE_ENV === 'production';

    if (configuredOrigins.includes('*')) {
      if (isProd) {
        const err = new Error('Wildcard CORS origin (*) is prohibited in production.');
        err.status = 403;
        err.code = 'CORS_FORBIDDEN';
        return callback(err);
      }
      return callback(null, true);
    }

    const allowedSet = isProd
      ? new Set(configuredOrigins)
      : new Set([...DEFAULT_DEV_ORIGINS, ...configuredOrigins]);

    if (allowedSet.has(cleanOrigin)) {
      return callback(null, true);
    }

    const err = new Error('Origin not allowed by CORS policy.');
    err.status = 403;
    err.code = 'CORS_FORBIDDEN';
    return callback(err);
  };
}

export function buildCorsOptions(envOverride = null) {
  return {
    origin: createCorsOriginValidator(envOverride),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-workspace-id', 'x-request-id'],
    exposedHeaders: ['Content-Length', 'Content-Type'],
    maxAge: 86400,
  };
}

/**
 * Validates required production environment variables and security strength.
 * Never outputs raw secret values — reports variable names only.
 */
export function validateEnvironment(env = process.env) {
  const nodeEnv = String(env.NODE_ENV || 'development').trim().toLowerCase();
  const isProduction = nodeEnv === 'production';
  const isTest = nodeEnv === 'test';

  const errors = [];
  const warnings = [];

  // 1. Database URI
  const mongoUri = String(env.MONGO_URI || '').trim();
  if (!mongoUri) {
    errors.push('MONGO_URI is missing.');
  } else if (!/^mongodb(\+srv)?:\/\//i.test(mongoUri)) {
    errors.push('MONGO_URI must start with mongodb:// or mongodb+srv://.');
  } else if (/mongodb(\+srv)?:\/\/username:password@/i.test(mongoUri)) {
    errors.push('MONGO_URI contains placeholder credentials.');
  }

  // 2. JWT_SECRET
  const jwtSecret = String(env.JWT_SECRET || '').trim();
  if (!jwtSecret) {
    errors.push('JWT_SECRET is missing.');
  } else if (jwtSecret.length < 32 || WEAK_JWT_SECRETS.has(jwtSecret.toLowerCase())) {
    const msg = 'JWT_SECRET must be a random high-entropy secret of at least 32 characters (cannot use dev placeholder).';
    if (isProduction) errors.push(msg);
    else warnings.push(msg);
  }

  // 3. LLM_CONFIG_ENCRYPTION_KEY
  const encKey = String(env.LLM_CONFIG_ENCRYPTION_KEY || '').trim();
  if (!encKey) {
    const msg = 'LLM_CONFIG_ENCRYPTION_KEY is not explicitly set.';
    if (isProduction) errors.push(msg);
    else warnings.push(msg);
  } else if (encKey.length < 32 || WEAK_ENCRYPTION_KEYS.has(encKey)) {
    const msg = 'LLM_CONFIG_ENCRYPTION_KEY must be at least 32 characters and must not match the default dev fallback.';
    if (isProduction) errors.push(msg);
    else warnings.push(msg);
  }

  // 4. CORS_ORIGINS
  const corsOrigins = parseCorsOrigins(env);
  if (isProduction) {
    if (corsOrigins.length === 0) {
      errors.push('CORS_ORIGINS is required in production (comma-separated HTTPS origins, e.g. https://vyuhox.com).');
    } else if (corsOrigins.includes('*')) {
      errors.push('CORS_ORIGINS cannot contain wildcard "*" in production.');
    }
  } else if (corsOrigins.length === 0) {
    warnings.push('CORS_ORIGINS not set; using local development origin defaults (localhost:5173).');
  }

  // 5. Storage provider check
  const storageProvider = ObjectStorageService.getStorageProvider(env);
  if (isProduction && storageProvider === 'local') {
    const explicitLocal = ['local', 'persistent'].includes(String(env.STORAGE_PROVIDER || '').toLowerCase());
    if (!explicitLocal) {
      errors.push(
        'Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL) or explicit STORAGE_PROVIDER=persistent must be configured in production.'
      );
    } else {
      warnings.push('STORAGE_PROVIDER=persistent/local active in production; ensure a persistent volume is mounted.');
    }
  }

  if (!isTest) {
    for (const warn of warnings) {
      console.warn(`[ENV VALIDATOR WARNING] ${warn}`);
    }
  }

  if (isProduction && errors.length > 0) {
    throw new Error(`[ENV VALIDATOR FATAL] Production startup blocked due to invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }

  return {
    valid: errors.length === 0,
    nodeEnv,
    errors,
    warnings,
    storageProvider,
    corsOrigins,
  };
}

export default {
  normalizeOrigin,
  parseCorsOrigins,
  createCorsOriginValidator,
  buildCorsOptions,
  validateEnvironment,
};
