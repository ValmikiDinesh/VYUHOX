/**
 * tests/wp04-5d-zero-hardcode-guardrail.test.js
 * 
 * Permanent Automated Zero-Hardcode CI Guardrail & WP-04.6 Evolution Multi-Tenancy Test Suite
 * 
 * Coverage:
 * 1. Platform-Wide Static Codebase AST & Content Guardrail:
 *    - Asserts 0 occurrences of banned marketing/mock copy across src/ and client/src/:
 *      "Namaskaram Commander", "chief battlefield strategist", "Alexander Rivers",
 *      "celestial voice commander", "synthesized your daily executive overview",
 *      "CYCLE-2026-001", "slug: 'vyuhox'" in route handlers,
 *      hardcoded 3.65 in adsRoutes.js, hardcoded 83.5 in client UI components,
 *      2,840/2840 in client dashboard views, and static default buttons in SanjayaVoiceCommander.js.
 * 2. WP-04.6 Evolution Multi-Tenancy & Access Control (Ephemeral Server):
 *    - Unauthenticated GET /api/evolution/status -> HTTP 401 Unauthorized
 *    - Cross-tenant GET /api/evolution/status?workspaceId=OTHER_WS -> HTTP 403 Forbidden
 *    - Authorized workspace GET /api/evolution/status -> HTTP 200 with dynamic cycle ID
 *    - Cross-tenant cycle/task isolation -> HTTP 403 / 404
 * 3. Dynamic Telemetry & Actions in SanjayaVoiceCommander:
 *    - Returns real upstream provider and measured latencyMs (never placeholder 'gateway' or 100)
 *    - Dynamic recommendedActions returned from LLM or empty array (never static 4-button array)
 * 4. Zero-Silent-Fallback Law Across AI Engines:
 *    - AiOutreachDrafter: returns code: 'LLM_UNAVAILABLE' on failure (no canned templates)
 *    - PromptContentAgent: throws error with code: 'LLM_UNAVAILABLE' (no static matrix)
 *    - CreativeDirectorAgent: throws error with code: 'LLM_UNAVAILABLE' (no static variations)
 *    - DailyBriefingJob: returns code: 'LLM_UNAVAILABLE' (no static overview text)
 *    - SentimentClassifier: returns code: 'LLM_UNAVAILABLE' (no heuristic canned replies)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { EvolutionProject } from '../src/models/evolution/EvolutionProject.js';
import { EvolutionCycle } from '../src/models/evolution/EvolutionCycle.js';
import { EvolutionDocument } from '../src/models/evolution/EvolutionDocument.js';
import { signToken } from '../src/config/jwt.js';
import evolutionRoutes from '../src/routes/evolutionRoutes.js';
import { SanjayaVoiceCommander } from '../src/services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../src/services/ai/LlmGatewayService.js';
import { AiOutreachDrafter } from '../src/services/messaging/AiOutreachDrafter.js';
import { PromptContentAgent } from '../src/services/social/PromptContentAgent.js';
import { CreativeDirectorAgent } from '../src/services/ads/CreativeDirectorAgent.js';
import { DailyBriefingJob } from '../src/cron/dailyBriefingJob.js';
import { SentimentClassifier } from '../src/services/messaging/SentimentClassifier.js';
import { UniversalBusinessContext } from '../src/services/ai/UniversalBusinessContext.js';

dotenv.config();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vyuhox_super_secure_jwt_secret_minimum_32_characters_long!';

const TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
let serverInstance = null;
let API_BASE = null;

// Helper to recursively collect files matching extensions
function getFilesRecursive(dir, extensions = ['.js', '.jsx']) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'dist', 'build', '.test_rs_data'].includes(entry.name)) {
        continue;
      }
      results.push(...getFilesRecursive(fullPath, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('WP-04.5D: Automated Zero-Hardcode CI Guardrail & WP-04.6 Multi-Tenancy', () => {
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
    cycleIds: [],
    projectIds: [],
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_MONGODB_URI);
    }

    // Ephemeral Express Server for Evolution routes
    const app = express();
    app.use(express.json());
    app.use('/api/evolution', evolutionRoutes);

    await new Promise((resolve) => {
      serverInstance = app.listen(0, () => {
        const port = serverInstance.address().port;
        API_BASE = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    // Seed test workspaces and users
    const passwordHash = await bcrypt.hash('TestPassword123!', 10);

    wsAlpha = await Workspace.create({
      name: 'Alpha Zero Guardrail Corp',
      slug: `alpha-guardrail-${Date.now()}`,
      domain: 'alphaguardrail.com',
      industry: 'Cybersecurity',
      businessCategory: 'B2B Enterprise',
      plan: 'SCALE',
    });
    cleanup.workspaceIds.push(wsAlpha._id);

    wsBeta = await Workspace.create({
      name: 'Beta Isolated Corp',
      slug: `beta-isolated-${Date.now()}`,
      domain: 'betaisolated.com',
      industry: 'E-commerce',
      businessCategory: 'B2C',
      plan: 'STARTER',
    });
    cleanup.workspaceIds.push(wsBeta._id);

    userAlpha = await User.create({
      name: 'Alpha Operator',
      email: `alpha.operator.${Date.now()}@alphaguardrail.com`,
      passwordHash,
      role: 'workspace_owner',
      workspaceId: wsAlpha._id,
    });
    cleanup.userIds.push(userAlpha._id);

    userBeta = await User.create({
      name: 'Beta Operator',
      email: `beta.operator.${Date.now()}@betaisolated.com`,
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
  });

  after(async () => {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    LlmGatewayService.testDriver = null;

    if (cleanup.workspaceIds.length > 0) {
      await Workspace.deleteMany({ _id: { $in: cleanup.workspaceIds } });
      await EvolutionProject.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await EvolutionCycle.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await EvolutionDocument.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
      await Wallet.deleteMany({ workspaceId: { $in: cleanup.workspaceIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    await mongoose.disconnect();
  });

  // =========================================================================
  // 1. STATIC AST & CODEBASE CONTENT GUARDRAILS
  // =========================================================================

  describe('1. Static Codebase Zero-Hardcode Guardrails', () => {
    const srcFiles = getFilesRecursive(path.resolve('src'));
    const clientFiles = getFilesRecursive(path.resolve('client/src'));
    const allProdFiles = [...srcFiles, ...clientFiles];

    it('1.1. Asserts 0 occurrences of "Namaskaram Commander" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Namaskaram Commander')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "Namaskaram Commander" in: ${violations.join(', ')}`);
    });

    it('1.2. Asserts 0 occurrences of "chief battlefield strategist" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('chief battlefield strategist')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "chief battlefield strategist" in: ${violations.join(', ')}`);
    });

    it('1.3. Asserts 0 occurrences of "Alexander Rivers" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Alexander Rivers')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "Alexander Rivers" in: ${violations.join(', ')}`);
    });

    it('1.4. Asserts 0 occurrences of "celestial voice commander" (case-insensitive) across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (/celestial voice commander/i.test(content)) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "celestial voice commander" in: ${violations.join(', ')}`);
    });

    it('1.5. Asserts 0 occurrences of "synthesized your daily executive overview" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('synthesized your daily executive overview')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "synthesized your daily executive overview" in: ${violations.join(', ')}`);
    });

    it('1.6. Asserts 0 occurrences of "CYCLE-2026-001" across all production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('CYCLE-2026-001')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found hardcoded "CYCLE-2026-001" in: ${violations.join(', ')}`);
    });

    it('1.7. Asserts 0 occurrences of "slug: \'vyuhox\'" in route handlers', () => {
      const routeFiles = getFilesRecursive(path.resolve('src/routes'));
      const violations = [];
      for (const file of routeFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (/slug:\s*['"]vyuhox['"]/i.test(content)) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found hardcoded slug: 'vyuhox' in routes: ${violations.join(', ')}`);
    });

    it('1.8. Asserts 0 occurrences of hardcoded 3.65 in adsRoutes.js', () => {
      const adsRoutePath = path.resolve('src/routes/adsRoutes.js');
      const content = fs.readFileSync(adsRoutePath, 'utf8');
      assert.ok(!content.includes('3.65'), 'adsRoutes.js must not contain hardcoded 3.65 ROAS');
    });

    it('1.9. Asserts 0 occurrences of hardcoded 83.5 in client UI components', () => {
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('83.5')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found hardcoded 83.5 exchange rate in client files: ${violations.join(', ')}`);
    });

    it('1.10. Asserts 0 occurrences of "2,840" or 2840 in client dashboard views', () => {
      const dashView = path.resolve('client/src/views/DashboardView.jsx');
      const clientDashView = path.resolve('client/src/views/ClientDashboardView.jsx');
      const c1 = fs.readFileSync(dashView, 'utf8');
      const c2 = fs.readFileSync(clientDashView, 'utf8');
      assert.ok(!c1.includes('2,840') && !c1.includes('2840'), 'DashboardView.jsx must not contain 2,840');
      assert.ok(!c2.includes('2,840') && !c2.includes('2840'), 'ClientDashboardView.jsx must not contain 2,840');
    });

    it('1.11. Asserts getDefaultRecommendedActions is eliminated from SanjayaVoiceCommander.js', () => {
      const svcPath = path.resolve('src/services/ai/SanjayaVoiceCommander.js');
      const content = fs.readFileSync(svcPath, 'utf8');
      assert.ok(!content.includes('getDefaultRecommendedActions'), 'SanjayaVoiceCommander.js must not contain getDefaultRecommendedActions');
    });

    it('1.12. Asserts 0 occurrences of "Strategic Acquisition Advisory" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Strategic Acquisition Advisory')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "Strategic Acquisition Advisory" in: ${violations.join(', ')}`);
    });

    it('1.13. Asserts 0 occurrences of "fewer than 30 active leads" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('fewer than 30 active leads')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "fewer than 30 active leads" in: ${violations.join(', ')}`);
    });

    it('1.14. Asserts 0 occurrences of "What maneuver would you like to execute" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('What maneuver would you like to execute')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "What maneuver would you like to execute" in: ${violations.join(', ')}`);
    });

    it('1.15. Asserts 0 occurrences of "paid ads mida budget spend cheyadam waste" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('paid ads mida budget spend cheyadam waste')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "paid ads mida budget spend cheyadam waste" in: ${violations.join(', ')}`);
    });

    it('1.16. Asserts 0 occurrences of "6 specialist AI agents direct ga database lone" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('6 specialist AI agents direct ga database lone')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "6 specialist AI agents direct ga database lone" in: ${violations.join(', ')}`);
    });

    it('1.17. Asserts 0 occurrences of "Toran Invites" across src/ production files', () => {
      const violations = [];
      for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Toran Invites')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "Toran Invites" in src/ production files: ${violations.join(', ')}`);
    });

    it('1.18. Asserts 0 occurrences of "photo-1519741497674" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('photo-1519741497674')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "photo-1519741497674" in: ${violations.join(', ')}`);
    });

    it('1.19. Asserts 0 occurrences of "photo-1511499767150" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('photo-1511499767150')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "photo-1511499767150" in: ${violations.join(', ')}`);
    });

    it('1.20. Asserts 0 occurrences of "B_ROLL_PRESETS" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('B_ROLL_PRESETS')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "B_ROLL_PRESETS" in: ${violations.join(', ')}`);
    });

    it('1.21. Asserts 0 occurrences of "pollinations.ai/prompt" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('pollinations.ai/prompt')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "pollinations.ai/prompt" in: ${violations.join(', ')}`);
    });

    it('1.22. Asserts 0 occurrences of "imagen-3.0-generate-002" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('imagen-3.0-generate-002')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "imagen-3.0-generate-002" in: ${violations.join(', ')}`);
    });

    it('1.23. Asserts 0 occurrences of "8K Photorealistic 3D Render" across production files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('8K Photorealistic 3D Render')) {
          violations.push(file);
        }
      }
      assert.deepEqual(violations, [], `Found "8K Photorealistic 3D Render" in: ${violations.join(', ')}`);
    });

    it('1.24. Asserts 0 occurrences of legacy brand color hexes/RGBAs across all client/src/ files', () => {
      const legacyHexRegex = /#(6366f1|8b5cf6|7c3aed|4f46e5|a855f7|818cf8|c084fc|3b82f6|2563eb|1d4ed8|0ea5e9|0284c7|38bdf8|06b6d4|0891b2|14b8a6|0d9488|2dd4bf)\b|rgba\(\s*(99,\s*102,\s*241|139,\s*92,\s*246|14,\s*165,\s*233|6,\s*182,\s*212|59,\s*130,\s*246|20,\s*184,\s*166|2,\s*132,\s*199|56,\s*189,\s*248)/i;
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (legacyHexRegex.test(content)) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found legacy brand hexes/RGBAs in client files: ${violations.join(', ')}`);
    });

    it('1.25. Asserts 0 uncompiled Tailwind utility classes across all client/src/ files', () => {
      const tailwindRegex = /class(Name)?="[^"]*\b(bg-(slate|indigo|violet|purple|blue|sky|cyan|teal|zinc|gray|neutral)-[0-9]+|text-(slate|indigo|violet|purple|blue|sky|cyan|teal)-[0-9]+|space-y-[0-9]+|space-x-[0-9]+|grid-cols-[0-9]+)\b[^"]*"/;
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (tailwindRegex.test(content)) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found uncompiled Tailwind utility classes in: ${violations.join(', ')}`);
    });

    it('1.26. Asserts SOVEREIGN_TOKENS exists and exports canonical Option A theme tokens', async () => {
      const tokensPath = path.resolve('client/src/theme/sovereignTokens.js');
      assert.ok(fs.existsSync(tokensPath), 'sovereignTokens.js must exist');
      const mod = await import(pathToFileURL(tokensPath).href);
      const tokens = mod.SOVEREIGN_TOKENS || mod.default;
      assert.ok(tokens, 'SOVEREIGN_TOKENS must be exported');
      assert.ok(tokens.canvas.includes('var(--vy-bg-canvas'));
      assert.ok(tokens.accentGold.includes('var(--vy-accent-gold'));
      assert.ok(tokens.textPrimary.includes('var(--vy-text-primary'));
    });

    it('1.27. Asserts 0 occurrences of "20.0k" across client/src/ files', () => {
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('20.0k')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found hardcoded "20.0k" in client files: ${violations.join(', ')}`);
    });

    it('1.28. Asserts 0 occurrences of "@vyuhox.hq" across all codebase files', () => {
      const violations = [];
      for (const file of allProdFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('@vyuhox.hq')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found "@vyuhox.hq" in production files: ${violations.join(', ')}`);
    });

    it('1.29. Asserts 0 occurrences of hardcoded "@vyuhox" handles in creative studio components', () => {
      const studioFiles = [
        'client/src/pages/SocialStudio.jsx',
        'client/src/components/media/LayeredCanvasDesigner.jsx',
        'client/src/components/media/MotionReelStudio.jsx',
        'client/src/pages/AdsManager.jsx',
      ];
      const violations = [];
      for (const relPath of studioFiles) {
        const fullPath = path.resolve(relPath);
        if (fs.existsSync(fullPath)) {
          const content = fs.readFileSync(fullPath, 'utf8');
          if (content.includes('@vyuhox')) {
            violations.push(relPath);
          }
        }
      }
      assert.deepEqual(violations, [], `Found hardcoded "@vyuhox" handles in creative studio: ${violations.join(', ')}`);
    });

    it('1.30. Asserts 0 occurrences of "482 Likes" across client/src/ files', () => {
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('482 Likes')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found "482 Likes" in client files: ${violations.join(', ')}`);
    });

    it('1.31. Asserts 0 occurrences of "8K VISUAL ASSET" across client/src/ files', () => {
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('8K VISUAL ASSET')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found "8K VISUAL ASSET" in client files: ${violations.join(', ')}`);
    });

    it('1.32. Asserts 0 occurrences of "Autonomous Revenue Engineering" across client/src/ files', () => {
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Autonomous Revenue Engineering')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found "Autonomous Revenue Engineering" in client files: ${violations.join(', ')}`);
    });

    it('1.33. Asserts 0 occurrences of remaining blue/magenta brand hexes across client/src/ files', () => {
      const hexRegex = /#(1877f2|1d9bf0|ec4899|db2777|d946ef|a21caf)\b/i;
      const violations = [];
      for (const file of clientFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (hexRegex.test(content)) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found remaining blue/magenta hexes in client files: ${violations.join(', ')}`);
    });

    it('1.34. Asserts UniversalBusinessContext formatIntelligenceForPrompt output for an IN workspace contains 0 occurrences of $ and USD', () => {
      const mockInData = {
        businessName: 'Bharat Tech Solutions',
        category: 'B2B Enterprise',
        billingRegion: 'IN',
        currency: 'INR',
        domain: 'https://bharattech.in',
        valueProp: 'Enterprise AI',
        differentiators: 'Autonomous delivery',
        services: ['Custom AI Agents'],
        targetPersonas: ['Founders', 'CTOs'],
        painPoints: ['Manual sales outreach'],
        targetLocations: ['India', 'Southeast Asia'],
        bookingLink: 'https://bharattech.in/book',
        telemetry: { totalLeads: 42, blendedRoas: 4.2 },
      };

      const promptText = UniversalBusinessContext.formatIntelligenceForPrompt(mockInData);
      assert.equal(/USD/i.test(promptText), false, 'Prompt for IN workspace must not contain "USD"');
      assert.equal(/\$/.test(promptText), false, 'Prompt for IN workspace must not contain "$"');
      assert.ok(promptText.includes('₹'), 'Prompt for IN workspace must contain native currency symbol "₹"');
      assert.ok(promptText.includes('INR'), 'Prompt for IN workspace must contain native currency code "INR"');
    });

    it('1.35. Asserts 0 occurrences of GOOGLE_ADS_SIMULATION_DRIVER across src/ production files', () => {
      const violations = [];
      for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('GOOGLE_ADS_SIMULATION_DRIVER')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found GOOGLE_ADS_SIMULATION_DRIVER in: ${violations.join(', ')}`);
    });

    it('1.36. Asserts 0 occurrences of expired Meta Graph API "v19.0" across src/ production files', () => {
      const violations = [];
      for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('v19.0')) {
          violations.push(path.basename(file));
        }
      }
      assert.deepEqual(violations, [], `Found expired Meta API "v19.0" in: ${violations.join(', ')}`);
    });
  });

  // =========================================================================
  // 2. WP-04.6 EVOLUTION MULTI-TENANCY & ACCESS CONTROL
  // =========================================================================

  describe('2. Evolution Multi-Tenancy & Access Control', () => {
    it('2.1. GET /api/evolution/status rejects unauthenticated requests with HTTP 401', async () => {
      const res = await fetch(`${API_BASE}/api/evolution/status`);
      assert.equal(res.status, 401);
      const data = await res.json();
      assert.equal(data.success, false);
    });

    it('2.2. GET /api/evolution/status rejects cross-tenant workspace access with HTTP 403', async () => {
      const res = await fetch(`${API_BASE}/api/evolution/status?workspaceId=${wsBeta._id}`, {
        method: 'GET',
        headers: headersAlpha, // User Alpha attempting to access Beta's workspace
      });
      assert.equal(res.status, 403);
      const data = await res.json();
      assert.equal(data.success, false);
    });

    it('2.3. GET /api/evolution/status succeeds for authorized workspace and initializes dynamic workspace project', async () => {
      const res = await fetch(`${API_BASE}/api/evolution/status`, {
        method: 'GET',
        headers: headersAlpha,
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.workspaceId, wsAlpha._id.toString());
      assert.ok(data.project);
      assert.equal(data.project.workspaceId.toString(), wsAlpha._id.toString());
    });

    it('2.4. POST /api/evolution/cycle/start creates dynamic workspace-scoped cycle ID', async () => {
      const res = await fetch(`${API_BASE}/api/evolution/cycle/start`, {
        method: 'POST',
        headers: headersAlpha,
        body: JSON.stringify({
          objective: 'Autonomous Multi-Tenant Verification Sprint',
          scope: ['Security Guardrails', 'Zero-Hardcode Verification'],
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.ok(data.cycle);
      assert.ok(data.cycle.cycleId);
      // Format must be CYCLE-<wsSuffix>-<timestamp>
      const expectedPrefix = `CYCLE-${wsAlpha._id.toString().slice(-6).toUpperCase()}-`;
      assert.ok(
        data.cycle.cycleId.startsWith(expectedPrefix),
        `cycleId ${data.cycle.cycleId} should start with ${expectedPrefix}`
      );
      assert.notEqual(data.cycle.cycleId, 'CYCLE-2026-001', 'Must never use hardcoded CYCLE-2026-001');
      assert.equal(data.cycle.workspaceId.toString(), wsAlpha._id.toString());

      cleanup.cycleIds.push(data.cycle._id);
    });

    it('2.5. Cross-tenant cycle access is strictly isolated (Beta user cannot access Alpha cycle)', async () => {
      // Find Alpha's cycle
      const alphaCycle = await EvolutionCycle.findOne({ workspaceId: wsAlpha._id });
      assert.ok(alphaCycle);

      const res = await fetch(`${API_BASE}/api/evolution/cycle/${alphaCycle.cycleId}`, {
        method: 'GET',
        headers: headersBeta, // User Beta trying to fetch Alpha's cycle
      });

      // Must return 404 (not found in Beta's workspace) or 403
      assert.ok([403, 404].includes(res.status), `Expected 403 or 404, got ${res.status}`);
      const data = await res.json();
      assert.equal(data.success, false);
    });
  });

  // =========================================================================
  // 3. SANJAYA TELEMETRY & DYNAMIC ACTIONS INTEGRITY
  // =========================================================================

  describe('3. Sanjaya Telemetry & Dynamic Actions Integrity', () => {
    it('3.1. Propagates real provider and measured latencyMs in llmTelemetry (never placeholder "gateway" or 100)', async () => {
      LlmGatewayService.testDriver = async ({ prompt, jsonResponse }) => {
        // Simulate a real provider call with a tiny sleep to test measured latency
        await new Promise((r) => setTimeout(r, 20));
        return {
          spokenText: 'Battlefield status verified. All systems nominal.',
          detailedMessage: '### 🛡️ Real-Time Intelligence\n\nRevenue pipeline active with zero hardcodes.',
          recommendedActions: [
            { label: 'Examine Live Pipeline', query: 'Show all CRM leads' },
          ],
        };
      };

      const result = await SanjayaVoiceCommander.processCommand('Give me a full executive briefing on our revenue', {
        workspaceId: wsAlpha._id,
      });

      assert.equal(result.success, true);
      assert.ok(result.llmTelemetry, 'llmTelemetry must be present');
      assert.notEqual(result.llmTelemetry.provider, 'gateway', 'Provider must NOT be hardcoded "gateway"');
      assert.equal(typeof result.llmTelemetry.latencyMs, 'number');
      assert.ok(result.llmTelemetry.latencyMs >= 15, `latencyMs (${result.llmTelemetry.latencyMs}) should reflect real execution time`);
      assert.equal(result.llmTelemetry.liveLlm, true);
    });

    it('3.2. recommendedActions returns 100% LLM dynamic actions or empty array (never static 4 default buttons)', async () => {
      // Test when LLM returns no actions
      LlmGatewayService.testDriver = async () => ({
        spokenText: 'Confirmed and recorded.',
        detailedMessage: 'Action confirmed.',
        recommendedActions: [],
      });

      const resultNoActions = await SanjayaVoiceCommander.processCommand('Check our current stats', {
        workspaceId: wsAlpha._id,
      });

      assert.equal(resultNoActions.success, true);
      assert.ok(Array.isArray(resultNoActions.recommendedActions));
      assert.equal(resultNoActions.recommendedActions.length, 0, 'When LLM provides no actions, must return []');

      // Test when LLM returns dynamic actions
      LlmGatewayService.testDriver = async () => ({
        spokenText: 'Here is your custom strategy.',
        detailedMessage: 'Custom strategy details.',
        recommendedActions: [
          { label: 'Deep Dive: Security Audit', query: 'Audit security compliance' },
          { label: 'Scale Inbound Ad Spend', query: 'Increase Meta ad budget by 20%' },
        ],
      });

      const resultWithActions = await SanjayaVoiceCommander.processCommand('Advise me on growth strategy', {
        workspaceId: wsAlpha._id,
      });

      assert.equal(resultWithActions.success, true);
      assert.equal(resultWithActions.recommendedActions.length, 2);
      assert.equal(resultWithActions.recommendedActions[0].label, 'Deep Dive: Security Audit');
      assert.equal(resultWithActions.recommendedActions[1].label, 'Scale Inbound Ad Spend');

      // Assert none of the old static 4 buttons are present
      const oldLabels = [
        'Analyze CAC & Unit Economics',
        'Generate Instant Lead Batch',
        'Launch Hyper-Targeted Ad',
        'Run Voice Closing Campaign',
      ];
      for (const action of resultWithActions.recommendedActions) {
        assert.ok(!oldLabels.includes(action.label), `Action "${action.label}" matches old static default`);
      }
    });
  });

  // =========================================================================
  // 4. PLATFORM-WIDE ZERO-SILENT-FALLBACK LAW
  // =========================================================================

  describe('4. Zero-Silent-Fallback Law Across AI Engines', () => {
    before(() => {
      // Force all LLM calls to fail to test zero-silent-fallback behavior
      LlmGatewayService.testDriver = async () => {
        const err = new Error('Upstream LLM network timeout (Simulated Outage)');
        err.code = 'LLM_UNAVAILABLE';
        throw err;
      };
    });

    after(() => {
      LlmGatewayService.testDriver = null;
    });

    it('4.1. AiOutreachDrafter: returns code: "LLM_UNAVAILABLE" (never fake copy templates)', async () => {
      const res = await AiOutreachDrafter.draftForLead({
        lead: { name: 'Devon Miles', title: 'VP Sales', company: 'Knight Industries' },
        catalog: { businessName: 'Vyuhox Client', services: ['AI CRM Automation'] },
      });

      assert.equal(res.liveLlm, false);
      assert.equal(res.code, 'LLM_UNAVAILABLE');
      assert.equal(res.EMAIL, null);
      assert.equal(res.WHATSAPP, null);
    });

    it('4.2. PromptContentAgent: throws error with code: "LLM_UNAVAILABLE" (never static content matrix)', async () => {
      await assert.rejects(
        async () => {
          await PromptContentAgent.generateFromPrompt({
            prompt: 'Autonomous Cloud Governance',
            companyName: 'Alpha Zero Guardrail Corp',
            industry: 'Cybersecurity',
            platform: 'LINKEDIN',
          });
        },
        (err) => {
          assert.equal(err.code, 'LLM_UNAVAILABLE');
          assert.equal(err.liveLlm, false);
          return true;
        }
      );
    });

    it('4.3. CreativeDirectorAgent: throws error with code: "LLM_UNAVAILABLE" (never static 133-line ad variations)', async () => {
      await assert.rejects(
        async () => {
          await CreativeDirectorAgent.planAndDraftCampaign({
            workspaceId: wsAlpha._id,
            goal: 'LEAD_GENERATION',
            targetAudience: 'Chief Information Security Officers',
          });
        },
        (err) => {
          assert.equal(err.code, 'LLM_UNAVAILABLE');
          assert.equal(err.liveLlm, false);
          return true;
        }
      );
    });

    it('4.4. DailyBriefingJob: returns code: "LLM_UNAVAILABLE" (never static executive overview copy)', async () => {
      const briefingRes = await DailyBriefingJob.generateWorkspaceBriefing(wsAlpha._id);
      assert.equal(briefingRes.success, false);
      assert.equal(briefingRes.liveLlm, false);
      assert.equal(briefingRes.code, 'LLM_UNAVAILABLE');
    });

    it('4.5. SentimentClassifier: returns code: "LLM_UNAVAILABLE" (never heuristic canned replies)', async () => {
      const autoReply = await SentimentClassifier.generateSuggestedReply({
        messageContent: 'What are your enterprise subscription tiers?',
        sentiment: { intent: 'PRICING' },
        lead: { name: 'Sarah Connor', company: 'Cyberdyne Systems' },
        workspaceId: wsAlpha._id,
      });

      assert.equal(autoReply.liveLlm, false);
      assert.equal(autoReply.code, 'LLM_UNAVAILABLE');
      assert.equal(autoReply.suggestedText, null);
    });
  });
});
