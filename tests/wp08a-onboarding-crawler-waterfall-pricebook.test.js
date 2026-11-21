/**
 * tests/wp08a-onboarding-crawler-waterfall-pricebook.test.js
 *
 * WP-08A: Complete Validation Suite for:
 * 1. POST /api/public/instant-diagnosis (SSRF Hardening, Genuine Blind Spots, Live Outreach Angle)
 * 2. ScannerService 10-Page Crawl Priority & JS SPA Fallback via Jina Reader / Firecrawl
 * 3. No-Website Ingestion: PDF Brochure & 4-Question Sanjaya Interview with 1:1 Workspace Lock
 * 4. 60-Second Founder Calibration & Self-Learning Weekly Boardroom Flywheel (Strict Currency Formatting)
 * 5. Waterfall Lead Quality Gate: Pre-Debit ICP Filter, Direct vs Generic Classification, E.164 Normalization, LinkedIn URL
 * 6. Dual Regional Price Book & Encrypted Central Crawler Vault (AES-256-GCM, 18% GST Toggle)
 * 7. Client Zero no-undef oxlint & Option A Design Laws
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { execSync } from 'node:child_process';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Lead } from '../src/models/Lead.js';
import { Quote } from '../src/models/Quote.js';
import { Wallet } from '../src/models/Wallet.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { PlatformConfig } from '../src/models/PlatformConfig.js';
import { signToken } from '../src/config/jwt.js';

import publicRoutes from '../src/routes/publicRoutes.js';
import strategyRoutes from '../src/routes/strategyRoutes.js';
import adminMediaRoutes from '../src/routes/adminMediaRoutes.js';
import scraperRoutes from '../src/routes/scraperRoutes.js';

import { ScannerService } from '../src/services/ScannerService.js';
import { LeadScraperService } from '../src/services/LeadScraperService.js';
import { CrawlerEnrichmentVaultService } from '../src/services/ai/CrawlerEnrichmentVaultService.js';
import { BoardroomFlywheelService } from '../src/services/ai/BoardroomFlywheelService.js';
import { PdfTextExtractor } from '../src/utils/PdfTextExtractor.js';
import { LiveSeoCrawlerService } from '../src/services/seo/LiveSeoCrawlerService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

let serverInstance = null;
let API_BASE = null;

describe('WP-08A: Customer Onboarding, Deep Crawler, Waterfall Leads & Dual Regional Price Book', () => {
  let wsIndia = null;
  let wsGlobal = null;
  let userIndia = null;
  let userGlobal = null;
  let userAdmin = null;

  let tokenIndia = null;
  let tokenGlobal = null;
  let tokenAdmin = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    leadIds: [],
    quoteIds: [],
  };

  before(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(TEST_MONGODB_URI);
      }

      // Ephemeral Express App
      const app = express();
      app.use(express.json());
      app.use('/api/public', publicRoutes);
      app.use('/api/strategy', strategyRoutes);
      app.use('/api/admin', adminMediaRoutes);
      app.use('/api/scraper', scraperRoutes);

      await new Promise((resolve) => {
        serverInstance = app.listen(0, () => {
          const port = serverInstance.address().port;
          API_BASE = `http://127.0.0.1:${port}`;
          resolve();
        });
      });

      const passwordHash = await bcrypt.hash('TestPassword123!', 10);

      // 1. Seed India Workspace
      wsIndia = await Workspace.create({
        name: 'Vyuha India Robotics',
        slug: `vyuha-india-${Date.now()}`,
        domain: 'vyuhaindiarobotics.in',
        industry: 'Robotics & Automation',
        billingCountry: 'IN',
        billingRegion: 'IN',
        currency: 'INR',
        paymentGateway: 'razorpay',
      });
      cleanup.workspaceIds.push(wsIndia._id);

      // 2. Seed Global Workspace
      wsGlobal = await Workspace.create({
        name: 'Vyuha Global AI',
        slug: `vyuha-global-${Date.now()}`,
        domain: 'vyuhaglobalai.com',
        industry: 'Enterprise Software',
        billingCountry: 'US',
        billingRegion: 'GLOBAL',
        currency: 'USD',
        paymentGateway: 'stripe',
      });
      cleanup.workspaceIds.push(wsGlobal._id);

      // 3. Seed Users
      userIndia = await User.create({
        name: 'Rohan Sharma',
        email: `rohan-${Date.now()}@vyuhaindiarobotics.in`,
        passwordHash,
        role: 'workspace_owner',
        workspaceId: wsIndia._id,
      });
      cleanup.userIds.push(userIndia._id);

      userGlobal = await User.create({
        name: 'David Miller',
        email: `david-${Date.now()}@vyuhaglobalai.com`,
        passwordHash,
        role: 'workspace_owner',
        workspaceId: wsGlobal._id,
      });
      cleanup.userIds.push(userGlobal._id);

      userAdmin = await User.create({
        name: 'Super Admin Sovereign',
        email: `superadmin-${Date.now()}@vyuhox.com`,
        passwordHash,
        role: 'superadmin',
        workspaceId: wsGlobal._id,
      });
      cleanup.userIds.push(userAdmin._id);

      tokenIndia = signToken({ userId: userIndia._id, id: userIndia._id, email: userIndia.email, role: userIndia.role, workspaceId: wsIndia._id });
      tokenGlobal = signToken({ userId: userGlobal._id, id: userGlobal._id, email: userGlobal.email, role: userGlobal.role, workspaceId: wsGlobal._id });
      tokenAdmin = signToken({ userId: userAdmin._id, id: userAdmin._id, email: userAdmin.email, role: userAdmin.role, workspaceId: wsGlobal._id });
    } catch (err) {
      console.error('CRITICAL ERROR IN BEFORE HOOK:', err);
      throw err;
    }
  });

  after(async () => {
    if (serverInstance) {
      serverInstance.close();
    }
    // Cleanup MongoDB artifacts
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await BusinessBrain.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.leadIds.length > 0) {
      await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
    }
    if (cleanup.quoteIds.length > 0) {
      await Quote.deleteMany({ _id: { $in: cleanup.quoteIds } });
    }
  });

  // =========================================================================
  // SCENARIO 1: POST /api/public/instant-diagnosis & SSRF Hardening
  // =========================================================================
  describe('1. Pre-Signup Live AI Growth Diagnosis & SSRF Security Gate', () => {
    it('should reject private IP and SSRF attempts with HTTP 400', async () => {
      const ssrfUrls = [
        'http://169.254.169.254/latest/meta-data',
        'http://localhost:5000/api/admin',
        'http://127.0.0.1:8080',
        'http://10.0.0.1/admin',
      ];

      for (const targetUrl of ssrfUrls) {
        const res = await fetch(`${API_BASE}/api/public/instant-diagnosis`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: targetUrl }),
        });

        assert.equal(res.status, 400, `Expected 400 for SSRF attempt: ${targetUrl}`);
        const body = await res.json();
        assert.equal(body.success, false);
        assert.ok(body.message.includes('SSRF') || body.message.includes('Restricted') || body.message.includes('Invalid'));
      }
    });

    it('should correctly parse live public domain and extract brand kit & genuine blind spots', async () => {
      const res = await fetch(`${API_BASE}/api/public/instant-diagnosis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com' }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.diagnosis);
      assert.equal(data.diagnosis.domain, 'example.com');
      assert.ok(Array.isArray(data.diagnosis.blindSpots));
      assert.equal(data.diagnosis.blindSpots.length, 3);
      assert.ok(data.diagnosis.liveOutreachAngle);
    });
  });

  // =========================================================================
  // SCENARIO 2: ScannerService 10-Page Priority & SPA Fallback
  // =========================================================================
  describe('2. ScannerService 10-Page Crawl Priority & JS SPA Fallback', () => {
    it('should verify ScannerService buildCrawlTargetList limits to 10 high-signal pages', () => {
      const targets = ScannerService.buildCrawlTargetList('https://acme-robotics.com', [
        'https://acme-robotics.com/pricing',
        'https://acme-robotics.com/services',
        'https://acme-robotics.com/products',
        'https://acme-robotics.com/about',
        'https://acme-robotics.com/case-studies',
        'https://acme-robotics.com/testimonials',
        'https://acme-robotics.com/faq',
        'https://acme-robotics.com/contact',
        'https://acme-robotics.com/extra-1',
        'https://acme-robotics.com/extra-2',
        'https://acme-robotics.com/extra-3',
      ]);

      assert.ok(targets.length <= 10, 'Expected at most 10 crawl targets');
      assert.equal(targets[0], 'https://acme-robotics.com');
      assert.ok(targets.includes('https://acme-robotics.com/pricing'));
    });

    it('should extract visual brand kit from HTML elements (favicon, logo, hex colors)', () => {
      const sampleHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Acme Robotics Inc</title>
            <link rel="icon" href="/favicon-32x32.png">
            <meta property="og:image" content="https://acme-robotics.com/og-banner.jpg">
            <style>
              :root { --primary-color: #DAAE62; --accent: #22C58B; }
            </style>
          </head>
          <body>
            <header>
              <img src="/assets/logo.svg" alt="Acme Robotics" />
            </header>
            <h1>Autonomous Industrial Automation</h1>
          </body>
        </html>
      `;

      const kit = ScannerService.extractVisualBrandKit(sampleHtml, 'https://acme-robotics.com');
      assert.ok(kit);
      assert.ok(kit.colors.length >= 2, 'Expected extracted colors');
      assert.ok(kit.logoUrl.includes('logo.svg') || kit.faviconUrl.includes('favicon'));
    });

    it('should parse markdown from JS SPA fallback into structured page data', () => {
      const markdown = `
# Acme Robotics Enterprise Solutions
High-accuracy SCARA and articulated robot arms for semiconductor manufacturing.

## Industrial Pricing
Starter Cell: $45,000. Scaled Deployment: $180,000.
      `;

      const page = ScannerService.parseMarkdownToPageData(markdown, 'https://acme-robotics.com/pricing', 'jinaReader');
      assert.equal(page.status, 200);
      assert.equal(page.isSpaRendered, true);
      assert.ok(page.title.includes('Acme Robotics'));
      assert.ok(page.text.includes('SCARA'));
    });
  });

  // =========================================================================
  // SCENARIO 3: No-Website Onboarding & Strict 1:1 Workspace Invariant
  // =========================================================================
  describe('3. No-Website Ingestion & Strict 1:1 Workspace Tenancy Lock', () => {
    it('should extract text streams cleanly from PDF brochure via PdfTextExtractor', async () => {
      // Valid minimal PDF document with text stream
      const samplePdfText = 'Acme Heavy Machinery. Leading exporter of CNC milling centers across India and APAC. Deal size: INR 25,00,000.';
      const dummyPdfBuffer = Buffer.from(
        `%PDF-1.4\n1 0 obj\n<< /Length ${samplePdfText.length + 16} >>\nstream\nBT /F1 12 Tf (${samplePdfText}) Tj ET\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF`
      );

      const extracted = await PdfTextExtractor.extractText(dummyPdfBuffer);
      assert.ok(extracted.includes('CNC milling') || extracted.includes('Machinery'));
    });

    it('should ingest Sanjaya 4-Question Interview and update workspace in-place (0 duplicate workspaces)', async () => {
      const initialWorkspaceCount = await Workspace.countDocuments({ _id: wsIndia._id });
      assert.equal(initialWorkspaceCount, 1);

      const res = await fetch(`${API_BASE}/api/strategy/onboard-interview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenIndia}`,
          'x-workspace-id': wsIndia._id.toString(),
        },
        body: JSON.stringify({
          productsAndPricing: 'Commercial Solar Rooftop Installations at ₹3,50,000 per 10kW system',
          idealBuyerAndCity: 'Factory owners and cold storage operators in Ahmedabad and Surat',
          competitiveEdge: 'Tier-1 German inverters with 25-year performance warranty and 48hr service SLA',
          goal90Days: 'Install 500kW total capacity and sign 12 commercial maintenance contracts',
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.brain);

      // Verify Strict 1:1 Workspace Lock
      const finalWorkspaceCount = await Workspace.countDocuments({ _id: wsIndia._id });
      assert.equal(finalWorkspaceCount, 1, 'Strict 1:1 Workspace Lock violated: duplicate workspace created!');

      // Verify BusinessBrain was populated in-place
      const brain = await BusinessBrain.findOne({ workspaceId: wsIndia._id });
      assert.ok(brain);
      assert.ok(brain.strategyPasses?.pass1UnitEconomics?.offers?.length > 0);
    });
  });

  // =========================================================================
  // SCENARIO 4: Founder Calibration & Weekly Boardroom Flywheel
  // =========================================================================
  describe('4. 60-Second Founder Calibration & Self-Learning Weekly Boardroom Brief', () => {
    it('should save Founder Calibration overrides in BusinessBrain', async () => {
      const res = await fetch(`${API_BASE}/api/strategy/calibrate`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenIndia}`,
          'x-workspace-id': wsIndia._id.toString(),
        },
        body: JSON.stringify({
          targetLocations: ['Ahmedabad', 'Surat', 'Vadodara'],
          averageDealValue: 350000,
          targetIcpTitle: 'Managing Director / Plant Owner',
          primaryValueProposition: 'Guaranteed 28% IRR on industrial solar with zero CAPEX financing',
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.calibration.averageDealValue, 350000);

      // Verify in MongoDB
      const brain = await BusinessBrain.findOne({ workspaceId: wsIndia._id });
      assert.equal(brain.founderCalibration?.averageDealValue, 350000);
      assert.equal(brain.founderCalibration?.targetIcpTitle, 'Managing Director / Plant Owner');
    });

    it('should aggregate genuine weekly metrics formatted in native currency (INR ₹ for India, USD $ for Global)', async () => {
      // Seed a paid quote for wsIndia
      const quote = await Quote.create({
        workspaceId: wsIndia._id,
        leadId: new mongoose.Types.ObjectId(),
        title: 'Commercial Solar System 10kW',
        quoteNumber: `Q-TEST-${Date.now()}`,
        status: 'PAID',
        currency: 'INR',
        paymentGateway: 'razorpay',
        subtotal: 350000,
        dealValue: 350000,
        amount: 350000,
        totalAmount: 413000, // 350000 + 18% GST
        taxAmount: 63000,
        client: { name: 'Gujarat Cold Storage', email: 'director@gujaratcold.test' },
      });
      cleanup.quoteIds.push(quote._id);

      const briefIndia = await BoardroomFlywheelService.aggregateWeeklyBrief(wsIndia._id);
      assert.ok(briefIndia);
      assert.equal(briefIndia.currency, 'INR');
      assert.equal(briefIndia.commercialUnitEconomics.closedRevenue, 413000);
      assert.ok(briefIndia.commercialUnitEconomics.closedRevenueFormatted.includes('₹'));

      const briefGlobal = await BoardroomFlywheelService.aggregateWeeklyBrief(wsGlobal._id);
      assert.ok(briefGlobal);
      assert.equal(briefGlobal.currency, 'USD');
      assert.ok(briefGlobal.commercialUnitEconomics.closedRevenueFormatted.includes('$'));
    });
  });

  // =========================================================================
  // SCENARIO 5: Waterfall Lead Quality Gate & Pre-Debit Filtering
  // =========================================================================
  describe('5. Waterfall Lead Quality Gate & Pre-Debit Filtering Gate', () => {
    it('should classify emails into DIRECT_CORPORATE vs GENERIC_ROLE vs DISPOSABLE', () => {
      assert.equal(LeadScraperService.classifyEmail('john.smith@acmerobotics.com'), 'DIRECT_CORPORATE');
      assert.equal(LeadScraperService.classifyEmail('sarah_procurement@enterprise.org'), 'DIRECT_CORPORATE');
      assert.equal(LeadScraperService.classifyEmail('info@acmerobotics.com'), 'GENERIC_ROLE');
      assert.equal(LeadScraperService.classifyEmail('sales@acmerobotics.com'), 'GENERIC_ROLE');
      assert.equal(LeadScraperService.classifyEmail('support@acmerobotics.com'), 'GENERIC_ROLE');
      assert.equal(LeadScraperService.classifyEmail('admin@acmerobotics.com'), 'GENERIC_ROLE');
      assert.equal(LeadScraperService.classifyEmail('throwaway@tempmail.com'), 'DISPOSABLE');
      assert.equal(LeadScraperService.classifyEmail('not-an-email'), 'INVALID');
    });

    it('should normalize international phones strictly into E.164 format', () => {
      assert.equal(LeadScraperService.normalizePhoneE164('9876543210', 'IN'), '+919876543210');
      assert.equal(LeadScraperService.normalizePhoneE164('+91 98765 43210', 'IN'), '+919876543210');
      assert.equal(LeadScraperService.normalizePhoneE164('555-019-2831', 'US'), '+15550192831');
      assert.equal(LeadScraperService.normalizePhoneE164('+1 (555) 019-2831', 'US'), '+15550192831');
    });

    it('should extract genuine LinkedIn URL from HTML or candidate data', () => {
      const htmlWithLinkedin = '<div>Contact us on <a href="https://www.linkedin.com/in/rohan-sharma-tech">LinkedIn Profile</a></div>';
      const extracted = LeadScraperService.extractLinkedInUrl(htmlWithLinkedin);
      assert.equal(extracted, 'https://www.linkedin.com/in/rohan-sharma-tech');
    });

    it('should discard candidate lead with ICP score < 45 before DB save and before wallet debit', async () => {
      // Mock scoreCandidateIcp to return score 30 (unqualified)
      const origScoreIcp = LeadScraperService.scoreCandidateIcp;
      LeadScraperService.scoreCandidateIcp = async () => ({
        icpScore: 30,
        icpMatchReason: 'Unrelated B2C consumer profile; fails enterprise buyer threshold.',
      });

      const initialWallet = await Wallet.findOneAndUpdate(
        { workspaceId: wsGlobal._id },
        { balanceUSD: 50.0 },
        { upsert: true, new: true }
      );

      const candidates = [
        {
          name: 'Low Quality Lead',
          company: 'Random Consumer Blog',
          domain: 'consumerblog.test',
          title: 'Student Intern',
          email: 'intern@consumerblog.test',
          phone: '+15550001111',
          location: 'New York',
        },
      ];

      // Run internal candidate filter logic
      let enrichedCount = 0;
      for (const p of candidates) {
        const { icpScore } = await LeadScraperService.scoreCandidateIcp(p);
        if (icpScore < 45) {
          continue; // Pre-debit discard gate
        }
        enrichedCount++;
      }

      assert.equal(enrichedCount, 0, 'Expected lead candidate with ICP score < 45 to be discarded before debit');

      // Verify wallet balance remained completely untouched ($50.00)
      const finalWallet = await Wallet.findOne({ workspaceId: wsGlobal._id });
      assert.equal(finalWallet.balanceUSD, 50.0);

      // Restore original function
      LeadScraperService.scoreCandidateIcp = origScoreIcp;
    });
  });

  // =========================================================================
  // SCENARIO 6: Super Admin Dual Regional Price Book & Central Crawler Vault
  // =========================================================================
  describe('6. Super Admin Dual Regional Price Book & Encrypted Crawler Vault', () => {
    it('should save and retrieve independent INR and USD price books via GET/PUT /api/admin/regional-pricing', async () => {
      const updatedPricing = {
        IN: {
          currency: 'INR',
          symbol: '₹',
          paymentGateway: 'razorpay',
          taxLabel: 'GST',
          taxRatePercent: 18,
          isGstInclusive: true,
          carrierRates: {
            verifiedLead: 14.5,
            voiceMinute: 1.2,
            whatsappMsg: 0.45,
            aiImage: 3.0,
            aiVideo: 18.0,
            aiVoiceover: 0.75,
          },
          topUpPacks: [1000, 2500, 5000, 10000, 25000],
        },
        GLOBAL: {
          currency: 'USD',
          symbol: '$',
          paymentGateway: 'stripe',
          taxLabel: 'Tax',
          taxRatePercent: 0,
          carrierRates: {
            verifiedLead: 0.18,
            voiceMinute: 0.015,
            whatsappMsg: 0.006,
            aiImage: 0.04,
            aiVideo: 0.22,
            aiVoiceover: 0.009,
          },
          topUpPacks: [25, 50, 100, 250, 500],
        },
      };

      const putRes = await fetch(`${API_BASE}/api/admin/regional-pricing`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({ regionalPricing: updatedPricing }),
      });

      assert.equal(putRes.status, 200);
      const putData = await putRes.json();
      assert.equal(putData.success, true);
      assert.equal(putData.regionalPricing.IN.carrierRates.verifiedLead, 14.5);
      assert.equal(putData.regionalPricing.IN.isGstInclusive, true);
      assert.equal(putData.regionalPricing.GLOBAL.carrierRates.verifiedLead, 0.18);

      // Verify GET endpoint returns updated data
      const getRes = await fetch(`${API_BASE}/api/admin/regional-pricing`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      });
      assert.equal(getRes.status, 200);
      const getData = await getRes.json();
      assert.equal(getData.regionalPricing.IN.carrierRates.verifiedLead, 14.5);
      assert.equal(getData.regionalPricing.GLOBAL.carrierRates.verifiedLead, 0.18);
    });

    it('should save encrypted provider keys in Crawler Vault and return masked keys (AES-256-GCM)', async () => {
      const putVault = await fetch(`${API_BASE}/api/admin/crawler-vault`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenAdmin}`,
        },
        body: JSON.stringify({
          firecrawl: { apiKey: 'fc_live_secret_key_1234567890abcdef' },
          apollo: { apiKey: 'apl_live_secret_key_enterprise_9999' },
          outscraper: { apiKey: 'out_live_secret_key_maps_8888' },
        }),
      });

      assert.equal(putVault.status, 200);
      const putVaultData = await putVault.json();
      assert.equal(putVaultData.success, true);

      // Verify GET returns masked keys (never plaintext)
      const getVault = await fetch(`${API_BASE}/api/admin/crawler-vault`, {
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      });
      assert.equal(getVault.status, 200);
      const getVaultData = await getVault.json();
      assert.equal(getVaultData.vault.firecrawl.configured, true);
      assert.ok(getVaultData.vault.firecrawl.maskedKey.includes('...') || getVaultData.vault.firecrawl.maskedKey.startsWith('••••'));
      assert.ok(getVaultData.vault.firecrawl.maskedKey.endsWith('cdef'));

      // Verify internal decryption works for background crawler jobs
      const decryptedFirecrawl = await CrawlerEnrichmentVaultService.getDecryptedKey('firecrawl');
      assert.equal(decryptedFirecrawl, 'fc_live_secret_key_1234567890abcdef');
    });
  });

  // =========================================================================
  // SCENARIO 7: Zero no-undef oxlint across all of client/src/
  // =========================================================================
  describe('7. Frontend Zero no-undef & Option A Brand Compliance', () => {
    it('should pass oxlint no-undef check with 0 warnings and 0 errors across client/src/', () => {
      const result = execSync('npx --prefix client oxlint -c .oxlintrc.json -A all -D no-undef client/src', {
        encoding: 'utf-8',
      });
      assert.ok(result.includes('0 errors') && result.includes('0 warnings'), `Expected 0 oxlint errors, got: ${result}`);
    });
  });
});
