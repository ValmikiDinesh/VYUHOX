/**
 * Portal-Isolated Auth & Session Storage
 * Strictly isolates Super Admin (`/admin`) sessions from Client Workspace (`/app`) sessions
 * using dedicated namespaced storage keys (`vyuhox_admin_*` vs `vyuhox_client_*`).
 *
 * Includes a one-time, role-verified migration from legacy shared keys (`vyuhox_token`,
 * `vyuhox_user`, `vyuhox_active_workspace`, `vyuhox_active_ws_id`) so existing logged-in
 * users transition cleanly without cross-portal token leakage.
 */

export const ADMIN_KEYS = {
  token: 'vyuhox_admin_token',
  user: 'vyuhox_admin_user',
  workspace: 'vyuhox_admin_workspace',
  wsId: 'vyuhox_admin_ws_id',
};

export const CLIENT_KEYS = {
  token: 'vyuhox_client_token',
  user: 'vyuhox_client_user',
  workspace: 'vyuhox_client_workspace',
  wsId: 'vyuhox_client_ws_id',
};

const LEGACY_KEYS = {
  token: 'vyuhox_token',
  user: 'vyuhox_user',
  workspace: 'vyuhox_active_workspace',
  wsId: 'vyuhox_active_ws_id',
};

export const getPortalFromPath = (pathname) => {
  try {
    const path = (
      typeof pathname === 'string'
        ? pathname
        : typeof window !== 'undefined'
        ? window.location?.pathname || '/'
        : '/'
    ).toLowerCase();
    if (path === '/admin' || path.startsWith('/admin/')) {
      return 'admin';
    }
    const hash = typeof window !== 'undefined' ? (window.location?.hash || '').toLowerCase() : '';
    if (hash.startsWith('#admin')) {
      return 'admin';
    }
  } catch {}
  return 'client';
};

export const resolvePortal = (portal) => {
  if (portal === 'admin' || portal === 'client') return portal;
  return getPortalFromPath();
};

const getKeys = (portal) => (resolvePortal(portal) === 'admin' ? ADMIN_KEYS : CLIENT_KEYS);

const readRaw = (key) => {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const sVal = sessionStorage.getItem(key);
      if (sVal) return sVal;
    }
    if (typeof localStorage !== 'undefined') {
      const lVal = localStorage.getItem(key);
      if (lVal) return lVal;
    }
  } catch {}
  return null;
};

const writeRaw = (key, value) => {
  try {
    if (value !== null && value !== undefined && value !== '') {
      const str = String(value);
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, str);
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, str);
    } else {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    }
  } catch {}
};

let legacyMigrated = false;

export const migrateLegacyStorageOnce = () => {
  if (legacyMigrated) return;
  legacyMigrated = true;

  try {
    const legacyToken = readRaw(LEGACY_KEYS.token);
    const legacyUserRaw = readRaw(LEGACY_KEYS.user);
    const legacyWsRaw = readRaw(LEGACY_KEYS.workspace);
    const legacyWsId = readRaw(LEGACY_KEYS.wsId);

    if (legacyToken || legacyUserRaw) {
      let parsedUser = null;
      try {
        parsedUser = legacyUserRaw ? JSON.parse(legacyUserRaw) : null;
      } catch {
        parsedUser = null;
      }

      if (parsedUser && typeof parsedUser === 'object') {
        const targetKeys = parsedUser.role === 'superadmin' ? ADMIN_KEYS : CLIENT_KEYS;
        const alreadyHasToken = Boolean(readRaw(targetKeys.token));

        if (!alreadyHasToken && legacyToken) {
          writeRaw(targetKeys.token, legacyToken);
        }
        if (!readRaw(targetKeys.user)) {
          writeRaw(targetKeys.user, JSON.stringify(parsedUser));
        }
        if (legacyWsRaw && !readRaw(targetKeys.workspace)) {
          writeRaw(targetKeys.workspace, legacyWsRaw);
        }
        if (legacyWsId && !readRaw(targetKeys.wsId)) {
          writeRaw(targetKeys.wsId, legacyWsId);
        }
      }
    }

    // Clear legacy shared keys so they can never collide across portals
    writeRaw(LEGACY_KEYS.token, null);
    writeRaw(LEGACY_KEYS.user, null);
    writeRaw(LEGACY_KEYS.workspace, null);
    writeRaw(LEGACY_KEYS.wsId, null);
  } catch {}
};

// Reset helper exposed only for deterministic unit tests
export const __resetLegacyMigrationForTest = () => {
  legacyMigrated = false;
};

export const authStorage = {
  ADMIN_KEYS,
  CLIENT_KEYS,
  resolvePortal,
  getPortalFromPath,
  migrateLegacyStorageOnce,

  getToken: (portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    return readRaw(keys.token);
  },

  setToken: (token, portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    writeRaw(keys.token, token || null);
  },

  setSession: (token, user, workspace, portal) => {
    migrateLegacyStorageOnce();
    const inferredPortal =
      portal === 'admin' || portal === 'client'
        ? portal
        : user?.role === 'superadmin' && getPortalFromPath() === 'admin'
        ? 'admin'
        : resolvePortal(portal);
    const keys = getKeys(inferredPortal);

    if (token) {
      writeRaw(keys.token, token);
    }
    if (user) {
      writeRaw(keys.user, JSON.stringify(user));
    }
    if (workspace) {
      writeRaw(keys.workspace, JSON.stringify(workspace));
      if (workspace._id) {
        writeRaw(keys.wsId, String(workspace._id));
      }
    }
  },

  getUser: (portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    try {
      const raw = readRaw(keys.user);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setUser: (user, portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    writeRaw(keys.user, user ? JSON.stringify(user) : null);
  },

  getActiveWorkspace: (portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    try {
      const raw = readRaw(keys.workspace);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setActiveWorkspace: (ws, portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    if (ws) {
      writeRaw(keys.workspace, JSON.stringify(ws));
      if (ws._id) {
        writeRaw(keys.wsId, String(ws._id));
      }
    } else {
      writeRaw(keys.workspace, null);
      writeRaw(keys.wsId, null);
    }
  },

  getActiveWsId: (portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    return readRaw(keys.wsId);
  },

  setActiveWsId: (wsId, portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    writeRaw(keys.wsId, wsId ? String(wsId) : null);
  },

  clearSession: (portal) => {
    migrateLegacyStorageOnce();
    const keys = getKeys(portal);
    writeRaw(keys.token, null);
    writeRaw(keys.user, null);
    writeRaw(keys.workspace, null);
    writeRaw(keys.wsId, null);
  },
};

export default authStorage;
