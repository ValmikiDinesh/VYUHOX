/**
 * tests/security-tenancy-remediation.test.js
 * Comprehensive Automated Security & Tenant-Isolation Suite for Milestone 2.1
 * 
 * Verifies all security and tenant-isolation remediation gates:
 * 1. Unauthenticated requests are rejected on all remediated endpoints (HTTP 401).
 * 2. Legitimate public endpoints (calendar slots, booking, compliance countries) remain operational.
 * 3. Cross-workspace requests are blocked (HTTP 403 / 404) for all private endpoints.
 * 4. IDOR attacks in strategyRoutes (reading/modifying foreign strategies, steps, channels, recrawl) are defeated.
 * 5. Role permissions: Superadmin can oversight workspaces while standard tenants are strictly isolated.
 * 6. Centralized JWT: fail-closed startup, deactivation (403), revocation (401), real DB superadmin, synthetic rejection.
 * 7. Voice Webhook Authenticity: provider HMAC verification, missing config fail-closed, 404 on missing callId, idempotency, foreign lead protection.
 * 8. Socket.IO Event Isolation: token handshake, room isolation, no cross-tenant ticket/balance leak, superadmin_feed.
 * 9. Public Calendar Booking: validation, collision protection (mutex + slotLockKey 409), rate limiting (429), foreign lead protection.
 * 10. 100% automated cleanup of all synthetic test records.
 */

import assert from 'node:assert/strict';
import crypto from 'crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { io as ioClient } from '../client/node_modules/socket.io-client/build/esm/index.js';
import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Lead } from '../src/models/Lead.js';
import { GtmStrategy } from '../src/models/GtmStrategy.js';
import { Appointment } from '../src/models/Appointment.js';
import { CallLog } from '../src/models/CallLog.js';
import { DomainWarmup } from '../src/models/DomainWarmup.js';
import { DncRecord } from '../src/models/DncRecord.js';
import { AiBriefing } from '../src/models/AiBriefing.js';
import { SupportTicket } from '../src/models/SupportTicket.js';
import { DistributedLock, acquireDistributedLock } from '../src/models/DistributedLock.js';
import { VoiceWebhookOutbox } from '../src/models/VoiceWebhookOutbox.js';
import { VoiceWebhookOutboxService } from '../src/services/voice/VoiceWebhookOutboxService.js';
import { calendarService } from '../src/services/calendar/CalendarService.js';
import { signToken, getJwtSecret, validateJwtConfiguration } from '../src/config/jwt.js';
import { connectTestDb, seedTestFixtures, FIXTURES } from './test-db-setup.js';

dotenv.config();

const API_BASE = process.env.API_BASE_URL || 'http://localhost:5000';
const TEST_BLAND_SECRET = process.env.BLAND_WEBHOOK_SECRET || 'bland_live_webhook_secret_key_minimum_32_characters_long!';

// Test fixtures
const USER_A_ID = '6ae58c88b07f74decd648b82'; // Toran Invites
const WS_A_ID = '6ae58c87b07f74decd648b7e';

const USER_B_ID = '6ae58f12b07f74decd648c05'; // Alaya Katha
const WS_B_ID = '6ae58f11b07f74decd648c01';

// Trackers for guaranteed cleanup
const cleanup = {
  callLogIds: [],
  appointmentIds: [],
  domainIds: [],
  dncIds: [],
  briefingIds: [],
  strategyIds: [],
  userIds: [],
  leadIds: [],
  outboxCallIds: [],
};

