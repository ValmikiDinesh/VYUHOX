/**
 * src/utils/secretVault.js
 * AES-256-GCM encryption, decryption, masking, and safe-merge helpers for PlatformConfig integration secrets.
 * Compatible with LlmConfigService ciphertext format: "ivHex:authTagHex:encryptedHex".
 * Strictly fails closed in production when LLM_CONFIG_ENCRYPTION_KEY is missing or weak.
 */

import crypto from 'crypto';

const WEAK_KEYS = new Set([
  'vyuhox_llm_master_encryption_key_2026_aes256gcm!',
  'changeme',
  'default_key',
  'encryption_key',
  'your_32_char_encryption_key',
]);

const DEV_TEST_FALLBACK_KEY = 'vyuhox_llm_master_encryption_key_2026_aes256gcm!';

export const SECRET_FIELD_NAMES = new Set([
  'apiKey',
  'apiToken',
  'authToken',
  'secretKey',
  'keySecret',
  'apiSecret',
  'accessToken',
  'refreshToken',
  'clientSecret',
  'webhookSecret',
  'appSecret',
  'password',
]);

const CIPHERTEXT_RE = /^[0-9a-f]{32}:[0-9a-f]{32}:[0-9a-f]+$/i;

function getDerivedKey() {
  const isProd = process.env.NODE_ENV === 'production';
  const raw = process.env.LLM_CONFIG_ENCRYPTION_KEY;

  if (!raw || (isProd && (raw.length < 32 || WEAK_KEYS.has(raw)))) {
    if (isProd) {
      throw new Error(
        '[SECURITY FATAL] LLM_CONFIG_ENCRYPTION_KEY must be a random high-entropy secret (>= 32 chars) in production.'
      );
    }
    return crypto.createHash('sha256').update(raw || DEV_TEST_FALLBACK_KEY).digest();
  }

  return crypto.createHash('sha256').update(raw).digest();
}

export function isEncryptedSecret(value) {
  return typeof value === 'string' && CIPHERTEXT_RE.test(value.trim());
}

export function isMaskedSecret(value) {
  if (typeof value !== 'string') return false;
  const t = value.trim();
  return t.startsWith('••••') || t.startsWith('****') || t.includes('••••••••');
}

export function encryptSecret(plainValue) {
  if (typeof plainValue !== 'string') return plainValue;
  const trimmed = plainValue.trim();
  if (!trimmed) return '';
  if (isEncryptedSecret(trimmed)) return trimmed;

  const key = getDerivedKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(trimmed, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Safely decrypts an AES-256-GCM secret, or returns legacy plaintext values untouched.
 * Never throws on unencrypted legacy database rows.
 */
export function revealSecret(storedValue) {
  if (typeof storedValue !== 'string') return '';
  const trimmed = storedValue.trim();
  if (!trimmed) return '';
  if (!isEncryptedSecret(trimmed)) return trimmed;

  const [ivHex, authTagHex, encryptedHex] = trimmed.split(':');
  try {
    const key = getDerivedKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return '';
  }
}

export function maskSecret(value) {
  if (typeof value !== 'string') return '';
  const plain = revealSecret(value);
  if (!plain) return '';
  if (plain.length <= 4) return '••••';
  return `••••••••${plain.slice(-4)}`;
}

export function maskIntegrationsMap(integrations) {
  if (!integrations || typeof integrations !== 'object') return {};
  const raw = typeof integrations.toObject === 'function' ? integrations.toObject() : integrations;
  const out = {};
  for (const [provider, val] of Object.entries(raw)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) {
      out[provider] = val;
      continue;
    }
    const pv = typeof val.toObject === 'function' ? val.toObject() : val;
    const masked = { ...pv };
    for (const [k, v] of Object.entries(masked)) {
      if (SECRET_FIELD_NAMES.has(k) && typeof v === 'string' && v.trim()) {
        masked[k] = maskSecret(v);
      }
    }
    out[provider] = masked;
  }
  return out;
}

/**
 * Merges incoming provider integration fields with stored DB fields:
 * - Blank string ("") explicitly clears the stored secret.
 * - Masked placeholder ("••••abcd") preserves the existing stored secret untouched.
 * - New plaintext value is encrypted with AES-256-GCM before persisting.
 */
export function mergeEncryptedIntegrationFields(currentObj = {}, incomingObj = {}) {
  const merged = { ...currentObj };
  for (const [k, v] of Object.entries(incomingObj || {})) {
    if (SECRET_FIELD_NAMES.has(k) && typeof v === 'string') {
      const trimmed = v.trim();
      if (!trimmed) {
        merged[k] = '';
      } else if (isMaskedSecret(trimmed)) {
        // Keep existing stored secret untouched
        merged[k] = currentObj[k] || '';
      } else {
        merged[k] = encryptSecret(trimmed);
      }
    } else {
      merged[k] = v;
    }
  }
  return merged;
}

/**
 * Resolves incoming credentials for live test-ping:
 * replaces masked placeholders with decrypted stored DB values.
 */
export function resolvePingCredentials(storedObj = {}, incomingObj = {}) {
  const resolved = {};
  const keys = new Set([...Object.keys(storedObj || {}), ...Object.keys(incomingObj || {})]);
  for (const k of keys) {
    const inc = incomingObj?.[k];
    const sto = storedObj?.[k];
    if (SECRET_FIELD_NAMES.has(k)) {
      if (typeof inc === 'string' && inc.trim() && !isMaskedSecret(inc)) {
        resolved[k] = inc.trim();
      } else if (typeof inc === 'string' && inc === '') {
        resolved[k] = '';
      } else {
        resolved[k] = typeof sto === 'string' ? revealSecret(sto) : '';
      }
    } else {
      resolved[k] = inc !== undefined ? inc : sto;
    }
  }
  return resolved;
}

export function maskPlatformConfigSecrets(configDoc) {
  if (!configDoc) return configDoc;
  const obj = typeof configDoc.toObject === 'function' ? configDoc.toObject() : { ...configDoc };
  if (obj.integrations) {
    obj.integrations = maskIntegrationsMap(obj.integrations);
  }
  return obj;
}
