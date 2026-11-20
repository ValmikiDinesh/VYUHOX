/**
 * tests/wp05-jarvis-boss-mode-crm.test.js
 * 
 * WP-05 Jarvis Boss Mode & AI-Native CRM Integration Suite
 * 
 * Verifies:
 * 1. Active Screen Context Awareness (uiContext) & Strict Multi-Tenant Containment:
 *    - Resolves active lead/campaign/thread when belonging to user's workspace
 *    - Cross-tenant containment: Foreign records (belonging to another workspace) return null
 *    - Injected into Sanjaya's Co-Founder prompt context
 * 2. Brand Voice & Proof Library inside BusinessBrain:
 *    - Unauthenticated GET / PUT -> HTTP 401
 *    - Cross-tenant access -> HTTP 403
 *    - Authenticated PUT updates toneStyle, doRules, bannedWords, proofPoints, coreOffersAndPricing, commonObjections
 *    - Authenticated GET returns updated brandVoiceAndProof
 *    - UniversalBusinessContext extracts and formats === BRAND VOICE & PROOF LIBRARY === block
 * 3. One-Brief Multi-Channel Campaign Orchestrator:
 *    - POST /api/sanjaya/one-brief-campaign: Unauthenticated -> HTTP 401, Cross-tenant -> HTTP 403
 *    - Synthesizes 3 SocialPosts, 1 AdCampaign + AdCreative, and WhatsApp+Email sequence
 *    - Real MongoDB DRAFT records saved with isApprovedByClient: false, requiresClientPermission: true
 *    - Honest LLM_UNAVAILABLE (HTTP 503) error handling on LLM outage
 * 4. Live LLM Deal & Objection Coaching:
 *    - POST /api/leads/:id/ai-coach: Unauthenticated -> HTTP 401, Cross-tenant -> HTTP 403
 *    - Evaluates lead, message history, brandVoiceAndProof
 *    - Returns structured dealHealth, winSignals, riskFlags, likelyObjections, recommendedNextStep, tailored drafts
 *    - Honest LLM_UNAVAILABLE (HTTP 503) error handling on LLM outage
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';

import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { Lead } from '../src/models/Lead.js';
import { SocialPost } from '../src/models/SocialPost.js';
import { AdCampaign } from '../src/models/AdCampaign.js';
import { AdCreative } from '../src/models/AdCreative.js';
import { signToken } from '../src/config/jwt.js';

import strategyRoutes from '../src/routes/strategyRoutes.js';
import sanjayaRoutes from '../src/routes/sanjayaRoutes.js';
import leadRoutes from '../src/routes/leadRoutes.js';

import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { UniversalBusinessContext } from '../src/services/ai/UniversalBusinessContext.js';
import { CampaignOrchestratorService } from '../src/services/ai/CampaignOrchestratorService.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
let serverInstance = null;
let API_BASE = null;

describe('WP-05: Jarvis Boss Mode & AI-Native CRM Integration Suite', () => {
  let wsAlpha = null;
  let wsBeta = null;
  let userAlpha = null;
  let userBeta = null;
  let tokenAlpha = null;
  let tokenBeta = null;
  let headersAlpha = null;
  let headersBeta = null;

  let leadAlpha = null;
  let leadBeta = null;

  const cleanup = {
    workspaceIds: [],
    userIds: [],
    leadIds: [],
    brainIds: [],
    postIds: [],
    campaignIds: [],
    creativeIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    // Ephemeral Express App
    const app = express();
    app.use(express.json());
    app.use('/api/strategy', strategyRoutes);
    app.use('/api/sanjaya', sanjayaRoutes);
    app.use('/api/leads', leadRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, '127.0.0.1', () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    // Workspace Alpha
    wsAlpha = await Workspace.create({
      name: 'Alpha Enterprise Corp',
      slug: `alpha-wp05-${Date.now()}`,
      domain: 'alphacorp.io',
      industry: 'Cybersecurity',
      businessCategory: 'B2B Enterprise SaaS',
      plan: 'SCALE',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    // Workspace Beta (for multi-tenant isolation verification)
    wsBeta = await Workspace.create({
      name: 'Beta Isolated Corp',
      slug: `beta-wp05-${Date.now()}`,
      domain: 'betacorp.io',
      industry: 'FinTech',
      businessCategory: 'B2B FinTech',
      plan: 'STARTER',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    // Users
    userAlpha = await User.create({
      name: 'Alpha Founder',
      email: `alpha.founder.${Date.now()}@alphacorp.io`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
    });
    cleanup.userIds.push(userAlpha._id);

    userBeta = await User.create({
      name: 'Beta Founder',
      email: `beta.founder.${Date.now()}@betacorp.io`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsBeta._id,
    });
    cleanup.userIds.push(userBeta._id);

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

    // Create a lead in Workspace Alpha
    leadAlpha = await Lead.create({
      workspaceId: wsAlpha._id,
      name: 'Vikram Malhotra',
      email: 'vikram@cloudshield.tech',
      phone: '+919876543210',
      company: 'CloudShield Tech',
      title: 'VP of Engineering',
      verificationStatus: 'VERIFIED',
      stage: 'Qualified',
      score: 85,
    });
    cleanup.leadIds.push(leadAlpha._id);

    // Create a lead in Workspace Beta
    leadBeta = await Lead.create({
      workspaceId: wsBeta._id,
      name: 'Sneha Rao',
      email: 'sneha@finpulse.in',
      phone: '+919123456789',
      company: 'FinPulse Systems',
      title: 'Chief Compliance Officer',
      verificationStatus: 'VERIFIED',
      stage: 'Prospect',
      score: 72,
    });
    cleanup.leadIds.push(leadBeta._id);
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    // Clean up created records
    if (cleanup.leadIds.length > 0) {
      await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
    }
    if (cleanup.brainIds.length > 0) {
      await BusinessBrain.deleteMany({ _id: { $in: cleanup.brainIds } });
    }
    if (cleanup.postIds.length > 0) {
      await SocialPost.deleteMany({ _id: { $in: cleanup.postIds } });
    }
    if (cleanup.campaignIds.length > 0) {
      await AdCampaign.deleteMany({ _id: { $in: cleanup.campaignIds } });
    }
    if (cleanup.creativeIds.length > 0) {
      await AdCreative.deleteMany({ _id: { $in: cleanup.creativeIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  describe('1. Active Screen Context Awareness & Multi-Tenant Containment', () => {
    it('resolves active lead when belonging to user workspace', async () => {
      const resolved = await SanjayaVoiceCommander.resolveUiContextDetails(wsAlpha._id, {
        activeTab: 'leads',
        selectedLeadId: leadAlpha._id.toString(),
        viewLabel: 'Lead: Vikram Malhotra',
      });

      assert.ok(resolved, 'Should return resolved uiContext');
      assert.equal(resolved.activeTab, 'leads');
      assert.ok(resolved.selectedLead, 'Should resolve selected lead document');
      assert.equal(resolved.selectedLead.name, 'Vikram Malhotra');
      assert.equal(resolved.selectedLead.company, 'CloudShield Tech');
    });

    it('strictly isolates cross-tenant lead lookups (returns null if lead belongs to another workspace)', async () => {
      // Alpha attempts to resolve Beta's lead
      const resolved = await SanjayaVoiceCommander.resolveUiContextDetails(wsAlpha._id, {
        activeTab: 'leads',
        selectedLeadId: leadBeta._id.toString(),
        viewLabel: 'Attempting cross-tenant inspection',
      });

      assert.ok(resolved);
      assert.equal(resolved.selectedLead, null, 'Must NOT resolve lead belonging to another workspace');
    });

    it('injects active screen context into Co-Founder systemInstruction', async () => {
      let capturedSystemInstruction = null;

      // Temporary spy on LlmGatewayService.execute
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async (opts) => {
        capturedSystemInstruction = opts.systemInstruction;
        return {
          text: JSON.stringify({
            title: 'Screen Context Acknowledged',
            spokenResponse: 'I see Vikram Malhotra on your screen.',
            action: null,
            targetTab: null,
            details: null,
            recommendedActions: [],
          }),
          llmTelemetry: { model: 'gemini-test', provider: 'gemini', latencyMs: 50 },
        };
      };

      try {
        await SanjayaVoiceCommander.generateLiveLlmCofounderResponse({
          workspaceId: wsAlpha._id,
          rawText: 'Draft a follow-up WhatsApp for this lead',
          uiContext: {
            activeTab: 'leads',
            selectedLeadId: leadAlpha._id.toString(),
            viewLabel: 'Lead: Vikram Malhotra',
          },
        });

        assert.ok(capturedSystemInstruction, 'System instruction must be passed to LLM');
        assert.ok(
          capturedSystemInstruction.includes('ACTIVE SCREEN CONTEXT'),
          'Prompt must contain ACTIVE SCREEN CONTEXT section'
        );
        assert.ok(
          capturedSystemInstruction.includes('Vikram Malhotra'),
          'Prompt must contain active lead details'
        );
        assert.ok(
          capturedSystemInstruction.includes('CloudShield Tech'),
          'Prompt must contain active company name'
        );
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });
  });

  describe('2. Brand Voice & Proof Library inside BusinessBrain', () => {
    it('returns 401 Unauthorized for unauthenticated GET / PUT brand-voice', async () => {
      const getRes = await fetch(`${API_BASE}/api/strategy/brand-voice/${wsAlpha._id}`);
      assert.equal(getRes.status, 401);

      const putRes = await fetch(`${API_BASE}/api/strategy/brand-voice/${wsAlpha._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toneStyle: 'Direct and sharp' }),
      });
      assert.equal(putRes.status, 401);
    });

    it('returns 403 Forbidden when accessing another workspace brand voice', async () => {
      const res = await fetch(`${API_BASE}/api/strategy/brand-voice/${wsAlpha._id}`, {
        headers: headersBeta, // Beta token accessing Alpha
      });
      assert.equal(res.status, 403);
    });

    it('persists and retrieves complete brandVoiceAndProof structure via authenticated endpoints', async () => {
      const testPayload = {
        toneStyle: 'Authoritative yet empathetic, zero jargon, high-conviction executive tone.',
        doRules: [
          'Lead with quantified business impact before asking for a demo',
          'Keep WhatsApp messages strictly under 60 words',
        ],
        bannedWords: ['game-changer', 'delve', 'revolutionize', 'synergy'],
        proofPoints: [
          {
            metric: '3.8x ROI',
            description: 'Increased outbound sales velocity in 30 days',
            clientOrContext: 'Cybersecurity SaaS Client',
          },
        ],
        coreOffersAndPricing: [
          {
            name: 'Growth Enterprise Pilot',
            price: '₹49,000 / month',
            deliverables: '500 AI-qualified enterprise leads + Maya voice closer',
          },
        ],
        commonObjections: [
          {
            objection: 'We already use HubSpot',
            counterStrategy: 'VYUHOX runs autonomously on top of HubSpot to execute cold plays your SDRs do not have time for.',
          },
        ],
      };

      // PUT
      const putRes = await fetch(`${API_BASE}/api/strategy/brand-voice/${wsAlpha._id}`, {
        method: 'PUT',
        headers: headersAlpha,
        body: JSON.stringify(testPayload),
      });
      assert.equal(putRes.status, 200);
      const putJson = await putRes.json();
      assert.equal(putJson.success, true);
      assert.equal(putJson.brandVoiceAndProof.toneStyle, testPayload.toneStyle);
      assert.equal(putJson.brandVoiceAndProof.bannedWords.length, 4);

      // GET
      const getRes = await fetch(`${API_BASE}/api/strategy/brand-voice/${wsAlpha._id}`, {
        headers: headersAlpha,
      });
      assert.equal(getRes.status, 200);
      const getJson = await getRes.json();
      assert.equal(getJson.success, true);
      assert.equal(getJson.brandVoiceAndProof.toneStyle, testPayload.toneStyle);
      assert.deepEqual(getJson.brandVoiceAndProof.doRules, testPayload.doRules);
      assert.deepEqual(getJson.brandVoiceAndProof.bannedWords, testPayload.bannedWords);
      assert.equal(getJson.brandVoiceAndProof.proofPoints[0].metric, '3.8x ROI');
    });

    it('UniversalBusinessContext injects brandVoiceAndProof into LLM prompts', async () => {
      const intel = await UniversalBusinessContext.getCompleteIntelligence(wsAlpha._id);
      assert.ok(intel.brandVoiceAndProof, 'Intelligence must include brandVoiceAndProof');
      assert.equal(intel.brandVoiceAndProof.toneStyle.includes('Authoritative'), true);

      const formattedPrompt = UniversalBusinessContext.formatIntelligenceForPrompt(intel);
      assert.ok(formattedPrompt.includes('=== BRAND VOICE & PROOF LIBRARY ==='));
      assert.ok(formattedPrompt.includes('game-changer'));
      assert.ok(formattedPrompt.includes('3.8x ROI'));
      assert.ok(formattedPrompt.includes('We already use HubSpot'));
    });
  });

  describe('3. One-Brief Multi-Channel Campaign Orchestrator', () => {
    it('returns 401 for unauthenticated POST /api/sanjaya/one-brief-campaign', async () => {
      const res = await fetch(`${API_BASE}/api/sanjaya/one-brief-campaign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: 'Launch Q1 Enterprise Security campaign' }),
      });
      assert.equal(res.status, 401);
    });

    it('returns 403 when requesting one-brief campaign for unauthorized workspace', async () => {
      const res = await fetch(`${API_BASE}/api/sanjaya/one-brief-campaign`, {
        method: 'POST',
        headers: headersBeta,
        body: JSON.stringify({
          workspaceId: wsAlpha._id.toString(), // Beta trying to create in Alpha
          brief: 'Launch Q1 Enterprise Security campaign',
        }),
      });
      assert.equal(res.status, 403);
    });

    it('orchestrates multi-channel campaign with live LLM synthesis and real DRAFT persistence', async () => {
      // Mock LlmGatewayService to return structured campaign synthesis
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async (opts) => {
        return {
          text: JSON.stringify({
            campaignTheme: {
              title: 'Q1 Enterprise Security Push',
              strategicThesis: 'Proactive credential defense before Q1 compliance audits.',
              primaryAudience: 'CISOs and VPs of Engineering',
            },
            socialPosts: [
              {
                type: 'REEL',
                platform: 'INSTAGRAM',
                title: '3 Security Holes Every CTO Misses',
                scriptHook: 'Are your cloud credentials floating on the dark web?',
                scriptBody: 'Most CISOs learn about breaches through the news. Here is how to prevent that.',
                scriptCta: 'Audit your perimeter with our team today.',
                hashtags: ['#cybersecurity', '#ciso', '#tech'],
              },
              {
                type: 'CAROUSEL',
                platform: 'LINKEDIN',
                title: 'The Modern Security Stack Breakdown',
                scriptHook: 'Is your tech stack resilient to lateral movement?',
                scriptBody: 'Swipe through to audit your perimeter defence step-by-step.',
                scriptCta: 'Comment AUDIT for the complete framework checklist.',
                carouselSlides: [{ slideNumber: 1, headline: 'Slide 1' }, { slideNumber: 2, headline: 'Slide 2' }],
                hashtags: ['#security', '#cloud'],
              },
              {
                type: 'POST',
                platform: 'TWITTER',
                title: 'Zero Trust vs Perimeters',
                scriptHook: 'Zero Trust is not an option anymore.',
                scriptBody: 'Perimeter firewalls are obsolete against stolen sessions.',
                scriptCta: 'Read the whitepaper.',
                hashtags: ['#zerotrust'],
              },
            ],
            paidAds: {
              campaignName: 'Q1 Enterprise Security Acquisition',
              objective: 'LEAD_GENERATION',
              adAngle: 'Stolen credential vulnerability audit',
              headline: 'Audit Your Security Perimeter in 48 Hours',
              primaryText: 'Protect against credential stuffing and privilege escalation with zero downtime.',
              ctaText: 'CONTACT_US',
              audienceTargeting: 'CISOs, IT Security Directors, enterprise tech companies',
              visualPrompt: 'High tech SOC command center with executive glass interfaces',
            },
            crmOutreach: {
              audienceSegment: 'CTOs and IT Directors',
              whatsappMessage: {
                hook: 'Hi {{name}}, noticed your team at {{company}} is expanding engineering.',
                body: 'We helped similar SaaS engineering teams cut risk by 68%.',
                cta: 'Would a 15-min security audit help?',
              },
              emailSequence: [
                {
                  step: 1,
                  dayOffset: 0,
                  subject: 'Quick question regarding {{company}} perimeter defense',
                  body: 'Hi {{name}},\n\nSaw your recent tech stack updates. We helped similar enterprise teams reduce incident risk by 68%.\n\nBest,\nAlpha Team',
                },
              ],
            },
          }),
          llmTelemetry: { model: 'gemini-1.5-flash', provider: 'gemini', latencyMs: 320 },
        };
      };

      try {
        const res = await fetch(`${API_BASE}/api/sanjaya/one-brief-campaign`, {
          method: 'POST',
          headers: headersAlpha,
          body: JSON.stringify({
            workspaceId: wsAlpha._id.toString(),
            brief: 'Launch a targeted Q1 Enterprise Security Campaign for CTOs and CISOs',
            budget: 2500,
          }),
        });

        assert.equal(res.status, 200);
        const data = await res.json();
        assert.equal(data.success, true);
        assert.equal(data.liveLlm, true);
        assert.equal(data.socialPosts.length, 3);
        assert.ok(data.adCampaign);
        assert.ok(data.adCreative);
        assert.ok(data.crmOutreach);

        // Verify records in MongoDB
        const savedPosts = await SocialPost.find({ workspaceId: wsAlpha._id });
        assert.ok(savedPosts.length >= 3);
        savedPosts.forEach((p) => {
          assert.equal(p.status, 'DRAFT', 'All social posts must be created in DRAFT status');
          cleanup.postIds.push(p._id);
        });

        const savedCamp = await AdCampaign.findById(data.adCampaign._id);
        assert.ok(savedCamp);
        assert.equal(savedCamp.status, 'DRAFT', 'AdCampaign must be created in DRAFT status');
        assert.equal(savedCamp.approvalDetails?.requiresClientPermission, true, 'Campaign must require client permission');
        cleanup.campaignIds.push(savedCamp._id);

        const savedCreative = await AdCreative.findOne({ campaignId: savedCamp._id });
        assert.ok(savedCreative);
        assert.equal(savedCreative.status, 'DRAFT');
        assert.equal(savedCreative.approvalDetails?.isApprovedByClient ?? false, false, 'Creative must not be auto-approved');
        cleanup.creativeIds.push(savedCreative._id);
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });

    it('returns honest LLM_UNAVAILABLE HTTP 503 error when LLM gateway fails', async () => {
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async () => {
        throw new Error('Upstream LLM network timeout');
      };

      try {
        const res = await fetch(`${API_BASE}/api/sanjaya/one-brief-campaign`, {
          method: 'POST',
          headers: headersAlpha,
          body: JSON.stringify({
            workspaceId: wsAlpha._id.toString(),
            brief: 'Failing campaign run',
          }),
        });

        assert.equal(res.status, 503);
        const data = await res.json();
        assert.equal(data.success, false);
        assert.equal(data.code, 'LLM_UNAVAILABLE');
        assert.equal(data.liveLlm, false);
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });
  });

  describe('4. Live LLM Deal & Objection Coaching', () => {
    it('returns 401 Unauthorized for unauthenticated POST /api/leads/:id/ai-coach', async () => {
      const res = await fetch(`${API_BASE}/api/leads/${leadAlpha._id}/ai-coach`, {
        method: 'POST',
      });
      assert.equal(res.status, 401);
    });

    it('returns 403 Forbidden when requesting coaching on a lead belonging to another workspace', async () => {
      // User Alpha attempts to coach leadBeta (Workspace Beta)
      const res = await fetch(`${API_BASE}/api/leads/${leadBeta._id}/ai-coach`, {
        method: 'POST',
        headers: headersAlpha,
      });
      assert.equal(res.status, 403);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(['FORBIDDEN_WORKSPACE_ACCESS', 'CROSS_TENANT_ACCESS_DENIED'].includes(data.code));
    });

    it('returns comprehensive live AI Deal Coaching tailored to lead & brand voice', async () => {
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async (opts) => {
        // Assert brand voice is passed into prompt
        assert.ok(
          opts.prompt.includes('BRAND VOICE & PROOF CONTEXT'),
          'Coaching LLM must receive brand voice and proof context'
        );
        return {
          text: JSON.stringify({
            dealHealth: 'HIGH',
            winSignals: [
              'VP of Engineering title indicates decision-making power',
              'Verified business email and active phone line',
            ],
            riskFlags: [
              'No previous conversation history logged in workspace CRM',
            ],
            likelyObjections: [
              {
                objection: 'Budget already allocated for Q4',
                counterStrategy: 'Offer zero-cost pilot with performance guarantee',
              },
            ],
            recommendedNextStep: 'Send low-friction WhatsApp opening with quantified case study',
            tailoredWhatsAppDraft: 'Hi Vikram, saw your engineering expansion at CloudShield. We helped SaaS teams cut security audit cycles by 60%. Worth a 5-min chat this week?',
            tailoredEmailDraft: 'Hi Vikram,\n\nReaching out regarding your cloud perimeter. We recently closed a pilot cutting audit time by 60%.\n\nBest regards,\nAlpha Team',
          }),
          llmTelemetry: { model: 'gemini-1.5-flash', provider: 'gemini', latencyMs: 280 },
        };
      };

      try {
        const res = await fetch(`${API_BASE}/api/leads/${leadAlpha._id}/ai-coach`, {
          method: 'POST',
          headers: headersAlpha,
        });

        assert.equal(res.status, 200);
        const data = await res.json();
        assert.equal(data.success, true);
        assert.equal(data.liveLlm, true);
        assert.ok(data.coaching);
        assert.equal(data.coaching.dealHealth, 'HIGH');
        assert.equal(data.coaching.winSignals.length, 2);
        assert.equal(data.coaching.likelyObjections.length, 1);
        assert.ok(data.coaching.tailoredWhatsAppDraft);
        assert.ok(data.coaching.tailoredEmailDraft);
        assert.ok(data.coaching.llmTelemetry);
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });

    it('returns honest LLM_UNAVAILABLE HTTP 503 error on deal coach LLM failure', async () => {
      const originalExecute = LlmGatewayService.execute;
      LlmGatewayService.execute = async () => {
        throw new Error('LLM service temporarily unavailable');
      };

      try {
        const res = await fetch(`${API_BASE}/api/leads/${leadAlpha._id}/ai-coach`, {
          method: 'POST',
          headers: headersAlpha,
        });

        assert.equal(res.status, 503);
        const data = await res.json();
        assert.equal(data.success, false);
        assert.equal(data.code, 'LLM_UNAVAILABLE');
      } finally {
        LlmGatewayService.execute = originalExecute;
      }
    });
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    if (mongoose.connection.readyState !== 0) {
      try {
        await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
        await User.deleteMany({ _id: { $in: cleanup.userIds } });
        await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
        await BusinessBrain.deleteMany({ _id: { $in: cleanup.brainIds } });
        await SocialPost.deleteMany({ _id: { $in: cleanup.postIds } });
        await AdCampaign.deleteMany({ _id: { $in: cleanup.campaignIds } });
        await AdCreative.deleteMany({ _id: { $in: cleanup.creativeIds } });
      } catch (_) {}
      await mongoose.disconnect();
    }
  });
});
