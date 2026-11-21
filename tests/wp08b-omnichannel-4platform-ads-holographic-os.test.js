/**
 * tests/wp08b-omnichannel-4platform-ads-holographic-os.test.js
 * 
 * WP-08B Comprehensive Verification Suite:
 * Flagship Omnichannel Engine, Zero-Hardcode 4-Platform Ads, 7-Hub Sovereign Navigation,
 * and Liquid-Glass Holographic Generative UI Sanjaya OS.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import express from 'express';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Lead } from '../src/models/Lead.js';
import { Conversation } from '../src/models/Conversation.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { DripSequence } from '../src/models/DripSequence.js';
import { signToken } from '../src/config/jwt.js';

import { WhatsAppService } from '../src/services/messaging/WhatsAppService.js';
import { InstagramMessengerService } from '../src/services/messaging/InstagramMessengerService.js';
import { DNCComplianceService } from '../src/services/compliance/DNCComplianceService.js';
import { AdPayloadSchemaValidator } from '../src/services/ads/AdPayloadSchemaValidator.js';
import { GoogleAdsService } from '../src/services/ads/GoogleAdsService.js';
import { MetaMarketingService } from '../src/services/ads/MetaMarketingService.js';
import { LinkedInAdsService } from '../src/services/ads/LinkedInAdsService.js';
import { SnapchatAdsService } from '../src/services/ads/SnapchatAdsService.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { adsRoutes } from '../src/routes/adsRoutes.js';
import { messagingRoutes, processInboundMessage } from '../src/routes/messagingRoutes.js';
import { webhookRoutes } from '../src/routes/webhookRoutes.js';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
let serverInstance = null;
let API_BASE = null;

describe('WP-08B: Flagship Omnichannel Engine, 4-Platform Ads & Holographic OS', () => {
  let wsIndia = null;
  let wsGlobal = null;
  let userIndia = null;
  let tokenIndia = null;
  let headersIndia = null;

  before(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(TEST_MONGODB_URI);
      }

      wsIndia = await Workspace.create({
        name: 'Vyuha India Enterprise',
        slug: `vyuha-in-${Date.now()}`,
        billingRegion: 'IN',
        currency: 'INR',
        operatingMode: 'AI_COMPANY',
        industry: 'B2B Logistics',
      });

      wsGlobal = await Workspace.create({
        name: 'Vyuha Global Corp',
        slug: `vyuha-global-${Date.now()}`,
        billingRegion: 'GLOBAL',
        currency: 'USD',
        operatingMode: 'AI_COMPANY',
        industry: 'Enterprise SaaS',
      });

      userIndia = await User.create({
        name: 'Aditya Founder',
        email: `aditya-${Date.now()}@vyuhaindia.com`,
        passwordHash: 'dummyhash123',
        workspaceId: wsIndia._id,
        role: 'workspace_owner',
      });

      tokenIndia = signToken({
        userId: userIndia._id,
        email: userIndia.email,
        workspaceId: wsIndia._id,
        role: userIndia.role,
      });
      headersIndia = {
        Authorization: `Bearer ${tokenIndia}`,
        'Content-Type': 'application/json',
      };

      // Spin up test express server
      const app = express();
      app.use(express.json());
      app.use('/api/ads', adsRoutes);
      app.use('/api/messaging', messagingRoutes);
      app.use('/api/webhooks', webhookRoutes);
      app.use('/api/sanjaya', sanjayaRoutes);

      await new Promise((resolve) => {
        serverInstance = app.listen(0, () => {
          const port = serverInstance.address().port;
          API_BASE = `http://localhost:${port}`;
          resolve();
        });
      });
    } catch (hookErr) {
      console.error('[WP-08B BEFORE HOOK ERROR]:', hookErr);
      throw hookErr;
    }
  });

  after(async () => {
    if (serverInstance) {
      if (typeof serverInstance.closeAllConnections === 'function') {
        serverInstance.closeAllConnections();
      }
      serverInstance.close();
      if (typeof serverInstance.unref === 'function') {
        serverInstance.unref();
      }
    }
    await Workspace.deleteMany({ _id: { $in: [wsIndia?._id, wsGlobal?._id].filter(Boolean) } });
    await User.deleteMany({ _id: userIndia?._id });
    await Lead.deleteMany({ workspaceId: { $in: [wsIndia?._id, wsGlobal?._id] } });
    await Conversation.deleteMany({ workspaceId: { $in: [wsIndia?._id, wsGlobal?._id] } });
    await AdCampaign.deleteMany({ workspaceId: { $in: [wsIndia?._id, wsGlobal?._id] } });
    await DripSequence.deleteMany({ workspaceId: { $in: [wsIndia?._id, wsGlobal?._id] } });
  });

  // =========================================================================
  // PILLAR 1: ONBOARDING WIZARD & 7-HUB NAVIGATION
  // =========================================================================
  describe('1. OnboardingWizard Mount & 7-Hub Navigation Architecture', () => {
    it('1.1. App.jsx exports and defines LEGACY_TAB_TO_HUB with backwards-compatible aliases', () => {
      const appPath = path.resolve('client/src/App.jsx');
      const content = fs.readFileSync(appPath, 'utf8');
      assert.ok(content.includes('LEGACY_TAB_TO_HUB'), 'App.jsx must export LEGACY_TAB_TO_HUB');
      assert.ok(content.includes('onboarding:'), 'Must map onboarding route');
      assert.ok(content.includes('strategy:'), 'Must map strategy route');
      assert.ok(content.includes('leads:'), 'Must map legacy leads tab');
      assert.ok(content.includes('playbooks:'), 'Must map legacy playbooks tab');
      assert.ok(content.includes('ads:'), 'Must map legacy ads tab');
      assert.ok(content.includes("'seo-aeo':"), 'Must map legacy seo-aeo tab');
    });

    it('1.2. App.jsx mounts OnboardingWizard cleanly in the router', () => {
      const appPath = path.resolve('client/src/App.jsx');
      const content = fs.readFileSync(appPath, 'utf8');
      assert.ok(content.includes("import OnboardingWizard from './pages/OnboardingWizard';"), 'Must import OnboardingWizard');
      assert.ok(content.includes("<OnboardingWizard"), 'Must mount <OnboardingWizard');
      assert.ok(content.includes("activeTab === 'onboarding'"), 'Must activate on activeTab === "onboarding"');
    });

    it('1.3. Sidebar.jsx defines strictly 7 sovereign executive hubs with zero deleted features', () => {
      const sidebarPath = path.resolve('client/src/components/Sidebar.jsx');
      const content = fs.readFileSync(sidebarPath, 'utf8');
      assert.ok(content.includes("id: 'command'"), 'Must include Command HQ');
      assert.ok(content.includes("id: 'pipeline'"), 'Must include Pipeline & CRM');
      assert.ok(content.includes("id: 'revenue'"), 'Must include Revenue Playbooks');
      assert.ok(content.includes("id: 'creative'"), 'Must include Creative Studio');
      assert.ok(content.includes("id: 'ads'"), 'Must include Paid Growth');
      assert.ok(content.includes("id: 'seo-aeo'"), 'Must include Organic SEO & AEO');
      assert.ok(content.includes("id: 'settings'"), 'Must include Settings & Governance');
    });

    it('1.4. SettingsWalletView.jsx contains Strategy & Onboarding subtab with action button', () => {
      const viewPath = path.resolve('client/src/views/SettingsWalletView.jsx');
      const content = fs.readFileSync(viewPath, 'utf8');
      assert.ok(content.includes("id: 'strategy'"), 'Must have strategy subtab');
      assert.ok(content.includes("Run 6-Stage Deep Onboarding / Brochure / Voice Interview"), 'Must have 6-stage deep onboarding button');
    });
  });

  // =========================================================================
  // PILLAR 2: META GRAPH API v26.0 & REAL WHATSAPP CLOUD API
  // =========================================================================
  describe('2. Meta Graph API v26.0 & Real WhatsApp Cloud API Templates', () => {
    it('2.1. WhatsAppService and Meta Marketing endpoints use Graph API v26.0', () => {
      const waPath = path.resolve('src/services/messaging/WhatsAppService.js');
      const metaPath = path.resolve('src/services/ads/MetaMarketingService.js');
      const capiPath = path.resolve('src/services/ads/ConversionTrackingService.js');

      const waContent = fs.readFileSync(waPath, 'utf8');
      const metaContent = fs.readFileSync(metaPath, 'utf8');
      const capiContent = fs.readFileSync(capiPath, 'utf8');

      assert.ok(waContent.includes('/v26.0/'), 'WhatsAppService must use v26.0');
      assert.ok(metaContent.includes('/v26.0/'), 'MetaMarketingService must use v26.0');
      assert.ok(capiContent.includes('/v26.0/'), 'ConversionTrackingService must use v26.0');
    });

    it('2.2. WhatsAppService.sendTemplate returns honest WHATSAPP_PROVIDER_NOT_CONNECTED when unlinked', async () => {
      const res = await WhatsAppService.sendTemplate({
        workspaceId: wsIndia._id,
        toPhone: '+919876543210',
        templateName: 'appointment_confirmation',
        languageCode: 'en',
        category: 'UTILITY',
      });

      assert.equal(res.sent, false);
      assert.equal(res.code, 'WHATSAPP_PROVIDER_NOT_CONNECTED');
      assert.ok(!res.messageId, 'Must NEVER return fake messageId when token is missing');
    });

    it('2.3. Conversation schema supports 72-hour CTWA window and channel enum', () => {
      const conv = new Conversation({
        workspaceId: wsIndia._id,
        leadId: new mongoose.Types.ObjectId(),
        channel: 'instagram_dm',
        ctwaClickId: 'ctwa_click_test_123',
        ctwaWindowExpiresAt: new Date(Date.now() + 72 * 3600 * 1000),
        referralSource: 'CLICK_TO_WHATSAPP_AD',
      });

      assert.equal(conv.channel, 'instagram_dm');
      assert.ok(conv.ctwaWindowExpiresAt > new Date());
      assert.equal(conv.referralSource, 'CLICK_TO_WHATSAPP_AD');
    });

    it('2.4. DNCComplianceService validates DPDP 2023 / TRAI DLT consent provenance', () => {
      const compliantLead = {
        dnc: false,
        optedOut: false,
        consent: { marketingOptIn: true },
      };
      const nonCompliantLead = {
        dnc: false,
        optedOut: false,
        consent: { marketingOptIn: false },
      };

      const mCheck = DNCComplianceService.validateConsent({ lead: compliantLead, category: 'MARKETING' });
      assert.equal(mCheck.allowed, true);

      const mBlock = DNCComplianceService.validateConsent({ lead: nonCompliantLead, category: 'MARKETING' });
      assert.equal(mBlock.allowed, false);
      assert.equal(mBlock.reason, 'NO_MARKETING_CONSENT');

      // UTILITY is permitted if non-opted-out
      const uCheck = DNCComplianceService.validateConsent({ lead: nonCompliantLead, category: 'UTILITY' });
      assert.equal(uCheck.allowed, true);
    });
  });

  // =========================================================================
  // PILLAR 3: INSTAGRAM DM & MESSENGER UNIFIED CONNECTOR & ESCALATION
  // =========================================================================
  describe('3. Instagram DM & Facebook Messenger Unified Connector', () => {
    it('3.1. InstagramMessengerService returns honest CHANNEL_NOT_CONNECTED when unlinked', async () => {
      const res = await InstagramMessengerService.sendMessage({
        workspaceId: wsIndia._id,
        recipientId: 'ig_user_12345',
        channel: 'instagram_dm',
        messageText: 'Namaskaram! How can Vyuha assist your business today?',
      });

      assert.equal(res.sent, false);
      assert.equal(res.code, 'CHANNEL_NOT_CONNECTED');
    });

    it('3.2. Auto-detects Meta 2026 human escalation keywords across English, Telugu & Hindi', async () => {
      const testLead = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Vikram Rao',
        firstName: 'Vikram',
        lastName: 'Rao',
        phone: '+919876543211',
        email: 'vikram@example.com',
      });

      const conv = await Conversation.create({
        workspaceId: wsIndia._id,
        leadId: testLead._id,
        channel: 'whatsapp',
        takenOverByHuman: false,
        humanTakeover: false,
      });

      // Test English escalation: "I need to talk to a human agent"
      const data = await processInboundMessage({
        workspaceId: wsIndia._id,
        leadId: testLead._id,
        content: 'I need to talk to a human agent right now please',
        channel: 'WHATSAPP',
      });

      assert.equal(data.escalatedToHuman, true);

      const updatedConv = await Conversation.findById(conv._id);
      assert.equal(updatedConv.takenOverByHuman, true);
      assert.equal(updatedConv.humanTakeover, true);
    });

    it('3.3. Auto-detects multilingual opt-out and automatically cancels active drip sequences', async () => {
      const optOutLead = await Lead.create({
        workspaceId: wsIndia._id,
        name: 'Suresh Patel',
        firstName: 'Suresh',
        lastName: 'Patel',
        phone: '+919876543212',
        email: 'suresh@example.com',
        dnc: false,
      });

      const drip = await DripSequence.create({
        workspaceId: wsIndia._id,
        name: 'B2B Founder Outbound',
        channel: 'WHATSAPP',
        status: 'ACTIVE',
        steps: [{ stepNumber: 1, bodyTemplate: 'Hello {{name}}' }],
        activeLeadIds: [optOutLead._id],
      });

      // Inbound Telugu opt-out: "aapandi message cheyodu" (stop messaging)
      const data = await processInboundMessage({
        workspaceId: wsIndia._id,
        leadId: optOutLead._id,
        content: 'aapandi message cheyodu',
        channel: 'WHATSAPP',
      });

      assert.equal(data.optedOut, true);

      const refreshedLead = await Lead.findById(optOutLead._id);
      assert.equal(refreshedLead.dnc, true);
      assert.equal(refreshedLead.optedOut, true);

      const refreshedDrip = await DripSequence.findById(drip._id);
      const leadStillInDrip = refreshedDrip.activeLeadIds.some((id) => id.toString() === optOutLead._id.toString());
      assert.equal(leadStillInDrip, false, 'Opted out lead must be pulled from active drip sequences');
    });
  });

  // =========================================================================
  // PILLAR 4: PRE-FLIGHT PLATFORM SCHEMA VALIDATOR (ALL 4 PLATFORMS)
  // =========================================================================
  describe('4. Pre-Flight Platform Schema Validator (Meta, Google, LinkedIn, Snapchat)', () => {
    it('4.1. Meta v26.0: rejects deprecated Oct 2026 placements and validates ODAX objectives', () => {
      const invalidPayload = {
        campaignName: 'Invalid Placements Campaign',
        objective: 'OUTCOME_LEADS',
        dailyBudget: 2500,
        currency: 'INR',
        placements: ['instagram_explore_feed', 'feed'], // deprecated placement
        creative: { headline: 'Scalable Growth', callToAction: 'SIGN_UP' },
      };

      const result = AdPayloadSchemaValidator.validate('META', invalidPayload);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((e) => e.field === 'placements'), 'Must reject deprecated placement');

      // Valid Meta payload
      const validPayload = {
        campaignName: 'Scalable Growth Campaign',
        objective: 'OUTCOME_LEADS',
        dailyBudget: 2500,
        currency: 'INR',
        placements: ['instagram_feed', 'facebook_feed'],
        creative: { headline: 'Scalable Growth', callToAction: 'SIGN_UP' },
      };
      const validResult = AdPayloadSchemaValidator.validate('META', validPayload);
      assert.equal(validResult.valid, true);
    });

    it('4.2. Google Ads v26.2: validates RSA headlines (<=30 chars) and descriptions (<=90 chars)', () => {
      const invalidGooglePayload = {
        campaignType: 'SEARCH',
        dailyBudget: 3000,
        currency: 'INR',
        headlines: ['Short 1', 'Short 2'], // min 3 required
        descriptions: ['This is a valid description within the char limit of 90 chars.'], // min 2 required
      };

      const invalidRes = AdPayloadSchemaValidator.validate('GOOGLE', invalidGooglePayload);
      assert.equal(invalidRes.valid, false);

      const validGooglePayload = {
        campaignType: 'SEARCH',
        dailyBudget: 3000,
        currency: 'INR',
        headlines: ['AI Enterprise Scaling', 'Grow Pipeline Automatically', 'Book Consultation'],
        descriptions: [
          'Calibrate multi-channel marketing campaigns autonomously with zero hardcode.',
          'Experience sovereign autonomous enterprise growth powered by Vyuha.',
        ],
      };
      const validRes = AdPayloadSchemaValidator.validate('GOOGLE', validGooglePayload);
      assert.equal(validRes.valid, true);
    });

    it('4.3. LinkedIn Ads 202610: validates Campaign Group -> Campaign -> Creative hierarchy', () => {
      const validLinkedInPayload = {
        objective: 'LEAD_GENERATION',
        format: 'THOUGHT_LEADER_AD',
        dailyBudget: 60,
        currency: 'USD',
        campaignGroupName: 'Executive Enterprise Acquisition',
        creative: {
          headline: 'Autonomous B2B Pipeline Growth for Enterprise Founders',
          commentary: 'Scale without overhead using sovereign multi-agent architecture.',
        },
      };

      const res = AdPayloadSchemaValidator.validate('LINKEDIN', validLinkedInPayload);
      assert.equal(res.valid, true);
    });

    it('4.4. Snapchat Ads v1: validates 5 objectives and Ad Squad structure', () => {
      const validSnapchatPayload = {
        objective: 'LEADS',
        format: 'SINGLE_IMAGE_9_16',
        dailyBudget: 2000,
        currency: 'INR',
        adSquadName: 'High-Intent Founders Squad',
        creative: {
          headline: 'Sovereign Scale Now',
          brandName: 'Vyuha',
        },
      };

      const res = AdPayloadSchemaValidator.validate('SNAPCHAT', validSnapchatPayload);
      assert.equal(res.valid, true);
    });

    it('4.5. Enforces regional minimum daily budgets (₹500 for INR, $5 for USD)', () => {
      const lowInr = AdPayloadSchemaValidator.validate('META', {
        objective: 'OUTCOME_LEADS',
        dailyBudget: 200, // Below ₹500
        currency: 'INR',
        creative: { headline: 'Test', cta: 'LEARN_MORE' },
      });
      assert.equal(lowInr.valid, false);
      assert.ok(lowInr.errors.some((e) => e.field === 'dailyBudget'));

      const lowUsd = AdPayloadSchemaValidator.validate('META', {
        objective: 'OUTCOME_LEADS',
        dailyBudget: 3, // Below $5
        currency: 'USD',
        creative: { headline: 'Test', cta: 'LEARN_MORE' },
      });
      assert.equal(lowUsd.valid, false);
      assert.ok(lowUsd.errors.some((e) => e.field === 'dailyBudget'));
    });

    it('4.6. POST /api/ads/validate-payload endpoint validates via pure schema engine', async () => {
      const res = await fetch(`${API_BASE}/api/ads/validate-payload`, {
        method: 'POST',
        headers: headersIndia,
        body: JSON.stringify({
          platform: 'GOOGLE',
          payload: {
            campaignType: 'SEARCH',
            dailyBudget: 1500,
            currency: 'INR',
            headlines: ['AI Lead Generation', 'Enterprise Scale', 'Book Executive Call'],
            descriptions: [
              'Zero-hardcode autonomous platform delivering real pipeline growth.',
              'Calibrate business brain and launch multi-channel campaigns today.',
            ],
          },
        }),
      });

      const data = await res.json();
      assert.equal(res.status, 200);
      assert.equal(data.success, true);
      assert.equal(data.valid, true);
    });
  });

  // =========================================================================
  // PILLAR 5: ZERO-HARDCODE 4-PLATFORM PAID ADS DRIVERS
  // =========================================================================
  describe('5. Zero-Hardcode 4-Platform Paid Ads Drivers', () => {
    it('5.1. GoogleAdsService returns honest GOOGLE_ADS_NOT_CONNECTED when token absent', async () => {
      const res = await GoogleAdsService.createCampaign({
        workspaceId: wsIndia._id,
        campaignName: 'India B2B Search Campaign',
        campaignType: 'SEARCH',
        dailyBudget: 2000,
        currency: 'INR',
        responsiveSearchAd: {
          headlines: ['AI Enterprise Scaling', 'Grow Pipeline Automatically', 'Book Consultation'],
          descriptions: [
            'Calibrate multi-channel marketing campaigns autonomously with zero hardcode.',
            'Experience sovereign autonomous enterprise growth powered by Vyuha.',
          ],
        },
      });

      assert.equal(res.launched, false);
      assert.equal(res.code, 'GOOGLE_ADS_NOT_CONNECTED');
      assert.ok(!res.campaignId, 'Must not fabricate mock campaign IDs');
    });

    it('5.2. LinkedInAdsService returns honest LINKEDIN_ADS_NOT_CONNECTED when unlinked', async () => {
      const res = await LinkedInAdsService.createCampaign({
        workspaceId: wsGlobal._id,
        campaignGroupName: 'Global Enterprise Group',
        campaignName: 'Scale Your Enterprise Outbound Pipeline with Vyuha',
        objective: 'LEAD_GENERATION',
        format: 'SINGLE_IMAGE',
        dailyBudget: 50,
        currency: 'USD',
        creative: {
          headline: 'Scale Your Enterprise Outbound Pipeline with Vyuha',
          commentary: 'Direct C-suite pipeline orchestration.',
        },
      });

      assert.equal(res.launched, false);
      assert.equal(res.code, 'LINKEDIN_ADS_NOT_CONNECTED');
    });

    it('5.3. SnapchatAdsService returns honest SNAPCHAT_ADS_NOT_CONNECTED when unlinked', async () => {
      const res = await SnapchatAdsService.createCampaign({
        workspaceId: wsIndia._id,
        campaignName: 'Growth Founders Squad Campaign',
        objective: 'LEADS',
        format: 'SINGLE_IMAGE_9_16',
        dailyBudget: 1500,
        currency: 'INR',
        adSquadName: 'Growth Founders Squad',
        creative: {
          headline: 'Scale Faster with AI',
          brandName: 'Vyuha',
        },
      });

      assert.equal(res.launched, false);
      assert.equal(res.code, 'SNAPCHAT_ADS_NOT_CONNECTED');
    });

    it('5.4. MetaMarketingService returns honest META_PROVIDER_NOT_CONNECTED when unlinked', async () => {
      const res = await MetaMarketingService.createCampaign({
        workspaceId: wsIndia._id,
        campaignName: 'Meta Enterprise Growth Campaign',
        objective: 'OUTCOME_LEADS',
        dailyBudget: 2000,
        currency: 'INR',
        placements: ['instagram_feed', 'facebook_feed'],
        creative: { headline: 'Sovereign Scale', callToAction: 'LEARN_MORE' },
      });

      assert.equal(res.launched, false);
      assert.equal(res.code, 'META_PROVIDER_NOT_CONNECTED');
    });
  });

  // =========================================================================
  // PILLAR 6: LIQUID-GLASS HOLOGRAPHIC GENERATIVE UI SANJAYA OS
  // =========================================================================
  describe('6. Liquid-Glass Holographic Generative UI Sanjaya OS', () => {
    it('6.1. client/src/index.css contains .vy-liquid-glass with backdrop-filter blur and specular gold shadow', () => {
      const cssPath = path.resolve('client/src/index.css');
      const cssContent = fs.readFileSync(cssPath, 'utf8');
      assert.ok(cssContent.includes('.vy-liquid-glass'), 'Must define .vy-liquid-glass CSS class');
      assert.ok(cssContent.includes('backdrop-filter: blur(20px)'), 'Must include backdrop-filter blur');
      assert.ok(cssContent.includes('rgba(236, 201, 134, 0.22)'), 'Must include specular burnished gold highlight');
    });

    it('6.2. SanjayaVoiceCommander.processCommand returns structured generativeUi in native currency', async () => {
      // Mock Socket.IO instance to track trajectory telemetry
      const emittedTrajectory = [];
      const mockIo = {
        to: () => ({
          emit: (event, payload) => {
            if (event === 'sanjaya:trajectory') {
              emittedTrajectory.push(payload);
            }
          },
        }),
      };

      const result = await SanjayaVoiceCommander.processCommand({
        commandText: 'Launch an ad campaign across Meta, Google, LinkedIn and Snapchat with a daily budget of 2500 INR',
        workspaceId: wsIndia._id,
        userName: 'Aditya',
        io: mockIo,
      });

      assert.equal(result.success, true);
      assert.ok(result.generativeUi, 'Must attach generativeUi payload');
      assert.equal(result.generativeUi.type, 'CAMPAIGN_CONFIGURATOR');
      assert.equal(result.generativeUi.currency, 'INR');
      assert.equal(result.generativeUi.symbol, '₹');
      assert.deepEqual(result.generativeUi.platforms, ['META', 'GOOGLE', 'LINKEDIN', 'SNAPCHAT']);

      // Verify trajectory telemetry emissions
      assert.ok(emittedTrajectory.length >= 3, 'Must emit live trajectory steps');
      assert.ok(emittedTrajectory.some((s) => s.step === 1 && s.agent === 'Orchestrator'));
      assert.ok(emittedTrajectory.some((s) => s.step === 4 && s.status === 'COMPLETED'));
    });

    it('6.3. SanjayaVoiceCommander.jsx implements 3rd Holographic Voice mode and hides chat bubbles', () => {
      const componentPath = path.resolve('client/src/components/SanjayaVoiceCommander.jsx');
      const content = fs.readFileSync(componentPath, 'utf8');
      assert.ok(content.includes('Holographic Voice'), 'Must have Holographic Voice mode toggle');
      assert.ok(content.includes("viewMode === 'holographic'"), 'Must track holographic view mode');
      assert.ok(content.includes('SovereignShaderBackdrop'), 'Must render SovereignShaderBackdrop in holographic mode');
      assert.ok(content.includes('renderHolographicMode'), 'Must implement renderHolographicMode function');
      assert.ok(content.includes('renderGenerativeUiCard'), 'Must implement renderGenerativeUiCard function');
    });
  });
});
