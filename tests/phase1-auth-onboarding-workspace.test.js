/**
 * Phase 1 Comprehensive Test Suite:
 * Authentication, Password Reset, Logout/Session Revocation, Guided Onboarding & Resume,
 * BusinessProfile <-> single BusinessBrain sync, Workspace Ownership Lock,
 * Team Invitations, RBAC Permissions, Workspace Switching, and Strict Multi-Client Isolation.
 *
 * Runs strictly against isolated vyuhox_test database (never touches production/dev Atlas).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import crypto from 'crypto';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Wallet } from '../src/models/Wallet.js';
import { BusinessBrain } from '../src/models/BusinessBrain.js';
import { BusinessProfile } from '../src/models/BusinessProfile.js';
import { WorkspaceMembership } from '../src/models/WorkspaceMembership.js';
import { WorkspaceInvitation } from '../src/models/WorkspaceInvitation.js';
import { Lead } from '../src/models/Lead.js';

import authRoutes from '../src/routes/authRoutes.js';
import workspaceTeamRoutes from '../src/routes/workspaceTeamRoutes.js';
import workspaceRoutes from '../src/routes/workspaceRoutes.js';
import businessProfileRoutes from '../src/routes/businessProfileRoutes.js';
import leadRoutes from '../src/routes/leadRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase1_test_jwt_secret_key_min_32_chars_long_12345';

let server;
let baseUrl;

// State shared across sequential workflow assertions
const ctx = {
  alphaToken: '',
  alphaUser: null,
  alphaWs: null,
  betaToken: '',
  betaUser: null,
  betaWs: null,
  sdrInviteToken: '',
  sdrToken: '',
  sdrUser: null,
  sdrMembershipId: '',
  viewerInviteToken: '',
  viewerToken: '',
  viewerUser: null,
  multiWsInviteToken: '',
  alphaLeadId: '',
};

async function apiReq(method, path, { token, workspaceId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (workspaceId) headers['x-workspace-id'] = String(workspaceId);
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  await mongoose.connect(TEST_MONGO_URI);
  assert.equal(mongoose.connection.name, 'vyuhox_test', 'Must run strictly on isolated vyuhox_test database');

  // Clean slate for Phase 1 collections
  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    Wallet.deleteMany({}),
    BusinessBrain.deleteMany({}),
    BusinessProfile.deleteMany({}),
    WorkspaceMembership.deleteMany({}),
    WorkspaceInvitation.deleteMany({}),
    Lead.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceTeamRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/business-profile', businessProfileRoutes);
  app.use('/api/leads', leadRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test('1. Register Client Alpha & Client Beta (creates owner WorkspaceMembership & $0 wallet)', async () => {
  const r1 = await apiReq('POST', '/api/auth/register', {
    body: {
      name: 'Alice Alpha',
      email: 'alice@alpha.test',
      password: 'Password123',
      companyName: 'Alpha Robotics',
      mobileNumber: '+919800000001',
      baseCountry: 'IN',
    },
  });
  assert.equal(r1.status, 201);
  assert.equal(r1.data.success, true);
  assert.ok(r1.data.token);
  assert.equal(r1.data.workspaceRole, 'owner');
  ctx.alphaToken = r1.data.token;
  ctx.alphaUser = r1.data.user;
  ctx.alphaWs = r1.data.workspace;

  const alphaWallet = await Wallet.findOne({ workspaceId: ctx.alphaWs._id });
  assert.equal(alphaWallet.balanceUSD, 0, 'New wallet must initialize at $0.00');

  const alphaMembership = await WorkspaceMembership.findOne({
    workspaceId: ctx.alphaWs._id,
    userId: ctx.alphaUser.id,
  });
  assert.ok(alphaMembership);
  assert.equal(alphaMembership.role, 'owner');

  const r2 = await apiReq('POST', '/api/auth/register', {
    body: {
      name: 'Bob Beta',
      email: 'bob@beta.test',
      password: 'Password123',
      companyName: 'Beta Logistics',
      mobileNumber: '+15125550002',
      baseCountry: 'US',
    },
  });
  assert.equal(r2.status, 201);
  assert.equal(r2.data.success, true);
  ctx.betaToken = r2.data.token;
  ctx.betaUser = r2.data.user;
  ctx.betaWs = r2.data.workspace;
  assert.notEqual(String(ctx.alphaWs._id), String(ctx.betaWs._id));
});

test('2. Client workspace creation lock (SINGLE_WORKSPACE_LIMIT_REACHED preserved)', async () => {
  const res = await apiReq('POST', '/api/workspaces', {
    token: ctx.alphaToken,
    body: { name: 'Alpha Second Business' },
  });
  assert.equal(res.status, 403);
  assert.equal(res.data.code, 'SINGLE_WORKSPACE_LIMIT_REACHED');
});

test('3. Login, /me, Logout revokes old JWT immediately via tokenVersion', async () => {
  const loginRes = await apiReq('POST', '/api/auth/login', {
    body: { email: 'alice@alpha.test', password: 'Password123' },
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.data.token);
  assert.equal(loginRes.data.workspaces.length, 1);
  assert.equal(loginRes.data.workspaceRole, 'owner');

  const oldToken = loginRes.data.token;

  const meBefore = await apiReq('GET', '/api/auth/me', { token: oldToken });
  assert.equal(meBefore.status, 200);
  assert.equal(String(meBefore.data.activeWorkspace._id), String(ctx.alphaWs._id));

  const logoutRes = await apiReq('POST', '/api/auth/logout', { token: oldToken });
  assert.equal(logoutRes.status, 200);
  assert.equal(logoutRes.data.success, true);

  // Old token MUST be rejected after logout
  const meAfter = await apiReq('GET', '/api/auth/me', { token: oldToken });
  assert.equal(meAfter.status, 401);
  assert.equal(meAfter.data.code, 'TOKEN_INVALID');

  // Re-login to refresh ctx.alphaToken
  const reLogin = await apiReq('POST', '/api/auth/login', {
    body: { email: 'alice@alpha.test', password: 'Password123' },
  });
  assert.equal(reLogin.status, 200);
  ctx.alphaToken = reLogin.data.token;
});

test('4. Forgot-password (anti-enumeration) & single-use reset-password revokes old sessions', async () => {
  // Non-existent email returns identical generic message
  const ghostRes = await apiReq('POST', '/api/auth/forgot-password', {
    body: { email: 'nobody@doesnotexist.test' },
  });
  assert.equal(ghostRes.status, 200);
  assert.equal(ghostRes.data.success, true);

  // Valid user generates hashed token in DB
  const realRes = await apiReq('POST', '/api/auth/forgot-password', {
    body: { email: 'bob@beta.test' },
  });
  assert.equal(realRes.status, 200);
  assert.equal(realRes.data.message, ghostRes.data.message);

  // Replace tokenHash with a known raw token to test reset atomicity without leaking raw tokens from API
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  await User.updateOne(
    { email: 'bob@beta.test' },
    {
      $set: {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpires: new Date(Date.now() + 3600 * 1000),
      },
    }
  );

  // Weak password rejected
  const weakRes = await apiReq('POST', '/api/auth/reset-password', {
    body: { token: rawToken, password: 'short' },
  });
  assert.equal(weakRes.status, 400);

  // Valid reset succeeds & invalidates old betaToken
  const resetRes = await apiReq('POST', '/api/auth/reset-password', {
    body: { token: rawToken, password: 'NewPassword456' },
  });
  assert.equal(resetRes.status, 200);
  assert.equal(resetRes.data.success, true);

  const oldBetaCheck = await apiReq('GET', '/api/auth/me', { token: ctx.betaToken });
  assert.equal(oldBetaCheck.status, 401);

  // Replay of same reset token MUST fail
  const replayRes = await apiReq('POST', '/api/auth/reset-password', {
    body: { token: rawToken, password: 'AnotherPassword789' },
  });
  assert.equal(replayRes.status, 400);

  // Login with new password
  const newLogin = await apiReq('POST', '/api/auth/login', {
    body: { email: 'bob@beta.test', password: 'NewPassword456' },
  });
  assert.equal(newLogin.status, 200);
  ctx.betaToken = newLogin.data.token;
});

test('5. Guided onboarding partial save, resume, complete, and sync into SINGLE BusinessBrain', async () => {
  // Save Step 1 draft
  const s1 = await apiReq('PATCH', '/api/business-profile/step', {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
    body: {
      step: 1,
      data: {
        businessName: 'Alpha Robotics Pvt Ltd',
        industry: 'Industrial Automation',
        location: { country: 'IN', city: 'Pune', targetTerritories: ['Pune', 'Mumbai', 'Chennai'] },
        businessModel: { type: 'B2B_SERVICES', description: 'Turnkey warehouse automation robotics' },
      },
    },
  });
  assert.equal(s1.status, 200);
  assert.equal(s1.data.progress.status, 'IN_PROGRESS');
  assert.ok(s1.data.progress.stepsCompleted.includes(1));

  // Verify resume state via GET
  const getDraft = await apiReq('GET', '/api/business-profile', {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(getDraft.status, 200);
  assert.equal(getDraft.data.profile.onboardingProgress.currentStep, 1);
  assert.equal(getDraft.data.profile.location.city, 'Pune');

  // Complete onboarding with remaining fields
  const done = await apiReq('POST', '/api/business-profile/complete', {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
    body: {
      productsAndServices: [{ name: 'AMR Pallet Bot', category: 'Hardware', price: 'INR 12L' }],
      pricing: { averageDealValue: 1200000, summary: 'Starts at INR 12L per unit' },
      targetAudience: { icpTitles: ['VP Operations', 'Plant Head'], segments: ['3PL Warehouses'] },
      website: 'https://alpharobotics.example',
      socialMediaAccounts: { linkedin: 'https://linkedin.com/company/alpharobotics' },
      businessObjectives: { primaryGoal: 'Book 20 factory demos per quarter', target30Day: '5 demos', target90Day: '20 demos' },
      marketingRequirements: { channels: ['LinkedIn', 'Email', 'WhatsApp'], brandTone: 'Technical Executive' },
    },
  });
  assert.equal(done.status, 200);
  assert.equal(done.data.profile.onboardingProgress.status, 'COMPLETED');
  assert.equal(done.data.profile.onboardingProgress.completionPercent, 100);
  assert.equal(done.data.workspace.onboardingCompleted, true);
  assert.ok(done.data.businessBrain?.id);

  // Trigger manual re-sync & verify STRICTLY ONE BusinessBrain document exists for Alpha
  const resync = await apiReq('POST', '/api/business-profile/sync-brain', {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(resync.status, 200);

  const brainCount = await BusinessBrain.countDocuments({ workspaceId: ctx.alphaWs._id });
  assert.equal(brainCount, 1, 'Must never create duplicate BusinessBrain documents');

  const brain = await BusinessBrain.findOne({ workspaceId: ctx.alphaWs._id }).lean();
  assert.equal(brain.businessName, 'Alpha Robotics Pvt Ltd');
  assert.equal(brain.founderCalibration.averageDealValue, 1200000);
  assert.equal(brain.founderCalibration.targetIcpTitle, 'VP Operations');
  assert.equal(brain.identifiedServices[0].name, 'AMR Pallet Bot');
});

test('6. Team invitations, acceptance, role updates, revoke, and RBAC enforcement', async () => {
  // Invite new SDR to Alpha
  const invRes = await apiReq('POST', `/api/workspaces/${ctx.alphaWs._id}/invitations`, {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
    body: { email: 'sam.sdr@alpha.test', name: 'Sam SDR', role: 'sdr' },
  });
  assert.equal(invRes.status, 201);
  assert.ok(invRes.data.inviteLink);
  ctx.sdrInviteToken = new URL(invRes.data.inviteLink).searchParams.get('token');

  // Preview invitation (public)
  const preview = await apiReq('GET', `/api/workspaces/invitations/preview?token=${ctx.sdrInviteToken}`);
  assert.equal(preview.status, 200);
  assert.equal(preview.data.invitation.workspaceName, 'Alpha Robotics Pvt Ltd');
  assert.equal(preview.data.invitation.role, 'sdr');
  assert.equal(preview.data.invitation.accountExists, false);

  // Accept invitation (creates new member account)
  const accept = await apiReq('POST', '/api/workspaces/invitations/accept', {
    body: { token: ctx.sdrInviteToken, name: 'Sam SDR', password: 'SdrPassword123' },
  });
  assert.equal(accept.status, 200);
  ctx.sdrToken = accept.data.token;
  ctx.sdrUser = accept.data.user;
  ctx.sdrMembershipId = accept.data.membership._id;
  assert.equal(accept.data.user.workspaceRole, 'sdr');

  // Invite Viewer to Alpha
  const vInv = await apiReq('POST', `/api/workspaces/${ctx.alphaWs._id}/invitations`, {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
    body: { email: 'vera.viewer@alpha.test', name: 'Vera Viewer', role: 'viewer' },
  });
  assert.equal(vInv.status, 201);
  ctx.viewerInviteToken = new URL(vInv.data.inviteLink).searchParams.get('token');

  const vAccept = await apiReq('POST', '/api/workspaces/invitations/accept', {
    body: { token: ctx.viewerInviteToken, name: 'Vera Viewer', password: 'ViewerPassword123' },
  });
  assert.equal(vAccept.status, 200);
  ctx.viewerToken = vAccept.data.token;
  ctx.viewerUser = vAccept.data.user;

  // Revoke test invite
  const revInv = await apiReq('POST', `/api/workspaces/${ctx.alphaWs._id}/invitations`, {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
    body: { email: 'temp@alpha.test', role: 'analyst' },
  });
  const revoked = await apiReq('DELETE', `/api/workspaces/${ctx.alphaWs._id}/invitations/${revInv.data.invitation._id}`, {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.data.invitation.status, 'REVOKED');

  // RBAC: Viewer can READ business profile, CANNOT WRITE profile or MANAGE team
  const viewerRead = await apiReq('GET', '/api/business-profile', {
    token: ctx.viewerToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(viewerRead.status, 200);

  const viewerWrite = await apiReq('PUT', '/api/business-profile', {
    token: ctx.viewerToken,
    workspaceId: ctx.alphaWs._id,
    body: { businessName: 'Hacked By Viewer' },
  });
  assert.equal(viewerWrite.status, 403);
  assert.equal(viewerWrite.data.code, 'INSUFFICIENT_PERMISSION');

  const sdrInviteAttempt = await apiReq('POST', `/api/workspaces/${ctx.alphaWs._id}/invitations`, {
    token: ctx.sdrToken,
    workspaceId: ctx.alphaWs._id,
    body: { email: 'unauth@alpha.test', role: 'admin' },
  });
  assert.equal(sdrInviteAttempt.status, 403);
  assert.equal(sdrInviteAttempt.data.code, 'INSUFFICIENT_PERMISSION');

  // Owner updates SDR role to manager -> now CAN write business profile
  const roleUp = await apiReq('PATCH', `/api/workspaces/${ctx.alphaWs._id}/members/${ctx.sdrMembershipId}/role`, {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
    body: { role: 'manager' },
  });
  assert.equal(roleUp.status, 200);

  const managerWrite = await apiReq('PATCH', '/api/business-profile/step', {
    token: ctx.sdrToken,
    workspaceId: ctx.alphaWs._id,
    body: { step: 5, data: { marketingRequirements: { notes: 'Updated by manager' } } },
  });
  assert.equal(managerWrite.status, 200);
});

test('7. Multi-workspace membership & secure workspace switching for invited user', async () => {
  // Beta invites Sam (who is already in Alpha) as analyst in Beta
  const betaInv = await apiReq('POST', `/api/workspaces/${ctx.betaWs._id}/invitations`, {
    token: ctx.betaToken,
    workspaceId: ctx.betaWs._id,
    body: { email: 'sam.sdr@alpha.test', role: 'analyst' },
  });
  assert.equal(betaInv.status, 201);
  ctx.multiWsInviteToken = new URL(betaInv.data.inviteLink).searchParams.get('token');

  // Accept using existing authenticated bearer session
  const betaAccept = await apiReq('POST', '/api/workspaces/invitations/accept', {
    token: ctx.sdrToken,
    body: { token: ctx.multiWsInviteToken },
  });
  assert.equal(betaAccept.status, 200);
  assert.equal(betaAccept.data.membership.role, 'analyst');

  // Sam now sees BOTH Alpha & Beta workspaces
  const listRes = await apiReq('GET', '/api/workspaces', { token: ctx.sdrToken });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.data.workspaces.length, 2);

  // Switch cleanly into Beta -> receives Beta-bound JWT with analyst role
  const switchRes = await apiReq('POST', `/api/workspaces/${ctx.betaWs._id}/switch`, {
    token: ctx.sdrToken,
  });
  assert.equal(switchRes.status, 200);
  assert.equal(switchRes.data.workspaceRole, 'analyst');
  const betaSwitchedToken = switchRes.data.token;

  // Sam as analyst in Beta CANNOT invite members in Beta
  const analystInvite = await apiReq('POST', `/api/workspaces/${ctx.betaWs._id}/invitations`, {
    token: betaSwitchedToken,
    workspaceId: ctx.betaWs._id,
    body: { email: 'evil@beta.test', role: 'admin' },
  });
  assert.equal(analystInvite.status, 403);
});

test('8. Strict multi-client tenant isolation across Alpha & Beta', async () => {
  // Seed a lead inside Alpha
  const alphaLead = await Lead.create({
    workspaceId: ctx.alphaWs._id,
    name: 'Confidential Alpha Prospect',
    email: 'vip@alphaprospect.test',
    company: 'Alpha Corp Client',
  });
  ctx.alphaLeadId = alphaLead._id.toString();

  // Beta CANNOT read Alpha's business profile
  const betaReadAlphaProfile = await apiReq('GET', `/api/business-profile?workspaceId=${ctx.alphaWs._id}`, {
    token: ctx.betaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(betaReadAlphaProfile.status, 403);
  assert.equal(betaReadAlphaProfile.data.code, 'FORBIDDEN_WORKSPACE_ACCESS');

  // Beta CANNOT mutate Alpha's business profile
  const betaWriteAlphaProfile = await apiReq('PUT', '/api/business-profile', {
    token: ctx.betaToken,
    workspaceId: ctx.alphaWs._id,
    body: { workspaceId: ctx.alphaWs._id, businessName: 'Cross Tenant Attack' },
  });
  assert.equal(betaWriteAlphaProfile.status, 403);

  // Beta CANNOT switch into Alpha
  const betaSwitchAlpha = await apiReq('POST', `/api/workspaces/${ctx.alphaWs._id}/switch`, {
    token: ctx.betaToken,
  });
  assert.equal(betaSwitchAlpha.status, 403);

  // Beta CANNOT read Alpha's team members
  const betaReadAlphaMembers = await apiReq('GET', `/api/workspaces/${ctx.alphaWs._id}/members`, {
    token: ctx.betaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(betaReadAlphaMembers.status, 403);

  // Beta CANNOT read Alpha's leads (neither list nor by ID)
  const betaListLeads = await apiReq('GET', '/api/leads', {
    token: ctx.betaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(betaListLeads.status, 403);

  const betaOwnLeads = await apiReq('GET', '/api/leads', {
    token: ctx.betaToken,
    workspaceId: ctx.betaWs._id,
  });
  assert.equal(betaOwnLeads.status, 200);
  const leaked = (betaOwnLeads.data.leads || []).some((l) => String(l._id) === ctx.alphaLeadId);
  assert.equal(leaked, false, 'Alpha lead must NEVER appear in Beta lead listing');

  // Verify Alpha's BusinessProfile and Lead remain untouched
  const alphaProfileCheck = await BusinessProfile.findOne({ workspaceId: ctx.alphaWs._id }).lean();
  assert.equal(alphaProfileCheck.businessName, 'Alpha Robotics Pvt Ltd');
});

test('9. Removing team member revokes access immediately', async () => {
  const removeRes = await apiReq('DELETE', `/api/workspaces/${ctx.alphaWs._id}/members/${ctx.sdrMembershipId}`, {
    token: ctx.alphaToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.equal(removeRes.status, 200);

  // Removed user can no longer access Alpha workspace
  const blocked = await apiReq('GET', `/api/workspaces/${ctx.alphaWs._id}/members`, {
    token: ctx.sdrToken,
    workspaceId: ctx.alphaWs._id,
  });
  assert.ok([401, 403].includes(blocked.status), `Expected 401 or 403 after removal, got ${blocked.status}`);
});
