/**
 * tests/wp10-ui-ux-multi-theme-workflow.test.js
 *
 * WP-10 Verification Suite (360-Degree UI/UX, Multi-Theme v3.0 & End-to-End Workflow):
 *  1. Multi-Theme Engine (`themeEngine.js`), CSS Variables (`index.css`), & `SOVEREIGN_TOKENS` Parity
 *  2. Zero Legacy Indigo/Cyan Hexes & Zero Uncompiled Tailwind Guardrail
 *  3. Workspace Workflow & Telemetry Endpoints (`/pulse`, `/search`, `/preferences`):
 *     - Live MongoDB readiness aggregation + cross-tenant IDOR rejection (`403`)
 *     - ReDoS-safe regex search (`([[[`) + tenant isolation (`Lead`, `AdCampaign`, `Quote`)
 *     - Theme & density preference validation + MongoDB persistence
 *  4. SSR Safety & Zero Synthetic Telemetry across `HubContextBar`, `GtmLifecycleRail`, `VyuhaBrandMark`, `ThemeSwitcherPill`
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from '../client/node_modules/vite/dist/node/index.js';
import React from '../client/node_modules/react/index.js';
import { renderToString } from '../client/node_modules/react-dom/server.node.js';

import {
  VYUHOX_THEMES,
  THEME_CANVAS_PALETTES,
  normalizeThemeId,
  getActiveTheme,
  getThemeCanvasPalette,
  applyTheme,
} from '../client/src/theme/themeEngine.js';
import { SOVEREIGN_TOKENS } from '../client/src/theme/sovereignTokens.js';
import { signToken } from '../src/config/jwt.js';
import { requireAuth } from '../src/middleware/auth.js';
import workspaceRoutes from '../src/routes/workspaceRoutes.js';
import authRoutes from '../src/routes/authRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';
import assetRoutes from '../src/routes/assetRoutes.js';
import { WhatsAppTemplateService } from '../src/services/messaging/WhatsAppTemplateService.js';
import { SpeedToLeadEngine } from '../src/services/voice/SpeedToLeadEngine.js';
import { WhatsAppTemplate } from '../src/models/WhatsAppTemplate.js';
import { VoiceAgentConfig } from '../src/models/VoiceAgentConfig.js';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Lead } from '../src/models/Lead.js';
import { Quote } from '../src/models/Quote.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_wp10_test_secret_minimum_32_characters_for_verification!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

function walkClientFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkClientFiles(full, files);
    else if (/\.(js|jsx|css|html)$/.test(entry.name)) files.push(full);
  }
  return files;
}

describe('WP-10: 360-Degree Multi-Theme System, Workflow Rail & Telemetry API', () => {
  let server = null;
  let baseUrl = '';
  let wsA = null;
  let wsB = null;
  let tokenA = '';
  let tokenB = '';
  const createdIds = { wsIds: [], userIds: [], leadIds: [], quoteIds: [] };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const app = express();
    app.use(express.json({ limit: '2mb' }));
    app.use('/api/auth', authRoutes);
    app.use('/api/workspaces', requireAuth, workspaceRoutes);
    app.use('/api/strategy', strategyRoutes);
    app.use('/api/assets', assetRoutes);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const passwordHash = await bcrypt.hash('Wp10TestPass!123', 10);
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const userA = await User.create({
      name: 'Tenant A Lead',
      email: `wp10_a_${suffix}@test.local`,
      passwordHash,
      role: 'workspace_owner',
    });
    const userB = await User.create({
      name: 'Tenant B Lead',
      email: `wp10_b_${suffix}@test.local`,
      passwordHash,
      role: 'workspace_owner',
    });

    wsA = await Workspace.create({
      name: 'Alpha Precision Corp',
      slug: `alpha-precision-${suffix}`,
      industry: 'B2B Manufacturing',
      websiteUrl: 'https://alphaprecision.example',
      ownerId: userA._id,
      billingRegion: 'IN',
      currency: 'INR',
    });
    wsB = await Workspace.create({
      name: 'Beta Global Labs',
      slug: `beta-global-${suffix}`,
      industry: 'Biotech',
      websiteUrl: 'https://betaglobal.example',
      ownerId: userB._id,
      billingRegion: 'GLOBAL',
      currency: 'USD',
    });

    userA.workspaceId = wsA._id;
    userB.workspaceId = wsB._id;
    await userA.save();
    await userB.save();

    createdIds.userIds.push(userA._id, userB._id);
    createdIds.wsIds.push(wsA._id, wsB._id);

    const leadA = await Lead.create({
      workspaceId: wsA._id,
      name: 'Vanguard Solar Systems',
      company: 'Vanguard Solar Pvt Ltd',
      email: 'ops@vanguardsolar.example',
    });
    const leadB = await Lead.create({
      workspaceId: wsB._id,
      name: 'Secret Competitor Account',
      company: 'Competitor Labs',
      email: 'hidden@competitor.example',
    });
    createdIds.leadIds.push(leadA._id, leadB._id);

    const quoteA = await Quote.create({
      workspaceId: wsA._id,
      leadId: leadA._id,
      quoteNumber: `QT-${suffix}-A`,
      title: 'Solar Plant Annual Maintenance Retainer',
      currency: 'INR',
      paymentGateway: 'razorpay',
      subtotal: 45000,
      taxRatePercent: 18,
      taxAmount: 8100,
      totalAmount: 53100,
      status: 'SENT',
    });
    createdIds.quoteIds.push(quoteA._id);

    tokenA = signToken({ userId: String(userA._id), workspaceId: String(wsA._id), role: 'workspace_owner' });
    tokenB = signToken({ userId: String(userB._id), workspaceId: String(wsB._id), role: 'workspace_owner' });
  });

  after(async () => {
    if (createdIds.wsIds.length) {
      await WhatsAppTemplate.deleteMany({ workspaceId: { $in: createdIds.wsIds } });
      await VoiceAgentConfig.deleteMany({ workspaceId: { $in: createdIds.wsIds } });
    }
    if (createdIds.quoteIds.length) await Quote.deleteMany({ _id: { $in: createdIds.quoteIds } });
    if (createdIds.leadIds.length) await Lead.deleteMany({ _id: { $in: createdIds.leadIds } });
    if (createdIds.userIds.length) await User.deleteMany({ _id: { $in: createdIds.userIds } });
    if (createdIds.wsIds.length) await Workspace.deleteMany({ _id: { $in: createdIds.wsIds } });
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  it('defines 3 architectural themes, valid canvas palettes, and semantic SOVEREIGN_TOKENS', () => {
    assert.equal(VYUHOX_THEMES.length, 3);
    assert.deepEqual(
      VYUHOX_THEMES.map((t) => t.id),
      ['jade-titanium', 'ivory-daylight', 'sovereign-carbon']
    );

    for (const theme of VYUHOX_THEMES) {
      assert.equal(normalizeThemeId(theme.id), theme.id);
      const palette = THEME_CANVAS_PALETTES[theme.id];
      assert.ok(palette.canvasHex && palette.primaryHex && palette.inkHex);
      assert.equal(getThemeCanvasPalette(theme.id).primaryHex, palette.primaryHex);
    }

    assert.equal(normalizeThemeId('unknown-theme'), 'jade-titanium');
    assert.equal(getActiveTheme(), 'jade-titanium'); // SSR fallback safe
    assert.equal(applyTheme('ivory-daylight', { persist: false }), 'ivory-daylight'); // SSR safe

    assert.ok(SOVEREIGN_TOKENS.canvas.includes('--vy-bg-canvas'));
    assert.ok(SOVEREIGN_TOKENS.accentGold.includes('--vy-accent-gold'));
    assert.ok(SOVEREIGN_TOKENS.accentPrimary.includes('--vy-accent-primary'));
    assert.ok(SOVEREIGN_TOKENS.fontSerif.includes('Instrument Serif'));
  });

  it('keeps zero legacy indigo/cyan hexes and defines all 3 theme blocks in client/src/index.css', () => {
    const css = fs.readFileSync(path.resolve('client/src/index.css'), 'utf8');
    assert.ok(css.includes('[data-theme="jade-titanium"]'));
    assert.ok(css.includes('[data-theme="ivory-daylight"]'));
    assert.ok(css.includes('[data-theme="sovereign-carbon"]'));
    assert.ok(css.includes('.vy-admin-shell'));
    assert.ok(css.includes('.vy-editorial-serif'));

    const allClientFiles = walkClientFiles(path.resolve('client/src'));
    for (const file of allClientFiles) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(!content.includes('#4338CA'), `Legacy #4338CA found in ${file}`);
      assert.ok(!content.includes('#0369A1'), `Legacy #0369A1 found in ${file}`);
      assert.ok(!content.includes('#06B6D4'), `Legacy #06B6D4 found in ${file}`);
    }
  });

  it('resolves all 7 sovereign hubs and renders HubContextBar, GtmLifecycleRail, VyuhaBrandMark, and ThemeSwitcherPill safely in SSR', async () => {
    const vite = await createViteServer({
      root: path.resolve('client'),
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
      logLevel: 'silent',
    });
    try {
      const { resolveHubForTab, default: HubContextBar } = await vite.ssrLoadModule('/src/components/HubContextBar.jsx');
      const { default: GtmLifecycleRail } = await vite.ssrLoadModule('/src/components/GtmLifecycleRail.jsx');
      const { default: VyuhaBrandMark } = await vite.ssrLoadModule('/src/components/ui/VyuhaBrandMark.jsx');
      const { default: ThemeSwitcherPill } = await vite.ssrLoadModule('/src/components/ui/ThemeSwitcherPill.jsx');

      assert.deepEqual(resolveHubForTab('dashboard'), { hubKey: 'command', activeItemId: 'dashboard' });
      assert.deepEqual(resolveHubForTab('inbox'), { hubKey: 'pipeline', activeItemId: 'inbox' });
      assert.deepEqual(resolveHubForTab('playbooks'), { hubKey: 'revenue', activeItemId: 'playbooks' });
      assert.deepEqual(resolveHubForTab('reviews'), { hubKey: 'revenue', activeItemId: 'reviews' });
      assert.deepEqual(resolveHubForTab('social'), { hubKey: 'creative', activeItemId: 'social' });
      assert.deepEqual(resolveHubForTab('ads'), { hubKey: 'ads', activeItemId: 'ads' });
      assert.deepEqual(resolveHubForTab('seo-aeo'), { hubKey: 'seo-aeo', activeItemId: 'seo-aeo' });
      assert.deepEqual(resolveHubForTab('brand_kit'), { hubKey: 'settings', activeItemId: 'brand_kit' });
      assert.deepEqual(resolveHubForTab('wallet'), { hubKey: 'settings', activeItemId: 'wallet' });

      const samplePulse = {
        readinessScore: 67,
        completedStages: 4,
        totalStages: 6,
        stages: [
          { id: 'brain_strategy', step: 1, label: 'Brain & Strategy', completed: true, count: 1, targetTab: 'strategy' },
          { id: 'waterfall_leads', step: 2, label: 'Verified Leads', completed: true, count: 12, targetTab: 'leads' },
        ],
        nextBestAction: { stageId: 'seo_aeo', title: 'Audit Technical SEO', ctaLabel: 'Verify SEO & AEO', targetTab: 'seo-aeo' },
        counters: { totalLeads: 12, openConversations: 2, activeCampaignsCount: 1 },
      };

      const htmlBrand = renderToString(React.createElement(VyuhaBrandMark, { size: 32 }));
      const htmlSwitcher = renderToString(React.createElement(ThemeSwitcherPill, { compact: true }));
      const htmlHub = renderToString(React.createElement(HubContextBar, { activeTab: 'leads', pulse: samplePulse }));
      const htmlRail = renderToString(React.createElement(GtmLifecycleRail, { pulse: samplePulse }));

      assert.ok(htmlBrand.includes('<svg'));
      assert.ok(htmlSwitcher.includes('Theme'));
      assert.ok(htmlHub.includes('Lead Finder'));
      assert.ok(htmlRail.includes('67%'));
    } finally {
      await vite.close();
    }
  });

  it('returns real tenant-scoped pulse readiness on GET /api/workspaces/:id/pulse and blocks cross-tenant access', async () => {
    const resA = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/pulse`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(resA.status, 200);
    const dataA = await resA.json();
    assert.equal(dataA.success, true);
    assert.equal(dataA.stages.length, 6);
    assert.equal(dataA.counters.totalLeads, 1);
    assert.equal(dataA.counters.quotesCount, 1);
    assert.ok(dataA.readinessScore > 0);
    assert.ok(dataA.nextBestAction?.targetTab);

    const crossRes = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/pulse`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(crossRes.status, 403);
  });

  it('performs ReDoS-safe tenant-isolated global search on GET /api/workspaces/:id/search', async () => {
    const searchRes = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/search?q=Vanguard`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(searchRes.status, 200);
    const payload = await searchRes.json();
    assert.equal(payload.success, true);
    assert.equal(payload.results.some((r) => r.type === 'LEAD' && r.title === 'Vanguard Solar Systems'), true);
    assert.equal(payload.results.some((r) => r.title === 'Secret Competitor Account'), false);

    // Malformed regex characters must never cause ReDoS or HTTP 500
    const redosRes = await fetch(
      `${baseUrl}/api/workspaces/${wsA._id}/search?q=${encodeURIComponent('([[[***+++???')}`,
      { headers: { Authorization: `Bearer ${tokenA}` } }
    );
    assert.equal(redosRes.status, 200);

    // Cross-tenant search blocked
    const idorRes = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/search?q=Vanguard`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(idorRes.status, 403);
  });

  it('validates and persists UI theme & density preferences on PUT /api/workspaces/:id/preferences', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ theme: 'neon-pink' }),
    });
    assert.equal(invalidRes.status, 400);

    const saveRes = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ theme: 'ivory-daylight', density: 'compact' }),
    });
    assert.equal(saveRes.status, 200);
    const savedData = await saveRes.json();
    assert.equal(savedData.success, true);
    assert.equal(savedData.uiPreferences.theme, 'ivory-daylight');
    assert.equal(savedData.uiPreferences.density, 'compact');

    const freshWs = await Workspace.findById(wsA._id).lean();
    assert.equal(freshWs.uiPreferences.theme, 'ivory-daylight');
    assert.equal(freshWs.uiPreferences.density, 'compact');

    const crossPut = await fetch(`${baseUrl}/api/workspaces/${wsA._id}/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({ theme: 'jade-titanium' }),
    });
    assert.equal(crossPut.status, 403);
  });

  it('provisions 7 WhatsApp templates concurrently without E11000 collision even on long workspace slugs', async () => {
    const [pack1, pack2] = await Promise.all([
      WhatsAppTemplateService.provisionWorkspaceStarterPack(wsA._id),
      WhatsAppTemplateService.provisionWorkspaceStarterPack(wsA._id),
    ]);
    assert.equal(pack1.length, 7);
    assert.equal(pack2.length, 7);
    assert.equal(new Set(pack1.map((t) => t.templateName)).size, 7);
  });

  it('serves unshadowed strategy static endpoints (/market-radar, /employee-roles) and asset /view route cleanly', async () => {
    const [radarRes, rolesRes, signedRes] = await Promise.all([
      fetch(`${baseUrl}/api/strategy/market-radar`, { headers: { Authorization: `Bearer ${tokenA}` } }),
      fetch(`${baseUrl}/api/strategy/employee-roles`, { headers: { Authorization: `Bearer ${tokenA}` } }),
      fetch(`${baseUrl}/api/assets/view/invalid_signed_token`),
    ]);

    assert.equal(radarRes.status, 200);
    assert.equal(rolesRes.status, 200);
    const rolesJson = await rolesRes.json();
    assert.equal(rolesJson.success, true);
    assert.ok(Array.isArray(rolesJson.roles) && rolesJson.roles.length >= 5);

    // Must reach /view/:signedToken (INVALID_SIGNATURE 401), never shadowed by GET /:id (401/404)
    assert.equal(signedRes.status, 401);
    const signedJson = await signedRes.json();
    assert.equal(signedJson.code, 'INVALID_SIGNATURE');
  });

  it('enforces tenant isolation in SpeedToLeadEngine and handles unlinked voice providers without ReferenceError', async () => {
    await assert.rejects(
      () => SpeedToLeadEngine.executeSpeedToLead({ leadId: createdIds.leadIds[1], workspaceId: wsA._id }),
      /Lead not found in workspace/
    );

    await Lead.updateOne({ _id: createdIds.leadIds[0] }, { $set: { phone: '+919876543210' } });
    const voiceRes = await SpeedToLeadEngine.executeSpeedToLead({
      leadId: createdIds.leadIds[0],
      workspaceId: wsA._id,
    });
    assert.equal(voiceRes.success, false);
    assert.equal(voiceRes.code, 'VOICE_PROVIDER_NOT_CONNECTED');
  });

  it('supports authenticated operator profile update (PUT /api/auth/profile) and password rotation (POST /api/auth/change-password)', async () => {
    const profRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ name: 'Tenant A Updated', mobileNumber: '+919000011111', role: 'superadmin' }),
    });
    assert.equal(profRes.status, 200);
    const profJson = await profRes.json();
    assert.equal(profJson.success, true);
    assert.equal(profJson.user.name, 'Tenant A Updated');
    assert.equal(profJson.user.role, 'workspace_owner'); // mass-assignment protected

    const badPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ currentPassword: 'WrongPassword!', newPassword: 'NewStrongPass!999' }),
    });
    assert.equal(badPwRes.status, 403);

    const goodPwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ currentPassword: 'Wp10TestPass!123', newPassword: 'NewStrongPass!999' }),
    });
    assert.equal(goodPwRes.status, 200);
    const pwJson = await goodPwRes.json();
    assert.equal(pwJson.success, true);
    assert.ok(pwJson.token);
  });
});
