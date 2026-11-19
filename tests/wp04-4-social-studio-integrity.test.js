/**
 * tests/wp04-4-social-studio-integrity.test.js
 * 
 * Verification Test Suite for Milestone WP-04.4:
 * Marketing & Social Studio Integrity & Verification
 * 
 * Coverage:
 * 1. Boost Post Budget Parameter Precision (dailyBudgetUSD persists accurately to AdCampaign)
 * 2. Boost Post Budget Validation Bounds ($5 to $10,000 USD enforced with HTTP 400)
 * 3. Boost Post Tenancy Enforcement (Cross-tenant boosts rejected with HTTP 403)
 * 4. Elimination of Synthetic Metrics & Dummy URLs on Immediate Publish (AWAITING_OAUTH when no credentials)
 * 5. Honest Publishing State when Platform OAuth is Configured (PUBLISHED with clean 0 metrics)
 * 6. Social Publisher Cron Dispatch Integrity (Pending scheduled post transitions to AWAITING_OAUTH without OAuth)
 * 7. Verified Social Integrations Status API (GET /api/social/integrations/status auth, tenancy & accuracy)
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
import { SocialPost } from '../src/models/SocialPost.js';
import { SocialAccountConfig } from '../src/models/SocialAccountConfig.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { signToken } from '../src/config/jwt.js';
import socialRoutes, { isPlatformOAuthConfigured, normalizePlatformKey } from '../src/routes/socialRoutes.js';
import adsRoutes from '../src/routes/adsRoutes.js';
import { checkAndPublishPendingPosts } from '../src/cron/socialPublisher.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

let API_BASE = null;
let serverInstance = null;
const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

describe('WP-04.4: Marketing & Social Studio Integrity', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let tokenAlpha = null;
  let tokenBeta = null;
  let headersAlpha = null;
  let headersBeta = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    postIds: [],
    campaignIds: [],
    configIds: [],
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
      name: `Studio Alpha ${nonce}`,
      domain: `alpha-${nonce}.com`,
      slug: `alpha-${nonce}`,
      industry: 'Enterprise SaaS',
      businessCategory: 'B2B Software',
      businessUrl: `https://alpha-${nonce}.com`,
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    userAlpha = await User.create({
      name: 'Alpha Founder',
      email: `founder_${nonce}@alpha.com`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
      workspaces: [wsAlpha._id],
    });
    cleanup.userIds.push(userAlpha._id);

    await Wallet.create({
      workspaceId: wsAlpha._id,
      balanceUSD: 500.0,
      lifetimeCreditedUSD: 500.0,
    });

    // 2. Create Workspace Beta
    wsBeta = await Workspace.create({
      name: `Studio Beta ${nonce}`,
      domain: `beta-${nonce}.com`,
      slug: `beta-${nonce}`,
      industry: 'FinTech',
      businessCategory: 'Financial Services',
      businessUrl: `https://beta-${nonce}.com`,
      onboardingCompleted: true,
      operatingMode: 'AI_COMPANY',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    userBeta = await User.create({
      name: 'Beta Founder',
      email: `founder_${nonce}@beta.com`,
      passwordHash: pwdHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
      workspaces: [wsBeta._id],
    });
    cleanup.userIds.push(userBeta._id);

    await Wallet.create({
      workspaceId: wsBeta._id,
      balanceUSD: 500.0,
      lifetimeCreditedUSD: 500.0,
    });

    // Sign Tokens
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

    // Mount ephemeral in-process Express server
    const app = express();
    app.use(express.json());
    app.use('/api/social', socialRoutes);
    app.use('/api/ads', adsRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    // Clean up test records
    await SocialPost.deleteMany({ _id: { $in: cleanup.postIds } });
    await AdCampaign.deleteMany({ _id: { $in: cleanup.campaignIds } });
    await SocialAccountConfig.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    await User.deleteMany({ _id: { $in: cleanup.userIds } });
    await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    await mongoose.disconnect();
  });

  describe('1. Boost Post Budget Parameter Precision & Linking', () => {
    it('accurately persists user-specified dailyBudgetUSD to AdCampaign.dailyBudget', async () => {
      // Create a test social post in Workspace Alpha
      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'INSTAGRAM',
        type: 'REEL',
        title: 'Alpha High-Growth Reel',
        caption: 'Scale your SaaS faster than ever.',
        status: 'DRAFT',
      });
      cleanup.postIds.push(post._id);

      const requestedBudget = 42;
      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          postId: post._id.toString(),
          dailyBudgetUSD: requestedBudget,
          workspaceId: wsAlpha._id.toString(),
        }),
      });

      assert.equal(res.status, 201, `Expected HTTP 201, got ${res.status}`);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.campaign, 'Expected created campaign in response');
      assert.equal(data.campaign.dailyBudget, 42, 'dailyBudget should match requested $42/day');
      cleanup.campaignIds.push(data.campaign._id);

      // Verify campaign in database
      const campaignDoc = await AdCampaign.findById(data.campaign._id);
      assert.ok(campaignDoc);
      assert.equal(campaignDoc.dailyBudget, 42);
      assert.equal(campaignDoc.totalSpend, 0, 'Initial totalSpend must be 0');
      assert.equal(campaignDoc.metrics?.spend, 0, 'Initial metrics.spend must be 0');
      assert.equal(campaignDoc.metrics?.impressions, 0, 'Initial impressions must be 0');
      assert.equal(campaignDoc.metrics?.clicks, 0, 'Initial clicks must be 0');
      assert.equal(campaignDoc.metrics?.conversions, 0, 'Initial conversions must be 0');
      assert.equal(campaignDoc.metrics?.roas, 0);

      // Verify post metadata updated
      const updatedPost = await SocialPost.findById(post._id);
      assert.equal(updatedPost.metadata?.isBoosted, true);
      assert.equal(updatedPost.metadata?.boostDailyBudgetUSD, 42);
      assert.equal(updatedPost.metadata?.boostCampaignId?.toString(), data.campaign._id.toString());
    });

    it('falls back cleanly to dailyBudget parameter if dailyBudgetUSD is omitted', async () => {
      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'FACEBOOK',
        type: 'STATIC_GRAPHIC',
        title: 'Alpha Static Graphic Boost',
        caption: 'Enterprise security first.',
        status: 'SCHEDULED',
      });
      cleanup.postIds.push(post._id);

      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          postId: post._id.toString(),
          dailyBudget: 75,
          workspaceId: wsAlpha._id.toString(),
        }),
      });

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.campaign.dailyBudget, 75);
      cleanup.campaignIds.push(data.campaign._id);
    });
  });

  describe('2. Boost Post Budget Bounds & Input Validation', () => {
    it('rejects daily budget below $5 USD with HTTP 400', async () => {
      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'INSTAGRAM',
        type: 'REEL',
        title: 'Low Budget Test',
        status: 'DRAFT',
      });
      cleanup.postIds.push(post._id);

      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          postId: post._id.toString(),
          dailyBudgetUSD: 2,
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(data.message.includes('$5'));
    });

    it('rejects daily budget exceeding $10,000 USD with HTTP 400', async () => {
      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'INSTAGRAM',
        type: 'REEL',
        title: 'High Budget Test',
        status: 'DRAFT',
      });
      cleanup.postIds.push(post._id);

      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          postId: post._id.toString(),
          dailyBudgetUSD: 15000,
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(data.message.includes('$10,000'));
    });

    it('rejects non-numeric budget with HTTP 400', async () => {
      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'INSTAGRAM',
        type: 'REEL',
        title: 'NaN Budget Test',
        status: 'DRAFT',
      });
      cleanup.postIds.push(post._id);

      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          postId: post._id.toString(),
          dailyBudgetUSD: 'invalid_budget',
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.success, false);
    });

    it('rejects missing postId with HTTP 400', async () => {
      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          dailyBudgetUSD: 50,
        }),
      });

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(data.message.includes('postId'));
    });
  });

  describe('3. Boost Post Tenancy Enforcement', () => {
    it('blocks Workspace Beta from boosting Workspace Alpha post with HTTP 403', async () => {
      const postAlpha = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'INSTAGRAM',
        type: 'REEL',
        title: 'Alpha Private Post',
        status: 'DRAFT',
      });
      cleanup.postIds.push(postAlpha._id);

      // Attempt boost with Workspace Beta credentials
      const res = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersBeta,
        body: JSON.stringify({
          postId: postAlpha._id.toString(),
          dailyBudgetUSD: 100,
          workspaceId: wsBeta._id.toString(),
        }),
      });

      assert.equal(res.status, 403, `Expected HTTP 403 Forbidden, got ${res.status}`);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.equal(data.code, 'FORBIDDEN_WORKSPACE_ACCESS');
    });
  });

  describe('4. Social Publish-Now State & Metrics Integrity', () => {
    it('transitions to AWAITING_OAUTH with null publishedUrl and zero metrics when platform OAuth is not configured', async () => {
      // Ensure no OAuth configured for Workspace Alpha
      await SocialAccountConfig.findOneAndUpdate(
        { workspaceId: wsAlpha._id },
        {
          $set: {
            'connectedAccounts.instagram.oauthConnected': false,
            'connectedAccounts.instagram.accessToken': '',
            'connectedAccounts.instagram.connected': false,
          },
        },
        { upsert: true }
      );

      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'INSTAGRAM',
        type: 'REEL',
        title: 'Unconnected Channel Reel',
        caption: 'Testing OAuth barrier.',
        status: 'DRAFT',
      });
      cleanup.postIds.push(post._id);

      const res = await fetch(`${API_BASE}/api/social/posts/${post._id}/publish-now`, {
        method: 'POST',
        headers: headersAlpha,
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.post);

      const updated = await SocialPost.findById(post._id);
      assert.equal(updated.status, 'AWAITING_OAUTH', 'Status must honestly be AWAITING_OAUTH');
      assert.equal(updated.deliveryStatus, 'AWAITING_PLATFORM_CONNECTION');
      assert.equal(updated.publishedUrl, null, 'publishedUrl must be null');
      assert.equal(updated.publishedAt, null, 'publishedAt must not be set');

      // Verify ZERO synthetic metrics
      assert.equal(updated.metrics.views, 0);
      assert.equal(updated.metrics.likes, 0);
      assert.equal(updated.metrics.shares, 0);
      assert.equal(updated.metrics.comments, 0);
      assert.equal(updated.metrics.reach, 0);
      assert.equal(updated.metrics.impressions, 0);
      assert.equal(updated.metrics.clicks, 0);
      assert.equal(updated.metrics.conversions, 0);

      // Verify metadata indicates pending OAuth
      assert.equal(updated.metadata?.publishMode, 'PENDING_OAUTH');
      assert.equal(updated.metadata?.oauthRequired, true);
      assert.ok(!updated.metadata?.publishedUrl, 'No fake URL in metadata');
    });

    it('publishes with PUBLISHED and DELIVERED when platform OAuth is configured', async () => {
      // Configure OAuth for LinkedIn on Workspace Alpha
      await SocialAccountConfig.findOneAndUpdate(
        { workspaceId: wsAlpha._id },
        {
          $set: {
            'connectedAccounts.linkedin.oauthConnected': true,
            'connectedAccounts.linkedin.accessToken': 'li_oauth_valid_test_token_999',
            'connectedAccounts.linkedin.connected': true,
            'connectedAccounts.linkedin.companyName': 'Alpha Technologies',
          },
        },
        { upsert: true }
      );

      const post = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'LINKEDIN',
        type: 'CAROUSEL',
        title: 'Connected LinkedIn Carousel',
        caption: 'Live business announcement.',
        status: 'DRAFT',
      });
      cleanup.postIds.push(post._id);

      const res = await fetch(`${API_BASE}/api/social/posts/${post._id}/publish-now`, {
        method: 'POST',
        headers: headersAlpha,
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);

      const updated = await SocialPost.findById(post._id);
      assert.equal(updated.status, 'PUBLISHED');
      assert.equal(updated.deliveryStatus, 'DELIVERED');
      assert.ok(updated.publishedAt);
      assert.equal(updated.metrics.views, 0, 'Clean zero initial views');
      assert.equal(updated.metadata?.publishMode, 'OAUTH_DISPATCHED');
    });
  });

  describe('5. Social Publisher Cron Dispatch Integrity', () => {
    it('sets due scheduled posts without OAuth to AWAITING_OAUTH with verified zero metrics', async () => {
      // Create a due scheduled post for TikTok (which has no OAuth configured)
      const duePost = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'TIKTOK',
        type: 'REEL',
        title: 'Scheduled TikTok Reel Due Now',
        status: 'SCHEDULED',
        scheduledAt: new Date(Date.now() - 60000), // 1 minute in the past
      });
      cleanup.postIds.push(duePost._id);

      const result = await checkAndPublishPendingPosts();
      assert.ok(result.awaitingOauthCount >= 1, 'Expected at least 1 post awaiting OAuth');

      const reloaded = await SocialPost.findById(duePost._id);
      assert.equal(reloaded.status, 'AWAITING_OAUTH');
      assert.equal(reloaded.deliveryStatus, 'AWAITING_PLATFORM_CONNECTION');
      assert.equal(reloaded.publishedUrl, null);
      assert.equal(reloaded.metrics.views, 0);
      assert.equal(reloaded.metrics.likes, 0);
      assert.equal(reloaded.metadata?.publishMode, 'PENDING_OAUTH');
      assert.equal(reloaded.metadata?.dispatcher, 'VYUHOX_AUTOPILOT_CRON');
    });
  });

  describe('6. Verified Social Integrations Status API', () => {
    it('rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/social/integrations/status?workspaceId=${wsAlpha._id}`);
      assert.equal(res.status, 401);
    });

    it('rejects cross-tenant access with HTTP 403', async () => {
      // User Beta attempts to read Workspace Alpha integrations
      const res = await fetch(`${API_BASE}/api/social/integrations/status?workspaceId=${wsAlpha._id}`, {
        headers: headersBeta,
      });
      assert.equal(res.status, 403);
    });

    it('returns accurate integration map with true/false connection states', async () => {
      // LinkedIn was configured earlier; Instagram was not
      const res = await fetch(`${API_BASE}/api/social/integrations/status?workspaceId=${wsAlpha._id}`, {
        headers: headersAlpha,
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.integrations);

      const { linkedin, instagram, tiktok, youtube, meta, x } = data.integrations;
      assert.equal(linkedin.connected, true, 'LinkedIn should be marked connected');
      assert.equal(linkedin.oauthConnected, true);
      assert.equal(linkedin.username, 'Alpha Technologies');

      assert.equal(instagram.connected, false, 'Instagram should be marked disconnected');
      assert.equal(tiktok.connected, false);
      assert.equal(youtube.connected, false);
      assert.equal(meta.connected, false);
      assert.equal(x.connected, false);
    });
  });

  describe('7. Utility Functions: normalizePlatformKey & isPlatformOAuthConfigured', () => {
    it('normalizes platform identifiers correctly', () => {
      assert.equal(normalizePlatformKey('x'), 'twitter');
      assert.equal(normalizePlatformKey('X'), 'twitter');
      assert.equal(normalizePlatformKey('Twitter'), 'twitter');
      assert.equal(normalizePlatformKey('Meta'), 'facebook');
      assert.equal(normalizePlatformKey('Facebook'), 'facebook');
      assert.equal(normalizePlatformKey('Instagram'), 'instagram');
      assert.equal(normalizePlatformKey('IG'), 'instagram');
      assert.equal(normalizePlatformKey('YouTube'), 'youtube');
      assert.equal(normalizePlatformKey('YT'), 'youtube');
      assert.equal(normalizePlatformKey('TikTok'), 'tiktok');
      assert.equal(normalizePlatformKey('LinkedIn'), 'linkedin');
    });

    it('correctly evaluates OAuth configuration status', () => {
      const mockConfig = {
        connectedAccounts: {
          linkedin: { oauthConnected: true, accessToken: 'token_123' },
          instagram: { oauthConnected: false, accessToken: '' },
        },
      };

      assert.equal(isPlatformOAuthConfigured(mockConfig, 'linkedin'), true);
      assert.equal(isPlatformOAuthConfigured(mockConfig, 'LINKEDIN'), true);
      assert.equal(isPlatformOAuthConfigured(mockConfig, 'instagram'), false);
      assert.equal(isPlatformOAuthConfigured(mockConfig, 'tiktok'), false);
      assert.equal(isPlatformOAuthConfigured(null, 'linkedin'), false);
    });
  });

  describe('8. Sanjaya CREATE_SOCIAL_POST Lifecycle: Load, Schedule, and Boost Synchronization', () => {
    it('seamlessly loads Sanjaya-created drafts, approves to SCHEDULED, and boosts with exact custom daily budget', async () => {
      // 1. Simulate Ethan / Sanjaya CREATE_SOCIAL_POST physical document insertion
      const sanjayaDraft = await SocialPost.create({
        workspaceId: wsAlpha._id,
        platform: 'LINKEDIN',
        type: 'TEXT_THREAD',
        title: 'Strategic Directive: Enterprise AI Scaling',
        caption: '🚀 Accelerating business growth with autonomous intelligence at Alpha Tech.\n\n#Growth #Automation #AI',
        hashtags: ['#Growth', '#Automation', '#AI'],
        status: 'DRAFT',
      });
      cleanup.postIds.push(sanjayaDraft._id);

      // 2. Fetch posts via SocialStudio API
      const listRes = await fetch(`${API_BASE}/api/social/posts/${wsAlpha._id}`, {
        headers: headersAlpha,
      });
      assert.equal(listRes.status, 200);
      const listData = await listRes.json();
      assert.equal(listData.success, true);
      const fetched = listData.posts.find((p) => p._id.toString() === sanjayaDraft._id.toString());
      assert.ok(fetched, 'Sanjaya draft must appear in Social Studio post feed');
      assert.equal(fetched.status, 'DRAFT');
      assert.equal(fetched.metrics?.views, 0);

      // 3. Approve draft to schedule
      const approveRes = await fetch(`${API_BASE}/api/social/posts/${sanjayaDraft._id}/approve`, {
        method: 'POST',
        headers: headersAlpha,
      });
      assert.equal(approveRes.status, 200);
      const approveData = await approveRes.json();
      assert.equal(approveData.success, true);
      assert.equal(approveData.post.status, 'SCHEDULED');
      assert.ok(approveData.post.scheduledAt);

      // 4. Boost approved post with custom daily budget $175
      const boostRes = await fetch(`${API_BASE}/api/ads/boost-post`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          postId: sanjayaDraft._id.toString(),
          dailyBudgetUSD: 175,
          workspaceId: wsAlpha._id.toString(),
        }),
      });
      assert.equal(boostRes.status, 201);
      const boostData = await boostRes.json();
      assert.equal(boostData.success, true);
      assert.equal(boostData.campaign.dailyBudget, 175);
      cleanup.campaignIds.push(boostData.campaign._id);

      // Verify AdCampaign
      const campaignDoc = await AdCampaign.findById(boostData.campaign._id);
      assert.ok(campaignDoc);
      assert.equal(campaignDoc.dailyBudget, 175);
      assert.equal(campaignDoc.platform, 'META');
      assert.equal(campaignDoc.workspaceId.toString(), wsAlpha._id.toString());

      // Verify post metadata
      const reloadedPost = await SocialPost.findById(sanjayaDraft._id);
      assert.equal(reloadedPost.metadata?.isBoosted, true);
      assert.equal(reloadedPost.metadata?.boostDailyBudgetUSD, 175);
      assert.equal(reloadedPost.metadata?.boostCampaignId?.toString(), boostData.campaign._id.toString());
    });
  });
});
