/**
 * tests/wp04-3-crm-scraper-reliability.test.js
 * 
 * Verification Test Suite for Milestone WP-04.3:
 * CRM & Scraper Production Reliability & Security Hardening
 * 
 * Coverage:
 * 1. Unauthenticated CSV Export Rejection (HTTP 401)
 * 2. Cross-Tenant CSV Export Rejection (HTTP 403)
 * 3. Legitimate Authenticated Workspace CSV Export & Content Verification (HTTP 200, RFC 4180)
 * 4. OWASP CSV Formula Injection Mitigation (Neutralizes =, +, -, @, \t, \r)
 * 5. Export Query Filtering (stage, source, search, verificationStatus)
 * 6. Workspace-Scoped Lead Deduplication (Single Creation & Bulk Import)
 * 7. Cross-Tenant Lead Isolation (Same Email in Separate Workspaces)
 * 8. Scraper Job Status Security & Reliability (404 unknown, 403 foreign tenant, 200 owner)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { Lead } from '../src/models/Lead.js';
import { scraperJobs } from '../src/services/LeadScraperService.js';
import { signToken } from '../src/config/jwt.js';
import leadRoutes, { sanitizeCsvCell } from '../src/routes/leadRoutes.js';
import scraperRoutes from '../src/routes/scraperRoutes.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = null;
let serverInstance = null;
const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('WP-04.3: CRM & Scraper Production Reliability', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let userSuperAdmin = null;

  let tokenAlpha = null;
  let tokenBeta = null;
  let tokenSuperAdmin = null;

  let headersAlpha = null;
  let headersBeta = null;
  let headersSuperAdmin = null;

  let alphaJobId = null;
  let betaJobId = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    leadIds: [],
    jobIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    const nonce = Date.now();
    const salt = await bcrypt.genSalt(10);
    const pwdHash = await bcrypt.hash('SecurePassword123!', salt);

    // 1. Create Workspace Alpha
    wsAlpha = await Workspace.create({
      name: `Workspace Alpha ${nonce}`,
      domain: `alpha-${nonce}.io`,
      slug: `alpha-${nonce}`,
      industry: 'Enterprise SaaS',
      businessCategory: 'Enterprise SaaS',
      businessUrl: 'https://alpha.io',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    userAlpha = await User.create({
      name: 'Owner Alpha',
      email: `alpha_${nonce}@crm.test`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
      workspaces: [wsAlpha._id],
    });
    cleanup.userIds.push(userAlpha._id);
    wsAlpha.ownerId = userAlpha._id;
    await wsAlpha.save();

    await Wallet.create({
      workspaceId: wsAlpha._id,
      balanceUSD: 100.0,
      lifetimeCreditedUSD: 100.0,
    });

    // 2. Create Workspace Beta
    wsBeta = await Workspace.create({
      name: `Workspace Beta ${nonce}`,
      domain: `beta-${nonce}.io`,
      slug: `beta-${nonce}`,
      industry: 'FinTech',
      businessCategory: 'FinTech',
      businessUrl: 'https://beta.io',
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    userBeta = await User.create({
      name: 'Owner Beta',
      email: `beta_${nonce}@crm.test`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
      workspaces: [wsBeta._id],
    });
    cleanup.userIds.push(userBeta._id);
    wsBeta.ownerId = userBeta._id;
    await wsBeta.save();

    await Wallet.create({
      workspaceId: wsBeta._id,
      balanceUSD: 100.0,
      lifetimeCreditedUSD: 100.0,
    });

    // 3. Create Super Admin User
    userSuperAdmin = await User.create({
      name: 'Super Admin',
      email: `superadmin_${nonce}@vyuhox.admin`,
      passwordHash: pwdHash,
      role: 'superadmin',
      workspaceId: wsAlpha._id,
      workspaces: [wsAlpha._id, wsBeta._id],
    });
    cleanup.userIds.push(userSuperAdmin._id);

    // Sign JWT Tokens
    tokenAlpha = signToken({
      userId: userAlpha._id,
      role: userAlpha.role,
      workspaceId: wsAlpha._id,
    });

    tokenBeta = signToken({
      userId: userBeta._id,
      role: userBeta.role,
      workspaceId: wsBeta._id,
    });

    tokenSuperAdmin = signToken({
      userId: userSuperAdmin._id,
      role: userSuperAdmin.role,
      workspaceId: wsAlpha._id,
    });

    headersAlpha = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenAlpha}`,
      'x-workspace-id': wsAlpha._id.toString(),
    };

    headersBeta = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenBeta}`,
      'x-workspace-id': wsBeta._id.toString(),
    };

    headersSuperAdmin = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenSuperAdmin}`,
      'x-workspace-id': wsAlpha._id.toString(),
    };

    // Seed test leads for Workspace Alpha (including CSV injection payload)
    const leadAlpha1 = await Lead.create({
      workspaceId: wsAlpha._id,
      name: 'Alice Johnson',
      company: 'Alpha Corp, LLC',
      title: 'VP of Procurement',
      email: 'alice@alpha.io',
      phone: '+1-555-0101',
      stage: 'Prospect',
      score: 85,
      source: 'Scraper',
      verificationStatus: 'VERIFIED',
      location: 'New York, NY',
    });
    cleanup.leadIds.push(leadAlpha1._id);

    // Malicious lead with CSV formula injection payloads in various fields
    const leadAlphaEvil = await Lead.create({
      workspaceId: wsAlpha._id,
      name: '=CMD|\' /C calc\'!A0',
      company: '+1234567890',
      title: '-50% Discount Specialist',
      email: '@SUM(A1:A10)@alpha.io',
      phone: '\t123456',
      stage: 'Qualified',
      score: 95,
      source: 'Inbound',
      verificationStatus: 'VERIFIED',
      location: '\rMalicious City',
    });
    cleanup.leadIds.push(leadAlphaEvil._id);

    // Seed test lead for Workspace Beta
    const leadBeta1 = await Lead.create({
      workspaceId: wsBeta._id,
      name: 'Bob Smith',
      company: 'Beta Financial Group',
      title: 'Managing Director',
      email: 'bob@beta.io',
      phone: '+1-555-0202',
      stage: 'Demo_Booked',
      score: 90,
      source: 'Ad',
      verificationStatus: 'VERIFIED',
      location: 'Chicago, IL',
    });
    cleanup.leadIds.push(leadBeta1._id);

    // Seed scraper jobs
    alphaJobId = `job_test_alpha_${nonce}`;
    scraperJobs.set(alphaJobId, {
      id: alphaJobId,
      workspaceId: wsAlpha._id.toString(),
      status: 'completed',
      step: 'Done',
      progress: 100,
      leads: [{ company: 'Alpha Scraped Co', email: 'scraped@alpha.io' }],
    });
    cleanup.jobIds.push(alphaJobId);

    betaJobId = `job_test_beta_${nonce}`;
    scraperJobs.set(betaJobId, {
      id: betaJobId,
      workspaceId: wsBeta._id.toString(),
      status: 'completed',
      step: 'Done',
      progress: 100,
      leads: [{ company: 'Beta Scraped Co', email: 'scraped@beta.io' }],
    });
    cleanup.jobIds.push(betaJobId);

    // Mount ephemeral in-process Express server
    const app = express();
    app.use(express.json());
    app.use('/api/leads', leadRoutes);
    app.use('/api/scraper', scraperRoutes);

    serverInstance = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    API_BASE = `http://127.0.0.1:${serverInstance.address().port}`;
  });

  after(async () => {
    if (serverInstance) {
      serverInstance.close();
    }

    for (const jId of cleanup.jobIds) {
      scraperJobs.delete(jId);
    }

    if (cleanup.leadIds.length > 0) {
      await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await Lead.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  describe('1. Unauthenticated & Cross-Tenant CSV Export Rejection', () => {
    it('rejects unauthenticated GET /api/leads/export with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export`);
      assert.strictEqual(res.status, 401);
    });

    it('rejects unauthenticated GET /api/leads/export/csv with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export/csv`);
      assert.strictEqual(res.status, 401);
    });

    it('blocks User Alpha from exporting Workspace Beta leads via injected header (HTTP 403)', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export`, {
        headers: {
          Authorization: `Bearer ${tokenAlpha}`,
          'x-workspace-id': wsBeta._id.toString(),
        },
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('blocks User Alpha from exporting Workspace Beta leads via injected query param (HTTP 403)', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export?workspaceId=${wsBeta._id}`, {
        headers: {
          Authorization: `Bearer ${tokenAlpha}`,
          'x-workspace-id': wsAlpha._id.toString(),
        },
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });
  });

  describe('2. Authenticated CSV Export & Formula Injection Sanitization', () => {
    it('exports Workspace Alpha leads with proper headers and zero cross-tenant leakage', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export`, {
        headers: headersAlpha,
      });

      assert.strictEqual(res.status, 200);
      assert.match(res.headers.get('content-type'), /text\/csv/);
      assert.match(
        res.headers.get('content-disposition'),
        new RegExp(`vyuhox-leads-${wsAlpha._id}\\.csv`)
      );

      const csvText = await res.text();
      assert.ok(csvText.includes('Alice Johnson'));
      assert.ok(csvText.includes('alice@alpha.io'));

      // Crucial: Must NEVER contain Workspace Beta's leads
      assert.ok(!csvText.includes('Bob Smith'));
      assert.ok(!csvText.includes('bob@beta.io'));
    });

    it('supports GET /api/leads/export/csv alias identically', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export/csv`, {
        headers: headersAlpha,
      });

      assert.strictEqual(res.status, 200);
      assert.match(res.headers.get('content-type'), /text\/csv/);
      const csvText = await res.text();
      assert.ok(csvText.includes('Alice Johnson'));
      assert.ok(!csvText.includes('Bob Smith'));
    });

    it('neutralizes CSV formula injection attacks by single-quote prefixing dangerous characters', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export`, {
        headers: headersAlpha,
      });

      assert.strictEqual(res.status, 200);
      const csvText = await res.text();

      // =CMD|' /C calc'!A0 must be escaped as "'=CMD|' /C calc'!A0"
      assert.ok(csvText.includes(`"'=CMD|' /C calc'!A0"`));

      // +1234567890 must be escaped as "'+1234567890"
      assert.ok(csvText.includes(`"'+1234567890"`));

      // -50% Discount must be escaped as "'-50% Discount Specialist"
      assert.ok(csvText.includes(`"'-50% Discount Specialist"`));

      // @SUM must be escaped as "'@sum(a1:a10)@alpha.io" (lowercase in Lead model)
      assert.ok(csvText.includes(`"'@sum(a1:a10)@alpha.io"`));
    });

    it('sanitizeCsvCell helper handles null, undefined, quotes, commas, tabs, and formula triggers per RFC 4180', () => {
      assert.strictEqual(sanitizeCsvCell(null), '""');
      assert.strictEqual(sanitizeCsvCell(undefined), '""');
      assert.strictEqual(sanitizeCsvCell(''), '""');
      assert.strictEqual(sanitizeCsvCell('Simple'), '"Simple"');
      assert.strictEqual(sanitizeCsvCell('With, Comma'), '"With, Comma"');
      assert.strictEqual(sanitizeCsvCell('With "Quotes"'), '"With ""Quotes"""');
      assert.strictEqual(sanitizeCsvCell('=SUM(A1)'), `"'=SUM(A1)"`);
      assert.strictEqual(sanitizeCsvCell('+123'), `"'+123"`);
      assert.strictEqual(sanitizeCsvCell('-50'), `"'-50"`);
      assert.strictEqual(sanitizeCsvCell('@test'), `"'@test"`);
      assert.strictEqual(sanitizeCsvCell('\tTabLeading'), `"'\tTabLeading"`);
      assert.strictEqual(sanitizeCsvCell('\rCRLeading'), `"'\rCRLeading"`);
    });

    it('supports query filtering (stage=Qualified) in CSV export', async () => {
      const res = await fetch(`${API_BASE}/api/leads/export?stage=Qualified`, {
        headers: headersAlpha,
      });

      assert.strictEqual(res.status, 200);
      const csvText = await res.text();

      // The evil lead is stage 'Qualified'
      assert.ok(csvText.includes(`"'=CMD|' /C calc'!A0"`));
      // Alice is stage 'Prospect', so she should NOT be present
      assert.ok(!csvText.includes('Alice Johnson'));
    });
  });

  describe('3. Workspace-Scoped Lead Deduplication & Cross-Tenant Multi-Tenancy', () => {
    it('deduplicates single lead creation by email in the same workspace', async () => {
      const res1 = await fetch(`${API_BASE}/api/leads`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          name: 'Charlie Brown',
          email: 'charlie@alpha.io',
          phone: '+1-555-0301',
          company: 'Brown Media',
          stage: 'Prospect',
        }),
      });
      assert.strictEqual(res1.status, 201);
      const json1 = await res1.json();
      assert.strictEqual(json1.success, true);
      assert.strictEqual(json1.deduplicated, false);
      cleanup.leadIds.push(json1.lead._id);

      // Create with same email in Alpha: should update and deduplicate
      const res2 = await fetch(`${API_BASE}/api/leads`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          name: 'Charlie Brown Updated',
          email: 'CHARLIE@ALPHA.IO', // case-insensitive check
          phone: '+1-555-0301',
          company: 'Brown Media Global',
          stage: 'Contacted',
        }),
      });
      assert.strictEqual(res2.status, 200);
      const json2 = await res2.json();
      assert.strictEqual(json2.success, true);
      assert.strictEqual(json2.deduplicated, true);
      assert.strictEqual(json2.lead._id, json1.lead._id);
      assert.strictEqual(json2.lead.name, 'Charlie Brown Updated');
      assert.strictEqual(json2.lead.stage, 'Contacted');

      // Verify count in database
      const count = await Lead.countDocuments({ workspaceId: wsAlpha._id, email: 'charlie@alpha.io' });
      assert.strictEqual(count, 1);
    });

    it('deduplicates bulk imported leads within the same workspace', async () => {
      const bulkRes = await fetch(`${API_BASE}/api/leads/bulk-import`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          leads: [
            { name: 'Diana Prince', email: 'diana@themyscira.com', phone: '+1-555-0401', company: 'Amazonia' },
            { name: 'Diana Prince Dupe', email: 'DIANA@THEMYSCIRA.COM', phone: '+1-555-0401', company: 'Amazonia Worldwide' },
          ],
        }),
      });
      assert.strictEqual(bulkRes.status, 201);
      const json = await bulkRes.json();
      assert.strictEqual(json.success, true);

      // Should only result in 1 lead record in MongoDB
      const dianaLeads = await Lead.find({ workspaceId: wsAlpha._id, email: 'diana@themyscira.com' });
      assert.strictEqual(dianaLeads.length, 1);
      assert.strictEqual(dianaLeads[0].company, 'Amazonia Worldwide');
      cleanup.leadIds.push(dianaLeads[0]._id);
    });

    it('allows identical email in a separate workspace without collision or leak', async () => {
      // Create lead with 'alice@alpha.io' in Workspace Beta
      const res = await fetch(`${API_BASE}/api/leads`, {
        method: 'POST',
        headers: headersBeta,
        body: JSON.stringify({
          name: 'Alice in Beta',
          email: 'alice@alpha.io',
          phone: '+1-555-0999',
          company: 'Beta Branch',
        }),
      });

      assert.strictEqual(res.status, 201);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.deduplicated, false);
      cleanup.leadIds.push(json.lead._id);

      // Verify that Workspace Alpha still has its own Alice
      const alphaAlice = await Lead.findOne({ workspaceId: wsAlpha._id, email: 'alice@alpha.io' });
      assert.strictEqual(alphaAlice.name, 'Alice Johnson');

      // Verify Workspace Beta has its Alice
      const betaAlice = await Lead.findOne({ workspaceId: wsBeta._id, email: 'alice@alpha.io' });
      assert.strictEqual(betaAlice.name, 'Alice in Beta');
      assert.notStrictEqual(alphaAlice._id.toString(), betaAlice._id.toString());
    });
  });

  describe('4. Scraper Job Status Security & Reliability', () => {
    it('returns HTTP 404 for non-existent scraper jobId', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/status/job_nonexistent_999999`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 404);
      const json = await res.json();
      assert.strictEqual(json.success, false);
    });

    it('returns HTTP 403 when User Alpha attempts to query Workspace Beta scraper job', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/status/${betaJobId}`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 403);
      const json = await res.json();
      assert.strictEqual(json.error, 'FORBIDDEN_WORKSPACE_ACCESS');
    });

    it('returns HTTP 200 when User Alpha queries their own scraper job', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/status/${alphaJobId}`, {
        headers: headersAlpha,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.job.id, alphaJobId);
      assert.strictEqual(json.job.status, 'completed');
      assert.strictEqual(json.job.count, 1);
    });

    it('allows Super Admin to inspect any tenant scraper job (HTTP 200)', async () => {
      const res = await fetch(`${API_BASE}/api/scraper/status/${betaJobId}`, {
        headers: headersSuperAdmin,
      });
      assert.strictEqual(res.status, 200);
      const json = await res.json();
      assert.strictEqual(json.success, true);
      assert.strictEqual(json.job.id, betaJobId);
    });
  });
});