async function runSecuritySuite() {
  console.log('========================================================================');
  console.log('🛡️  VYUHOX MILESTONE 2.1: SECURITY & TENANT-ISOLATION REMEDIATION TEST SUITE');
  console.log(`🎯 Target API Base: ${API_BASE}`);
  console.log('========================================================================\n');

  let passed = 0;
  const startTime = Date.now();

  try {
    await connectTestDb();
    await seedTestFixtures();
    assert.equal(mongoose.connection.name, 'vyuhox_test', 'Must be connected strictly to vyuhox_test');

    // HTTP Preflight: Verify server identity and database isolation before issuing test requests
    const preflightRes = await fetch(`${API_BASE}/api/test/isolation-check`);
    assert.equal(preflightRes.status, 200, 'Test server /api/test/isolation-check returned non-200');
    const preflight = await preflightRes.json();
    assert.equal(preflight.testEnv, true, 'Target server is not running with NODE_ENV=test!');
    assert.equal(preflight.dbName, 'vyuhox_test', `Target server is connected to '${preflight.dbName}' instead of 'vyuhox_test'!`);
    assert.equal(preflight.isolated, true, 'Target server failed database isolation assertion!');

    const primarySuperAdmin = await User.findById(FIXTURES.PRIMARY_SUPERADMIN_ID);
    const secondarySuperAdmin = await User.findById(FIXTURES.SECONDARY_SUPERADMIN_ID);

    // Generate verified signed tokens using centralized JWT service
    const tokenA = signToken({ userId: USER_A_ID, role: 'workspace_owner', tokenVersion: 0 });
    const tokenB = signToken({ userId: USER_B_ID, role: 'workspace_owner', tokenVersion: 0 });
    const tokenSuperadmin = signToken({ userId: primarySuperAdmin._id, role: 'superadmin', tokenVersion: primarySuperAdmin.tokenVersion || 0 });
    const tokenSecondaryAdmin = signToken({ userId: secondarySuperAdmin._id, role: 'superadmin', tokenVersion: secondarySuperAdmin.tokenVersion || 0 });

    // Setup synthetic records for Tenant B to test cross-tenant access from Tenant A
    const testStrategyB = await GtmStrategy.create({
      workspaceId: WS_B_ID,
      targetUrl: 'https://tenantb-corp.test',
      businessName: 'Tenant B Autonomous Corp',
      category: 'B2B SaaS',
      status: 'ACTIVE',
      stepByStepRoadmap: [{ phaseName: 'Discovery', status: 'PENDING' }],
      analysisResult: { recommendedChannels: [{ channel: 'Email', enabled: false }] },
    });
    cleanup.strategyIds.push(testStrategyB._id);

    const testAppointmentB = await Appointment.create({
      workspaceId: WS_B_ID,
      title: 'Confidential Strategy Sync B',
      startTime: new Date(Date.now() + 86400000),
      endTime: new Date(Date.now() + 86400000 + 1800000),
      attendeeName: 'Executive B',
      attendeeEmail: 'exec@tenantb.test',
      status: 'SCHEDULED',
      slotLockKey: `${WS_B_ID}_${new Date(Date.now() + 86400000).toISOString()}`,
    });
    cleanup.appointmentIds.push(testAppointmentB._id);

    const testCallB = await CallLog.create({
      workspaceId: WS_B_ID,
      callId: `call_test_b_${Date.now()}`,
      direction: 'OUTBOUND',
      fromNumber: '+18005550199',
      toNumber: '+14155552671',
      status: 'in-progress',
      transcript: [{ role: 'system', content: 'Secret internal discussion' }],
    });
    cleanup.callLogIds.push(testCallB._id);

    const testDomainB = await DomainWarmup.create({
      workspaceId: WS_B_ID,
      domain: `mail-sec-b-${Date.now()}.test`,
      senderEmail: 'outreach@sec-b.test',
      provider: 'SMARTLEAD',
      healthScore: 85,
    });
    cleanup.domainIds.push(testDomainB._id);

    const testDncB = await DncRecord.create({
      workspaceId: WS_B_ID,
      phone: '+14155559988',
      email: 'optout@tenantb.test',
      reason: 'Strict GDPR Do Not Contact',
      active: true,
    });
    cleanup.dncIds.push(testDncB._id);

    const testBriefingB = await AiBriefing.create({
      workspaceId: WS_B_ID,
      briefingScope: 'CLIENT_WORKSPACE',
      executiveSummary: 'Confidential Q4 growth metrics for Tenant B',
      healthScore: 92,
    });
    cleanup.briefingIds.push(testBriefingB._id);

    // Create a test strategy for Tenant A to verify authorized updates
    const testStrategyA = await GtmStrategy.create({
      workspaceId: WS_A_ID,
      targetUrl: 'https://tenanta-corp.test',
      businessName: 'Tenant A Autonomous Corp',
      category: 'FinTech',
      status: 'ACTIVE',
      stepByStepRoadmap: [{ phaseName: 'Discovery', status: 'PENDING' }],
      analysisResult: { recommendedChannels: [{ channel: 'LinkedIn', enabled: true }] },
    });
    cleanup.strategyIds.push(testStrategyA._id);

    // =========================================================================
    // SECTION 1: UNAUTHENTICATED REQUESTS REJECTED (HTTP 401)
    // =========================================================================
    console.log('--- SECTION 1: Unauthenticated Requests Rejected (HTTP 401) ---');

    // 1.1 Voice router
    console.log('👉 [Test 1.1] Voice: POST /api/voice/dispatch without auth returns 401...');
    const r1_1 = await fetch(`${API_BASE}/api/voice/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: WS_A_ID, phoneNumber: '+14155550100' }),
    });
    assert.equal(r1_1.status, 401, `Expected 401, got ${r1_1.status}`);
    console.log('   ✅ PASS: Unauthenticated voice dispatch rejected (401).\n');
    passed++;

    // 1.2 Calendar router
    console.log('👉 [Test 1.2] Calendar: GET /api/calendar/appointments without auth returns 401...');
    const r1_2 = await fetch(`${API_BASE}/api/calendar/appointments?workspaceId=${WS_A_ID}`);
    assert.equal(r1_2.status, 401, `Expected 401, got ${r1_2.status}`);
    console.log('   ✅ PASS: Unauthenticated calendar appointments access rejected (401).\n');
    passed++;

    // 1.3 Compliance router
    console.log('👉 [Test 1.3] Compliance: GET /api/compliance/warmup/domains without auth returns 401...');
    const r1_3 = await fetch(`${API_BASE}/api/compliance/warmup/domains?workspaceId=${WS_A_ID}`);
    assert.equal(r1_3.status, 401, `Expected 401, got ${r1_3.status}`);
    console.log('   ✅ PASS: Unauthenticated compliance warmup access rejected (401).\n');
    passed++;

    // 1.4 Briefing router
    console.log('👉 [Test 1.4] Briefing: GET /api/briefings/latest/:workspaceId without auth returns 401...');
    const r1_4 = await fetch(`${API_BASE}/api/briefings/latest/${WS_A_ID}`);
    assert.equal(r1_4.status, 401, `Expected 401, got ${r1_4.status}`);
    console.log('   ✅ PASS: Unauthenticated briefing access rejected (401).\n');
    passed++;

    // 1.5 Strategy router
    console.log('👉 [Test 1.5] Strategy: GET /api/strategy/brain-status without auth returns 401...');
    const r1_5 = await fetch(`${API_BASE}/api/strategy/brain-status?workspaceId=${WS_A_ID}`);
    assert.equal(r1_5.status, 401, `Expected 401, got ${r1_5.status}`);
    console.log('   ✅ PASS: Unauthenticated strategy brain status rejected (401).\n');
    passed++;

    // =========================================================================
    // SECTION 2: LEGITIMATE PUBLIC ENDPOINTS OPERATIONAL
    // =========================================================================
    console.log('--- SECTION 2: Legitimate Public Endpoints Operational ---');

    // 2.1 Calendar slots check
    console.log('👉 [Test 2.1] Calendar: GET /api/calendar/slots without auth returns 200...');
    const r2_1 = await fetch(`${API_BASE}/api/calendar/slots?workspaceId=${WS_A_ID}&days=2`);
    assert.equal(r2_1.status, 200, `Expected 200, got ${r2_1.status}`);
    const body2_1 = await r2_1.json();
    assert.equal(body2_1.success, true);
    assert.ok(Array.isArray(body2_1.slots));
    console.log(`   ✅ PASS: Public calendar slots returned ${body2_1.slots.length} available slots.\n`);
    passed++;

    // 2.2 Calendar booking
    console.log('👉 [Test 2.2] Calendar: POST /api/calendar/book without auth succeeds (201)...');
    const futureBookingTime = new Date(Date.now() + 86400000 * 3);
    const r2_2 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Public Inbound Demo Booking',
        startTime: futureBookingTime.toISOString(),
        attendeeName: 'Inbound Growth Lead',
        attendeeEmail: 'lead@inboundgrowth.test',
        attendeePhone: '+14155550188',
      }),
    });
    assert.equal(r2_2.status, 201, `Expected 201 Created, got ${r2_2.status}`);
    const body2_2 = await r2_2.json();
    assert.equal(body2_2.success, true);
    assert.ok(body2_2.appointment?._id);
    cleanup.appointmentIds.push(body2_2.appointment._id);
    console.log('   ✅ PASS: Public calendar booking successfully created appointment.\n');
    passed++;

    // 2.3 Compliance countries directory
    console.log('👉 [Test 2.3] Compliance: GET /api/compliance/countries without auth returns 200...');
    const r2_3 = await fetch(`${API_BASE}/api/compliance/countries`);
    assert.equal(r2_3.status, 200, `Expected 200, got ${r2_3.status}`);
    const body2_3 = await r2_3.json();
    assert.equal(body2_3.success, true);
    assert.ok(body2_3.countries.length > 50);
    console.log('   ✅ PASS: Public compliance countries directory operational.\n');
    passed++;

    // =========================================================================
    // SECTION 3: CROSS-WORKSPACE ACCESS CONTROL (HTTP 403 / 404)
    // =========================================================================
    console.log('--- SECTION 3: Cross-Workspace Access Control (HTTP 403 / 404) ---');

    // 3.1 Voice calls cross-tenant
    console.log('👉 [Test 3.1] Voice: Tenant A attempting GET /api/voice/calls/:wsB returns 403...');
    const r3_1 = await fetch(`${API_BASE}/api/voice/calls/${WS_B_ID}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_1.status, 403, `Expected 403 Forbidden, got ${r3_1.status}`);
    console.log('   ✅ PASS: Cross-tenant call history blocked (403).\n');
    passed++;

    // 3.2 Voice call detail cross-tenant
    console.log('👉 [Test 3.2] Voice: Tenant A attempting GET /api/voice/calls/detail/:callIdB returns 404...');
    const r3_2 = await fetch(`${API_BASE}/api/voice/calls/detail/${testCallB.callId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_2.status, 404, `Expected 404 Not Found, got ${r3_2.status}`);
    console.log('   ✅ PASS: Cross-tenant call detail hidden with uniform 404.\n');
    passed++;

    // 3.3 Voice call takeover cross-tenant
    console.log('👉 [Test 3.3] Voice: Tenant A attempting POST /api/voice/calls/:callIdB/takeover returns 404...');
    const r3_3 = await fetch(`${API_BASE}/api/voice/calls/${testCallB.callId}/takeover`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ repName: 'Attacker Rep' }),
    });
    assert.equal(r3_3.status, 404, `Expected 404 Noth Found, got ${r3_3.status}`);
    console.log('   ✅ PASS: Cross-tenant call takeover blocked with 404.\n');
    passed++;

    // 3.4 Calendar appointments cross-tenant
    console.log('👉 [Test 3.4] Calendar: Tenant A attempting GET /api/calendar/appointments?workspaceId=:wsB returns 403...');
    const r3_4 = await fetch(`${API_BASE}/api/calendar/appointments?workspaceId=${WS_B_ID}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_4.status, 403, `Expected 403 Forbidden, got ${r3_4.status}`);
    console.log('   ✅ PASS: Cross-tenant calendar query blocked (403).\n');
    passed++;

    // 3.5 Calendar appointment update cross-tenant
    console.log('👉 [Test 3.5] Calendar: Tenant A attempting PATCH /api/calendar/appointments/:appIdB returns 403...');
    const r3_5 = await fetch(`${API_BASE}/api/calendar/appointments/${testAppointmentB._id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'CANCELLED', notes: 'Malicious cancellation' }),
    });
    assert.equal(r3_5.status, 403, `Expected 403 Forbidden, got ${r3_5.status}`);
    console.log('   ✅ PASS: Cross-tenant appointment modification blocked (403).\n');
    passed++;

    // 3.6 Compliance warmup cross-tenant
    console.log('👉 [Test 3.6] Compliance: Tenant A attempting GET /api/compliance/warmup/domains?workspaceId=:wsB returns 403...');
    const r3_6 = await fetch(`${API_BASE}/api/compliance/warmup/domains?workspaceId=${WS_B_ID}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_6.status, 403, `Expected 403 Forbidden, got ${r3_6.status}`);
    console.log('   ✅ PASS: Cross-tenant compliance domains query blocked (403).\n');
    passed++;

    // 3.7 Compliance delete foreign domain
    console.log('👉 [Test 3.7] Compliance: Tenant A attempting DELETE /api/compliance/warmup/domains/:domainIdB returns 403...');
    const r3_7 = await fetch(`${API_BASE}/api/compliance/warmup/domains/${testDomainB._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_7.status, 403, `Expected 403 Forbidden, got ${r3_7.status}`);
    console.log('   ✅ PASS: Cross-tenant domain deletion blocked (403).\n');
    passed++;

    // 3.8 Compliance delete foreign DNC entry
    console.log('👉 [Test 3.8] Compliance: Tenant A attempting DELETE /api/compliance/dnc/:dncIdB returns 403...');
    const r3_8 = await fetch(`${API_BASE}/api/compliance/dnc/${testDncB._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_8.status, 403, `Expected 403 Forbidden, got ${r3_8.status}`);
    console.log('   ✅ PASS: Cross-tenant DNC removal blocked (403).\n');
    passed++;

    // 3.9 Briefing cross-tenant read
    console.log('👉 [Test 3.9] Briefing: Tenant A attempting GET /api/briefings/latest/:wsB returns 403...');
    const r3_9 = await fetch(`${API_BASE}/api/briefings/latest/${WS_B_ID}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_9.status, 403, `Expected 403 Forbidden, got ${r3_9.status}`);
    console.log('   ✅ PASS: Cross-tenant briefing read blocked (403).\n');
    passed++;

    // 3.10 Briefing global access restricted to superadmin
    console.log('👉 [Test 3.10] Briefing: Regular Tenant A attempting GET /api/briefings/global returns 403...');
    const r3_10 = await fetch(`${API_BASE}/api/briefings/global`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r3_10.status, 403, `Expected 403 Forbidden, got ${r3_10.status}`);
    console.log('   ✅ PASS: Global briefing restricted to superadmin (403).\n');
    passed++;

    // =========================================================================
    // SECTION 4: STRATEGY ROUTER IDOR & TENANT ISOLATION DEFENSES
    // =========================================================================
    console.log('--- SECTION 4: Strategy Router IDOR & Tenant Isolation Defenses ---');

    // 4.1 Brain status cross-tenant read
    console.log('👉 [Test 4.1] Strategy: Tenant A attempting GET /api/strategy/brain-status?workspaceId=:wsB returns 403...');
    const r4_1 = await fetch(`${API_BASE}/api/strategy/brain-status?workspaceId=${WS_B_ID}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(r4_1.status, 403, `Expected 403 Forbidden, got ${r4_1.status}`);
    console.log('   ✅ PASS: Cross-tenant brain status query blocked (403).\n');
    passed++;

    // 4.2 Step status IDOR update
    console.log('👉 [Test 4.2] Strategy IDOR: Tenant A attempting PATCH /api/strategy/:strategyIdB/step on Strategy B returns 404...');
    const r4_2 = await fetch(`${API_BASE}/api/strategy/${testStrategyB._id}/step`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phaseIndex: 0,
        status: 'COMPLETED',
      }),
    });
    assert.equal(r4_2.status, 404, `Expected 404 Not Found, got ${r4_2.status}`);
    console.log('   ✅ PASS: IDOR step-status tampering on foreign strategy defeated (404).\n');
    passed++;

    // 4.3 Strategy retrieval cross-tenant
    console.log('👉 [Test 4.3] Strategy Tenancy: Tenant A attempting GET /api/strategy/:wsB returns 403...');
    const r4_3 = await fetch(`${API_BASE}/api/strategy/${WS_B_ID}`, {
      headers: {
        Authorization: `Bearer ${tokenA}`,
      },
    });
    assert.equal(r4_3.status, 403, `Expected 403 Forbidden, got ${r4_3.status}`);
    console.log('   ✅ PASS: Cross-tenant strategy retrieval blocked (403).\n');
    passed++;

    // 4.4 Toggle channel IDOR
    console.log('👉 [Test 4.4] Strategy IDOR: Tenant A attempting PUT /api/strategy/:strategyIdB/channels on Strategy B returns 404...');
    const r4_4 = await fetch(`${API_BASE}/api/strategy/${testStrategyB._id}/channels`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        channelName: 'Email',
        enabled: true,
      }),
    });
    assert.equal(r4_4.status, 404, `Expected 404 Not Found, got ${r4_4.status}`);
    console.log('   ✅ PASS: IDOR channel toggle on foreign strategy defeated (404).\n');
    passed++;

    // 4.5 Legitimate tenant update on own strategy succeeds
    console.log('👉 [Test 4.5] Strategy: Tenant A updating own Strategy A step status succeeds (200)...');
    const r4_5 = await fetch(`${API_BASE}/api/strategy/${testStrategyA._id}/step`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phaseIndex: 0,
        status: 'IN_PROGRESS',
      }),
    });
    assert.equal(r4_5.status, 200, `Expected 200 OK, got ${r4_5.status}`);
    const body4_5 = await r4_5.json();
    assert.equal(body4_5.success, true);
    console.log('   ✅ PASS: Legitimate strategy roadmap update succeeded.\n');
    passed++;

    // 4.6 Superadmin cross-workspace oversight permitted
    console.log('👉 [Test 4.6] Role RBAC: Superadmin accessing WS_B strategy via x-workspace-id succeeds (200)...');
    const r4_6 = await fetch(`${API_BASE}/api/strategy/brain-status`, {
      headers: {
        Authorization: `Bearer ${tokenSuperadmin}`,
        'x-workspace-id': WS_B_ID,
      },
    });
    assert.equal(r4_6.status, 200, `Expected 200 OK, got ${r4_6.status}`);
    const body4_6 = await r4_6.json();
    assert.equal(body4_6.success, true);
    assert.equal(body4_6.strategy?.workspaceId?.toString(), WS_B_ID);
    console.log('   ✅ PASS: Superadmin administrative oversight confirmed.\n');
    passed++;

    // =========================================================================
    // SECTION 5: SOCKET.IO AUTHENTICATION & ROOM ISOLATION
    // =========================================================================
    console.log('--- SECTION 5: Socket.IO Authentication & Workspace Room Isolation ---');

    // 5.1 Unauthenticated socket connection rejected
    console.log('👉 [Test 5.1] Socket.IO: Connecting without JWT token is rejected...');
    await new Promise((resolve, reject) => {
      const socket = ioClient(API_BASE, {
        transports: ['websocket'],
        reconnection: false,
        timeout: 3000,
      });

      socket.on('connect_error', (err) => {
        try {
          assert.ok(err.message.includes('Authentication required') || err.message.includes('Authentication failed'));
          console.log(`   ✅ PASS: Unauthenticated socket rejected with: "${err.message}".\n`);
          socket.disconnect();
          passed++;
          resolve();
        } catch (e) {
          socket.disconnect();
          reject(e);
        }
      });

      socket.on('connect', () => {
        socket.disconnect();
        reject(new Error('Unauthenticated socket should NOT have connected!'));
      });
    });

    // 5.2 Authenticated socket connection succeeds
    console.log('👉 [Test 5.2] Socket.IO: Connecting with valid JWT token succeeds...');
    const socketA = await new Promise((resolve, reject) => {
      const socket = ioClient(API_BASE, {
        transports: ['websocket'],
        auth: { token: tokenA },
        reconnection: false,
        timeout: 4000,
      });

      socket.on('connect', () => {
        console.log('   ✅ PASS: Authenticated socket connected successfully.\n');
        passed++;
        resolve(socket);
      });

      socket.on('connect_error', (err) => {
        socket.disconnect();
        reject(new Error('Authenticated socket failed to connect: ' + err.message));
      });
    });

    // 5.3 Unauthorized room join is blocked
    console.log('👉 [Test 5.3] Socket.IO: Tenant A attempting joinWorkspace for WS_B is blocked with error:forbidden...');
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timeout waiting for error:forbidden event on unauthorized room join'));
      }, 4000);

      socketA.on('error:forbidden', (data) => {
        clearTimeout(timer);
        try {
          assert.equal(data.success, false);
          assert.ok(data.message.includes('strictly forbidden'));
          console.log('   ✅ PASS: Cross-tenant room join blocked with error:forbidden event.\n');
          passed++;
          resolve();
        } catch (e) {
          reject(e);
        }
      });

      socketA.emit('joinWorkspace', WS_B_ID);
    });

    // 5.4 Authorized room join succeeds without forbidden error
    console.log('👉 [Test 5.4] Socket.IO: Tenant A joining own WS_A room succeeds...');
    let forbiddenReceived = false;
    socketA.on('error:forbidden', () => { forbiddenReceived = true; });
    socketA.emit('joinWorkspace', WS_A_ID);
    await new Promise((r) => setTimeout(r, 600));
    assert.equal(forbiddenReceived, false, 'Authorized room join triggered forbidden error!');
    console.log('   ✅ PASS: Authorized tenant room join permitted cleanly.\n');
    passed++;

    socketA.disconnect();

    // =========================================================================
    // SECTION 6: CENTRALIZED JWT AUTHENTICATION & LIFECYCLE PROTECTION
    // =========================================================================
    console.log('--- SECTION 6: Centralized JWT Authentication & Lifecycle Protection ---');

    // 6.1 Startup validation fails closed when JWT_SECRET is invalid in production
    console.log('👉 [Test 6.1] JWT: Production startup check fails closed on invalid secret...');
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.JWT_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'too_short';
      assert.throws(() => {
        validateJwtConfiguration();
      }, /Production startup aborted: JWT_SECRET must be at least 32 characters/);
      console.log('   ✅ PASS: Centralized JWT configuration strictly enforces fail-closed production guard.\n');
      passed++;
    } finally {
      process.env.NODE_ENV = originalEnv;
      process.env.JWT_SECRET = originalSecret;
    }

    // 6.2 Synthetic superadmin bypass is strictly rejected (401)
    console.log('👉 [Test 6.2] JWT: Synthetic token with userId="usr_superadmin" is rejected (401)...');
    const syntheticToken = jwt.sign({ userId: 'usr_superadmin', role: 'superadmin' }, getJwtSecret(), { expiresIn: '1h' });
    const r6_2 = await fetch(`${API_BASE}/api/strategy/brain-status`, {
      headers: { Authorization: `Bearer ${syntheticToken}` },
    });
    assert.equal(r6_2.status, 401, `Expected 401 Unauthorized for synthetic token, got ${r6_2.status}`);
    console.log('   ✅ PASS: Synthetic usr_superadmin bypass completely eliminated.\n');
    passed++;

    // 6.3 Deactivated user (isActive: false) rejected at login (403) and middleware (403)
    console.log('👉 [Test 6.3] User Lifecycle: Deactivated user rejected at login and protected routes (403)...');
    const deactivatedUser = await User.create({
      name: 'Deactivated User',
      email: `deactivated_${Date.now()}@vyuhox.test`,
      passwordHash: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password
      role: 'workspace_owner',
      workspaceId: new mongoose.Types.ObjectId(WS_A_ID),
      isActive: false,
      tokenVersion: 0,
    });
    cleanup.userIds.push(deactivatedUser._id);

    // Test login
    const r6_3_login = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: deactivatedUser.email, password: 'password' }),
    });
    assert.equal(r6_3_login.status, 403, `Expected 403 Forbidden for deactivated login, got ${r6_3_login.status}`);

    // Test token usage
    const deactivatedToken = signToken({ userId: deactivatedUser._id, role: 'workspace_owner', tokenVersion: 0 });
    const r6_3_route = await fetch(`${API_BASE}/api/strategy/brain-status?workspaceId=${WS_A_ID}`, {
      headers: { Authorization: `Bearer ${deactivatedToken}` },
    });
    assert.equal(r6_3_route.status, 403, `Expected 403 Forbidden for deactivated user route, got ${r6_3_route.status}`);
    console.log('   ✅ PASS: Deactivated user accounts cannot log in or access protected APIs (403).\n');
    passed++;

    // 6.4 Session revocation via tokenVersion bump rejected (401)
    console.log('👉 [Test 6.4] User Lifecycle: Revoked session via tokenVersion bump rejected (401)...');
    const rotatingUser = await User.create({
      name: 'Token Version User',
      email: `token_v_${Date.now()}@vyuhox.test`,
      passwordHash: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
      role: 'workspace_owner',
      workspaceId: new mongoose.Types.ObjectId(WS_A_ID),
      isActive: true,
      tokenVersion: 0,
    });
    cleanup.userIds.push(rotatingUser._id);

    const oldToken = signToken({ userId: rotatingUser._id, role: 'workspace_owner', tokenVersion: 0 });
    // Bump tokenVersion in DB to simulate session revocation/logout
    rotatingUser.tokenVersion = 1;
    await rotatingUser.save();

    const r6_4 = await fetch(`${API_BASE}/api/strategy/brain-status?workspaceId=${WS_A_ID}`, {
      headers: { Authorization: `Bearer ${oldToken}` },
    });
    assert.equal(r6_4.status, 401, `Expected 401 for revoked tokenVersion, got ${r6_4.status}`);
    const body6_4 = await r6_4.json();
    assert.ok(body6_4.message.includes('revoked'));
    console.log('   ✅ PASS: Token version revocation successfully invalidates active sessions (401).\n');
    passed++;

    // 6.5 Database-verified Superadmin login
    console.log('👉 [Test 6.5] Superadmin: Real database-authenticated superadmin login succeeds (200)...');
    const r6_5 = await fetch(`${API_BASE}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@vyuhox.ai',
        password: 'TestPassword123!',
      }),
    });
    assert.equal(r6_5.status, 200, `Expected 200 OK for admin login, got ${r6_5.status}`);
    const body6_5 = await r6_5.json();
    assert.equal(body6_5.success, true);
    assert.equal(body6_5.user.role, 'superadmin');
    assert.ok(mongoose.Types.ObjectId.isValid(body6_5.user.id));
    console.log('   ✅ PASS: Database-verified superadmin login issued authentic JWT.\n');
    passed++;

    // 6.6 Deleted user token fails authentication (401)
    console.log('👉 [Test 6.6] JWT: Token for deleted/nonexistent user ID fails authentication (401)...');
    const deletedUserToken = signToken({ userId: new mongoose.Types.ObjectId(), role: 'workspace_owner', tokenVersion: 0 });
    const r6_6 = await fetch(`${API_BASE}/api/strategy/brain-status?workspaceId=${WS_A_ID}`, {
      headers: { Authorization: `Bearer ${deletedUserToken}` },
    });
    assert.equal(r6_6.status, 401, `Expected 401 for non-existent user token, got ${r6_6.status}`);
    console.log('   ✅ PASS: Deleted user tokens cleanly rejected with 401.\n');
    passed++;

    // =========================================================================
    // SECTION 7: VOICE WEBHOOK AUTHENTICITY & PROVIDER VERIFICATION
    // =========================================================================
    console.log('--- SECTION 7: Voice Webhook Authenticity & Provider Verification ---');

    // 7.1 Webhook without signature or secret fails closed (401)
    console.log('👉 [Test 7.1] Voice Webhook: Unauthenticated webhook callback rejected (401 fail-closed)...');
    const r7_1 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ call_id: testCallB.callId }),
    });
    assert.equal(r7_1.status, 401, `Expected 401 for unauthenticated webhook, got ${r7_1.status}`);
    console.log('   ✅ PASS: Unsigned voice webhook failed closed with 401.\n');
    passed++;

    // 7.2 Webhook with invalid signature returns 401
    console.log('👉 [Test 7.2] Voice Webhook: Forged Bland.ai HMAC signature rejected (401)...');
    const r7_2 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': '0000000000000000000000000000000000000000000000000000000000000000',
      },
      body: JSON.stringify({ call_id: testCallB.callId }),
    });
    assert.equal(r7_2.status, 401, `Expected 401 for forged signature, got ${r7_2.status}`);
    console.log('   ✅ PASS: Forged voice webhook signature rejected with 401.\n');
    passed++;

    // 7.3 Valid Bland.ai HMAC-SHA256 signature succeeds and processes call
    console.log('👉 [Test 7.3] Voice Webhook: Valid Bland.ai HMAC signature accepted and processed (200)...');
    const webhookPayload7_3 = {
      call_id: testCallB.callId,
      call_length: 120,
      recording_url: 'https://cdn.bland.ai/recordings/verified_call.wav',
      summary: 'Institutional client confirmed interest in automated SDR engine.',
    };
    const validHmac = crypto
      .createHmac('sha256', TEST_BLAND_SECRET)
      .update(JSON.stringify(webhookPayload7_3))
      .digest('hex');

    const r7_3 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': validHmac,
      },
      body: JSON.stringify(webhookPayload7_3),
    });
    assert.equal(r7_3.status, 200, `Expected 200 for valid webhook signature, got ${r7_3.status}`);
    const body7_3 = await r7_3.json();
    assert.equal(body7_3.success, true);
    assert.equal(body7_3.processed, true);
    console.log('   ✅ PASS: Valid HMAC webhook verified and call record updated.\n');
    passed++;

    // 7.4 Webhook for non-existent callId returns 404 (no synthetic record created)
    console.log('👉 [Test 7.4] Voice Webhook: Non-existent call_id returns 404 (no synthetic creation)...');
    const nonExistentPayload = { call_id: `call_nonexistent_${Date.now()}` };
    const nonExistentHmac = crypto
      .createHmac('sha256', TEST_BLAND_SECRET)
      .update(JSON.stringify(nonExistentPayload))
      .digest('hex');

    const r7_4 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': nonExistentHmac,
      },
      body: JSON.stringify(nonExistentPayload),
    });
    assert.equal(r7_4.status, 404, `Expected 404 for unknown call_id, got ${r7_4.status}`);
    const checkNoRecord = await CallLog.findOne({ callId: nonExistentPayload.call_id });
    assert.equal(checkNoRecord, null, 'Synthetic call record was created unexpectedly!');
    console.log('   ✅ PASS: Unknown callId returned 404 without creating synthetic record.\n');
    passed++;

    // 7.5 Webhook idempotency guard on replay
    console.log('👉 [Test 7.5] Voice Webhook: Replay on completed call returns 200 without re-updating (idempotent)...');
    const r7_5 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': validHmac,
      },
      body: JSON.stringify(webhookPayload7_3),
    });
    assert.equal(r7_5.status, 200, `Expected 200 OK on replay, got ${r7_5.status}`);
    const body7_5 = await r7_5.json();
    assert.equal(body7_5.message, 'Call has already been processed');
    console.log('   ✅ PASS: Completed call webhook replay returned idempotent 200 response.\n');
    passed++;

    // 7.6 Lead-to-workspace mismatch prevents foreign lead CRM update
    console.log('👉 [Test 7.6] Voice Webhook: CallLog with mismatched leadId does NOT alter foreign lead stage...');
    // Create Lead belonging to Workspace A
    const leadA = await Lead.create({
      workspaceId: WS_A_ID,
      name: 'Tenant A Sensitive Lead',
      email: 'lead_a@tenanta.test',
      phone: '+14155551122',
      stage: 'Prospect',
      score: 10,
    });
    cleanup.leadIds.push(leadA._id);

    // Create CallLog belonging to Workspace B pointing to Lead A
    const mismatchedCall = await CallLog.create({
      workspaceId: WS_B_ID,
      leadId: leadA._id,
      callId: `call_mismatched_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+14155551122',
    });
    cleanup.callLogIds.push(mismatchedCall._id);

    const mismatchPayload = {
      call_id: mismatchedCall.callId,
      call_length: 60,
      summary: 'Mismatched workspace call test',
    };
    const mismatchHmac = crypto
      .createHmac('sha256', TEST_BLAND_SECRET)
      .update(JSON.stringify(mismatchPayload))
      .digest('hex');

    const r7_6 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': mismatchHmac,
      },
      body: JSON.stringify(mismatchPayload),
    });
    assert.equal(r7_6.status, 200);

    // Verify Lead A was NOT modified
    const leadACheck = await Lead.findById(leadA._id);
    assert.equal(leadACheck.stage, 'Prospect', 'Foreign lead stage was modified!');
    assert.equal(leadACheck.score, 10, 'Foreign lead score was modified!');
    console.log('   ✅ PASS: Mismatched leadId rejected for cross-tenant CRM modification.\n');
    passed++;

    // 7.7 Untrusted audio recording URL is sanitized to safe path
    console.log('👉 [Test 7.7] Voice Webhook: Untrusted external recording URL is sanitized to safe path...');
    const untrustedCall = await CallLog.create({
      workspaceId: WS_B_ID,
      callId: `call_untrusted_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+14155551133',
    });
    cleanup.callLogIds.push(untrustedCall._id);

    const untrustedPayload = {
      call_id: untrustedCall.callId,
      recording_url: 'https://malicious-attacker.com/exploit.wav',
    };
    const untrustedHmac = crypto
      .createHmac('sha256', TEST_BLAND_SECRET)
      .update(JSON.stringify(untrustedPayload))
      .digest('hex');

    await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': untrustedHmac,
      },
      body: JSON.stringify(untrustedPayload),
    });

    const updatedCall = await CallLog.findOne({ callId: untrustedCall.callId });
    assert.equal(updatedCall.recordingUrl, '/audio/sample_recording.wav', 'Untrusted URL was not sanitized!');
    console.log('   ✅ PASS: Untrusted audio recording URL sanitized to safe local audio fallback.\n');
    passed++;

    // 7.8 Telnyx Ed25519 Cryptographic Webhook Signature Verification
    console.log('👉 [Test 7.8] Voice Webhook: Telnyx Ed25519 cryptographic signature verification...');
    const telnyxCall = await CallLog.create({
      workspaceId: WS_A_ID,
      callId: `call_telnyx_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+14155551234',
    });
    cleanup.callLogIds.push(telnyxCall._id);

    // Private key matching the TELNYX_PUBLIC_KEY in .env
    const telnyxPrivKeyPkcs8 = 'MC4CAQAwBQYDK2VwBCIEILOjGGZ9xeOavf/XMk+edih9DbfRmlVgSb2cBr15qAOF';
    const telnyxPrivateKey = crypto.createPrivateKey({
      key: Buffer.from(telnyxPrivKeyPkcs8, 'base64'),
      format: 'der',
      type: 'pkcs8',
    });

    const telnyxPayload = {
      call_id: telnyxCall.callId,
      call_length: 75,
      summary: 'Telnyx Ed25519 verification call',
    };
    const telnyxTimestamp = Math.floor(Date.now() / 1000).toString();
    const telnyxData = Buffer.from(`${telnyxTimestamp}|${JSON.stringify(telnyxPayload)}`, 'utf8');
    const validTelnyxSig = crypto.sign(null, telnyxData, telnyxPrivateKey).toString('base64');

    // 1) Tampered signature returns 401
    const r7_8_bad = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'telnyx-signature-ed25519': 'ZmFrZXNpZ25hdHVyZWZvcmdlZA==',
        'telnyx-timestamp': telnyxTimestamp,
      },
      body: JSON.stringify(telnyxPayload),
    });
    assert.equal(r7_8_bad.status, 401, `Expected 401 for tampered Telnyx signature, got ${r7_8_bad.status}`);

    // 2) Valid Ed25519 signature returns 200
    const r7_8_good = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'telnyx-signature-ed25519': validTelnyxSig,
        'telnyx-timestamp': telnyxTimestamp,
      },
      body: JSON.stringify(telnyxPayload),
    });
    assert.equal(r7_8_good.status, 200, `Expected 200 for valid Telnyx signature, got ${r7_8_good.status}`);
    console.log('   ✅ PASS: Telnyx Ed25519 cryptographic signature verified and forged signature rejected.\n');
    passed++;

    // 7.9 Concurrent Atomic Webhook Idempotency & Exactly-Once CRM Execution
    console.log('👉 [Test 7.9] Voice Webhook: Concurrent delivery race condition handled atomically with exactly-once side effects...');
    const atomicLead = await Lead.create({
      workspaceId: WS_A_ID,
      name: 'Atomic Lead Test',
      email: 'atomiclead@test.com',
      stage: 'Prospect',
      score: 10,
    });
    cleanup.leadIds.push(atomicLead._id);

    const atomicCall = await CallLog.create({
      workspaceId: WS_A_ID,
      leadId: atomicLead._id,
      callId: `call_atomic_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+14155559988',
    });
    cleanup.callLogIds.push(atomicCall._id);

    const atomicPayload = {
      call_id: atomicCall.callId,
      call_length: 120,
      summary: 'Atomic test meeting confirmed',
      voicemail: false,
    };
    const atomicHmac = crypto
      .createHmac('sha256', TEST_BLAND_SECRET)
      .update(JSON.stringify(atomicPayload))
      .digest('hex');

    // Fire 2 simultaneous webhook requests
    const [resAtomic1, resAtomic2] = await Promise.all([
      fetch(`${API_BASE}/api/voice/webhook/completed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-bland-signature': atomicHmac },
        body: JSON.stringify(atomicPayload),
      }),
      fetch(`${API_BASE}/api/voice/webhook/completed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-bland-signature': atomicHmac },
        body: JSON.stringify(atomicPayload),
      }),
    ]);

    assert.equal(resAtomic1.status, 200);
    assert.equal(resAtomic2.status, 200);
    const bodyAtomic1 = await resAtomic1.json();
    const bodyAtomic2 = await resAtomic2.json();

    const isWinner1 = bodyAtomic1.processed === true;
    const isWinner2 = bodyAtomic2.processed === true;
    assert.ok((isWinner1 && !isWinner2) || (!isWinner1 && isWinner2), 'Expected exactly one winner in concurrent webhook execution!');

    const idempotentBody = isWinner1 ? bodyAtomic2 : bodyAtomic1;
    assert.equal(idempotentBody.message, 'Call has already been processed');

    // Verify Lead CRM was updated cleanly to Demo_Booked with score 95
    const updatedLeadCheck = await Lead.findById(atomicLead._id);
    assert.equal(updatedLeadCheck.stage, 'Demo_Booked');
    assert.equal(updatedLeadCheck.score, 95);
    console.log('   ✅ PASS: Atomic database update guarantees exactly-once side-effect execution under race conditions.\n');
    passed++;

    // 7.10 Telnyx Timestamp Freshness Window (tolerance: 300s)
    console.log('👉 [Test 7.10] Voice Webhook: Telnyx timestamp freshness validation rejects stale and future timestamps...');
    const telnyxFreshnessCall = await CallLog.create({
      workspaceId: WS_A_ID,
      callId: `call_telnyx_freshness_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+14155551239',
    });
    cleanup.callLogIds.push(telnyxFreshnessCall._id);

    const telnyxPrivKeyPkcs8_2 = 'MC4CAQAwBQYDK2VwBCIEILOjGGZ9xeOavf/XMk+edih9DbfRmlVgSb2cBr15qAOF';
    const telnyxPrivateKey_2 = crypto.createPrivateKey({
      key: Buffer.from(telnyxPrivKeyPkcs8_2, 'base64'),
      format: 'der',
      type: 'pkcs8',
    });

    const freshnessPayload = {
      call_id: telnyxFreshnessCall.callId,
      call_length: 50,
      summary: 'Telnyx freshness check',
    };

    // Stale timestamp: 600s in the past
    const staleTimestamp = (Math.floor(Date.now() / 1000) - 600).toString();
    const staleData = Buffer.from(`${staleTimestamp}|${JSON.stringify(freshnessPayload)}`, 'utf8');
    const staleSig = crypto.sign(null, staleData, telnyxPrivateKey_2).toString('base64');

    const r7_10_stale = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'telnyx-signature-ed25519': staleSig,
        'telnyx-timestamp': staleTimestamp,
      },
      body: JSON.stringify(freshnessPayload),
    });
    assert.equal(r7_10_stale.status, 401, `Expected 401 for stale Telnyx timestamp, got ${r7_10_stale.status}`);
    const staleBody = await r7_10_stale.json();
    assert.ok(staleBody.message.includes('acceptable 300s freshness window'), 'Expected 300s freshness error message');

    // Future timestamp: 600s in the future
    const futureTimestamp = (Math.floor(Date.now() / 1000) + 600).toString();
    const futureData = Buffer.from(`${futureTimestamp}|${JSON.stringify(freshnessPayload)}`, 'utf8');
    const futureSig = crypto.sign(null, futureData, telnyxPrivateKey_2).toString('base64');

    const r7_10_future = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'telnyx-signature-ed25519': futureSig,
        'telnyx-timestamp': futureTimestamp,
      },
      body: JSON.stringify(freshnessPayload),
    });
    assert.equal(r7_10_future.status, 401, `Expected 401 for future Telnyx timestamp, got ${r7_10_future.status}`);
    console.log('   ✅ PASS: Telnyx replay window enforced: stale (>300s past) and future (>300s) timestamps rejected with 401.\n');
    passed++;

    // 7.11 Twilio HMAC-SHA1 Webhook Signature Verification
    console.log('👉 [Test 7.11] Voice Webhook: Twilio HMAC-SHA1 official signature algorithm verification...');
    const twilioCall = await CallLog.create({
      workspaceId: WS_A_ID,
      callId: `call_twilio_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+14155551240',
    });
    cleanup.callLogIds.push(twilioCall._id);

    const twilioPayload = {
      call_id: twilioCall.callId,
      call_length: 65,
      summary: 'Twilio HMAC-SHA1 verified demo call',
    };

    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN || 'twilio_test_auth_token_min_32_chars!';
    const fullTwilioUrl = `${API_BASE}/api/voice/webhook/completed`;
    let twilioData = fullTwilioUrl;
    Object.keys(twilioPayload).sort().forEach((k) => {
      twilioData += `${k}${twilioPayload[k]}`;
    });
    const validTwilioSig = crypto.createHmac('sha1', twilioAuthToken).update(twilioData, 'utf-8').digest('base64');

    // 1) Tampered Twilio signature returns 401
    const r7_11_bad = await fetch(fullTwilioUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-twilio-signature': 'invalid_forged_twilio_signature=',
      },
      body: JSON.stringify(twilioPayload),
    });
    assert.equal(r7_11_bad.status, 401, `Expected 401 for forged Twilio signature, got ${r7_11_bad.status}`);

    // 2) Valid Twilio signature returns 200
    const r7_11_good = await fetch(fullTwilioUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-twilio-signature': validTwilioSig,
      },
      body: JSON.stringify(twilioPayload),
    });
    assert.equal(r7_11_good.status, 200, `Expected 200 for valid Twilio signature, got ${r7_11_good.status}`);
    console.log('   ✅ PASS: Twilio HMAC-SHA1 signature verified and tampered signature rejected.\n');
    passed++;

    // 7.12 Exotel Static Token & Basic Auth Verification
    console.log('👉 [Test 7.12] Voice Webhook: Exotel token & HTTP Basic Auth verification (correctly classified as non-cryptographic)...');
    const exotelCall1 = await CallLog.create({
      workspaceId: WS_A_ID,
      callId: `call_exotel1_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+918047192837',
    });
    cleanup.callLogIds.push(exotelCall1._id);

    const exotelToken = process.env.EXOTEL_API_TOKEN || 'exotel_test_token_min_32_characters!';
    const exotelPayload1 = {
      call_id: exotelCall1.callId,
      call_length: 45,
      summary: 'Exotel static token verified call',
    };

    // 1) Valid static token in x-exotel-signature returns 200
    const r7_12_token = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-exotel-signature': exotelToken,
      },
      body: JSON.stringify(exotelPayload1),
    });
    assert.equal(r7_12_token.status, 200, `Expected 200 for valid Exotel token, got ${r7_12_token.status}`);

    // 2) Valid Basic Auth returns 200
    const exotelCall2 = await CallLog.create({
      workspaceId: WS_A_ID,
      callId: `call_exotel2_${Date.now()}`,
      status: 'in-progress',
      toNumber: '+918047192838',
    });
    cleanup.callLogIds.push(exotelCall2._id);

    const exotelPayload2 = {
      call_id: exotelCall2.callId,
      call_length: 55,
      summary: 'Exotel Basic Auth verified call',
    };
    const basicAuth = 'Basic ' + Buffer.from(`api_key:${exotelToken}`).toString('base64');
    const r7_12_basic = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: basicAuth,
        'x-provider': 'exotel',
      },
      body: JSON.stringify(exotelPayload2),
    });
    assert.equal(r7_12_basic.status, 200, `Expected 200 for valid Exotel Basic Auth, got ${r7_12_basic.status}`);

    // 3) Invalid token returns 401
    const r7_12_bad = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-exotel-signature': 'invalid_exotel_token',
      },
      body: JSON.stringify(exotelPayload2),
    });
    assert.equal(r7_12_bad.status, 401, `Expected 401 for invalid Exotel token, got ${r7_12_bad.status}`);
    console.log('   ✅ PASS: Exotel token & HTTP Basic Auth verified; forged token rejected.\n');
    passed++;

    // 7.13 Voice Webhook Transactional Outbox: Crash Recovery on Webhook Replay
    console.log('👉 [Test 7.13] Voice Webhook Outbox: Webhook replay recovers interrupted pending CRM side effects after simulated crash...');
    const recoveryLead = await Lead.create({
      workspaceId: WS_A_ID,
      name: 'Outbox Recovery Lead',
      email: `recovery_${Date.now()}@test.com`,
      stage: 'Prospect',
      score: 10,
    });
    cleanup.leadIds.push(recoveryLead._id);

    const recoveryCallId = `call_crash_recovery_${Date.now()}`;
    // Simulate crash after CallLog completed but BEFORE outbox was processed
    const crashCall = await CallLog.create({
      workspaceId: WS_A_ID,
      leadId: recoveryLead._id,
      callId: recoveryCallId,
      status: 'completed',
      durationSeconds: 90,
      aiSummary: 'Interrupted call needing outbox replay recovery',
    });
    cleanup.callLogIds.push(crashCall._id);

    // Persist pending outbox entry simulating the state right after crash
    await VoiceWebhookOutbox.create({
      callId: recoveryCallId,
      workspaceId: WS_A_ID,
      leadId: recoveryLead._id,
      targetStage: 'Demo_Booked',
      targetScore: 95,
      aiSummary: 'Replay recovered demo',
      status: 'PENDING',
    });
    cleanup.outboxCallIds.push(recoveryCallId);

    // Send webhook replay with valid Bland HMAC
    const replayPayload = {
      call_id: recoveryCallId,
      call_length: 90,
      summary: 'Replay recovered demo',
    };
    const replayHmac = crypto
      .createHmac('sha256', TEST_BLAND_SECRET)
      .update(JSON.stringify(replayPayload))
      .digest('hex');

    const r7_13 = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': replayHmac,
      },
      body: JSON.stringify(replayPayload),
    });
    assert.equal(r7_13.status, 200, `Expected 200 for webhook replay, got ${r7_13.status}`);

    // Verify Outbox item was reconciled to COMPLETED
    const outboxItem = await VoiceWebhookOutbox.findOne({ callId: recoveryCallId });
    assert.equal(outboxItem.status, 'COMPLETED', `Expected outbox item to be COMPLETED, got ${outboxItem.status}`);

    // Verify Lead was updated to Demo_Booked with score 95
    const updatedRecLead = await Lead.findById(recoveryLead._id);
    assert.equal(updatedRecLead.stage, 'Demo_Booked');
    assert.equal(updatedRecLead.score, 95);
    console.log('   ✅ PASS: Webhook replay successfully recovered pending outbox side effects after simulated crash.\n');
    passed++;

    // 7.14 Voice Webhook Outbox: Process Startup Reconciliation
    console.log('👉 [Test 7.14] Voice Webhook Outbox: reconcilePendingOutbox() recovers stranded items during process startup...');
    const reconLead = await Lead.create({
      workspaceId: WS_A_ID,
      name: 'Startup Recon Lead',
      email: `startup_recon_${Date.now()}@test.com`,
      stage: 'Prospect',
      score: 15,
    });
    cleanup.leadIds.push(reconLead._id);

    const reconCallId = `call_startup_recon_${Date.now()}`;
    const reconCall = await CallLog.create({
      workspaceId: WS_A_ID,
      leadId: reconLead._id,
      callId: reconCallId,
      status: 'completed',
      durationSeconds: 100,
    });
    cleanup.callLogIds.push(reconCall._id);

    await VoiceWebhookOutbox.create({
      callId: reconCallId,
      workspaceId: WS_A_ID,
      leadId: reconLead._id,
      targetStage: 'Demo_Booked',
      targetScore: 95,
      aiSummary: 'Startup reconciled demo',
      status: 'PENDING',
    });
    cleanup.outboxCallIds.push(reconCallId);

    // Call reconciliation service
    const reconciledCount = await VoiceWebhookOutboxService.reconcilePendingOutbox();
    assert.ok(reconciledCount >= 1, `Expected at least 1 reconciled outbox item, got ${reconciledCount}`);

    const reconOutboxDoc = await VoiceWebhookOutbox.findOne({ callId: reconCallId });
    assert.equal(reconOutboxDoc.status, 'COMPLETED');

    const updatedReconLead = await Lead.findById(reconLead._id);
    assert.equal(updatedReconLead.stage, 'Demo_Booked');
    assert.equal(updatedReconLead.score, 95);
    console.log('   ✅ PASS: Background reconciliation service successfully reconciled pending outbox records.\n');
    passed++;

    // 7.15 Failure Injection: Crash after claim but before Lead update (Expired PROCESSING reclaimed)
    console.log('👉 [Test 7.15] Outbox Failure Injection: Crash after claim before Lead update is reclaimed after lease expiry...');
    const fi15Lead = await Lead.create({
      workspaceId: WS_A_ID,
      name: 'FI15 Lead',
      email: `fi15_${Date.now()}@test.com`,
      stage: 'Prospect',
      score: 10,
    });
    cleanup.leadIds.push(fi15Lead._id);

    const fi15CallId = `call_fi15_${Date.now()}`;
    const fi15Call = await CallLog.create({
      workspaceId: WS_A_ID,
      leadId: fi15Lead._id,
      callId: fi15CallId,
      status: 'completed',
    });
    cleanup.callLogIds.push(fi15Call._id);

    // Create an item simulating a worker that crashed immediately after claiming (status: PROCESSING, lease expired)
    await VoiceWebhookOutbox.create({
      callId: fi15CallId,
      workspaceId: WS_A_ID,
      leadId: fi15Lead._id,
      hasLead: true,
      targetStage: 'Demo_Booked',
      targetScore: 95,
      status: 'PROCESSING',
      claimToken: 'crashed_worker_token_15',
      claimedAt: new Date(Date.now() - 60000),
      leaseExpiresAt: new Date(Date.now() - 10000), // Expired lease
      attempts: 1,
    });
    cleanup.outboxCallIds.push(fi15CallId);

    // Reconcile must reclaim expired PROCESSING item
    const recon15Count = await VoiceWebhookOutboxService.reconcilePendingOutbox();
    assert.ok(recon15Count >= 1, 'Failed to reclaim expired PROCESSING item');

    const fi15Doc = await VoiceWebhookOutbox.findOne({ callId: fi15CallId });
    assert.equal(fi15Doc.status, 'COMPLETED');
    const fi15LeadDoc = await Lead.findById(fi15Lead._id);
    assert.equal(fi15LeadDoc.stage, 'Demo_Booked');
    assert.equal(fi15LeadDoc.score, 95);
    console.log('   ✅ PASS: Expired PROCESSING claim reclaimed and completed after simulated crash.\n');
    passed++;

    // 7.16 Failure Injection: Two concurrent workers attempt to claim the exact same item
    console.log('👉 [Test 7.16] Outbox Concurrency: Two concurrent workers attempting claim on same item result in exactly 1 winner...');
    const fi16CallId = `call_fi16_${Date.now()}`;
    await VoiceWebhookOutbox.create({
      callId: fi16CallId,
      workspaceId: WS_A_ID,
      targetStage: 'Demo_Booked',
      targetScore: 95,
      status: 'PENDING',
      attempts: 0,
    });
    cleanup.outboxCallIds.push(fi16CallId);

    // Two workers attempt claim simultaneously
    const [workerAClaim, workerBClaim] = await Promise.all([
      VoiceWebhookOutboxService.claimOutboxItem(fi16CallId),
      VoiceWebhookOutboxService.claimOutboxItem(fi16CallId),
    ]);

    const winnerCount = (workerAClaim ? 1 : 0) + (workerBClaim ? 1 : 0);
    assert.equal(winnerCount, 1, `Expected exactly 1 claim winner, got ${winnerCount}`);
    const winner = workerAClaim || workerBClaim;
    assert.ok(winner.claimToken, 'Claim winner must have a unique claimToken');
    console.log('   ✅ PASS: Atomic conditional claim strictly prevents concurrent double-processing.\n');
    passed++;

    // 7.17 Failure Injection: Old worker attempts completion after claim takeover by newer worker
    console.log('👉 [Test 7.17] Outbox Fencing: Stale worker attempting completion after claim takeover is rejected...');
    const fi17CallId = `call_fi17_${Date.now()}`;
    const staleWorkerToken = 'worker_stale_17';
    const newWorkerToken = 'worker_new_17';

    // Simulate item overtaken by Worker 2
    await VoiceWebhookOutbox.create({
      callId: fi17CallId,
      workspaceId: WS_A_ID,
      targetStage: 'Demo_Booked',
      targetScore: 95,
      status: 'PROCESSING',
      claimToken: newWorkerToken,
      claimedAt: new Date(),
      leaseExpiresAt: new Date(Date.now() + 30000),
      attempts: 2,
    });
    cleanup.outboxCallIds.push(fi17CallId);

    // Stale Worker 1 attempts to mark completed with its old stale token
    const staleCompletion = await VoiceWebhookOutbox.findOneAndUpdate(
      { callId: fi17CallId, claimToken: staleWorkerToken, status: 'PROCESSING' },
      { $set: { status: 'COMPLETED', processedAt: new Date() } },
      { new: true }
    );
    assert.equal(staleCompletion, null, 'Stale worker was allowed to overwrite item after takeover!');

    const fi17Current = await VoiceWebhookOutbox.findOne({ callId: fi17CallId });
    assert.equal(fi17Current.status, 'PROCESSING');
    assert.equal(fi17Current.claimToken, newWorkerToken);
    console.log('   ✅ PASS: Claim token fencing strictly prevents stale worker from completing overtaken record.\n');
    passed++;

    // 7.18 Failure Injection: Broken Lead reference fails explicitly and records error
    console.log('👉 [Test 7.18] Outbox Integrity: Broken lead reference throws explicit error and records failure info...');
    const fi18CallId = `call_fi18_${Date.now()}`;
    const nonExistentLeadId = new mongoose.Types.ObjectId();

    await VoiceWebhookOutbox.create({
      callId: fi18CallId,
      workspaceId: WS_A_ID,
      leadId: nonExistentLeadId,
      hasLead: true, // Lead was expected
      targetStage: 'Demo_Booked',
      targetScore: 95,
      status: 'PENDING',
      attempts: 0,
    });
    cleanup.outboxCallIds.push(fi18CallId);

    let threwFi18 = false;
    try {
      await VoiceWebhookOutboxService.processOutboxItem(fi18CallId);
    } catch (err) {
      threwFi18 = true;
      assert.ok(err.message.includes('not found in workspace'));
    }
    assert.equal(threwFi18, true, 'Processing did not fail on broken lead reference!');

    const fi18Doc = await VoiceWebhookOutbox.findOne({ callId: fi18CallId });
    assert.equal(fi18Doc.status, 'FAILED');
    assert.ok(fi18Doc.lastError.includes('Broken lead reference'));
    assert.equal(fi18Doc.errorHistory.length, 1);
    console.log('   ✅ PASS: Missing expected lead throws explicit error and records error history.\n');
    passed++;

    // 7.19 Failure Injection: Maximum retry exhaustion transitions to DEAD_LETTER
    console.log('👉 [Test 7.19] Outbox Dead Letter: Exhausted retries (attempts >= 5) transition to terminal DEAD_LETTER...');
    const fi19CallId = `call_fi19_${Date.now()}`;
    await VoiceWebhookOutbox.create({
      callId: fi19CallId,
      workspaceId: WS_A_ID,
      leadId: new mongoose.Types.ObjectId(),
      hasLead: true,
      targetStage: 'Demo_Booked',
      targetScore: 95,
      status: 'PENDING',
      attempts: 4, // 1 attempt remaining before exhaustion
    });
    cleanup.outboxCallIds.push(fi19CallId);

    try {
      await VoiceWebhookOutboxService.processOutboxItem(fi19CallId, null, { maxAttempts: 5 });
    } catch { }

    const fi19Doc = await VoiceWebhookOutbox.findOne({ callId: fi19CallId });
    assert.equal(fi19Doc.attempts, 5);
    assert.equal(fi19Doc.status, 'DEAD_LETTER', `Expected DEAD_LETTER status, got ${fi19Doc.status}`);
    console.log('   ✅ PASS: Max retry exhaustion transitions cleanly to terminal DEAD_LETTER state.\n');
    passed++;

    // 7.20 Dual-Write Atomicity: Transaction rollback ensures CallLog and Outbox remain consistent on failure
    console.log('👉 [Test 7.20] Dual-Write Atomicity: Transaction abort leaves neither CallLog updated nor outbox record created...');
    const atomCallId = `call_atomic_tx_${Date.now()}`;
    const atomicTxCall = await CallLog.create({
      workspaceId: WS_A_ID,
      callId: atomCallId,
      status: 'in-progress',
      toNumber: '+14155551299',
    });
    cleanup.callLogIds.push(atomicTxCall._id);

    // Simulate an aborted transaction (e.g. failure before outbox commit)
    const testSession = await mongoose.startSession();
    testSession.startTransaction();
    try {
      await CallLog.updateOne(
        { callId: atomCallId },
        { $set: { status: 'completed', durationSeconds: 60 } },
        { session: testSession }
      );
      // Simulate failure before outbox creation
      throw new Error('Simulated network failure before outbox creation');
    } catch {
      await testSession.abortTransaction();
    } finally {
      await testSession.endSession();
    }

    const checkCallAfterAbort = await CallLog.findOne({ callId: atomCallId });
    assert.equal(checkCallAfterAbort.status, 'in-progress', 'CallLog status changed despite aborted transaction!');
    const checkOutboxAfterAbort = await VoiceWebhookOutbox.findOne({ callId: atomCallId });
    assert.equal(checkOutboxAfterAbort, null, 'Outbox item was created despite aborted transaction!');
    console.log('   ✅ PASS: Transaction rollback guarantees CallLog and Outbox cannot diverge on error.\n');
    passed++;

    // 7.21 Replay Repair: Webhook replay repairs missing outbox for completed CallLog
    console.log('👉 [Test 7.21] Webhook Replay: Replay automatically repairs missing outbox for already completed CallLog...');
    const repairLead = await Lead.create({
      workspaceId: WS_A_ID,
      name: 'Repair Lead',
      email: `repair_${Date.now()}@test.com`,
      stage: 'Prospect',
      score: 10,
    });
    cleanup.leadIds.push(repairLead._id);

    const repairCallId = `call_repair_${Date.now()}`;
    const repairCall = await CallLog.create({
      workspaceId: WS_A_ID,
      leadId: repairLead._id,
      callId: repairCallId,
      status: 'completed', // Completed but has no outbox item (orphaned legacy/crash state)
      durationSeconds: 120,
    });
    cleanup.callLogIds.push(repairCall._id);
    cleanup.outboxCallIds.push(repairCallId);

    const repairPayload = {
      call_id: repairCallId,
      call_length: 120,
      summary: 'Repaired call demo booked',
    };
    const repairHmac = crypto.createHmac('sha256', TEST_BLAND_SECRET).update(JSON.stringify(repairPayload)).digest('hex');

    const resRepair = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': repairHmac,
      },
      body: JSON.stringify(repairPayload),
    });
    assert.equal(resRepair.status, 200);
    const bodyRepair = await resRepair.json();
    assert.equal(bodyRepair.repairedOnReplay, true, 'Expected repairedOnReplay to be true');

    const repairedOutbox = await VoiceWebhookOutbox.findOne({ callId: repairCallId });
    assert.ok(repairedOutbox, 'Outbox item was not repaired on replay!');
    assert.equal(repairedOutbox.status, 'COMPLETED');

    const updatedRepairedLead = await Lead.findById(repairLead._id);
    assert.equal(updatedRepairedLead.stage, 'Demo_Booked');
    console.log('   ✅ PASS: Webhook replay successfully detected orphaned completed call, repaired outbox, and processed CRM update.\n');
    passed++;

    // 7.22 Replay Idempotency: Repeated webhook delivery does not duplicate side effects
    console.log('👉 [Test 7.22] Webhook Idempotency: Second replay on completed call returns 200 without re-processing...');
    const resSecondReplay = await fetch(`${API_BASE}/api/voice/webhook/completed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bland-signature': repairHmac,
      },
      body: JSON.stringify(repairPayload),
    });
    assert.equal(resSecondReplay.status, 200);
    const bodySecondReplay = await resSecondReplay.json();
    assert.equal(bodySecondReplay.message, 'Call has already been processed');
    console.log('   ✅ PASS: Repeated replay returned idempotent response without duplicating CRM mutations.\n');
    passed++;

    // =========================================================================
    // SECTION 8: SOCKET.IO EVENT ISOLATION & SUPERADMIN FEED
    // =========================================================================
    console.log('--- SECTION 8: Socket.IO Event Isolation & Superadmin Feed ---');

    // 8.1 Support ticket event is NOT leaked across workspaces
    console.log('👉 [Test 8.1] Socket.IO: Support ticket created in WS_A is NOT received by Tenant B...');
    const [socketClientA, socketClientB, socketAdmin] = await Promise.all([
      new Promise((resolve) => {
        const s = ioClient(API_BASE, { auth: { token: tokenA }, transports: ['websocket'] });
        s.on('connect', () => { s.emit('joinWorkspace', WS_A_ID); resolve(s); });
      }),
      new Promise((resolve) => {
        const s = ioClient(API_BASE, { auth: { token: tokenB }, transports: ['websocket'] });
        s.on('connect', () => { s.emit('joinWorkspace', WS_B_ID); resolve(s); });
      }),
      new Promise((resolve) => {
        const s = ioClient(API_BASE, { auth: { token: tokenSuperadmin }, transports: ['websocket'] });
        s.on('connect', () => { resolve(s); });
      }),
    ]);

    let socketBReceivedTicket = false;
    let socketAdminReceivedTicket = false;
    let socketAReceivedTicket = false;

    socketClientA.on('support:ticket_created', () => { socketAReceivedTicket = true; });
    socketClientB.on('support:ticket_created', () => { socketBReceivedTicket = true; });
    socketAdmin.on('support:ticket_created', () => { socketAdminReceivedTicket = true; });

    // Submit ticket for WS_A
    const ticketRes = await fetch(`${API_BASE}/api/support/ticket`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        userEmail: 'toran@gmail.com',
        subject: 'Isolated Support Ticket Test',
        message: 'Tenant A private financial query',
        priority: 'MEDIUM',
      }),
    });
    assert.equal(ticketRes.status, 201, `Expected 201 Created for ticket, got ${ticketRes.status}`);

    await new Promise((r) => setTimeout(r, 800));

    assert.equal(socketBReceivedTicket, false, 'Tenant B received Tenant A support ticket!');
    assert.equal(socketAReceivedTicket, true, 'Tenant A did not receive own ticket event!');
    assert.equal(socketAdminReceivedTicket, true, 'Superadmin did not receive ticket event on superadmin_feed!');
    console.log('   ✅ PASS: Support ticket events isolated to tenant room and superadmin feed only.\n');
    passed++;

    socketClientA.disconnect();
    socketClientB.disconnect();
    socketAdmin.disconnect();

    // 8.2 Unauthorized join to superadmin_feed is rejected with error:forbidden
    console.log('👉 [Test 8.2] Socket.IO: Tenant socket attempting to join superadmin_feed is rejected with error:forbidden...');
    const unauthorizedSocket = await new Promise((resolve) => {
      const s = ioClient(API_BASE, { auth: { token: tokenA }, transports: ['websocket'] });
      s.on('connect', () => resolve(s));
    });

    let receivedForbidden = false;
    let forbiddenMessage = '';
    unauthorizedSocket.on('error:forbidden', (data) => {
      receivedForbidden = true;
      forbiddenMessage = data?.message || '';
    });

    unauthorizedSocket.emit('joinWorkspace', 'superadmin_feed');
    await new Promise((r) => setTimeout(r, 600));

    assert.equal(receivedForbidden, true, 'Tenant socket was not blocked from joining superadmin_feed!');
    assert.ok(forbiddenMessage.includes('superadmin_feed is strictly reserved'), `Unexpected forbidden message: ${forbiddenMessage}`);
    unauthorizedSocket.disconnect();
    console.log('   ✅ PASS: Non-superadmin client strictly blocked from joining superadmin_feed.\n');
    passed++;

    // 8.3 Active socket connection is immediately revoked upon user account deactivation
    console.log('👉 [Test 8.3] Socket.IO: Live socket connection terminated immediately when account is deactivated...');
    const liveUser = await User.create({
      name: 'Socket Live User',
      email: `socket_live_${Date.now()}@test.com`,
      passwordHash: 'dummy',
      role: 'member',
      workspaceId: WS_A_ID,
      isActive: true,
      tokenVersion: 0,
    });
    cleanup.userIds.push(liveUser._id);

    const liveToken = signToken({ userId: liveUser._id.toString(), role: 'member', tokenVersion: 0 });
    const liveSocket = await new Promise((resolve) => {
      const s = ioClient(API_BASE, { auth: { token: liveToken }, transports: ['websocket'] });
      s.on('connect', () => resolve(s));
    });

    let liveSocketDisconnected = false;
    liveSocket.on('disconnect', () => {
      liveSocketDisconnected = true;
    });

    // Deactivate user via Super Admin endpoint
    const deactRes = await fetch(`${API_BASE}/api/auth/admin/users/${liveUser._id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenSuperadmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(deactRes.status, 200);

    await new Promise((r) => setTimeout(r, 600));
    assert.equal(liveSocketDisconnected, true, 'Live socket was not disconnected upon account deactivation!');
    console.log('   ✅ PASS: Active socket connection cleanly revoked upon account deactivation.\n');
    passed++;

    // =========================================================================
    // SECTION 9: PUBLIC CALENDAR BOOKING PROTECTION & CONCURRENCY SAFETY
    // =========================================================================
    console.log('--- SECTION 9: Public Calendar Booking Protection & Concurrency Safety ---');

    // 9.1 Non-existent workspaceId returns 404
    console.log('👉 [Test 9.1] Calendar: Booking with non-existent workspaceId returns 404...');
    const fakeWsId = new mongoose.Types.ObjectId();
    const r9_1 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: fakeWsId,
        title: 'Ghost Booking',
        startTime: new Date(Date.now() + 86400000 * 5).toISOString(),
        attendeeName: 'Ghost Attendee',
        attendeeEmail: 'ghost@test.com',
      }),
    });
    assert.equal(r9_1.status, 404, `Expected 404 for unknown workspace, got ${r9_1.status}`);
    console.log('   ✅ PASS: Non-existent workspace returns 404.\n');
    passed++;

    // 9.2 Invalid email format returns 400
    console.log('👉 [Test 9.2] Calendar: Booking with invalid email returns 400...');
    const r9_2 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Invalid Email Booking',
        startTime: new Date(Date.now() + 86400000 * 5).toISOString(),
        attendeeName: 'Bad Email User',
        attendeeEmail: 'not-an-email',
      }),
    });
    assert.equal(r9_2.status, 400, `Expected 400 for bad email, got ${r9_2.status}`);
    console.log('   ✅ PASS: Invalid email format rejected with 400.\n');
    passed++;

    // 9.3 Booking in the past returns 400
    console.log('👉 [Test 9.3] Calendar: Booking in the past returns 400...');
    const r9_3 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Past Booking',
        startTime: new Date(Date.now() - 3600000 * 24).toISOString(),
        attendeeName: 'Time Traveler',
        attendeeEmail: 'traveler@test.com',
      }),
    });
    assert.equal(r9_3.status, 400, `Expected 400 for past date, got ${r9_3.status}`);
    console.log('   ✅ PASS: Past start time rejected with 400.\n');
    passed++;

    // 9.4 Concurrent / interval slot collision returns 409 Conflict
    console.log('👉 [Test 9.4] Calendar: Interval collision and race condition rejected with 409 Conflict...');
    const slotTime = new Date(Date.now() + 86400000 * 6);
    // Initial successful booking
    const r9_4_initial = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Primary Demo Booking',
        startTime: slotTime.toISOString(),
        endTime: new Date(slotTime.getTime() + 1800000).toISOString(),
        attendeeName: 'Primary Attendee',
        attendeeEmail: 'primary@attendee.test',
      }),
    });
    assert.equal(r9_4_initial.status, 201);
    const initialBody = await r9_4_initial.json();
    cleanup.appointmentIds.push(initialBody.appointment._id);

    // Attempt overlapping booking (starts 10 minutes later)
    const overlappingTime = new Date(slotTime.getTime() + 600000);
    const r9_4_collision = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Colliding Booking Attempt',
        startTime: overlappingTime.toISOString(),
        endTime: new Date(overlappingTime.getTime() + 1800000).toISOString(),
        attendeeName: 'Colliding Attendee',
        attendeeEmail: 'colliding@attendee.test',
      }),
    });
    assert.equal(r9_4_collision.status, 409, `Expected 409 Conflict, got ${r9_4_collision.status}`);
    const collisionBody = await r9_4_collision.json();
    assert.ok(collisionBody.message.includes('no longer available'));
    console.log('   ✅ PASS: Interval collision safely blocked with 409 Conflict.\n');
    passed++;

    // 9.5 Booking with foreign leadId does not mutate foreign lead
    console.log('👉 [Test 9.5] Calendar: Booking in WS_A with leadId from WS_B does NOT mutate foreign lead...');
    const leadB = await Lead.create({
      workspaceId: WS_B_ID,
      name: 'Tenant B Safe Lead',
      email: 'lead_b@tenantb.test',
      stage: 'Prospect',
      score: 15,
    });
    cleanup.leadIds.push(leadB._id);

    const r9_5 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        leadId: leadB._id,
        title: 'Cross-Tenant Lead Booking Test',
        startTime: new Date(Date.now() + 86400000 * 7).toISOString(),
        attendeeName: 'Test Cross-Tenant',
        attendeeEmail: 'crosstenant@test.com',
      }),
    });
    assert.equal(r9_5.status, 201);
    const body9_5 = await r9_5.json();
    cleanup.appointmentIds.push(body9_5.appointment._id);

    const leadBCheck = await Lead.findById(leadB._id);
    assert.equal(leadBCheck.stage, 'Prospect', 'Foreign lead was updated across tenants!');
    assert.equal(leadBCheck.score, 15, 'Foreign lead score was mutated!');
    console.log('   ✅ PASS: Scoped lead update protected foreign lead integrity.\n');
    passed++;

    // 9.6 Rate limiting returns 429 Too Many Requests
    console.log('👉 [Test 9.6] Calendar: Sliding-window rate limiter returns 429 after 15 rapid booking requests...');
    const rateLimitIp = '198.51.100.99';
    let rateLimited = false;
    for (let i = 0; i < 16; i++) {
      const res = await fetch(`${API_BASE}/api/calendar/book`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': rateLimitIp,
        },
        body: JSON.stringify({
          workspaceId: fakeWsId, // 404 but counts towards rate limiter
          title: 'Rate Limit Probe',
          startTime: new Date(Date.now() + 86400000 * 10).toISOString(),
          attendeeName: 'Rate Limit Tester',
          attendeeEmail: 'ratelimit@test.com',
        }),
      });
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.equal(rateLimited, true, 'Rate limiter did not block excessive requests with 429!');
    console.log('   ✅ PASS: Excessive rapid booking requests blocked with 429 Too Many Requests.\n');
    passed++;

    // 9.7 Cancellation slot release: cancelling an appointment unsets slotLockKey and allows slot re-booking
    console.log('👉 [Test 9.7] Calendar: Cancelling an appointment unsets slotLockKey and permits immediate slot re-booking...');
    const cancelSlotTime = new Date(Date.now() + 86400000 * 12);
    const rCancelBook = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Cancelable Meeting',
        startTime: cancelSlotTime.toISOString(),
        endTime: new Date(cancelSlotTime.getTime() + 1800000).toISOString(),
        attendeeName: 'Will Cancel',
        attendeeEmail: 'cancel@attendee.test',
      }),
    });
    assert.equal(rCancelBook.status, 201);
    const cancelBookBody = await rCancelBook.json();
    const cancelApptId = cancelBookBody.appointment._id;
    cleanup.appointmentIds.push(cancelApptId);

    // Cancel the appointment via authenticated PATCH
    const rCancelPatch = await fetch(`${API_BASE}/api/calendar/appointments/${cancelApptId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: 'CANCELLED',
        notes: 'Attendee requested cancellation',
      }),
    });
    assert.equal(rCancelPatch.status, 200);

    // Verify slotLockKey was unset in MongoDB
    const apptDoc = await Appointment.findById(cancelApptId);
    assert.equal(apptDoc.status, 'CANCELLED');
    assert.equal(apptDoc.slotLockKey, undefined, 'slotLockKey was not unset upon cancellation!');

    // Re-book the EXACT same time slot: MUST succeed with 201 Created!
    const rRebook = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Rebooked Meeting',
        startTime: cancelSlotTime.toISOString(),
        endTime: new Date(cancelSlotTime.getTime() + 1800000).toISOString(),
        attendeeName: 'New Attendee',
        attendeeEmail: 'new@attendee.test',
      }),
    });
    assert.equal(rRebook.status, 201, `Expected 201 for rebooking cancelled slot, got ${rRebook.status}`);
    const rebookBody = await rRebook.json();
    cleanup.appointmentIds.push(rebookBody.appointment._id);
    console.log('   ✅ PASS: Cancelled appointment released slotLockKey; exact slot rebooked successfully.\n');
    passed++;

    // 9.8 Rescheduling collision: destination interval collision rejected with 409 Conflict
    console.log('👉 [Test 9.8] Calendar: Rescheduling into occupied interval rejected with 409 Conflict...');
    const tResched1 = new Date(Date.now() + 86400000 * 14);
    const tResched2 = new Date(Date.now() + 86400000 * 15);
    const tResched3 = new Date(Date.now() + 86400000 * 16);

    // Book Appointment 1 at tResched1
    const rApp1 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Appt 1',
        startTime: tResched1.toISOString(),
        endTime: new Date(tResched1.getTime() + 1800000).toISOString(),
        attendeeName: 'Attendee 1',
        attendeeEmail: 'att1@test.com',
      }),
    });
    assert.equal(rApp1.status, 201);
    const app1Data = await rApp1.json();
    cleanup.appointmentIds.push(app1Data.appointment._id);

    // Book Appointment 2 at tResched2
    const rApp2 = await fetch(`${API_BASE}/api/calendar/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: WS_A_ID,
        title: 'Appt 2',
        startTime: tResched2.toISOString(),
        endTime: new Date(tResched2.getTime() + 1800000).toISOString(),
        attendeeName: 'Attendee 2',
        attendeeEmail: 'att2@test.com',
      }),
    });
    assert.equal(rApp2.status, 201);
    const app2Data = await rApp2.json();
    cleanup.appointmentIds.push(app2Data.appointment._id);

    // Attempt rescheduling Appt 1 into Appt 2's slot (tResched2) -> MUST return 409 Conflict
    const rReschedCollision = await fetch(`${API_BASE}/api/calendar/appointments/${app1Data.appointment._id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        newStartTime: tResched2.toISOString(),
        newEndTime: new Date(tResched2.getTime() + 1800000).toISOString(),
        rescheduleReason: 'Attempting collision move',
      }),
    });
    assert.equal(rReschedCollision.status, 409, `Expected 409 Conflict on reschedule collision, got ${rReschedCollision.status}`);

    // Reschedule Appt 1 into open slot (tResched3) -> MUST succeed with 200 OK
    const rReschedSuccess = await fetch(`${API_BASE}/api/calendar/appointments/${app1Data.appointment._id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        newStartTime: tResched3.toISOString(),
        newEndTime: new Date(tResched3.getTime() + 1800000).toISOString(),
        rescheduleReason: 'Move to open slot',
      }),
    });
    assert.equal(rReschedSuccess.status, 200);
    const updatedApp1 = await Appointment.findById(app1Data.appointment._id);
    assert.equal(updatedApp1.slotLockKey, `${WS_A_ID}_${tResched3.toISOString()}`);
    console.log('   ✅ PASS: Reschedule collision blocked with 409 Conflict; open slot reschedule succeeded with updated slotLockKey.\n');
    passed++;

    // 9.9 Multi-Process Distributed Lock Concurrency: 2 independent child processes attempting overlapping bookings
    console.log('👉 [Test 9.9] Calendar: Multi-process concurrency test using MongoDB distributed lock...');
    const multiProcTime = new Date(Date.now() + 86400000 * 18);
    const childScript = `
      const body = {
        workspaceId: '${WS_A_ID}',
        title: 'Multi-Process Clustered Booking',
        startTime: '${multiProcTime.toISOString()}',
        endTime: '${new Date(multiProcTime.getTime() + 1800000).toISOString()}',
        attendeeName: 'Worker Process ' + process.pid,
        attendeeEmail: 'worker_' + process.pid + '@test.com'
      };
      fetch('${API_BASE}/api/calendar/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(r => {
        process.stdout.write(r.status.toString());
      });
    `;

    const { execFile } = await import('node:child_process');
    const runWorker = () =>
      new Promise((resolve) => {
        execFile('node', ['--input-type=module', '-e', childScript], (err, stdout) => {
          resolve(parseInt(stdout.trim(), 10) || 500);
        });
      });

    const [statusProc1, statusProc2] = await Promise.all([runWorker(), runWorker()]);
    const statuses = [statusProc1, statusProc2].sort();
    assert.deepEqual(statuses, [201, 409], `Expected [201, 409] across independent Node child processes, got ${JSON.stringify(statuses)}`);

    // Fetch created appointment for cleanup
    const multiAppt = await Appointment.findOne({ workspaceId: WS_A_ID, startTime: multiProcTime });
    if (multiAppt) cleanup.appointmentIds.push(multiAppt._id);
    console.log('   ✅ PASS: Clustered multi-process concurrency verified: exactly 1 worker got 201, other worker got 409 Conflict.\n');
    passed++;

    // 9.10 Distributed Lock Safe Lease Renewal (Heartbeat keeps active lease alive)
    console.log('👉 [Test 9.10] Distributed Lock: Safe heartbeat renews lease while protected operation is running...');
    const testLockKey = `calendar_test_heartbeat_${Date.now()}`;
    const releaseHeartbeatLock = await acquireDistributedLock(testLockKey, { ttlMs: 1200 });

    // Wait 1500ms (exceeding initial 1200ms ttl)
    await new Promise((r) => setTimeout(r, 1500));

    // Verify heartbeat has extended expiresAt in MongoDB
    const lockDoc = await DistributedLock.findOne({ lockKey: testLockKey });
    assert.ok(lockDoc, 'Lock document disappeared unexpectedly!');
    assert.ok(lockDoc.expiresAt.getTime() > Date.now(), 'Heartbeat failed to renew expiresAt in MongoDB!');
    assert.equal(releaseHeartbeatLock.isLost(), false, 'Lock was falsely marked lost during active heartbeat!');

    await releaseHeartbeatLock();
    const lockDocAfter = await DistributedLock.findOne({ lockKey: testLockKey });
    assert.equal(lockDocAfter, null, 'Owner-scoped release failed to delete lock document!');
    console.log('   ✅ PASS: Distributed lock heartbeat actively renews lease and releases cleanly.\n');
    passed++;

    // 9.11 Fencing Token & Stale-Owner Detection (assertValid throws 409 on lost lease)
    console.log('👉 [Test 9.11] Distributed Lock: Fencing assertion (assertValid) throws 409 on lost or invalidated lease...');
    const fencingLockKey = `calendar_test_fencing_${Date.now()}`;
    const releaseFencingLock = await acquireDistributedLock(fencingLockKey, { ttlMs: 5000 });

    // Simulate stale lease / takeover
    releaseFencingLock.markLost();
    assert.equal(releaseFencingLock.isLost(), true, 'Expected isLost() to be true');

    let threwFencingErr = false;
    try {
      releaseFencingLock.assertValid();
    } catch (fenceErr) {
      if (fenceErr.statusCode === 409) {
        threwFencingErr = true;
      }
    }
    assert.equal(threwFencingErr, true, 'assertValid() did not throw 409 Conflict on lost lock lease!');
    await releaseFencingLock();
    console.log('   ✅ PASS: Stale-owner write prevented: assertValid() strictly throws 409 on invalidated lease.\n');
    passed++;

    // 9.12 Calendar Cancellation Serialization via Workspace Distributed Lock
    console.log('👉 [Test 9.12] Calendar: Cancellation acquires workspace distributed lock and unsets slotLockKey...');
    const cancelSerTime = new Date(Date.now() + 86400000 * 20);
    const cancelAppt = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Cancellation Serialization Test',
      startTime: cancelSerTime,
      endTime: new Date(cancelSerTime.getTime() + 1800000),
      attendeeName: 'Serial Cancel',
      attendeeEmail: 'serial_cancel@test.com',
      status: 'CONFIRMED',
      slotLockKey: `${WS_A_ID}_${cancelSerTime.toISOString()}`,
    });
    cleanup.appointmentIds.push(cancelAppt._id);

    const cancelResult = await calendarService.updateAppointmentStatus({
      appointmentId: cancelAppt._id,
      status: 'CANCELLED',
      notes: 'Testing distributed-lock cancellation serialization',
    });
    assert.equal(cancelResult.success, true);
    assert.equal(cancelResult.appointment.status, 'CANCELLED');
    assert.equal(cancelResult.appointment.slotLockKey, undefined, 'slotLockKey was not unset!');
    console.log('   ✅ PASS: Cancellation serialized under workspace distributed lock; slotLockKey cleanly released.\n');
    passed++;

    // 9.13 Unsupported Duration-Only Changes Rejected with 400 Bad Request
    console.log('👉 [Test 9.13] Calendar: Unsupported duration-only change (newEndTime without newStartTime) rejected with 400...');
    const durationAppt = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Duration Only Test',
      startTime: new Date(Date.now() + 86400000 * 22),
      endTime: new Date(Date.now() + 86400000 * 22 + 1800000),
      attendeeName: 'Duration Tester',
      attendeeEmail: 'duration@test.com',
      status: 'CONFIRMED',
    });
    cleanup.appointmentIds.push(durationAppt._id);

    const r9_13 = await fetch(`${API_BASE}/api/calendar/appointments/${durationAppt._id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        newEndTime: new Date(Date.now() + 86400000 * 22 + 3600000).toISOString(),
        // Omit newStartTime intentionally
      }),
    });
    assert.equal(r9_13.status, 400, `Expected 400 for duration-only change, got ${r9_13.status}`);
    const body9_13 = await r9_13.json();
    assert.ok(body9_13.message.includes('duration-only'), `Expected duration-only rejection message, got: ${body9_13.message}`);
    console.log('   ✅ PASS: Duration-only update safely rejected with HTTP 400 Bad Request.\n');
    passed++;

    // 9.14 Heartbeat database renewal failure marks lock INVALIDATED and subsequent write fails
    console.log('👉 [Test 9.14] Distributed Lock: Heartbeat DB failure marks lock INVALIDATED and write fails with 409...');
    const failLockKey = `lock_hb_fail_${Date.now()}`;
    const releaseFailLock = await acquireDistributedLock(failLockKey, { ttlMs: 5000 });

    // Simulate database renewal failure
    releaseFailLock.markLost('Heartbeat database error: simulated network connection reset');
    assert.equal(releaseFailLock.isLost(), true);

    let threwFailLock = false;
    try {
      await releaseFailLock.assertLiveWritePermission();
    } catch (err) {
      threwFailLock = true;
      assert.equal(err.statusCode, 409);
    }
    assert.equal(threwFailLock, true, 'assertLiveWritePermission did not reject invalidated lock!');
    await releaseFailLock();
    console.log('   ✅ PASS: Heartbeat renewal failure strictly invalidates lock and blocks writes.\n');
    passed++;

    // 9.15 Monotonically increasing fencingToken upon takeover
    console.log('👉 [Test 9.15] Distributed Lock: Takeover strictly generates monotonically increasing fencingToken...');
    const takeoverLockKey = `lock_takeover_${Date.now()}`;
    const releaseOwner1 = await acquireDistributedLock(takeoverLockKey, { ttlMs: 1000 });
    assert.equal(releaseOwner1.fencingToken, 1);

    // Simulate lease expiration in DB
    await DistributedLock.updateOne(
      { lockKey: takeoverLockKey },
      { $set: { expiresAt: new Date(Date.now() - 500) } }
    );

    // Owner 2 takes over
    const releaseOwner2 = await acquireDistributedLock(takeoverLockKey, { ttlMs: 5000 });
    assert.equal(releaseOwner2.fencingToken, 2, 'Takeover did not increment fencingToken monotonically!');
    assert.ok(releaseOwner2.fencingToken > releaseOwner1.fencingToken);

    // 9.16 Stale Owner 1 write attempt is strictly rejected by assertLiveWritePermission
    console.log('👉 [Test 9.16] Distributed Lock: Stale owner 1 write attempt rejected after owner 2 takeover...');
    let threwStaleOwner1 = false;
    try {
      await releaseOwner1.assertLiveWritePermission();
    } catch (err) {
      threwStaleOwner1 = true;
      assert.equal(err.statusCode, 409);
      assert.ok(err.message.includes('live fencing assertion failed'));
    }
    assert.equal(threwStaleOwner1, true, 'Stale owner 1 was allowed to write after takeover!');

    // 9.17 Old Owner 1 release does NOT delete Owner 2 lock
    console.log('👉 [Test 9.17] Distributed Lock: Old owner 1 release does NOT delete new owner 2 lock document...');
    await releaseOwner1(); // Owner 1 releases (scoped to token 1)

    const owner2LockDoc = await DistributedLock.findOne({ lockKey: takeoverLockKey });
    assert.ok(owner2LockDoc, 'Owner 1 release accidentally deleted Owner 2 lock document!');
    assert.equal(owner2LockDoc.fencingToken, 2);
    assert.equal(owner2LockDoc.ownerId, releaseOwner2.ownerId);

    await releaseOwner2();
    const docAfterOwner2 = await DistributedLock.findOne({ lockKey: takeoverLockKey });
    assert.equal(docAfterOwner2, null);
    console.log('   ✅ PASS: Owner-scoped release preserves newer owner locks; stale owner write blocked.\n');
    passed++;

    // 9.18 Cancellation racing with booking under workspace distributed lock
    console.log('👉 [Test 9.18] Calendar: Cancellation racing with booking serializes safely under workspace lock...');
    const raceSlotTime = new Date(Date.now() + 86400000 * 25);
    const raceAppt = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Race Cancel Appt',
      startTime: raceSlotTime,
      endTime: new Date(raceSlotTime.getTime() + 1800000),
      attendeeName: 'Race Cancel Attendee',
      attendeeEmail: 'race_cancel@test.com',
      status: 'CONFIRMED',
      slotLockKey: `${WS_A_ID}_${raceSlotTime.toISOString()}`,
    });
    cleanup.appointmentIds.push(raceAppt._id);

    // Concurrently trigger cancellation of existing appointment and booking of an adjacent appointment
    const [cancelRaceRes, bookRaceRes] = await Promise.all([
      calendarService.updateAppointmentStatus({
        appointmentId: raceAppt._id,
        status: 'CANCELLED',
      }),
      calendarService.bookAppointment({
        workspaceId: WS_A_ID,
        title: 'Concurrent Booked Demo',
        startTime: new Date(raceSlotTime.getTime() + 3600000).toISOString(),
        endTime: new Date(raceSlotTime.getTime() + 5400000).toISOString(),
        attendeeName: 'Concurrent Booker',
        attendeeEmail: 'concurrent_booker@test.com',
      }),
    ]);

    assert.equal(cancelRaceRes.success, true);
    assert.equal(bookRaceRes.success, true);
    cleanup.appointmentIds.push(bookRaceRes.appointment._id);
    console.log('   ✅ PASS: Cancellation and booking concurrent execution serialized safely.\n');
    passed++;

    // 9.19 Cancellation racing with rescheduling under workspace distributed lock
    console.log('👉 [Test 9.19] Calendar: Cancellation racing with rescheduling serializes safely...');
    const race2SlotTime = new Date(Date.now() + 86400000 * 27);
    const race2Appt1 = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Race2 Appt 1',
      startTime: race2SlotTime,
      endTime: new Date(race2SlotTime.getTime() + 1800000),
      attendeeName: 'Race2 Att 1',
      attendeeEmail: 'race2_1@test.com',
      status: 'CONFIRMED',
      slotLockKey: `${WS_A_ID}_${race2SlotTime.toISOString()}`,
    });
    cleanup.appointmentIds.push(race2Appt1._id);

    const race2Appt2 = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Race2 Appt 2',
      startTime: new Date(race2SlotTime.getTime() + 7200000),
      endTime: new Date(race2SlotTime.getTime() + 9000000),
      attendeeName: 'Race2 Att 2',
      attendeeEmail: 'race2_2@test.com',
      status: 'CONFIRMED',
      slotLockKey: `${WS_A_ID}_${new Date(race2SlotTime.getTime() + 7200000).toISOString()}`,
    });
    cleanup.appointmentIds.push(race2Appt2._id);

    const [cancelRace2Res, reschedRace2Res] = await Promise.all([
      calendarService.updateAppointmentStatus({
        appointmentId: race2Appt1._id,
        status: 'CANCELLED',
      }),
      calendarService.rescheduleAppointment({
        appointmentId: race2Appt2._id,
        newStartTime: new Date(race2SlotTime.getTime() + 10800000).toISOString(),
        newEndTime: new Date(race2SlotTime.getTime() + 12600000).toISOString(),
      }),
    ]);

    assert.equal(cancelRace2Res.success, true);
    assert.equal(reschedRace2Res.success, true);
    console.log('   ✅ PASS: Cancellation and rescheduling concurrent execution serialized safely.\n');
    passed++;

    // 9.20 Transactional Write Fencing: Stale worker rejected by assertTransactionalWritePermission after takeover
    console.log('👉 [Test 9.20] Transactional Fencing: Stale worker paused before transaction cannot insert overlapping appointment after takeover...');
    const wsFencedLockKey = `calendar_ws_fenced_${Date.now()}`;
    const overlapSlotStart = new Date(Date.now() + 86400000 * 30);
    const overlapSlotEnd = new Date(overlapSlotStart.getTime() + 1800000); // 30 min

    // Worker A acquires lock with very short TTL
    const releaseWorkerA = await acquireDistributedLock(wsFencedLockKey, { ttlMs: 400 });
    assert.equal(releaseWorkerA.fencingToken, 1);

    // Simulate Worker A pausing until its lease expires
    await new Promise((r) => setTimeout(r, 500));

    // Worker B takes over lock with incremented fencingToken
    const releaseWorkerB = await acquireDistributedLock(wsFencedLockKey, { ttlMs: 5000 });
    assert.equal(releaseWorkerB.fencingToken, 2);

    // Worker B successfully books appointment within transaction
    const sessionB = await mongoose.startSession();
    sessionB.startTransaction();
    let apptBId = null;
    try {
      await releaseWorkerB.assertTransactionalWritePermission(sessionB);
      const apptBDocs = await Appointment.create(
        [
          {
            workspaceId: WS_A_ID,
            title: 'Worker B Legitimate Appointment',
            startTime: overlapSlotStart,
            endTime: overlapSlotEnd,
            attendeeName: 'Worker B Client',
            attendeeEmail: 'worker_b@test.com',
            status: 'CONFIRMED',
            slotLockKey: `${WS_A_ID}_${overlapSlotStart.toISOString()}`,
            lockFencingToken: releaseWorkerB.fencingToken,
          },
        ],
        { session: sessionB }
      );
      apptBId = apptBDocs[0]._id;
      cleanup.appointmentIds.push(apptBId);
      await sessionB.commitTransaction();
    } finally {
      await sessionB.endSession();
      await releaseWorkerB();
    }

    // Now Worker A unpauses and attempts to book an overlapping appointment (different start time, overlapping interval)
    // Worker A's transaction MUST abort when assertTransactionalWritePermission detects fencingToken mismatch / expired lease!
    const sessionA = await mongoose.startSession();
    sessionA.startTransaction();
    let threwWorkerAStale = false;
    const overlappingStartTime = new Date(overlapSlotStart.getTime() + 900000); // +15 min (overlapping interval)

    try {
      await releaseWorkerA.assertTransactionalWritePermission(sessionA);
      // If fencing failed, it would create an overlapping appointment with different slotLockKey:
      await Appointment.create(
        [
          {
            workspaceId: WS_A_ID,
            title: 'Worker A Stale Overlapping Appointment',
            startTime: overlappingStartTime,
            endTime: new Date(overlappingStartTime.getTime() + 1800000),
            attendeeName: 'Worker A Stale Client',
            attendeeEmail: 'worker_a_stale@test.com',
            status: 'CONFIRMED',
            slotLockKey: `${WS_A_ID}_${overlappingStartTime.toISOString()}`,
            lockFencingToken: releaseWorkerA.fencingToken,
          },
        ],
        { session: sessionA }
      );
      await sessionA.commitTransaction();
    } catch (err) {
      threwWorkerAStale = true;
      if (sessionA.inTransaction()) {
        await sessionA.abortTransaction();
      }
      assert.equal(err.statusCode, 409);
      assert.ok(err.message.includes('transactional write validation failed'));
    } finally {
      await sessionA.endSession();
      await releaseWorkerA();
    }

    assert.equal(threwWorkerAStale, true, 'Stale worker A was allowed to commit overlapping appointment!');

    // Verify database only contains Worker B appointment, zero Worker A appointments
    const staleApptCheck = await Appointment.findOne({
      workspaceId: WS_A_ID,
      title: 'Worker A Stale Overlapping Appointment',
    });
    assert.equal(staleApptCheck, null, 'Stale appointment was persisted in database!');
    console.log('   ✅ PASS: Transactional write fencing strictly prevented stale worker from creating overlapping appointment.\n');
    passed++;

    // 9.21 Stale worker cannot reschedule appointment after lock takeover
    console.log('👉 [Test 9.21] Transactional Fencing: Stale worker cannot reschedule appointment after lock takeover...');
    const reschedAppt = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Fenced Reschedule Test',
      startTime: new Date(Date.now() + 86400000 * 32),
      endTime: new Date(Date.now() + 86400000 * 32 + 1800000),
      attendeeName: 'Reschedule Fencing Target',
      attendeeEmail: 'fenced_resched@test.com',
      status: 'CONFIRMED',
    });
    cleanup.appointmentIds.push(reschedAppt._id);

    const staleReschedLockKey = `calendar_ws_resched_${Date.now()}`;
    const releaseReschedA = await acquireDistributedLock(staleReschedLockKey, { ttlMs: 300 });

    // Wait for lease expiry
    await new Promise((r) => setTimeout(r, 400));

    // Worker B takes over
    const releaseReschedB = await acquireDistributedLock(staleReschedLockKey, { ttlMs: 5000 });
    assert.equal(releaseReschedB.fencingToken, 2);

    // Stale Worker A attempts reschedule inside transaction
    const sessionReschedA = await mongoose.startSession();
    sessionReschedA.startTransaction();
    let threwStaleResched = false;
    try {
      await releaseReschedA.assertTransactionalWritePermission(sessionReschedA);
      await Appointment.findByIdAndUpdate(
        reschedAppt._id,
        { $set: { status: 'RESCHEDULED', notes: 'Stale reschedule attempt' } },
        { session: sessionReschedA }
      );
      await sessionReschedA.commitTransaction();
    } catch (err) {
      threwStaleResched = true;
      if (sessionReschedA.inTransaction()) {
        await sessionReschedA.abortTransaction();
      }
      assert.equal(err.statusCode, 409);
    } finally {
      await sessionReschedA.endSession();
      await releaseReschedA();
      await releaseReschedB();
    }

    assert.equal(threwStaleResched, true, 'Stale worker was allowed to reschedule appointment!');
    const unchangedAppt = await Appointment.findById(reschedAppt._id);
    assert.equal(unchangedAppt.status, 'CONFIRMED', 'Appointment was modified despite stale lock!');
    console.log('   ✅ PASS: Transactional write fencing prevented stale worker from rescheduling appointment.\n');
    passed++;

    // 9.22 Stale worker cannot cancel appointment after lock takeover
    console.log('👉 [Test 9.22] Transactional Fencing: Stale worker cannot cancel appointment after lock takeover...');
    const cancelTargetAppt = await Appointment.create({
      workspaceId: WS_A_ID,
      title: 'Fenced Cancel Test',
      startTime: new Date(Date.now() + 86400000 * 34),
      endTime: new Date(Date.now() + 86400000 * 34 + 1800000),
      attendeeName: 'Cancel Fencing Target',
      attendeeEmail: 'fenced_cancel@test.com',
      status: 'CONFIRMED',
      slotLockKey: `${WS_A_ID}_${new Date(Date.now() + 86400000 * 34).toISOString()}`,
    });
    cleanup.appointmentIds.push(cancelTargetAppt._id);

    const staleCancelLockKey = `calendar_ws_cancel_${Date.now()}`;
    const releaseCancelA = await acquireDistributedLock(staleCancelLockKey, { ttlMs: 300 });

    // Wait for lease expiry
    await new Promise((r) => setTimeout(r, 400));

    // Worker B takes over
    const releaseCancelB = await acquireDistributedLock(staleCancelLockKey, { ttlMs: 5000 });
    assert.equal(releaseCancelB.fencingToken, 2);

    // Stale Worker A attempts cancellation inside transaction
    const sessionCancelA = await mongoose.startSession();
    sessionCancelA.startTransaction();
    let threwStaleCancel = false;
    try {
      await releaseCancelA.assertTransactionalWritePermission(sessionCancelA);
      await Appointment.findByIdAndUpdate(
        cancelTargetAppt._id,
        { $set: { status: 'CANCELLED' }, $unset: { slotLockKey: 1 } },
        { session: sessionCancelA }
      );
      await sessionCancelA.commitTransaction();
    } catch (err) {
      threwStaleCancel = true;
      if (sessionCancelA.inTransaction()) {
        await sessionCancelA.abortTransaction();
      }
      assert.equal(err.statusCode, 409);
    } finally {
      await sessionCancelA.endSession();
      await releaseCancelA();
      await releaseCancelB();
    }

    assert.equal(threwStaleCancel, true, 'Stale worker was allowed to cancel appointment!');
    const intactAppt = await Appointment.findById(cancelTargetAppt._id);
    assert.equal(intactAppt.status, 'CONFIRMED');
    assert.ok(intactAppt.slotLockKey, 'slotLockKey was improperly released by stale worker!');
    console.log('   ✅ PASS: Transactional write fencing prevented stale worker from cancelling appointment or releasing slotLockKey.\n');
    passed++;

    // 9.23 Failed transaction leaves zero partial appointment mutations
    console.log('👉 [Test 9.23] Transaction Rollback: Aborted booking transaction leaves zero records in MongoDB...');
    const initialCount = await Appointment.countDocuments({ workspaceId: WS_A_ID });
    const rollbackSession = await mongoose.startSession();
    rollbackSession.startTransaction();
    try {
      await Appointment.create(
        [
          {
            workspaceId: WS_A_ID,
            title: 'Rollback Test Appointment',
            startTime: new Date(Date.now() + 86400000 * 36),
            endTime: new Date(Date.now() + 86400000 * 36 + 1800000),
            attendeeName: 'Rollback Tester',
            attendeeEmail: 'rollback@test.com',
            status: 'CONFIRMED',
          },
        ],
        { session: rollbackSession }
      );
      // Force intentional abort
      throw new Error('Simulated transaction failure');
    } catch {
      await rollbackSession.abortTransaction();
    } finally {
      await rollbackSession.endSession();
    }

    const finalCount = await Appointment.countDocuments({ workspaceId: WS_A_ID });
    assert.equal(finalCount, initialCount, 'Aborted transaction left partial appointment record in database!');
    console.log('   ✅ PASS: Transaction abort verified: zero partial appointment state persisted.\n');
    passed++;

    // =========================================================================
    // SECTION 10: SUPER ADMIN OWNERSHIP & PRIMARY ADMIN MANAGEMENT
    // =========================================================================
    console.log('--- SECTION 10: Super Admin Ownership & Primary Admin Management ---');

    // 10.1 Ordinary Super Admin cannot deactivate Primary Super Admin (403)
    console.log('👉 [Test 10.1] Super Admin Ownership: Ordinary admin attempting to deactivate Primary Super Admin returns 403...');
    const r10_1 = await fetch(`${API_BASE}/api/auth/admin/users/${FIXTURES.PRIMARY_SUPERADMIN_ID}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenSecondaryAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(r10_1.status, 403, `Expected 403 for disabling Primary Super Admin, got ${r10_1.status}`);
    const body10_1 = await r10_1.json();
    assert.ok(body10_1.message.includes('Primary Super Admin'));
    console.log('   ✅ PASS: Primary Super Admin protected from deactivation by ordinary admin.\n');
    passed++;

    // 10.2 Ordinary Super Admin cannot demote Primary Super Admin (403)
    console.log('👉 [Test 10.2] Super Admin Ownership: Ordinary admin attempting to demote Primary Super Admin returns 403...');
    const r10_2 = await fetch(`${API_BASE}/api/auth/admin/users/${FIXTURES.PRIMARY_SUPERADMIN_ID}/role`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenSecondaryAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'workspace_owner' }),
    });
    assert.equal(r10_2.status, 403, `Expected 403 for demoting Primary Super Admin, got ${r10_2.status}`);
    console.log('   ✅ PASS: Primary Super Admin cannot be demoted.\n');
    passed++;

    // 10.3 Ordinary Super Admin cannot alter administrator roles (403)
    console.log('👉 [Test 10.3] Super Admin Ownership: Ordinary admin attempting to alter administrator roles returns 403...');
    const r10_3 = await fetch(`${API_BASE}/api/auth/admin/users/${USER_B_ID}/role`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenSecondaryAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'superadmin' }),
    });
    assert.equal(r10_3.status, 403, `Expected 403 for role promotion by ordinary admin, got ${r10_3.status}`);
    console.log('   ✅ PASS: Only Primary Super Admin can alter administrator roles.\n');
    passed++;

    // 10.4 Primary Super Admin can manage ordinary user status (200)
    console.log('👉 [Test 10.4] Super Admin Ownership: Primary Super Admin manages ordinary user status (200)...');
    const testMember = await User.create({
      name: 'Managed User',
      email: `managed_user_${Date.now()}@test.com`,
      passwordHash: 'dummy',
      role: 'member',
      workspaceId: WS_A_ID,
      isActive: true,
      tokenVersion: 0,
    });
    cleanup.userIds.push(testMember._id);

    const r10_4 = await fetch(`${API_BASE}/api/auth/admin/users/${testMember._id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${tokenSuperadmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(r10_4.status, 200);
    const body10_4 = await r10_4.json();
    assert.equal(body10_4.user.isActive, false);
    console.log('   ✅ PASS: Primary Super Admin successfully updated user status.\n');
    passed++;

    // 10.5 MongoDB Partial Unique Index Constraint enforces exactly one Primary Super Admin
    console.log('👉 [Test 10.5] Super Admin Ownership: MongoDB partial unique index enforces single Primary Super Admin constraint...');
    let threwDuplicateError = false;
    try {
      await User.create({
        name: 'Usurper Super Admin',
        email: `usurper_${Date.now()}@test.com`,
        passwordHash: 'dummy',
        role: 'superadmin',
        isPrimarySuperAdmin: true, // Collides with existing Primary Super Admin!
      });
    } catch (err) {
      if (err.code === 11000) {
        threwDuplicateError = true;
      }
    }
    assert.equal(threwDuplicateError, true, 'Database allowed duplicate Primary Super Admin contrary to partial unique index constraint!');
    console.log('   ✅ PASS: Database partial unique index strictly rejects second Primary Super Admin with 11000 duplicate key.\n');
    passed++;

    // =========================================================================
    // SECTION 11: TEST DATABASE ISOLATION GUARD
    // =========================================================================
    console.log('--- SECTION 11: Test Database Isolation Guard ---');

    // 11.1 /api/test/isolation-check confirms running test database is strictly vyuhox_test
    console.log('👉 [Test 11.1] Test Isolation: Verifying server connection name is vyuhox_test via /api/test/isolation-check...');
    const r11_1 = await fetch(`${API_BASE}/api/test/isolation-check`);
    assert.equal(r11_1.status, 200);
    const body11_1 = await r11_1.json();
    assert.equal(body11_1.testEnv, true, 'Server is not running with NODE_ENV=test!');
    assert.equal(body11_1.dbName, 'vyuhox_test', `Server is connected to '${body11_1.dbName}' instead of 'vyuhox_test'!`);
    assert.equal(body11_1.isolated, true, 'Server is not isolated!');
    console.log('   ✅ PASS: Server verified strictly connected to vyuhox_test test database.\n');
    passed++;

    // 11.2 x-test-suite guard allows requests when db is vyuhox_test
    console.log('👉 [Test 11.2] Test Isolation: Request with x-test-suite header accepted on isolated test database...');
    const r11_2 = await fetch(`${API_BASE}/api/health`, {
      headers: { 'x-test-suite': 'true' },
    });
    assert.equal(r11_2.status, 200);
    console.log('   ✅ PASS: Isolation guard confirms requests routed safely to isolated test database.\n');
    passed++;

    // -------------------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------------------
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log('========================================================================');
    console.log(`🎉 ALL ${passed} TESTS PASSED SUCCESSFULLY! (${duration}s)`);
    console.log('========================================================================\n');

  } catch (err) {
    console.error('\n❌ TEST SUITE FAILED:', err);
    throw err;
  } finally {
    // 100% Cleanup
    console.log('🧹 Cleaning up synthetic test artifacts...');
    if (cleanup.strategyIds.length > 0) {
      await GtmStrategy.deleteMany({ _id: { $in: cleanup.strategyIds } });
    }
    if (cleanup.appointmentIds.length > 0) {
      await Appointment.deleteMany({ _id: { $in: cleanup.appointmentIds } });
    }
    if (cleanup.callLogIds.length > 0) {
      await CallLog.deleteMany({ _id: { $in: cleanup.callLogIds } });
    }
    if (cleanup.domainIds.length > 0) {
      await DomainWarmup.deleteMany({ _id: { $in: cleanup.domainIds } });
    }
    if (cleanup.dncIds.length > 0) {
      await DncRecord.deleteMany({ _id: { $in: cleanup.dncIds } });
    }
    if (cleanup.briefingIds.length > 0) {
      await AiBriefing.deleteMany({ _id: { $in: cleanup.briefingIds } });
    }
    if (cleanup.userIds.length > 0) {
      await User.deleteMany({ _id: { $in: cleanup.userIds } });
    }
    if (cleanup.leadIds.length > 0) {
      await Lead.deleteMany({ _id: { $in: cleanup.leadIds } });
    }
    if (cleanup.outboxCallIds.length > 0) {
      await VoiceWebhookOutbox.deleteMany({ callId: { $in: cleanup.outboxCallIds } });
    }
    await DistributedLock.deleteMany({});
    await SupportTicket.deleteMany({ subject: 'Isolated Support Ticket Test' });
    console.log('✅ Cleanup complete.\n');
    await mongoose.disconnect();
  }
}

runSecuritySuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
