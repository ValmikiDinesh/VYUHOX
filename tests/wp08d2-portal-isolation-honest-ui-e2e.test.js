/**
 * tests/wp08d2-portal-isolation-honest-ui-e2e.test.js
 *
 * WP-08D-2 Automated Regression Suite:
 *  1. Portal-Isolated Auth Storage (`vyuhox_admin_*` vs `vyuhox_client_*` + role-gated legacy migration)
 *  2. Portal-Aware Request Headers & Non-Destructive Explicit-Code 401 Interceptor (`api.js`)
 *  3. Safe Formatters & Regional Currency Resolution (`safeFormat.js`)
 *  4. Source Guardrails: /admin Hard Route Gate, Zero Mock Admin Login, 7 Sovereign Hubs, Zero Fake Badges/Alerts/Legacy Strings
 *  5. Concurrency Safety on `/api/social/integrations/status` & `/api/strategy/brand-voice/:workspaceId` (Zero E11000 HTTP 500)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import express from 'express';
import dotenv from 'dotenv';

import { authStorage, __resetLegacyMigrationForTest } from '../client/src/services/authStorage.js';
import { authedFetch, resolveRequestPortal, getAuthHeaders } from '../client/src/services/api.js';
import {
  safeNumber,
  safeText,
  safeDate,
  resolveWorkspaceBilling,
  formatWalletCurrency,
} from '../client/src/utils/safeFormat.js';

import { signToken } from '../src/config/jwt.js';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { SocialAccountConfig } from '../src/models/SocialAccountConfig.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { socialRoutes } from '../src/routes/socialRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

function walkClientFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkClientFiles(full, files);
    else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

describe('WP-08D-2: Portal Session Isolation, Anti-Misleading UI & Concurrency Hardening', () => {
  const originalGlobals = {};
  let server = null;
  let apiBase = null;
  const createdIds = { wsIds: [], userIds: [] };

  before(async () => {
    originalGlobals.window = globalThis.window;
    originalGlobals.localStorage = globalThis.localStorage;
    originalGlobals.sessionStorage = globalThis.sessionStorage;
    originalGlobals.CustomEvent = globalThis.CustomEvent;
    originalGlobals.fetch = globalThis.fetch;

    globalThis.localStorage = createMemoryStorage();
    globalThis.sessionStorage = createMemoryStorage();
    globalThis.CustomEvent = class CustomEventMock {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    };
    const eventTarget = new EventTarget();
    globalThis.window = {
      location: { pathname: '/app', hash: '', search: '' },
      localStorage: globalThis.localStorage,
      sessionStorage: globalThis.sessionStorage,
      dispatchEvent: (ev) => eventTarget.dispatchEvent(ev),
      addEventListener: (t, cb) => eventTarget.addEventListener(t, cb),
      removeEventListener: (t, cb) => eventTarget.removeEventListener(t, cb),
      _events: eventTarget,
    };

    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const app = express();
    app.use(express.json());
    app.use('/api/social', socialRoutes);
    app.use('/api/strategy', strategyRoutes);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        apiBase = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((r) => server.close(r));
    }
    try {
      if (createdIds.wsIds.length) {
        await SocialAccountConfig.deleteMany({ workspaceId: { $in: createdIds.wsIds } });
        await BusinessBrain.deleteMany({ workspaceId: { $in: createdIds.wsIds } });
        await Workspace.deleteMany({ _id: { $in: createdIds.wsIds } });
      }
      if (createdIds.userIds.length) {
        await User.deleteMany({ _id: { $in: createdIds.userIds } });
      }
    } catch {}

    globalThis.window = originalGlobals.window;
    globalThis.localStorage = originalGlobals.localStorage;
    globalThis.sessionStorage = originalGlobals.sessionStorage;
    globalThis.CustomEvent = originalGlobals.CustomEvent;
    globalThis.fetch = originalGlobals.fetch;
    await mongoose.disconnect();
  });

  describe('1. Portal-Isolated Auth Storage & Role-Gated Migration', () => {
    it('isolates vyuhox_admin_* and vyuhox_client_* keys cleanly without overwriting across portals', () => {
      globalThis.localStorage.clear();
      globalThis.sessionStorage.clear();
      __resetLegacyMigrationForTest();

      const adminUser = { id: 'adm1', email: 'admin@vyuhox.test', role: 'superadmin' };
      const clientUser = { id: 'cli1', email: 'founder@acme.test', role: 'workspace_owner' };

      authStorage.setSession('jwt-admin-123', adminUser, { _id: 'ws_hq', name: 'HQ' }, 'admin');
      authStorage.setSession('jwt-client-456', clientUser, { _id: 'ws_c1', name: 'Acme' }, 'client');

      assert.equal(authStorage.getToken('admin'), 'jwt-admin-123');
      assert.equal(authStorage.getToken('client'), 'jwt-client-456');
      assert.equal(authStorage.getUser('admin')?.role, 'superadmin');
      assert.equal(authStorage.getUser('client')?.role, 'workspace_owner');

      // Clearing client session leaves admin session intact
      authStorage.clearSession('client');
      assert.equal(authStorage.getToken('client'), null);
      assert.equal(authStorage.getToken('admin'), 'jwt-admin-123');

      // Pathname resolution binds /admin to admin and /app to client
      globalThis.window.location.pathname = '/admin';
      assert.equal(authStorage.getToken(), 'jwt-admin-123');
      globalThis.window.location.pathname = '/app';
      assert.equal(authStorage.getToken(), null);
    });

    it('migrates legacy vyuhox_token strictly matching user.role and removes legacy keys', () => {
      globalThis.localStorage.clear();
      globalThis.sessionStorage.clear();
      __resetLegacyMigrationForTest();

      globalThis.localStorage.setItem('vyuhox_token', 'legacy-sa-tok');
      globalThis.localStorage.setItem(
        'vyuhox_user',
        JSON.stringify({ id: 'sa9', role: 'superadmin' })
      );

      assert.equal(authStorage.getToken('admin'), 'legacy-sa-tok');
      assert.equal(authStorage.getToken('client'), null);
      assert.equal(globalThis.localStorage.getItem('vyuhox_token'), null);
    });
  });

  describe('2. Portal-Aware API Headers & Strict Explicit-401 Expiry Interceptor', () => {
    it('routes /api/admin/* with admin token and only triggers vyuhox:session_expired on explicit VYUHOX 401 codes when token sent', async () => {
      globalThis.localStorage.clear();
      globalThis.sessionStorage.clear();
      __resetLegacyMigrationForTest();

      authStorage.setSession('adm-jwt', { id: 'a1', role: 'superadmin' }, { _id: 'ws_a' }, 'admin');
      authStorage.setSession('cli-jwt', { id: 'c1', role: 'workspace_owner' }, { _id: 'ws_c' }, 'client');

      assert.equal(resolveRequestPortal('/api/admin/regional-pricing'), 'admin');
      globalThis.window.location.pathname = '/app';
      assert.equal(getAuthHeaders({}, 'admin').Authorization, 'Bearer adm-jwt');
      assert.equal(getAuthHeaders({}, 'client').Authorization, 'Bearer cli-jwt');

      const events = [];
      globalThis.window.dispatchEvent = (ev) => events.push(ev);

      // 403 / 500 / non-VYUHOX 401 must NEVER emit session_expired
      for (const mockRes of [
        { status: 403, body: { code: 'FORBIDDEN' } },
        { status: 500, body: { code: 'INTERNAL_ERROR' } },
        { status: 401, body: { code: 'THIRD_PARTY_TOKEN_INVALID' } },
      ]) {
        globalThis.fetch = async () =>
          new Response(JSON.stringify(mockRes.body), {
            status: mockRes.status,
            headers: { 'Content-Type': 'application/json' },
          });
        await authedFetch('/api/leads');
      }
      assert.equal(events.length, 0, 'Non-VYUHOX or non-401 failures must never trigger logout');

      // Explicit TOKEN_EXPIRED 401 WITH Authorization header MUST emit vyuhox:session_expired scoped to portal
      globalThis.window._last401Dispatch_admin = 0;
      globalThis.fetch = async () =>
        new Response(JSON.stringify({ code: 'TOKEN_EXPIRED', message: 'Expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      await authedFetch('/api/admin/regional-pricing');
      assert.equal(events.length, 1);
      assert.equal(events[0].type, 'vyuhox:session_expired');
      assert.equal(events[0].detail.portal, 'admin');
      assert.equal(events[0].detail.code, 'TOKEN_EXPIRED');

      // Request without any stored token (no Authorization sent) must NOT dispatch session_expired
      authStorage.clearSession('client');
      globalThis.window._last401Dispatch_client = 0;
      globalThis.window.location.pathname = '/app';
      await authedFetch('/api/leads');
      assert.equal(events.length, 1);
    });
  });

  describe('3. Safe Formatters & Regional Currency Resolution', () => {
    it('prevents NaN, Invalid Date, [object Object], and hardcoded FX multipliers', () => {
      assert.equal(safeNumber(undefined, 0), 0);
      assert.equal(safeNumber(Number.NaN, 12), 12);
      assert.equal(safeText({ label: 'Ready' }), 'Ready');
      assert.equal(safeText('[object Object]'), '—');
      assert.equal(safeDate('not-a-date', '—'), '—');

      const inBilling = resolveWorkspaceBilling({ billingRegion: 'IN', currency: 'INR' });
      assert.equal(inBilling.symbol, '₹');
      assert.equal(inBilling.gateway, 'Razorpay');

      const globalBilling = resolveWorkspaceBilling({ billingRegion: 'GLOBAL', currency: 'USD' });
      assert.equal(globalBilling.symbol, '$');
      assert.equal(globalBilling.gateway, 'Stripe');

      assert.equal(formatWalletCurrency(10, { isINR: true, exchangeRate: 85 }), '₹850');
      assert.equal(formatWalletCurrency(10, { isINR: true, exchangeRate: null }), '$10.00');
    });
  });

  describe('4. Source Guardrails Across Client Portal & Honest UI', () => {
    it('enforces hard /admin route gate, zero mock admin login, 7 Sovereign Hubs, and zero forbidden strings', () => {
      const appSrc = fs.readFileSync(path.resolve('client/src/App.jsx'), 'utf8');
      const adminAuthSrc = fs.readFileSync(path.resolve('client/src/pages/AdminAuthPage.jsx'), 'utf8');
      const sidebarSrc = fs.readFileSync(path.resolve('client/src/components/Sidebar.jsx'), 'utf8');

      assert.ok(appSrc.includes("currentView === 'admin_portal'"), 'App.jsx must use dedicated admin_portal state');
      assert.ok(appSrc.includes('isAdminPath || currentView === \'admin_portal\''), 'App.jsx must gate /admin before client UI');
      assert.ok(!adminAuthSrc.includes('mockAdminUser'), 'AdminAuthPage.jsx must never include offline mock superadmin');
      assert.ok(!/onAuthSuccess\([^)]*'superadmin'\)/.test(adminAuthSrc), 'AdminAuthPage.jsx must pass real JWT token, never "superadmin" string');
      assert.ok(/onAuthSuccess\([^)]*res\.token\)/.test(adminAuthSrc), 'AdminAuthPage.jsx must forward res.token to onAuthSuccess');

      for (const hub of [
        'Command HQ',
        'Pipeline & CRM',
        'Revenue Playbooks',
        'Creative Studio',
        'Paid Growth',
        'Organic SEO & AEO',
        'Settings & Governance',
      ]) {
        assert.ok(sidebarSrc.includes(hub), `Sidebar missing canonical Sovereign Hub: ${hub}`);
      }

      const clientFiles = walkClientFiles(path.resolve('client/src'));
      const bannedPatterns = [
        { name: 'window.alert(', re: /\balert\(/ },
        { name: 'OAUTH READY', re: /OAUTH READY/ },
        { name: 'Autopilot: ON', re: /Autopilot: ON/ },
        { name: 'Sophia Sterling', re: /Sophia Sterling/ },
        { name: 'SOC2 Type II', re: /SOC\s*2\s*Type\s*II/i },
        { name: 'Hardcoded dev key vyuhox2026', re: /vyuhox2026/ },
      ];

      for (const filePath of clientFiles) {
        const content = fs.readFileSync(filePath, 'utf8');
        for (const pat of bannedPatterns) {
          assert.ok(
            !pat.re.test(content),
            `Forbidden pattern "${pat.name}" found in ${path.relative(process.cwd(), filePath)}`
          );
        }
      }
    });
  });

  describe('5. Concurrent Empty-Workspace Atomic Upsert Safety (No E11000 500)', () => {
    it('handles simultaneous parallel GET requests for new empty workspaces cleanly with HTTP 200', async () => {
      const nonce = Date.now();
      const userId = new mongoose.Types.ObjectId();
      const ws = await Workspace.create({
        name: `Concurrent Upsert Corp ${nonce}`,
        slug: `concurrent-${nonce}`,
        ownerId: userId,
        ownerEmail: `conc_${nonce}@vyuhox.test`,
        billingRegion: 'IN',
        currency: 'INR',
      });
      createdIds.wsIds.push(ws._id);

      const user = await User.create({
        _id: userId,
        name: 'Concurrent User',
        email: `conc_${nonce}@vyuhox.test`,
        passwordHash: await bcrypt.hash('Pass123!', 8),
        role: 'workspace_owner',
        workspaceId: ws._id,
        isActive: true,
      });
      createdIds.userIds.push(user._id);

      const tok = signToken({ userId: user._id, role: user.role, tokenVersion: 0 });
      const reqHeaders = {
        Authorization: `Bearer ${tok}`,
        'x-workspace-id': String(ws._id),
      };

      const fetchOriginal = originalGlobals.fetch;
      const socialResponses = await Promise.all([
        fetchOriginal(`${apiBase}/api/social/integrations/status`, { headers: reqHeaders }),
        fetchOriginal(`${apiBase}/api/social/integrations/status`, { headers: reqHeaders }),
        fetchOriginal(`${apiBase}/api/social/integrations/status`, { headers: reqHeaders }),
      ]);
      for (const r of socialResponses) {
        assert.equal(r.status, 200);
        const body = await r.json();
        assert.equal(body.success, true);
      }

      const brainResponses = await Promise.all([
        fetchOriginal(`${apiBase}/api/strategy/brand-voice/${ws._id}`, { headers: reqHeaders }),
        fetchOriginal(`${apiBase}/api/strategy/brand-voice/${ws._id}`, { headers: reqHeaders }),
        fetchOriginal(`${apiBase}/api/strategy/brand-voice/${ws._id}`, { headers: reqHeaders }),
      ]);
      for (const r of brainResponses) {
        assert.equal(r.status, 200);
        const body = await r.json();
        assert.equal(body.success, true);
      }
    });
  });
});
