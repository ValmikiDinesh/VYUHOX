/**
 * tests/wp08d1-backend-security-sanjaya-hardening.test.js
 *
 * WP-08D-1: Zero-Trust Security, Multi-Tenancy, Auth/401 Hygiene,
 * Webhook Crypto Verification, SSRF/NoSQL/ReDoS Defense, Atomic Wallet Ledger,
 * Empty-Workspace 500 Sweep, Route Parity & Sanjaya Sovereign OS Overhaul.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import http from 'http';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { io as ioClient } from '../client/node_modules/socket.io-client/build/esm/index.js';

import { signToken } from '../src/config/jwt.js';
import {
  configureSocketServer,
  globalErrorHandler,
  noSqlInjectionGuard,
  sanitizeErrorMessage,
} from '../src/middleware/security.js';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { WalletLedger } from '../src/models/WalletLedger.js';
import { Lead } from '../src/models/Lead.js';
import { Conversation } from '../src/models/Conversation.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { WorkspaceAsset } from '../src/models/WorkspaceAsset.js';
import { Quote } from '../src/models/Quote.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { SupportTicket } from '../src/models/SupportTicket.js';
import { SanjayaAction } from '../src/models/SanjayaAction.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { SocialPost } from '../src/models/SocialPost.js';

import authRoutes from '../src/routes/authRoutes.js';
import workspaceRoutes from '../src/routes/workspaceRoutes.js';
import leadRoutes from '../src/routes/leadRoutes.js';
import walletRoutes from '../src/routes/walletRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';
import { messagingRoutes } from '../src/routes/messagingRoutes.js';
import { webhookRoutes } from '../src/routes/webhookRoutes.js';
import { voiceRoutes } from '../src/routes/voiceRoutes.js';
import assetRoutes from '../src/routes/assetRoutes.js';
import { socialRoutes } from '../src/routes/socialRoutes.js';
import { adsRoutes } from '../src/routes/adsRoutes.js';
import calendarRoutes from '../src/routes/calendarRoutes.js';
import complianceRoutes from '../src/routes/complianceRoutes.js';
import billingRoutes from '../src/routes/billingRoutes.js';
import integrationRoutes from '../src/routes/integrationRoutes.js';
import publicRoutes from '../src/routes/publicRoutes.js';
import seoToolsRoutes from '../src/routes/seoToolsRoutes.js';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';
import supportRoutes from '../src/routes/supportRoutes.js';
import adminMediaRoutes from '../src/routes/adminMediaRoutes.js';
import playbookRoutes from '../src/routes/playbookRoutes.js';

import { WalletLedgerService } from '../src/services/billing/WalletLedgerService.js';
import { LiveSeoCrawlerService } from '../src/services/seo/LiveSeoCrawlerService.js';
import { LeadScraperService } from '../src/services/LeadScraperService.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import { GoogleAdsService } from '../src/services/ads/GoogleAdsService.js';
import { MetaMarketingService } from '../src/services/ads/MetaMarketingService.js';
import { LinkedInAdsService } from '../src/services/ads/LinkedInAdsService.js';
import { SnapchatAdsService } from '../src/services/ads/SnapchatAdsService.js';
import { WhatsAppService } from '../src/services/messaging/WhatsAppService.js';
import { InstagramMessengerService } from '../src/services/messaging/InstagramMessengerService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';
process.env.META_APP_SECRET = 'wp08d1_meta_test_app_secret_32chars';
process.env.META_WEBHOOK_VERIFY_TOKEN = 'wp08d1_meta_verify_tok';
process.env.BLAND_WEBHOOK_SECRET = 'wp08d1_bland_webhook_secret_32chars';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('WP-08D-1: Zero-Trust Backend Security, Auth Hygiene, Atomic Wallet & Sanjaya Hardening', () => {
  let httpServer = null;
  let ioServer = null;
  let API_BASE = null;

  let wsA = null;
  let wsB = null;
  let wsEmpty = null;
  let userA = null;
  let userB = null;
  let userEmpty = null;
  let superAdmin = null;
  let tokenA = null;
  let tokenB = null;
  let tokenEmpty = null;
  let tokenAdmin = null;

  let leadA = null;
  let convA = null;
  let campA = null;
  let assetA = null;
  let quoteA = null;
  let strategyA = null;
  let brainA = null;
  let ticketA = null;

  const createdWorkspaceIds = [];
  const createdUserIds = [];

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const nonce = Date.now();
    const passHash = await bcrypt.hash('TestPass123!', 8);

    wsA = await Workspace.create({
      name: 'Tenant Alpha India',
      slug: `alpha-in-${nonce}`,
      billingRegion: 'IN',
      baseCountry: 'IN',
      billingCountry: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
      operatingMode: 'AI_COMPANY',
      industry: 'Healthcare SaaS',
    });
    wsB = await Workspace.create({
      name: 'Tenant Beta Global',
      slug: `beta-gl-${nonce}`,
      billingRegion: 'GLOBAL',
      baseCountry: 'US',
      billingCountry: 'US',
      currency: 'USD',
      paymentGateway: 'stripe',
      operatingMode: 'AI_COMPANY',
      industry: 'Enterprise FinTech',
    });
    wsEmpty = await Workspace.create({
      name: 'Brand New Empty Workspace',
      slug: `empty-ws-${nonce}`,
      billingRegion: 'GLOBAL',
      baseCountry: 'US',
      billingCountry: 'US',
      currency: 'USD',
      paymentGateway: 'stripe',
      operatingMode: 'TOOL',
      industry: 'Consulting',
    });
    createdWorkspaceIds.push(wsA._id, wsB._id, wsEmpty._id);

    userA = await User.create({
      name: 'Alpha Owner',
      email: `alpha-${nonce}@vyuhox.test`,
      passwordHash: passHash,
      role: 'workspace_owner',
      workspaceId: wsA._id,
      isActive: true,
    });
    userB = await User.create({
      name: 'Beta Owner',
      email: `beta-${nonce}@vyuhox.test`,
      passwordHash: passHash,
      role: 'workspace_owner',
      workspaceId: wsB._id,
      isActive: true,
    });
    userEmpty = await User.create({
      name: 'Empty Owner',
      email: `empty-${nonce}@vyuhox.test`,
      passwordHash: passHash,
      role: 'workspace_owner',
      workspaceId: wsEmpty._id,
      isActive: true,
    });
    superAdmin = await User.create({
      name: 'Root Super Admin',
      email: `superadmin-${nonce}@vyuhox.test`,
      passwordHash: passHash,
      role: 'superadmin',
      isPrimarySuperAdmin: true,
      workspaceId: wsA._id,
      isActive: true,
    });
    createdUserIds.push(userA._id, userB._id, userEmpty._id, superAdmin._id);

    tokenA = signToken({ userId: userA._id, role: userA.role, tokenVersion: 0 });
    tokenB = signToken({ userId: userB._id, role: userB.role, tokenVersion: 0 });
    tokenEmpty = signToken({ userId: userEmpty._id, role: userEmpty.role, tokenVersion: 0 });
    tokenAdmin = signToken({ userId: superAdmin._id, role: superAdmin.role, tokenVersion: 0 });

    await Wallet.create({ workspaceId: wsA._id, balanceUSD: 25.0, transactions: [] });
    await Wallet.create({ workspaceId: wsB._id, balanceUSD: 100.0, transactions: [] });

    leadA = await Lead.create({
      workspaceId: wsA._id,
      name: 'Tenant A Lead',
      email: `leada-${nonce}@example.com`,
      phone: '+919800011223',
      company: 'Alpha Clinic',
      stage: 'Prospect',
      score: 88,
    });
    convA = await Conversation.create({
      workspaceId: wsA._id,
      leadId: leadA._id,
      channel: 'whatsapp',
      lastMessageSnippet: 'Interested in pricing',
    });
    campA = await AdCampaign.create({
      workspaceId: wsA._id,
      campaignName: 'Alpha Meta Campaign',
      platform: 'META',
      objective: 'LEAD_GENERATION',
      status: 'ACTIVE',
      dailyBudget: 1500,
    });
    assetA = await WorkspaceAsset.create({
      workspaceId: wsA._id,
      userId: userA._id,
      url: '/api/assets/placeholder',
      filename: `alpha_${nonce}.png`,
      originalName: 'alpha.png',
      mimeType: 'image/png',
      size: 1024,
      assetType: 'PRODUCT_IMAGE',
      status: 'PRIVATE',
    });
    quoteA = await Quote.create({
      workspaceId: wsA._id,
      leadId: leadA._id,
      quoteNumber: `Q-${nonce}`,
      title: 'Alpha Annual Plan',
      subtotal: 10000,
      taxRatePercent: 18,
      taxAmount: 1800,
      totalAmount: 11800,
      currency: 'INR',
      paymentGateway: 'razorpay',
    });
    strategyA = await GtmStrategy.create({
      workspaceId: wsA._id,
      businessName: 'Tenant Alpha India',
      category: 'Healthcare SaaS',
      targetUrl: 'https://alpha.example.com',
      status: 'ACTIVE',
      analysisResult: { executiveSummary: 'Alpha Strategy Summary' },
    });
    brainA = await BusinessBrain.create({
      workspaceId: wsA._id,
      businessName: 'Tenant Alpha India',
      brainTrainingStatus: 'TRAINED',
    });
    ticketA = await SupportTicket.create({
      ticketNumber: `TICK-${nonce}`,
      workspaceId: wsA._id,
      workspaceName: wsA.name,
      userId: userA._id,
      userEmail: userA.email,
      userName: userA.name,
      subject: 'Alpha Support Issue',
      message: 'Private ticket diagnostics for Alpha',
    });

    const app = express();
    httpServer = http.createServer(app);
    ioServer = new SocketIOServer(httpServer, { cors: { origin: '*' } });
    app.set('io', ioServer);
    configureSocketServer(ioServer);

    app.use(
      express.json({
        limit: '10mb',
        verify: (req, res, buf) => {
          req.rawBody = buf;
        },
      })
    );
    app.use(express.urlencoded({ extended: true }));
    app.use(noSqlInjectionGuard);

    app.get('/api/test/crash-leak', () => {
      const err = new Error(
        'Failure at mongodb+srv://admin:SuperSecretPass123@prod.mongodb.net/vyuhox C:\\Users\\Admin\\secret\\app.js sk_live_secretKey998877\n    at internalHandler (C:\\VYUHOX\\server.js:123:45)'
      );
      throw err;
    });

    app.use('/api/auth', authRoutes);
    app.use('/api/workspaces', workspaceRoutes);
    app.use('/api/leads', leadRoutes);
    app.use('/api/wallet', walletRoutes);
    app.use('/api/strategy', strategyRoutes);
    app.use('/api/messaging', messagingRoutes);
    app.use('/api/webhooks', webhookRoutes);
    app.use('/api/voice', voiceRoutes);
    app.use('/api/assets', assetRoutes);
    app.use('/api/social', socialRoutes);
    app.use('/api/ads', adsRoutes);
    app.use('/api/calendar', calendarRoutes);
    app.use('/api/compliance', complianceRoutes);
    app.use('/api/billing', billingRoutes);
    app.use('/api/integrations', integrationRoutes);
    app.use('/api/public', publicRoutes);
    app.use('/api/seo', seoToolsRoutes);
    app.use('/api/sanjaya', sanjayaRoutes);
    app.use('/api/support', supportRoutes);
    app.use('/api/admin', adminMediaRoutes);
    app.use('/api/playbooks', playbookRoutes);

    app.use(globalErrorHandler);

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        API_BASE = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    LlmGatewayService.testDriver = null;
    LeadScraperService.clearTestDriver();

    if (ioServer) {
      await new Promise((resolve) => ioServer.close(resolve));
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }

    await Promise.all([
      Lead.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      Conversation.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      AdCampaign.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      WorkspaceAsset.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      Quote.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      GtmStrategy.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      BusinessBrain.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      SupportTicket.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      SanjayaAction.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      SanjayaSession.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      SocialPost.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      WalletLedger.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      Wallet.deleteMany({ workspaceId: { $in: createdWorkspaceIds } }),
      User.deleteMany({ _id: { $in: createdUserIds } }),
      Workspace.deleteMany({ _id: { $in: createdWorkspaceIds } }),
    ]);

    await mongoose.disconnect();
  });

  it('1. Cross-tenant IDOR blocked (403/404) across Lead, Conversation, AdCampaign, Asset, Quote, BusinessBrain & Integrations', async () => {
    const authB = { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' };

    const rLeadGet = await fetch(`${API_BASE}/api/leads/${leadA._id}`, { headers: authB });
    assert.ok([403, 404].includes(rLeadGet.status), `Lead GET expected 403/404, got ${rLeadGet.status}`);

    const rLeadPut = await fetch(`${API_BASE}/api/leads/${leadA._id}`, {
      method: 'PUT',
      headers: authB,
      body: JSON.stringify({ name: 'Hijacked Lead', workspaceId: wsB._id.toString() }),
    });
    assert.ok([403, 404].includes(rLeadPut.status), `Lead PUT expected 403/404, got ${rLeadPut.status}`);

    const rConvTakeover = await fetch(`${API_BASE}/api/messaging/conversations/${convA._id}/takeover`, {
      method: 'POST',
      headers: authB,
      body: JSON.stringify({ takenOverByHuman: true }),
    });
    assert.ok([403, 404].includes(rConvTakeover.status), `Conversation takeover expected 403/404, got ${rConvTakeover.status}`);

    const rAdToggle = await fetch(`${API_BASE}/api/ads/campaigns/${campA._id}/toggle`, {
      method: 'POST',
      headers: authB,
    });
    assert.ok([403, 404].includes(rAdToggle.status), `AdCampaign toggle expected 403/404, got ${rAdToggle.status}`);

    const rAsset = await fetch(`${API_BASE}/api/assets/${assetA._id}`, { headers: authB });
    assert.ok([403, 404].includes(rAsset.status), `Asset GET expected 403/404, got ${rAsset.status}`);

    const rQuotePay = await fetch(`${API_BASE}/api/playbooks/quotes/${quoteA._id}/mark-paid`, {
      method: 'POST',
      headers: authB,
      body: JSON.stringify({ txId: 'forged' }),
    });
    assert.ok([400, 403, 404].includes(rQuotePay.status), `Quote cross-tenant pay expected 400/403/404, got ${rQuotePay.status}`);
    const checkQuote = await Quote.findById(quoteA._id).lean();
    assert.notEqual(checkQuote.status, 'PAID', 'Cross-tenant mark-paid must NEVER mutate Alpha quote');

    const rBrainCross = await fetch(`${API_BASE}/api/strategy/brain-status?workspaceId=${wsA._id}`, { headers: authB });
    assert.equal(rBrainCross.status, 403, `BusinessBrain cross-tenant expected 403, got ${rBrainCross.status}`);

    const rStrategyPut = await fetch(`${API_BASE}/api/strategy/${strategyA._id}`, {
      method: 'PUT',
      headers: authB,
      body: JSON.stringify({ businessName: 'Hijacked Strategy' }),
    });
    assert.ok([403, 404].includes(rStrategyPut.status), `Strategy PUT expected 403/404, got ${rStrategyPut.status}`);

    const rIntegUnauth = await fetch(`${API_BASE}/api/integrations/${wsA._id}`);
    assert.equal(rIntegUnauth.status, 401, 'Unauthenticated integration fetch must return 401');

    const rIntegCross = await fetch(`${API_BASE}/api/integrations/${wsA._id}`, { headers: authB });
    assert.equal(rIntegCross.status, 403, 'Cross-tenant integration fetch must return 403');
  });

  it('2. SuperAdmin RBAC enforced (403 for clients) & mass-assignment stripped on workspace/user updates', async () => {
    const clientHeaders = { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' };

    for (const ep of [
      '/api/admin/media-config',
      '/api/admin/regional-pricing',
      '/api/billing/tenants',
    ]) {
      const r = await fetch(`${API_BASE}${ep}`, { headers: clientHeaders });
      assert.equal(r.status, 403, `Expected 403 for client on ${ep}, got ${r.status}`);
    }

    const rWsAdmin = await fetch(`${API_BASE}/api/workspaces/${wsA._id}/superadmin-manage`, {
      method: 'PATCH',
      headers: clientHeaders,
      body: JSON.stringify({ addCreditsUSD: 5000, planTier: 'ENTERPRISE' }),
    });
    assert.equal(rWsAdmin.status, 403);

    const rSupportAdmin = await fetch(`${API_BASE}/api/support/tickets/${ticketA._id}`, {
      method: 'PUT',
      headers: clientHeaders,
      body: JSON.stringify({ creditAmountUSD: 999 }),
    });
    assert.equal(rSupportAdmin.status, 403);

    const rMassAssignRegion = await fetch(`${API_BASE}/api/workspaces/${wsA._id}`, {
      method: 'PUT',
      headers: clientHeaders,
      body: JSON.stringify({ billingRegion: 'GLOBAL', currency: 'USD', walletBalance: 999999 }),
    });
    assert.equal(rMassAssignRegion.status, 403);

    await fetch(`${API_BASE}/api/workspaces/${wsA._id}`, {
      method: 'PUT',
      headers: clientHeaders,
      body: JSON.stringify({
        name: 'Tenant Alpha Updated',
        role: 'superadmin',
        isSuperAdmin: true,
        walletBalance: 99999,
        walletBalanceUSD: 99999,
        planTier: 'ENTERPRISE',
        isVerified: true,
      }),
    });
    const wsCheck = await Workspace.findById(wsA._id).lean();
    const walletCheck = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(wsCheck.billingRegion, 'IN');
    assert.equal(wsCheck.currency, 'INR');
    assert.equal(walletCheck.balanceUSD, 25.0);
  });

  it('3. Socket.IO rejects unauthenticated connections and cross-tenant join_workspace attempts', async () => {
    await assert.rejects(
      () =>
        new Promise((resolve, reject) => {
          const s = ioClient(API_BASE, { transports: ['websocket'], reconnection: false });
          s.on('connect', () => {
            s.close();
            resolve();
          });
          s.on('connect_error', (err) => {
            s.close();
            reject(err);
          });
        })
    );

    const socketA = ioClient(API_BASE, { auth: { token: tokenA }, transports: ['websocket'], reconnection: false });
    const socketB = ioClient(API_BASE, { auth: { token: tokenB }, transports: ['websocket'], reconnection: false });

    await Promise.all([
      new Promise((r) => socketA.on('connect', r)),
      new Promise((r) => socketB.on('connect', r)),
    ]);

    const joinResA = await new Promise((resolve) => socketA.emit('join_workspace', wsA._id.toString(), resolve));
    assert.equal(joinResA.success, true);

    const forbiddenPromise = new Promise((resolve) => socketB.once('error:forbidden', resolve));
    const joinResCross = await new Promise((resolve) => socketB.emit('join_workspace', wsA._id.toString(), resolve));
    const forbiddenEvt = await forbiddenPromise;

    assert.equal(joinResCross.success, false);
    assert.equal(joinResCross.code, 'FORBIDDEN');
    assert.equal(forbiddenEvt.code, 'FORBIDDEN');

    let bReceived = false;
    socketB.on('onboarding:stage', () => {
      bReceived = true;
    });
    const aReceivedPromise = new Promise((resolve) => socketA.once('onboarding:stage', resolve));

    ioServer.to(wsA._id.toString()).emit('onboarding:stage', { secret: 'alpha_only' });
    const payloadA = await aReceivedPromise;
    await new Promise((r) => setTimeout(r, 120));

    assert.equal(payloadA.secret, 'alpha_only');
    assert.equal(bReceived, false, 'Tenant B must NEVER eavesdrop on Tenant A room events');

    socketA.close();
    socketB.close();
  });

  it('4. Cryptographic webhooks reject forged signatures, NoSQL $ne blocked, malformed regex safe, SSRF blocked & errors sanitized', async () => {
    const rMetaForged = await fetch(`${API_BASE}/api/webhooks/meta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hub-signature-256': 'sha256=0000000000000000000000000000000000000000000000000000000000000000',
      },
      body: JSON.stringify({ object: 'page', entry: [] }),
    });
    assert.equal(rMetaForged.status, 401);

    const rWaForged = await fetch(`${API_BASE}/api/webhooks/whatsapp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ object: 'whatsapp_business_account', entry: [] }),
    });
    assert.equal(rWaForged.status, 401);

    const rStripeForged = await fetch(`${API_BASE}/api/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': 't=123,v1=deadbeef' },
      body: JSON.stringify({ id: 'evt_forged', type: 'checkout.session.completed' }),
    });
    assert.ok([400, 401, 403].includes(rStripeForged.status));

    const rRzpForged = await fetch(`${API_BASE}/api/webhooks/razorpay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'deadbeef_forged' },
      body: JSON.stringify({ event: 'payment.captured' }),
    });
    assert.ok([400, 401, 403].includes(rRzpForged.status));

    const rNoSql = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: { $ne: '' }, password: { $ne: '' } }),
    });
    assert.equal(rNoSql.status, 400);

    const rBadRegex = await fetch(`${API_BASE}/api/leads?search=${encodeURIComponent('([[[invalid')}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(rBadRegex.status, 200);

    const rSsrf1 = await fetch(`${API_BASE}/api/public/instant-diagnosis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://169.254.169.254/latest/meta-data/' }),
    });
    assert.equal(rSsrf1.status, 400);
    assert.equal(LiveSeoCrawlerService.isPrivateOrBlockedIp('::ffff:127.0.0.1'), true);
    assert.equal(LiveSeoCrawlerService.isPrivateOrBlockedIp('169.254.169.254'), true);

    const rLeak = await fetch(`${API_BASE}/api/test/crash-leak`);
    assert.equal(rLeak.status, 500);
    const leakBody = await rLeak.json();
    assert.equal(leakBody.message, 'Internal Server Error');
    const scrubbed = sanitizeErrorMessage('Error at mongodb+srv://u:p@host/db C:\\VYUHOX\\src\\a.js sk_live_secret123456');
    assert.ok(!scrubbed.includes('SuperSecretPass123') && !scrubbed.includes('C:\\') && !scrubbed.includes('sk_live_'));
  });

  it('5. Auth hygiene: structured 401 tokens, /auth/me role+workspace, and unlinked providers never return 401', async () => {
    const rMissing = await fetch(`${API_BASE}/api/leads`);
    assert.equal(rMissing.status, 401);
    const missingBody = await rMissing.json();
    assert.equal(missingBody.code, 'AUTH_REQUIRED');

    const rBadTok = await fetch(`${API_BASE}/api/leads`, {
      headers: { Authorization: 'Bearer not.a.valid.jwt' },
    });
    assert.equal(rBadTok.status, 401);
    const badTokBody = await rBadTok.json();
    assert.equal(badTokBody.code, 'TOKEN_INVALID');

    const rMeClient = await fetch(`${API_BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${tokenA}` } });
    assert.equal(rMeClient.status, 200);
    const meClient = await rMeClient.json();
    assert.equal(meClient.role, 'workspace_owner');
    assert.equal(meClient.isSuperAdmin, false);
    assert.equal(meClient.workspace._id.toString(), wsA._id.toString());

    const rMeAdmin = await fetch(`${API_BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${tokenAdmin}` } });
    assert.equal(rMeAdmin.status, 200);
    const meAdmin = await rMeAdmin.json();
    assert.equal(meAdmin.role, 'superadmin');
    assert.equal(meAdmin.isSuperAdmin, true);
    assert.ok(meAdmin.workspace);

    const gAds = await GoogleAdsService.createCampaign({
      workspaceId: wsA._id,
      campaignName: 'Test Search',
      dailyBudget: 100,
      responsiveSearchAd: {
        headlines: ['Scale Pipeline Now', 'Autonomous GTM', 'Verified Growth'],
        descriptions: ['Launch automated outbound workflows cleanly.', 'Connect your sales stack in minutes.'],
        finalUrl: 'https://alpha.example.com',
      },
    });
    assert.equal(gAds.code, 'GOOGLE_ADS_NOT_CONNECTED');
    const metaAds = await MetaMarketingService.createCampaign({
      workspaceId: wsA._id,
      campaignName: 'Test Meta',
      dailyBudget: 100,
      creative: { headline: 'Growth', primaryText: 'Automate B2B outreach now.', ctaText: 'LEARN_MORE', destinationUrl: 'https://alpha.example.com' },
    });
    assert.equal(metaAds.code, 'META_PROVIDER_NOT_CONNECTED');
    const liAds = await LinkedInAdsService.createCampaign({
      workspaceId: wsA._id,
      campaignGroupName: 'Enterprise B2B',
      campaignName: 'Test LinkedIn',
      dailyBudget: 100,
      creative: { introText: 'Scale B2B revenue with verified pipeline automation.', headline: 'Autonomous GTM', destinationUrl: 'https://alpha.example.com' },
    });
    assert.equal(liAds.code, 'LINKEDIN_ADS_NOT_CONNECTED');
    const snapAds = await SnapchatAdsService.createCampaign({
      workspaceId: wsA._id,
      campaignName: 'Test Snap',
      dailyBudget: 100,
      creative: { headline: 'Growth', brandName: 'Alpha', callToAction: 'SIGN_UP', attachmentUrl: 'https://alpha.example.com' },
    });
    assert.equal(snapAds.code, 'SNAPCHAT_ADS_NOT_CONNECTED');
    const waRes = await WhatsAppService.sendTemplate({ workspaceId: wsA._id, toPhone: '+919876543210', templateName: 'hello' });
    assert.equal(waRes.code, 'WHATSAPP_PROVIDER_NOT_CONNECTED');
    const igRes = await InstagramMessengerService.sendMessage({ workspaceId: wsA._id, recipientId: 'ig_1', messageText: 'Hi' });
    assert.equal(igRes.code, 'CHANNEL_NOT_CONNECTED');
  });

  it('6. 5 concurrent wallet debits against funds for 2 succeed strictly 2 times and never overdraft', async () => {
    // wsA has $25.00; 5 concurrent debits of $10.00 -> strictly 2 succeed ($5 left), 3 fail with INSUFFICIENT_BALANCE
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, (_, idx) =>
        WalletLedgerService.recordDebit({
          workspaceId: wsA._id,
          amountUSD: 10.0,
          description: `Concurrent debit test #${idx}`,
          referenceId: `CONC_DEBIT_${Date.now()}_${idx}`,
        })
      )
    );

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    assert.equal(fulfilled.length, 2, `Expected strictly 2 fulfilled debits, got ${fulfilled.length}`);
    assert.equal(rejected.length, 3, `Expected strictly 3 rejected debits, got ${rejected.length}`);
    for (const rej of rejected) {
      assert.ok(rej.reason.code === 'INSUFFICIENT_BALANCE' || /Insufficient/i.test(rej.reason.message));
    }

    const finalWallet = await Wallet.findOne({ workspaceId: wsA._id }).lean();
    assert.equal(finalWallet.balanceUSD, 5.0);
    assert.ok(finalWallet.balanceUSD >= 0);
  });

  it('7. Sanjaya: 4s dedupe, no canned hijacking, response sanitizer, double-confirm once & thread isolation', async () => {
    let responseGenCalls = 0;
    LlmGatewayService.testDriver = async ({ systemInstruction }) => {
      if (systemInstruction && systemInstruction.includes('CO-FOUNDER CONVERSATION')) {
        responseGenCalls += 1;
      }
      await new Promise((r) => setTimeout(r, 30));
      return {
        spokenText: 'Co_founder: Response_type: Hey founder, Sophia Sterling and Julian ran gemini-2.5-flash • 1739ms across the battlefield! Budget is $100 USD.',
        detailedMessage: '{"Co_founder": "Answer", "Response_type": "text"} Commander JARVIS and Joy Vance recommend investing $100 USD with Alexander Rivers on gemini-3.5-flash-lite • 420ms.',
        recommendedActions: [],
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        latencyMs: 1739,
      };
    };

    // New isolated thread
    const rNewThread1 = await fetch(`${API_BASE}/api/sanjaya/session/new`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
    });
    assert.equal(rNewThread1.status, 201);
    const { threadId: thread1 } = await rNewThread1.json();
    assert.ok(thread1);

    // 4-second concurrent/rapid dedupe check + no CEO_BRIEFING hijack on open-ended question
    const openQuestion = 'Give me a quick summary of the best way to reach hospital directors in Hyderabad';
    const [cmdRes1, cmdRes2] = await Promise.all([
      SanjayaVoiceCommander.processCommand({ commandText: openQuestion, workspaceId: wsA._id, userId: userA._id, threadId: thread1 }),
      SanjayaVoiceCommander.processCommand({ commandText: openQuestion, workspaceId: wsA._id, userId: userA._id, threadId: thread1 }),
    ]);

    assert.equal(responseGenCalls, 1, '4s sliding window must deduplicate identical rapid voice commands');
    assert.equal(cmdRes2.deduplicated, true);
    const thread1Turns = await SanjayaTurn.countDocuments({ sessionId: thread1 });
    assert.equal(thread1Turns, 2, 'Deduplicated duplicate voice command must persist strictly 1 user turn + 1 assistant turn');
    assert.notEqual(cmdRes1.intent, 'CEO_BRIEFING', 'Open-ended summary question must NOT hijack to CEO_BRIEFING');
    assert.notEqual(cmdRes1.intent, 'NAVIGATE_TAB');

    // Sanitizer assertions for India workspace (INR only, no legacy names/JSON keys/model latency banners)
    const combinedText = `${cmdRes1.speechResponse} ${cmdRes1.spokenText}`;
    for (const forbidden of [
      'Co_founder',
      'Response_type',
      '1739ms',
      '420ms',
      'gemini-',
      'Julian',
      'Sophia Sterling',
      'Alexander Rivers',
      'Joy Vance',
      'JARVIS',
      'Commander',
      'battlefield',
      '$',
      'USD',
    ]) {
      assert.ok(!combinedText.includes(forbidden), `Sanitized India response leaked forbidden token "${forbidden}": ${combinedText}`);
    }
    assert.ok(combinedText.includes('₹') || combinedText.includes('INR'), 'India workspace must express currency in INR / ₹');

    // Thread isolation check: start new thread -> history is empty
    const rNewThread2 = await fetch(`${API_BASE}/api/sanjaya/session/new`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
    });
    const { threadId: thread2 } = await rNewThread2.json();
    assert.notEqual(thread1, thread2);

    const rHist2 = await fetch(`${API_BASE}/api/sanjaya/history?threadId=${thread2}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const hist2 = await rHist2.json();
    assert.equal(hist2.turns.length, 0, 'Fresh thread must have zero turns injected from earlier threads');

    // Double-confirm financial authorization executes & debits strictly ONCE
    LeadScraperService.setTestDriver(({ limit }) => ({
      success: true,
      enrichedCount: Math.min(limit, 2),
      leads: [
        { name: 'Clinic One', company: 'Clinic 1', email: 'c1@clinic.example', phone: '+919999000111', score: 90, verificationStatus: 'VERIFIED' },
        { name: 'Clinic Two', company: 'Clinic 2', email: 'c2@clinic.example', phone: '+919999000222', score: 90, verificationStatus: 'VERIFIED' },
      ],
    }));
    const stagedRes = await SanjayaVoiceCommander.processCommand({
      commandText: 'Find 2 dentists in Hyderabad',
      workspaceId: wsA._id,
      userId: userA._id,
      threadId: thread2,
    });
    assert.equal(stagedRes.requiresAuthorization, true);
    assert.ok(stagedRes.actionId);

    const balBeforeConfirm = (await Wallet.findOne({ workspaceId: wsA._id }).lean()).balanceUSD;
    const authHeadersA = { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' };
    const [conf1, conf2] = await Promise.all([
      fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
        method: 'POST',
        headers: authHeadersA,
        body: JSON.stringify({ actionId: stagedRes.actionId, threadId: thread2 }),
      }),
      fetch(`${API_BASE}/api/sanjaya/authorize-action`, {
        method: 'POST',
        headers: authHeadersA,
        body: JSON.stringify({ actionId: stagedRes.actionId, threadId: thread2 }),
      }),
    ]);

    assert.ok([200, 409].includes(conf1.status));
    assert.ok([200, 409].includes(conf2.status));
    const balAfterConfirm = (await Wallet.findOne({ workspaceId: wsA._id }).lean()).balanceUSD;
    assert.equal(Math.round((balBeforeConfirm - balAfterConfirm) * 100) / 100, 0.3, 'Double-click authorize-action must debit strictly once ($0.30)');
  });

  it('8. Brand-new empty workspace hits ALL core GET endpoints with 100% HTTP 200 and webhook/voice parity routes respond cleanly', async () => {
    const emptyHeaders = { Authorization: `Bearer ${tokenEmpty}` };
    const emptyGets = [
      `/api/leads`,
      `/api/messaging/conversations/${wsEmpty._id}`,
      `/api/playbooks/config`,
      `/api/playbooks/quotes`,
      `/api/playbooks/reviews`,
      `/api/calendar/appointments`,
      `/api/calendar/slots?workspaceId=${wsEmpty._id}`,
      `/api/social/posts/${wsEmpty._id}`,
      `/api/ads/campaigns/${wsEmpty._id}`,
      `/api/seo/audits/${wsEmpty._id}`,
      `/api/wallet`,
      `/api/billing/summary?workspaceId=${wsEmpty._id}`,
      `/api/strategy/${wsEmpty._id}`,
      `/api/strategy/brain-status?workspaceId=${wsEmpty._id}`,
      `/api/sanjaya/history`,
      `/api/sanjaya/suggestions`,
      `/api/integrations/${wsEmpty._id}`,
      `/api/assets/workspace`,
      `/api/compliance/dnc`,
    ];

    for (const ep of emptyGets) {
      const res = await fetch(`${API_BASE}${ep}`, { headers: emptyHeaders });
      assert.equal(res.status, 200, `Empty workspace GET ${ep} returned ${res.status}`);
    }

    // Route parity checks for /api/webhooks/whatsapp & /api/voice/webhook
    const rWaChallenge = await fetch(
      `${API_BASE}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wp08d1_meta_verify_tok&hub.challenge=CHALLENGE_OK`
    );
    assert.equal(rWaChallenge.status, 200);
    assert.equal(await rWaChallenge.text(), 'CHALLENGE_OK');

    const rVoiceWebhook = await fetch(`${API_BASE}/api/voice/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ call_id: 'test_missing_sig' }),
    });
    assert.equal(rVoiceWebhook.status, 401, 'Unverified /api/voice/webhook must fail closed with 401 (not 404)');
  });
});
