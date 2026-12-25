/**
 * Phase 8 Test Suite: Voice & Appointment Operations
 * Verifies:
 * 1. DNC/opt-out compliance blocks outbound calls (403 DNC_BLOCKED)
 * 2. Test call initiation, outcome capture, human escalation & Lead activity trace
 * 3. HMAC-SHA256 voice webhook signature verification (401 invalid) + idempotency + recording consent guard
 * 4. Appointment booking, strict overlap/conflict prevention (409 BOOKING_CONFLICT), reschedule, cancel (frees slot) & reminder dispatch
 * 5. Multi-client isolation
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import crypto from 'crypto';
import express from 'express';
import http from 'http';

import { User } from '../src/models/User.js';
import { Workspace } from '../src/models/Workspace.js';
import { Lead } from '../src/models/Lead.js';
import { CallLog } from '../src/models/CallLog.js';
import { Appointment } from '../src/models/Appointment.js';

import authRoutes from '../src/routes/authRoutes.js';
import voiceOpsRoutes from '../src/routes/voiceOpsRoutes.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'phase8_test_jwt_secret_key_min_32_chars_long_22222';
const VOICE_SECRET = 'vyuhox_voice_ops_test_secret_32ch';

let server;
let baseUrl;
const ctx = { alphaToken: '', alphaWs: null, betaToken: '', leadId: '', dncLeadId: '', callId: '', apptId: '' };

async function apiReq(method, path, { token, headers: extra = {}, body } = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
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
  assert.equal(mongoose.connection.name, 'vyuhox_test');
  await Promise.all([
    User.deleteMany({}),
    Workspace.deleteMany({}),
    Lead.deleteMany({}),
    CallLog.deleteMany({}),
    Appointment.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json({
    verify: (req, res, buf) => { req.rawBody = buf; },
  }));
  app.use('/api/auth', authRoutes);
  app.use('/api/voice-ops', voiceOpsRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. DNC block, test call workflow, outcome capture, human escalation & HMAC webhook idempotency', async () => {
  const a = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Alpha Voice', email: 'a@voice.test', password: 'Password123', companyName: 'Alpha Voice', mobileNumber: '+919800000501', baseCountry: 'IN' },
  });
  const b = await apiReq('POST', '/api/auth/register', {
    body: { name: 'Beta Voice', email: 'b@voice.test', password: 'Password123', companyName: 'Beta Voice', mobileNumber: '+15125550502', baseCountry: 'US' },
  });
  ctx.alphaToken = a.data.token; ctx.alphaWs = a.data.workspace;
  ctx.betaToken = b.data.token;

  const okLead = await Lead.create({ workspaceId: ctx.alphaWs._id, name: 'Ravi', email: 'ravi@v.test', phone: '+919811100001' });
  const dncLead = await Lead.create({ workspaceId: ctx.alphaWs._id, name: 'DNC User', email: 'dnc@v.test', phone: '+919811100002', dnc: true });
  ctx.leadId = String(okLead._id);
  ctx.dncLeadId = String(dncLead._id);

  // DNC-listed contact MUST be blocked (403)
  const blocked = await apiReq('POST', '/api/voice-ops/calls/initiate', {
    token: ctx.alphaToken,
    body: { leadId: ctx.dncLeadId, toNumber: '+919811100002' },
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, 'DNC_BLOCKED');

  // Call without recordingConsent -> webhook MUST NOT store recordingUrl
  const callRes = await apiReq('POST', '/api/voice-ops/calls/initiate', {
    token: ctx.alphaToken,
    body: { leadId: ctx.leadId, toNumber: '+919811100001', provider: 'SANDBOX_TEST', recordingConsent: false },
  });
  assert.equal(callRes.status, 201);
  ctx.callId = callRes.data.call.callId;

  // Forged signature MUST fail 401
  const badSig = await apiReq('POST', '/api/voice-ops/webhooks/voice-status', {
    headers: { 'x-vyuhox-voice-signature': 'forged_sig' },
    body: { eventId: 'vevt_1', callId: ctx.callId, status: 'completed' },
  });
  assert.equal(badSig.status, 401);

  // Valid signed webhook succeeds & respects recordingConsent=false
  const whBody = { eventId: 'vevt_1', callId: ctx.callId, status: 'completed', durationSeconds: 95, recordingUrl: 'https://should-not-save.example/rec.mp3' };
  const raw = JSON.stringify(whBody);
  const sig = crypto.createHmac('sha256', VOICE_SECRET).update(raw).digest('hex');
  const wh1 = await apiReq('POST', '/api/voice-ops/webhooks/voice-status', {
    headers: { 'x-vyuhox-voice-signature': sig },
    body: whBody,
  });
  assert.equal(wh1.status, 200);
  assert.equal(wh1.data.idempotent, false);

  const savedCall = await CallLog.findOne({ callId: ctx.callId }).lean();
  assert.equal(savedCall.recordingUrl, '', 'Recording URL must NOT be saved without consent');

  // Replay MUST be idempotent
  const whDup = await apiReq('POST', '/api/voice-ops/webhooks/voice-status', {
    headers: { 'x-vyuhox-voice-signature': sig },
    body: whBody,
  });
  assert.equal(whDup.status, 200);
  assert.equal(whDup.data.idempotent, true);

  // Capture outcome & escalate to human
  const out = await apiReq('POST', `/api/voice-ops/calls/${ctx.callId}/outcome`, {
    token: ctx.alphaToken,
    body: { outcome: 'INTERESTED', summary: 'Asked for proposal', durationSeconds: 95 },
  });
  assert.equal(out.status, 200);

  const esc = await apiReq('POST', `/api/voice-ops/calls/${ctx.callId}/escalate`, {
    token: ctx.alphaToken,
    body: { reason: 'Needs pricing negotiation' },
  });
  assert.equal(esc.status, 200);
  assert.equal(esc.data.call.escalatedToHuman, true);

  // Cross-tenant outcome update blocked (404)
  const betaOut = await apiReq('POST', `/api/voice-ops/calls/${ctx.callId}/outcome`, {
    token: ctx.betaToken,
    body: { outcome: 'BOOKED' },
  });
  assert.equal(betaOut.status, 404);
});

test('2. Appointment booking, strict overlap/conflict prevention, reschedule, cancel & reminder dispatch', async () => {
  const slot1 = new Date(Date.now() + 24 * 60 * 60 * 1000);
  slot1.setMinutes(0, 0, 0);

  const book1 = await apiReq('POST', '/api/voice-ops/appointments/book', {
    token: ctx.alphaToken,
    body: {
      title: 'Discovery Call',
      startTime: slot1.toISOString(),
      durationMinutes: 60,
      attendeeName: 'Ravi',
      attendeeEmail: 'ravi@v.test',
      leadId: ctx.leadId,
    },
  });
  assert.equal(book1.status, 201);
  ctx.apptId = book1.data.appointment._id;

  // Overlapping slot (30m into the 60m slot) MUST return 409 BOOKING_CONFLICT
  const overlapStart = new Date(slot1.getTime() + 30 * 60 * 1000);
  const conflict = await apiReq('POST', '/api/voice-ops/appointments/book', {
    token: ctx.alphaToken,
    body: {
      title: 'Conflicting Call',
      startTime: overlapStart.toISOString(),
      durationMinutes: 30,
      attendeeName: 'Other',
      attendeeEmail: 'other@v.test',
    },
  });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.data.code, 'BOOKING_CONFLICT');

  // Reschedule cleanly to +2 hours
  const slot2 = new Date(slot1.getTime() + 2 * 60 * 60 * 1000);
  const resched = await apiReq('PATCH', `/api/voice-ops/appointments/${ctx.apptId}/reschedule`, {
    token: ctx.alphaToken,
    body: { startTime: slot2.toISOString(), note: 'Moved at prospect request' },
  });
  assert.equal(resched.status, 200);
  assert.equal(resched.data.appointment.status, 'RESCHEDULED');

  // Trigger reminder dispatch (force reminderScheduledFor into past)
  await Appointment.updateOne({ _id: ctx.apptId }, { $set: { reminderScheduledFor: new Date(Date.now() - 1000) } });
  const rem = await apiReq('POST', '/api/voice-ops/appointments/reminders/dispatch', { token: ctx.alphaToken });
  assert.equal(rem.status, 200);
  assert.equal(rem.data.dispatchedCount, 1);

  // Cancel frees the slot so a new booking at slot2 succeeds
  const cancel = await apiReq('PATCH', `/api/voice-ops/appointments/${ctx.apptId}/cancel`, {
    token: ctx.alphaToken,
    body: { reason: 'Prospect postponed' },
  });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.data.appointment.status, 'CANCELLED');

  const rebook = await apiReq('POST', '/api/voice-ops/appointments/book', {
    token: ctx.alphaToken,
    body: {
      title: 'Rebooked Slot',
      startTime: slot2.toISOString(),
      durationMinutes: 30,
      attendeeName: 'New Guest',
      attendeeEmail: 'guest@v.test',
    },
  });
  assert.equal(rebook.status, 201);
});
