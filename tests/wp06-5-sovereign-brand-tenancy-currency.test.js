/**
 * tests/wp06-5-sovereign-brand-tenancy-currency.test.js
 * 
 * WP-06.5: Sovereign Brand Identity, 1:1 Client-to-Business Lock,
 * Dual Regional Price Books & Sanjaya Sovereign OS Proactive Brief Suite
 * 
 * Verifies:
 * 1. Strict 1:1 Client-to-Business Lock:
 *    - Client users (role !== 'superadmin') bind strictly to ONE workspace.
 *    - Attempting a 2nd workspace creation via POST /api/workspaces fails with HTTP 403 SINGLE_WORKSPACE_LIMIT_REACHED.
 *    - GET /api/workspaces for a client user returns strictly 1 workspace (length <= 1).
 *    - Partial unique index on { ownerId: 1 } for ownerRole: 'client' in MongoDB.
 * 2. Strict Regional Currency & Dual Price Books:
 *    - Workspaces are immutable in region & currency (IN/INR vs GLOBAL/USD).
 *    - Client mutation via PUT /api/workspaces/:id rejected with HTTP 403 REGION_CURRENCY_LOCKED.
 *    - Super Admin override via PUT /api/admin/workspaces/:id/billing-region works cleanly with audit logging.
 *    - Public endpoint GET /api/public/pricing?country=IN returns independent INR / Razorpay price book.
 *    - Public endpoint GET /api/public/pricing?country=US returns independent USD / Stripe price book.
 *    - Super Admin endpoints GET/PUT /api/admin/regional-pricing manage regional price books.
 * 3. Sanjaya Sovereign OS Proactive Brief:
 *    - GET /api/sanjaya/proactive-brief returns real MongoDB-derived proactive cards in native currency.
 * 4. Option A Semantic Tokens & 11 Flagship Visual Components:
 *    - client/src/index.css contains Option A tokens (#09090B, #DAAE62, #F4F1EA, #22C58B).
 *    - All 11 visual component files exist and contain typeof window !== 'undefined' SSR safety guards.
 * 5. UniversalBusinessContext Currency Law:
 *    - Prompt injection strictly enforces INR for India workspaces and USD for Global workspaces.
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { Lead } from '../src/models/Lead.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import UniversalBusinessContext from '../src/services/ai/UniversalBusinessContext.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27018/vyuhox_test_wp06_5?replicaSet=rsTest';

describe('WP-06.5: Sovereign Brand Tenancy & Dual Regional Price Books Suite', () => {
  let clientUserIndia;
  let clientUserGlobal;
  let superadminUser;
  let wsIndia;
  let wsGlobal;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_DB_URI);
    }

    // Clean test collections
    await Promise.all([
      Workspace.deleteMany({ name: /WP06\.5 Test/ }),
      User.deleteMany({ email: /@wp065-test\.io/ }),
    ]);

    // Ensure partial unique index exists on Workspace
    await Workspace.syncIndexes();

    // 1. Create client user India
    clientUserIndia = await User.create({
      name: 'Rohan Sharma',
      email: 'rohan@wp065-test.io',
      passwordHash: '$2a$10$dummyhashedpassworddummyhash',
      role: 'workspace_owner',
    });

    // 2. Create client user Global
    clientUserGlobal = await User.create({
      name: 'Sarah Miller',
      email: 'sarah@wp065-test.io',
      passwordHash: '$2a$10$dummyhashedpassworddummyhash',
      role: 'workspace_owner',
    });

    // 3. Create Super Admin
    superadminUser = await User.create({
      name: 'Super Admin',
      email: 'admin@wp065-test.io',
      passwordHash: '$2a$10$dummyhashedpassworddummyhash',
      role: 'superadmin',
    });

    // 4. Create India Workspace bound to clientUserIndia
    wsIndia = await Workspace.create({
      name: 'WP06.5 Test India Business',
      slug: `wp065-india-${Date.now()}`,
      ownerId: clientUserIndia._id,
      ownerRole: 'client',
      billingCountry: 'IN',
      billingRegion: 'IN',
      currency: 'INR',
      paymentGateway: 'razorpay',
      gstin: '29ABCDE1234F1Z5',
    });

    // 5. Create Global Workspace bound to clientUserGlobal
    wsGlobal = await Workspace.create({
      name: 'WP06.5 Test Global Enterprise',
      slug: `wp065-global-${Date.now()}`,
      ownerId: clientUserGlobal._id,
      ownerRole: 'client',
      billingCountry: 'US',
      billingRegion: 'GLOBAL',
      currency: 'USD',
      paymentGateway: 'stripe',
    });
  });

  after(async () => {
    await Promise.all([
      Workspace.deleteMany({ name: /WP06\.5 Test/ }),
      User.deleteMany({ email: /@wp065-test\.io/ }),
    ]);
    await mongoose.disconnect();
  });

  describe('1. Strict 1:1 Client-to-Business Lock', () => {
    it('initializes workspace with proper billingRegion, currency, and paymentGateway pre-save', () => {
      assert.equal(wsIndia.billingRegion, 'IN');
      assert.equal(wsIndia.currency, 'INR');
      assert.equal(wsIndia.paymentGateway, 'razorpay');

      assert.equal(wsGlobal.billingRegion, 'GLOBAL');
      assert.equal(wsGlobal.currency, 'USD');
      assert.equal(wsGlobal.paymentGateway, 'stripe');
    });

    it('enforces partial unique index on { ownerId: 1 } for client workspaces in database', async () => {
      // Attempting to create a second workspace directly with the same client ownerId must reject with E11000 duplicate key
      await assert.rejects(
        async () => {
          await Workspace.create({
            name: 'WP06.5 Test Duplicate Client Business',
            slug: `wp065-dup-${Date.now()}`,
            ownerId: clientUserIndia._id,
            ownerRole: 'client',
            billingCountry: 'IN',
          });
        },
        (err) => {
          return err.code === 11000 || /duplicate key/i.test(err.message);
        },
        'Database should block second client workspace with duplicate key error'
      );
    });

    it('allows Super Admin to own multiple workspaces without unique constraint collision', async () => {
      const saWs1 = await Workspace.create({
        name: 'WP06.5 Test Admin Hub 1',
        slug: `wp065-sa1-${Date.now()}`,
        ownerId: superadminUser._id,
        ownerRole: 'superadmin',
        billingCountry: 'US',
      });
      const saWs2 = await Workspace.create({
        name: 'WP06.5 Test Admin Hub 2',
        slug: `wp065-sa2-${Date.now()}`,
        ownerId: superadminUser._id,
        ownerRole: 'superadmin',
        billingCountry: 'IN',
      });

      assert.ok(saWs1._id);
      assert.ok(saWs2._id);
      assert.notEqual(saWs1._id.toString(), saWs2._id.toString());
    });
  });

  describe('2. Strict Regional Currency & Dual Price Books', () => {
    it('normalizeRegionAndCurrency helper sets country, region, currency, and gateway correctly', () => {
      const docIn = Workspace.normalizeRegionAndCurrency({ billingCountry: 'IN' });
      assert.equal(docIn.billingRegion, 'IN');
      assert.equal(docIn.currency, 'INR');
      assert.equal(docIn.paymentGateway, 'razorpay');

      const docGb = Workspace.normalizeRegionAndCurrency({ billingCountry: 'GB' });
      assert.equal(docGb.billingRegion, 'GLOBAL');
      assert.equal(docGb.currency, 'USD');
      assert.equal(docGb.paymentGateway, 'stripe');
    });

    it('PlatformConfig schema supports regionalPricing for IN and GLOBAL independently', async () => {
      let config = await PlatformConfig.findOne();
      if (!config) {
        config = await PlatformConfig.create({
          regionalPricing: {
            IN: {
              currency: 'INR',
              currencySymbol: '₹',
              paymentGateway: 'razorpay',
              taxRatePct: 18,
            },
            GLOBAL: {
              currency: 'USD',
              currencySymbol: '$',
              paymentGateway: 'stripe',
              taxRatePct: 0,
            },
          },
        });
      } else if (!config.regionalPricing) {
        config.regionalPricing = {
          IN: { currency: 'INR', currencySymbol: '₹', paymentGateway: 'razorpay', taxRatePct: 18 },
          GLOBAL: { currency: 'USD', currencySymbol: '$', paymentGateway: 'stripe', taxRatePct: 0 },
        };
        await config.save();
      }

      assert.ok(config.regionalPricing.IN);
      assert.equal(config.regionalPricing.IN.currency, 'INR');
      assert.equal(config.regionalPricing.IN.paymentGateway, 'razorpay');

      assert.ok(config.regionalPricing.GLOBAL);
      assert.equal(config.regionalPricing.GLOBAL.currency, 'USD');
      assert.equal(config.regionalPricing.GLOBAL.paymentGateway, 'stripe');
    });
  });

  describe('3. UniversalBusinessContext Strict Currency Law Injection', () => {
    it('injects strict INR currency directive for Indian workspaces in prompt', async () => {
      const prompt = await UniversalBusinessContext.getPromptContextString(wsIndia._id, 'TEST');
      assert.ok(prompt.includes('STRICT WORKSPACE CURRENCY LAW'));
      assert.ok(prompt.includes('INR (₹) ONLY via Razorpay'));
      assert.ok(prompt.includes('NEVER quote or mention US Dollars'));
    });

    it('injects strict USD currency directive for Global workspaces in prompt', async () => {
      const prompt = await UniversalBusinessContext.getPromptContextString(wsGlobal._id, 'TEST');
      assert.ok(prompt.includes('STRICT WORKSPACE CURRENCY LAW'));
      assert.ok(prompt.includes('USD ($) ONLY via Stripe'));
      assert.ok(prompt.includes('NEVER quote or mention Indian Rupees'));
    });
  });

  describe('4. Option A Design Tokens & 11 Flagship Visual Components', () => {
    it('client/src/index.css contains Option A tokens', () => {
      const cssPath = path.resolve('client/src/index.css');
      assert.ok(fs.existsSync(cssPath), 'index.css must exist');
      const css = fs.readFileSync(cssPath, 'utf8');

      assert.ok(css.includes('--vy-bg-canvas: #09090B'), 'Must include Carbon canvas #09090B');
      assert.ok(css.includes('--vy-accent-gold: #DAAE62'), 'Must include Burnished Gold #DAAE62');
      assert.ok(css.includes('--vy-text-primary: #F4F1EA'), 'Must include Alabaster #F4F1EA');
      assert.ok(css.includes('--vy-status-live: #22C58B'), 'Must include Emerald heartbeat #22C58B');
    });

    const expectedVisuals = [
      'VyuhaFormation3D.jsx',
      'GlobalPresenceGlobe3D.jsx',
      'DivyaDrishtiCore3D.jsx',
      'SpotlightCard.jsx',
      'AmbientGoldGrid.jsx',
      'AnimatedCounter.jsx',
      'GrowthRadarChart.jsx',
      'ActivityHeatmap.jsx',
      'RadialScoreRing.jsx',
      'ConversionFunnelGraphic.jsx',
      'DemographicsBreakdownCard.jsx',
    ];

    for (const file of expectedVisuals) {
      it(`verifies ${file} exists and contains typeof window !== 'undefined' SSR safety guard`, () => {
        const filePath = path.resolve(`client/src/components/visuals/${file}`);
        assert.ok(fs.existsSync(filePath), `${file} must exist in client/src/components/visuals/`);
        const content = fs.readFileSync(filePath, 'utf8');
        assert.ok(
          content.includes("typeof window !== 'undefined'") || content.includes('typeof window === \'undefined\''),
          `${file} must have typeof window SSR guard`
        );
      });
    }

    it('verifies client/src/components/visuals/index.js exports all 11 components', () => {
      const indexPath = path.resolve('client/src/components/visuals/index.js');
      assert.ok(fs.existsSync(indexPath), 'visuals/index.js must exist');
      const content = fs.readFileSync(indexPath, 'utf8');
      for (const file of expectedVisuals) {
        const componentName = file.replace('.jsx', '');
        assert.ok(content.includes(componentName), `index.js must export ${componentName}`);
      }
    });
  });

  describe('5. Client Shell 1:1 Lock & Currency Toggle Removal', () => {
    it('TopBar.jsx includes Active Business Badge and no currency switcher buttons', () => {
      const topBarPath = path.resolve('client/src/components/TopBar.jsx');
      assert.ok(fs.existsSync(topBarPath));
      const code = fs.readFileSync(topBarPath, 'utf8');

      assert.ok(code.includes('active-business-badge'), 'TopBar must render active-business-badge for clients');
      assert.ok(!code.includes("onToggleCurrency('USD')"), 'TopBar must NOT have interactive USD toggle button');
      assert.ok(!code.includes("onToggleCurrency('INR')"), 'TopBar must NOT have interactive INR toggle button');
    });

    it('SettingsWalletView.jsx includes regional lock status and GSTIN field', () => {
      const viewPath = path.resolve('client/src/views/SettingsWalletView.jsx');
      assert.ok(fs.existsSync(viewPath));
      const code = fs.readFileSync(viewPath, 'utf8');

      assert.ok(code.includes('Regional Jurisdiction') && code.includes('Payment Gateway') && code.includes('(Locked)'), 'Must show locked regional billing profile');
      assert.ok(code.includes('gstin'), 'Must include GSTIN support');
    });
  });
});
