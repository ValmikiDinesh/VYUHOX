/**
 * client/src/services/runtimeConfig.js
 * Split-domain runtime configuration for REST API and Socket.IO connections.
 * Reads VITE_API_URL when deployed across separate frontend/backend origins
 * (e.g. https://vyuhox.com -> https://api.vyuhox.com) and defaults cleanly
 * to '' (same-origin Vite proxy) in local development.
 */

export function normalizeBaseUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  return rawUrl.trim().replace(/\/+$/, '');
}

export function buildRuntimeConfig(rawUrl) {
  const normalized = normalizeBaseUrl(rawUrl);
  return {
    API_BASE_URL: normalized,
    SOCKET_BASE_URL: normalized,
    API_PREFIX: normalized ? `${normalized}/api` : '/api',
  };
}

const rawViteApiUrl =
  typeof import.meta !== 'undefined' &&
  import.meta.env &&
  typeof import.meta.env.VITE_API_URL === 'string'
    ? import.meta.env.VITE_API_URL
    : '';

export const {
  API_BASE_URL,
  SOCKET_BASE_URL,
  API_PREFIX,
} = buildRuntimeConfig(rawViteApiUrl);

/**
 * Resolves an API or backend asset path against VITE_API_URL.
 * Leaves absolute HTTP(S)/data/blob URLs untouched.
 */
export function resolveApiUrl(targetPath = '', baseUrl = API_BASE_URL) {
  if (typeof targetPath !== 'string' || !targetPath) return '';
  const trimmed = targetPath.trim();
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return cleanBase ? `${cleanBase}${cleanPath}` : cleanPath;
}

/**
 * Resolves the Socket.IO server endpoint and standard production options.
 */
export function getSocketEndpoint(baseUrl = SOCKET_BASE_URL) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  return cleanBase || '/';
}

export function getSocketOptions(token) {
  return {
    transports: ['websocket', 'polling'],
    withCredentials: true,
    ...(token ? { auth: { token } } : {}),
  };
}

export default {
  API_BASE_URL,
  SOCKET_BASE_URL,
  API_PREFIX,
  normalizeBaseUrl,
  buildRuntimeConfig,
  resolveApiUrl,
  getSocketEndpoint,
  getSocketOptions,
};
