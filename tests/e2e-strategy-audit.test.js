/**
 * tests/e2e-strategy-audit.test.js
 *
 * Phase 3 End-to-End Verification Suite covering Live Public Site, Client Platform, and Super Admin fixes.
 * Runs exclusively against local isolated `vyuhox_test` replica set with full teardown.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { WalletLedger } from '../src/models/WalletLedger.js';
import { Lead } from '../src/models/Lead.js';
import { Quote } from '../src/models/Quote.js';
import { VerifiedReview } from '../src/models/VerifiedReview.js';
import { Appointment } from '../src/models/Appointment.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { PublicInquiry } from '../src/models/PublicInquiry.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { SupportTicket } from '../src/models/SupportTicket.js';
import { JournalistPitch } from '../src/models/JournalistPitch.js';
import { DripSequence } from '../src/models/DripSequence.js';
import { SeoAuditReport } from '../src/models/SeoAuditReport.js';
import { PlaybookExecutionLog } from '../src/models/PlaybookExecutionLog.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { signToken } from '../src/config/jwt.js';

import authRoutes from '../src/routes/authRoutes.js';
import publicRoutes from '../src/routes/publicRoutes.js';
import workspaceRoutes from '../src/routes/workspaceRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';
import playbookRoutes from '../src/routes/playbookRoutes.js';
import billingRoutes from '../src/routes/billingRoutes.js';
import adminMediaRoutes from '../src/routes/adminMediaRoutes.js';
import supportRoutes from '../src/routes/supportRoutes.js';
import seoToolsRoutes from '../src/routes/seoToolsRoutes.js';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';

import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import { LlmConfigService } from '../src/services/ai/LlmConfigService.js';
import { AiCfoService } from '../src/services/finops/AiCfoService.js';
import { AdSelfHealingService } from '../src/services/ads/AdSelfHealingService.js';
import { CreativeDirectorAgent } from '../src/services/ads/CreativeDirectorAgent.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { AutonomyGovernanceService } from '../src/services/governance/AutonomyGovernanceService.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdCreative } from '../src/models/AdCreative.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { SanjayaSession } from '../src/models/SanjayaSession.js';
import { SanjayaTurn } from '../src/models/SanjayaTurn.js';
import { AgentActivityLog } from '../src/models/AgentActivityLog.js';
import { RevenuePlaybookConfig } from '../src/models/RevenuePlaybookConfig.js';
import { WorkspaceAsset } from '../src/models/WorkspaceAsset.js';
import { calendarService } from '../src/services/calendar/CalendarService.js';
import { processActiveDripSequences } from '../src/cron/dripSequenceCron.js';
import { LiveSeoCrawlerService } from '../src/services/seo/LiveSeoCrawlerService.js';
import { PricingCalculator } from '../src/services/billing/PricingCalculator.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';
process.env.DISABLE_EXTERNAL_NOTIFICATIONS = 'true';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

let serverInstance = null;
let API_BASE = null;

function buildMinimalPdfBuffer(text) {
  const escaped = String(text).replace(/[()\\]/g, '\\$&');
  const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const pdf = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\nxref\n0 5\n0000000000 65535 f \ntrailer << /Size 5 /Root 1 0 R >>\nstartxref\n0\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

describe('End-to-End Strategy, Feature & Business-Logic Audit Verification', () => {
  const created = {
    wsIds: [],
    userIds: [],
    leadIds: [],
    quoteIds: [],
    reviewIds: [],
    inquiryIds: [],
    ticketIds: [],
    auditLogIds: [],
    pitchIds: [],
    dripIds: [],
    apptIds: [],
  };

  let wsIndia = null;
  let wsGlobal = null;
  let userIndia = null;
  let userGlobal = null;
  let userAdmin = null;
  let headersIndia = null;
  let headersGlobal = null;
  let headersAdmin = null;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api/public', publicRoutes);
    app.use('/api/workspaces', workspaceRoutes);
    app.use('/api/strategy', strategyRoutes);
    app.use('/api/playbooks', playbookRoutes);
    app.use('/api/billing', billingRoutes);
    app.use('/api/admin', adminMediaRoutes);
    app.use('/api/support', supportRoutes);
    app.use('/api/seo', seoToolsRoutes);
    app.use('/api/sanjaya', sanjayaRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;
        resolve();
      });
    });

    const nonce = Date.now();
    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    wsIndia = await Workspace.create({
      name: `Audit India Co ${nonce}`,
      slug: `audit-india-${nonce}`,
      domain: 'auditindia.example.in',
      businessUrl: 'https://auditindia.example.in',
      industry: 'SaaS',
      billingCountry: 'IN',
      billingRegion: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
    });
    created.wsIds.push(wsIndia._id);

    wsGlobal = await Workspace.create({
      name: `Audit Global Co ${nonce}`,
      slug: `audit-global-${nonce}`,
      domain: 'auditglobal.example.com',
      businessUrl: 'https://auditglobal.example.com',
      industry: 'FinTech',
      billingCountry: 'US',
      billingRegion: 'GLOBAL',
      currency: 'USD',
      paymentGateway: 'stripe',
    });
    created.wsIds.push(wsGlobal._id);

    userIndia = await User.create({
      name: 'India Owner',
      email: `india-audit-${nonce}@vyuhox.test`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsIndia._id,
      isActive: true,
    });
    userGlobal = await User.create({
      name: 'Global Owner',
      email: `global-audit-${nonce}@vyuhox.test`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsGlobal._id,
      isActive: true,
    });
    userAdmin = await User.create({
      name: 'Audit SuperAdmin',
      email: `superadmin-audit-${nonce}@vyuhox.test`,
      passwordHash,
      role: 'superadmin',
      workspaceId: wsIndia._id,
      isActive: true,
    });
    created.userIds.push(userIndia._id, userGlobal._id, userAdmin._id);

    await Wallet.create({ workspaceId: wsIndia._id, balanceUSD: 25 });
    await Wallet.create({ workspaceId: wsGlobal._id, balanceUSD: 25 });

    const tokIn = signToken({ userId: userIndia._id, role: userIndia.role, tokenVersion: 0 });
    const tokGl = signToken({ userId: userGlobal._id, role: userGlobal.role, tokenVersion: 0 });
    const tokAdm = signToken({ userId: userAdmin._id, role: userAdmin.role, tokenVersion: 0 });

    headersIndia = { Authorization: `Bearer ${tokIn}`, 'x-workspace-id': String(wsIndia._id), 'Content-Type': 'application/json' };
    headersGlobal = { Authorization: `Bearer ${tokGl}`, 'x-workspace-id': String(wsGlobal._id), 'Content-Type': 'application/json' };
    headersAdmin = { Authorization: `Bearer ${tokAdm}`, 'Content-Type': 'application/json' };
  });

  after(async () => {
    LiveSeoCrawlerService.clearTestFetcher();
    LlmGatewayService.clearTestDriver();

    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }

    if (created.wsIds.length > 0) {
      await Promise.all([
        Workspace.deleteMany({ _id: { $in: created.wsIds } }),
        Wallet.deleteMany({ workspaceId: { $in: created.wsIds } }),
        WalletLedger.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Lead.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Quote.deleteMany({ workspaceId: { $in: created.wsIds } }),
        VerifiedReview.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Appointment.deleteMany({ workspaceId: { $in: created.wsIds } }),
        BusinessBrain.deleteMany({ workspaceId: { $in: created.wsIds } }),
        SupportTicket.deleteMany({ workspaceId: { $in: created.wsIds } }),
        JournalistPitch.deleteMany({ workspaceId: { $in: created.wsIds } }),
        DripSequence.deleteMany({ workspaceId: { $in: created.wsIds } }),
        SeoAuditReport.deleteMany({ workspaceId: { $in: created.wsIds } }),
        PlaybookExecutionLog.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Conversation.deleteMany({ workspaceId: { $in: created.wsIds } }),
        Message.deleteMany({ workspaceId: { $in: created.wsIds } }),
        AdCampaign.deleteMany({ workspaceId: { $in: created.wsIds } }),
        AdCreative.deleteMany({ workspaceId: { $in: created.wsIds } }),
        SocialPost.deleteMany({ workspaceId: { $in: created.wsIds } }),
        SanjayaSession.deleteMany({ workspaceId: { $in: created.wsIds } }),
        AgentActivityLog.deleteMany({ workspaceId: { $in: created.wsIds } }),
        RevenuePlaybookConfig.deleteMany({ workspaceId: { $in: created.wsIds } }),
        WorkspaceAsset.deleteMany({ workspaceId: { $in: created.wsIds } }),
      ]);
    }
    if (created.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: created.userIds } });
    }
    if (created.inquiryIds.length > 0) {
      await PublicInquiry.deleteMany({ _id: { $in: created.inquiryIds } });
    }
    if (created.auditLogIds.length > 0) {
      await AuditLog.deleteMany({ _id: { $in: created.auditLogIds } });
    }
    await mongoose.disconnect();
  });

  it('1. Public Site: contact form, newsletter, signup URL/plan propagation, and regional pricing + GST sync', async () => {
    // Contact validation & persistence
    const badContact = await fetch(`${API_BASE}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: '', email: 'invalid', company: '' }),
    });
    assert.equal(badContact.status, 400);

    const okContact = await fetch(`${API_BASE}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Priya Nair',
        email: `priya-${Date.now()}@enterprise.in`,
        company: 'Nair Logistics',
        teamSize: '26-100',
        primaryInterest: 'Autonomous AI Company',
        message: 'Looking for regional onboarding.',
      }),
    });
    assert.equal(okContact.status, 201);
    const contactBody = await okContact.json();
    assert.equal(contactBody.success, true);
    created.inquiryIds.push(contactBody.inquiryId);

    // Newsletter subscription
    const newsRes = await fetch(`${API_BASE}/api/public/newsletter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `news-${Date.now()}@enterprise.in`, country: 'IN' }),
    });
    assert.equal(newsRes.status, 201);
    const newsBody = await newsRes.json();
    created.inquiryIds.push(newsBody.subscriptionId);

    // Super Admin regional pricing validation & GST inclusive sync
    const invalidPriceRes = await fetch(`${API_BASE}/api/admin/regional-pricing`, {
      method: 'PUT',
      headers: headersAdmin,
      body: JSON.stringify({ regionalPricing: { IN: { gstRatePercent: -5 } } }),
    });
    assert.equal(invalidPriceRes.status, 400);

    const origConfig = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
    const savePriceRes = await fetch(`${API_BASE}/api/admin/regional-pricing`, {
      method: 'PUT',
      headers: headersAdmin,
      body: JSON.stringify({
        regionalPricing: {
          IN: {
            isGstInclusive: true,
            gstRatePercent: 18,
          },
        },
      }),
    });
    assert.equal(savePriceRes.status, 200);

    const pubPricingRes = await fetch(`${API_BASE}/api/public/pricing?country=IN`);
    assert.equal(pubPricingRes.status, 200);
    const pubPricing = await pubPricingRes.json();
    assert.equal(pubPricing.isGstInclusive, true);
    assert.equal(pubPricing.gstExclusive, false);
    assert.ok(pubPricing.plans[0].monthlyWithTax !== undefined);

    // Restore original config
    if (origConfig?.regionalPricing) {
      await PlatformConfig.updateOne({ configKey: 'GLOBAL_CONFIG' }, { $set: { regionalPricing: origConfig.regionalPricing } });
    }

    // Signup preserves businessUrl + selectedPlan + regional lock
    const regEmail = `reg-${Date.now()}@vyuhox.test`;
    const regRes = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kiran Rao',
        email: regEmail,
        password: 'TestPassword123!',
        companyName: 'Kiran Robotics',
        businessUrl: 'https://www.kiranrobotics.in/home',
        selectedPlan: 'GROWTH',
        mobileNumber: '+919876543210',
        billingCountry: 'IN',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = await regRes.json();
    assert.equal(regBody.workspace.domain, 'kiranrobotics.in');
    assert.equal(regBody.workspace.businessUrl, 'https://www.kiranrobotics.in/home');
    assert.equal(regBody.workspace.subscription.planTier, 'AI_COMPANY_STARTER');
    assert.equal(regBody.workspace.currency, 'INR');
    created.wsIds.push(regBody.workspace._id);
    created.userIds.push(regBody.user.id);
  });

  it('2. Client Platform: Brochure upload field, Brand Kit nested sync, Autonomy update, Quotes/Public Bridge, Receptionist, Calendar, SEO/LLMs, Digital PR & Drip Cron', async () => {
    // Brochure PDF upload using 'brochure' field (OnboardingWizard contract)
    const pdfBuf = buildMinimalPdfBuffer('Audit India Co delivers enterprise logistics automation and predictive supply chain software for global manufacturers.');
    const form = new FormData();
    form.append('brochure', new Blob([pdfBuf], { type: 'application/pdf' }), 'company-profile.pdf');
    const brochureRes = await fetch(`${API_BASE}/api/strategy/onboard-brochure`, {
      method: 'POST',
      headers: {
        Authorization: headersIndia.Authorization,
        'x-workspace-id': String(wsIndia._id),
      },
      body: form,
    });
    assert.equal(brochureRes.status, 201);
    const brochureBody = await brochureRes.json();
    assert.equal(brochureBody.success, true);
    assert.ok(brochureBody.brain, 'onboard-brochure must return provisioned BusinessBrain');
    assert.equal(brochureBody.brain.crawlEngineUsed, 'BROCHURE_PDF_EXTRACTION');

    // Visual Brand Kit nested schema compatibility (SettingsWalletView)
    const kitRes = await fetch(`${API_BASE}/api/strategy/visual-brand-kit/${wsIndia._id}`, {
      method: 'PUT',
      headers: headersIndia,
      body: JSON.stringify({
        colors: { primary: '#123456', secondary: '#654321', accent: '#10B981' },
        typography: { headings: 'Space Grotesk' },
        imageryMood: 'bold_editorial',
      }),
    });
    assert.equal(kitRes.status, 200);
    const kitBody = await kitRes.json();
    assert.equal(kitBody.visualBrandKit.primaryColor, '#123456');
    assert.equal(kitBody.visualBrandKit.typographyStyle, 'Space Grotesk');
    assert.equal(kitBody.visualBrandKit.visualMood, 'bold_editorial');

    // Workspace autonomyLevel update ('L4' -> 4) + regional lock rejection for client
    const autRes = await fetch(`${API_BASE}/api/workspaces/${wsIndia._id}`, {
      method: 'PUT',
      headers: headersIndia,
      body: JSON.stringify({ autonomyLevel: 'L4' }),
    });
    assert.equal(autRes.status, 200);
    const autBody = await autRes.json();
    assert.equal(autBody.workspace.autonomyLevel, 4);

    const lockRes = await fetch(`${API_BASE}/api/workspaces/${wsIndia._id}`, {
      method: 'PUT',
      headers: headersIndia,
      body: JSON.stringify({ currency: 'USD' }),
    });
    assert.equal(lockRes.status, 403);

    // Quote creation from RevenuePlaybooksStudio payload (items + clientName) & Public Quote Lookup
    const quoteRes = await fetch(`${API_BASE}/api/playbooks/quotes`, {
      method: 'POST',
      headers: headersIndia,
      body: JSON.stringify({
        title: 'Annual GTM Deployment',
        clientName: 'Vikram Mehta',
        clientEmail: 'vikram@mehtacorp.in',
        items: [{ description: 'Platform License', quantity: 1, unitPrice: 10000 }],
      }),
    });
    assert.equal(quoteRes.status, 201);
    const quoteBody = await quoteRes.json();
    assert.equal(quoteBody.quote.currency, 'INR');
    assert.equal(quoteBody.quote.paymentGateway, 'razorpay');
    assert.equal(quoteBody.quote.taxRatePercent, 18);
    assert.equal(quoteBody.quote.totalAmount, 11800);
    created.quoteIds.push(quoteBody.quote._id);

    await fetch(`${API_BASE}/api/playbooks/quotes/${quoteBody.quote._id}/send`, {
      method: 'POST',
      headers: headersIndia,
    });
    const pubQuoteRes = await fetch(`${API_BASE}/api/public/quote/${quoteBody.quote.quoteNumber}`);
    assert.equal(pubQuoteRes.status, 200);
    const pubQuote = await pubQuoteRes.json();
    assert.equal(pubQuote.quote.status, 'VIEWED');

    // Inbound Voice Receptionist accepts userTranscript & books Appointment cleanly
    LlmGatewayService.setTestDriver(async () => ({
      text: JSON.stringify({
        replyText: 'I have scheduled your discovery consultation.',
        intent: 'BOOKING_REQUEST',
        requestedSlotIso: null,
        qualificationScore: 88,
      }),
    }));
    const slotStart = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    const recRes = await fetch(`${API_BASE}/api/playbooks/receptionist/turn`, {
      method: 'POST',
      headers: headersIndia,
      body: JSON.stringify({
        callerName: 'Ananya Sharma',
        callerPhone: '+919900112233',
        userTranscript: 'Book a demo for me soon.',
        requestedSlotIso: slotStart,
      }),
    });
    assert.equal(recRes.status, 200);
    const recBody = await recRes.json();
    assert.equal(recBody.bookingStatus, 'CONFIRMED');
    assert.ok(recBody.appointment?._id);
    created.apptIds.push(recBody.appointment._id);

    // Pulse reads startTime for upcomingBookings and returns valid targetTab
    const pulseRes = await fetch(`${API_BASE}/api/workspaces/${wsIndia._id}/pulse`, {
      headers: headersIndia,
    });
    assert.equal(pulseRes.status, 200);
    const pulseBody = await pulseRes.json();
    const playbooksStage = pulseBody.stages.find((s) => s.id === 'playbooks_quotes');
    assert.ok(playbooksStage.count >= 2, 'Pulse must count created quotes and future appointments');

    // Calendar rescheduled reminder coverage
    await Appointment.updateOne({ _id: recBody.appointment._id }, { $set: { status: 'RESCHEDULED', reminderSent: false, startTime: new Date(Date.now() + 30 * 60 * 1000) } });
    const remRes = await calendarService.processUpcomingReminders(null);
    assert.ok(remRes.sentReminders.some((id) => String(id) === String(recBody.appointment._id)));

    // Verified Reviews -> SeoAuditReport + /api/public/llms/:slug
    await fetch(`${API_BASE}/api/playbooks/reviews`, {
      method: 'POST',
      headers: headersIndia,
      body: JSON.stringify({ reviewerName: 'Siddharth', rating: 5, reviewText: 'Sub-minute lead response transformed our funnel.' }),
    });
    LiveSeoCrawlerService.setTestFetcher(async (u) => ({
      ok: true,
      status: 200,
      url: u,
      text: async () => '<html><head><title>Audit India</title><meta name="description" content="Enterprise logistics automation platform for India." /></head><body><h1>Audit India</h1></body></html>',
    }));
    const seoRes = await fetch(`${API_BASE}/api/seo/audit`, {
      method: 'POST',
      headers: headersIndia,
      body: JSON.stringify({ url: 'https://auditindia.example.in' }),
    });
    assert.equal(seoRes.status, 201);
    const seoBody = await seoRes.json();
    assert.equal(seoBody.audit.localAuthoritySignals.reviewCount, 1);

    const llmsRes = await fetch(`${API_BASE}/api/public/llms/${wsIndia.slug}`);
    assert.equal(llmsRes.status, 200);
    const llmsText = await llmsRes.text();
    assert.ok(llmsText.includes('Verified Customer Authority'));

    // Digital PR workspace isolation
    const prInRes = await fetch(`${API_BASE}/api/seo/digital-pr/pitches?workspaceId=${wsIndia._id}`, {
      headers: headersIndia,
    });
    assert.equal(prInRes.status, 200);
    const prInBody = await prInRes.json();
    assert.ok(prInBody.pitches.length > 0);
    const indiaPitchId = prInBody.pitches[0]._id;

    const prCrossRes = await fetch(`${API_BASE}/api/seo/digital-pr/submit`, {
      method: 'POST',
      headers: headersGlobal,
      body: JSON.stringify({ pitchId: indiaPitchId }),
    });
    assert.equal(prCrossRes.status, 404);

    // AdSelfHealing cross-tenant guard
    await assert.rejects(
      () => AdSelfHealingService.simulateRejectionAndHeal(wsGlobal._id),
      /No ad creative found for this workspace/
    );

    // DripSequenceCron execution in test sandbox
    const dripLead = await Lead.create({
      workspaceId: wsIndia._id,
      name: 'Drip Prospect',
      email: `drip-${Date.now()}@example.in`,
      stage: 'Prospect',
    });
    const dripSeq = await DripSequence.create({
      workspaceId: wsIndia._id,
      name: 'Intro Sequence',
      channel: 'EMAIL',
      status: 'ACTIVE',
      steps: [{ stepNumber: 1, delayDays: 0, subject: 'Hi {{name}}', bodyTemplate: 'Hello {{name}} from Audit India' }],
      activeLeadIds: [dripLead._id],
    });
    created.dripIds.push(dripSeq._id);
    const dripResult = await processActiveDripSequences(null);
    assert.ok(dripResult.dispatchedCount >= 1);

    // LlmGatewayService.generateCompletion compatibility wrapper
    LlmGatewayService.setTestDriver(async () => ({ text: 'Compatibility response OK' }));
    const genRes = await LlmGatewayService.generateCompletion({
      workspaceId: wsIndia._id,
      messages: [{ role: 'user', content: 'Say hello' }],
    });
    assert.equal(genRes.content, 'Compatibility response OK');
    LlmGatewayService.clearTestDriver();
  });

  it('3. Super Admin: wallet credit injection (no ValidationError), support IDOR block, full tenant fields, storage health, LLM config & AI CFO', async () => {
    // Credit injection works without WalletLedger.gateway enum crash & ignores spoofed adminEmail
    const injRes = await fetch(`${API_BASE}/api/billing/inject-wallet-credit`, {
      method: 'POST',
      headers: headersAdmin,
      body: JSON.stringify({
        workspaceId: wsIndia._id,
        amountUSD: 15,
        reason: 'Audit verification credit',
        adminEmail: 'spoofed@attacker.com',
      }),
    });
    assert.equal(injRes.status, 200);
    const injBody = await injRes.json();
    assert.equal(injBody.balanceUSD, 40);

    const latestAudit = await AuditLog.findOne({ targetWorkspaceId: wsIndia._id, actionType: 'WALLET_CREDITED' }).sort({ createdAt: -1 }).lean();
    assert.equal(latestAudit.adminEmail, userAdmin.email);
    created.auditLogIds.push(latestAudit._id);

    // Support attachment cross-tenant IDOR check
    const ticket = await SupportTicket.create({
      ticketNumber: `TKT-AUDIT-${Date.now()}`,
      workspaceId: wsIndia._id,
      workspaceName: wsIndia.name,
      userEmail: userIndia.email,
      userName: userIndia.name,
      subject: 'Private Log',
      message: 'See attached',
      attachments: [{ fileUrl: '/api/support/attachment/nonexistent_private.txt', fileName: 'nonexistent_private.txt' }],
    });
    created.ticketIds.push(ticket._id);

    const idorRes = await fetch(`${API_BASE}/api/support/attachment/nonexistent_private.txt`, {
      headers: { Authorization: headersGlobal.Authorization },
    });
    assert.equal(idorRes.status, 403);

    // Tenants list includes billingRegion, currency, ownerId, ownerIsActive
    const tenantsRes = await fetch(`${API_BASE}/api/billing/tenants`, { headers: headersAdmin });
    assert.equal(tenantsRes.status, 200);
    const tenantsBody = await tenantsRes.json();
    const globalTenant = tenantsBody.tenants.find((t) => String(t._id) === String(wsGlobal._id));
    assert.equal(globalTenant.billingRegion, 'GLOBAL');
    assert.equal(globalTenant.currency, 'USD');
    assert.equal(String(globalTenant.ownerId), String(userGlobal._id));
    assert.equal(globalTenant.ownerIsActive, true);

    // Storage health & Ledger endpoints
    const storageRes = await fetch(`${API_BASE}/api/admin/storage-health`, { headers: headersAdmin });
    assert.equal(storageRes.status, 200);
    const storageBody = await storageRes.json();
    assert.ok(['r2', 'local'].includes(storageBody.storage.activeProvider));

    const ledgerRes = await fetch(`${API_BASE}/api/billing/ledger?workspaceId=${wsIndia._id}`, { headers: headersAdmin });
    assert.equal(ledgerRes.status, 200);
    const ledgerBody = await ledgerRes.json();
    assert.ok(ledgerBody.entries.length >= 1);

    // PricingCalculator reads regional price book dynamically
    const pricingCalc = new PricingCalculator();
    const summaryIn = await pricingCalc.getPricingSummary(wsIndia._id);
    assert.equal(summaryIn.currency, 'INR');
    assert.equal(summaryIn.symbol, '₹');
    assert.ok(summaryIn.nativeMonthlyFee > 0);

    // LlmConfigService preserves non-Gemini provider when string tier is saved
    const savedLlm = await LlmConfigService.updateConfig({
      tierDefaults: { fast: { provider: 'openai', model: 'gpt-4o-mini' }, balanced: { provider: 'gemini', model: 'gemini-3.5-flash-lite' }, deep: { provider: 'gemini', model: 'gemini-3.5-flash-lite' } },
    }, 'audit-test');
    assert.equal(savedLlm.tierDefaults.fast.provider, 'openai');
    const savedStringTier = await LlmConfigService.updateConfig({
      tierDefaults: { fast: 'gpt-4.1-mini' },
    }, 'audit-test');
    assert.equal(savedStringTier.tierDefaults.fast.provider, 'openai');
    assert.equal(savedStringTier.tierDefaults.fast.model, 'gpt-4.1-mini');

    // Restore default Gemini fast tier
    await LlmConfigService.updateConfig({
      tierDefaults: { fast: { provider: 'gemini', model: 'gemini-3.1-flash-lite' } },
    }, 'audit-restore');

    // AiCfoService observed telemetry & WhatsApp rate propagation
    const cfoEval = await AiCfoService.evaluateAndRecalculatePricing();
    assert.ok(cfoEval.recommendations.observedTelemetry30d);
    const cfoApplied = await AiCfoService.applyRecommendedRates();
    assert.ok(cfoApplied.updatedRates.whatsappPerMessageINR > 0);

    // Workspace purge removes all dependent records
    const purgeRes = await fetch(`${API_BASE}/api/workspaces/${wsGlobal._id}/purge-account`, {
      method: 'DELETE',
      headers: headersAdmin,
    });
    assert.equal(purgeRes.status, 200);
    assert.equal(await Workspace.countDocuments({ _id: wsGlobal._id }), 0);
  });

  it('4. Sanjaya Live Execution, Exact Wallet Governance, STT Buffer Guard, LlmGateway userPrompt & Paid Growth Visual/Social Sync', async () => {
    // 4a. AutonomyGovernanceService returns exact live walletBalanceUSD (0 when empty, 40 after credit)
    await Wallet.updateOne({ workspaceId: wsIndia._id }, { $set: { balanceUSD: 0 } });
    const zeroGov = await AutonomyGovernanceService.getWorkspaceGovernance(wsIndia._id);
    assert.equal(zeroGov.walletBalanceUSD, 0);

    // 4b. STT endpoint rejects empty/header-only WebM buffers (<1024 bytes) cleanly with HTTP 400
    const tinyForm = new FormData();
    tinyForm.append('audio', new Blob([Buffer.alloc(400, 0x1a)], { type: 'audio/webm' }), 'short.webm');
    tinyForm.append('workspaceId', String(wsIndia._id));
    const sttRes = await fetch(`${API_BASE}/api/sanjaya/transcribe-audio`, {
      method: 'POST',
      headers: { Authorization: headersIndia.Authorization, 'x-workspace-id': String(wsIndia._id) },
      body: tinyForm,
    });
    assert.equal(sttRes.status, 400);
    const sttBody = await sttRes.json();
    assert.equal(sttBody.code, 'AUDIO_TOO_SHORT');

    // 4c. LlmGatewayService.execute accepts userPrompt + expectJson compatibility alias
    LlmGatewayService.setTestDriver(async (opts) => ({
      text: JSON.stringify({ echoedPrompt: opts.prompt, ok: true }),
    }));
    const userPromptRes = await LlmGatewayService.execute({
      workspaceId: wsIndia._id,
      module: 'mediaArtDirector',
      userPrompt: 'Art direction prompt alias test',
      expectJson: true,
    });
    assert.equal(userPromptRes.parsedJson.echoedPrompt, 'Art direction prompt alias test');

    // 4d. CreativeDirectorAgent always yields usable visual mediaUrl + companion SocialPost drafts
    LlmGatewayService.setTestDriver(async () => ({
      text: JSON.stringify({
        campaignName: 'Audit Logistics AI Growth',
        swotAnalysis: { strengths: ['Fast'], weaknesses: ['New'], opportunities: ['Enterprise'], threats: ['Rivals'] },
        competitiveMoat: 'Sub-minute speed',
        targetAudienceSummary: 'Supply chain heads',
        psychologicalAngles: [{ name: 'Pain-Agitate-Solve', coreTrigger: 'Efficiency' }],
        variations: [
          {
            variationIndex: 1,
            strategicAngle: 'PAIN_AGITATE_SOLVE',
            headline: 'Automate Supply Chain Pipeline',
            primaryText: 'Cut manual delays in half across Indian warehouses.',
            description: 'Book a live walkthrough',
            callToAction: 'LEARN_MORE',
            visualCreativeConcept: { title: 'Logistics', detailedVisualPrompt: 'Modern automated logistics warehouse photography' },
          },
        ],
      }),
    }));
    const cdRes = await CreativeDirectorAgent.planAndDraftCampaign({
      workspaceId: wsIndia._id,
      platform: 'META_FEED',
      objective: 'LEAD_GENERATION',
      numVariations: 1,
      alsoDraftSocialPosts: true,
    });
    assert.equal(cdRes.success, true);
    assert.equal(cdRes.creatives.length, 1);
    assert.ok(cdRes.creatives[0].mediaUrl && cdRes.creatives[0].mediaUrl.length > 0, 'Creative must always resolve a non-empty visual URL');
    assert.equal(cdRes.socialPosts.length, 1);
    LlmGatewayService.clearTestDriver();

    // 4e. Sanjaya processCommand("complete pending tasks and do it yourself") pauses unfunded active ads & runs real tasks
    const activeBurnAd = await AdCampaign.create({
      workspaceId: wsIndia._id,
      campaignName: 'Unfunded Burn Campaign',
      platform: 'META',
      objective: 'LEAD_GENERATION',
      dailyBudget: 50,
      status: 'ACTIVE',
    });
    const sanRes = await SanjayaVoiceCommander.processCommand({
      workspaceId: wsIndia._id,
      commandText: 'Complete pending tasks in this business account and do it yourself',
    });
    assert.equal(sanRes.executedTask?.taskType, 'EXECUTE_GROWTH_PLAN');
    assert.equal(sanRes.details.pausedUnfundedAds, 1);
    const refreshedAd = await AdCampaign.findById(activeBurnAd._id).lean();
    assert.equal(refreshedAd.status, 'PAUSED');

    LlmGatewayService.clearTestDriver();
  });
});
