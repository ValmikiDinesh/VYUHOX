import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { CallLog } from '../models/CallLog.js';
import { Appointment } from '../models/Appointment.js';
import { Lead } from '../models/Lead.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

function resolveVoiceWebhookSecret() {
  return process.env.VOICE_WEBHOOK_SECRET || (process.env.NODE_ENV === 'production' ? null : 'vyuhox_voice_ops_test_secret_32ch');
}

function verifyVoiceSignature(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf-8');
  const b = Buffer.from(String(signature).trim(), 'utf-8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * POST /api/voice-ops/webhooks/voice-status
 * Public HMAC-SHA256 verified, idempotent voice status webhook.
 */
router.post('/webhooks/voice-status', async (req, res) => {
  try {
    const secret = resolveVoiceWebhookSecret();
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    const sig = req.headers['x-vyuhox-voice-signature'] || '';

    if (!verifyVoiceSignature(rawBody, sig, secret)) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Invalid or missing voice webhook signature.',
      });
    }

    const { eventId, callId, status, durationSeconds, outcome, recordingUrl, transcript } = req.body || {};
    if (!eventId || !callId) {
      return res.status(400).json({ success: false, message: 'eventId and callId are required.' });
    }

    const call = await CallLog.findOne({ callId });
    if (!call) return res.status(404).json({ success: false, message: 'Call not found.' });

    // Idempotency check
    if ((call.processedWebhookEventIds || []).includes(eventId)) {
      return res.json({ success: true, idempotent: true, callId });
    }

    const allowedStatuses = ['queued', 'in-progress', 'completed', 'busy', 'no-answer', 'failed', 'transferred', 'voicemail'];
    if (status && allowedStatuses.includes(status)) call.status = status;
    if (Number.isFinite(Number(durationSeconds))) call.durationSeconds = Number(durationSeconds);
    if (outcome) call.outcome = outcome;
    // Privacy guard: only attach recording/transcript when recordingConsent === true
    if (call.recordingConsent) {
      if (typeof recordingUrl === 'string') call.recordingUrl = recordingUrl;
      if (Array.isArray(transcript)) call.transcript = transcript;
    }
    if (call.status === 'completed' || call.status === 'failed') call.endedAt = new Date();
    call.processedWebhookEventIds.push(eventId);
    await call.save();

    return res.json({ success: true, idempotent: false, callId: call.callId, status: call.status });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ============================================================================
// PROTECTED WORKSPACE ENDPOINTS
// ============================================================================

router.use(authMiddleware, verifyWorkspaceAccess('workspaceId'));

// --- A & B. VOICE OPERATIONS ---

router.get('/calls', async (req, res) => {
  try {
    const calls = await CallLog.find({ workspaceId: req.workspaceId }).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, calls, total: calls.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/calls/initiate', async (req, res) => {
  try {
    const {
      leadId = null,
      toNumber,
      direction = 'OUTBOUND',
      provider = 'SANDBOX_TEST',
      purpose = 'LEAD_FOLLOW_UP',
      recordingConsent = false,
    } = req.body || {};

    if (!toNumber) return res.status(400).json({ success: false, message: 'toNumber is required.' });

    let lead = null;
    if (leadId && mongoose.Types.ObjectId.isValid(leadId)) {
      lead = await Lead.findOne({ _id: leadId, workspaceId: req.workspaceId });
      if (!lead) return res.status(404).json({ success: false, message: 'Lead not found in workspace.' });
      // Strict DNC / Opt-out compliance gate
      if (lead.dnc === true || lead.optedOut === true || lead.dncStatus === 'DNC') {
        return res.status(403).json({
          success: false,
          code: 'DNC_BLOCKED',
          message: 'Outbound call blocked: Contact is opted out / on DNC registry.',
        });
      }
    }

    const callId = `call_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const call = await CallLog.create({
      workspaceId: req.workspaceId,
      leadId: lead?._id || null,
      callId,
      direction: direction === 'INBOUND' ? 'INBOUND' : 'OUTBOUND',
      toNumber: String(toNumber).trim(),
      status: 'queued',
      provider: ['EXOTEL', 'TELNYX', 'BLAND_AI', 'TWILIO', 'SANDBOX_TEST'].includes(provider) ? provider : 'SANDBOX_TEST',
      purpose,
      outcome: 'PENDING',
      recordingConsent: Boolean(recordingConsent),
      metadata: { initiatedBy: req.user?.email || 'client' },
    });

    if (lead) {
      lead.activityHistory = lead.activityHistory || [];
      lead.activityHistory.push({
        type: 'CALL_INITIATED',
        message: `${call.direction} ${call.purpose} call queued (${call.provider})`,
        actor: req.user?.email || 'client',
        metadata: { callId: call.callId },
        timestamp: new Date(),
      });
      await lead.save();
    }

    return res.status(201).json({ success: true, call });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/calls/:callId/outcome', async (req, res) => {
  try {
    const { outcome, summary = '', durationSeconds = 0 } = req.body || {};
    const call = await CallLog.findOne({ callId: req.params.callId, workspaceId: req.workspaceId });
    if (!call) return res.status(404).json({ success: false, message: 'Call not found.' });

    const allowed = ['PENDING', 'INTERESTED', 'CALLBACK_REQUESTED', 'BOOKED', 'NOT_INTERESTED', 'NO_ANSWER', 'VOICEMAIL', 'ESCALATED_TO_HUMAN'];
    if (!allowed.includes(outcome)) {
      return res.status(400).json({ success: false, message: 'Invalid call outcome.' });
    }

    call.outcome = outcome;
    call.status = 'completed';
    if (summary) call.aiSummary = String(summary).slice(0, 1000);
    if (Number.isFinite(Number(durationSeconds))) call.durationSeconds = Number(durationSeconds);
    call.endedAt = new Date();
    await call.save();

    if (call.leadId) {
      await Lead.findByIdAndUpdate(call.leadId, {
        $set: { lastContactedAt: new Date() },
        $push: {
          activityHistory: {
            type: 'CALL_OUTCOME',
            message: `Call outcome: ${outcome}${summary ? ` — ${summary}` : ''}`,
            actor: req.user?.email || 'client',
            metadata: { callId: call.callId },
            timestamp: new Date(),
          },
        },
      });
    }

    return res.json({ success: true, call });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/calls/:callId/escalate', async (req, res) => {
  try {
    const { reason = 'Customer requested human agent' } = req.body || {};
    const call = await CallLog.findOne({ callId: req.params.callId, workspaceId: req.workspaceId });
    if (!call) return res.status(404).json({ success: false, message: 'Call not found.' });

    call.escalatedToHuman = true;
    call.escalationReason = String(reason).slice(0, 300);
    call.outcome = 'ESCALATED_TO_HUMAN';
    call.status = 'transferred';
    call.takenOver = true;
    call.takenOverBy = req.user?.email || 'human_rep';
    await call.save();

    if (call.leadId) {
      await Lead.findByIdAndUpdate(call.leadId, {
        $push: {
          activityHistory: {
            type: 'HUMAN_ESCALATION',
            message: `Call escalated to human: ${call.escalationReason}`,
            actor: req.user?.email || 'client',
            metadata: { callId: call.callId },
            timestamp: new Date(),
          },
        },
      });
    }

    return res.json({ success: true, call });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// --- C & E. APPOINTMENTS (STRICT OVERLAP / CONFLICT PREVENTION) ---

async function findOverlappingAppointment({ workspaceId, startTime, endTime, excludeId = null }) {
  const filter = {
    workspaceId,
    status: { $in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] },
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };
  if (excludeId) filter._id = { $ne: excludeId };
  return Appointment.findOne(filter).lean();
}

router.get('/appointments', async (req, res) => {
  try {
    const filter = { workspaceId: req.workspaceId };
    if (req.query?.status) filter.status = String(req.query.status).toUpperCase();
    const appointments = await Appointment.find(filter).sort({ startTime: 1 }).limit(150).lean();
    return res.json({ success: true, appointments, total: appointments.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/appointments/book', async (req, res) => {
  try {
    const {
      title,
      startTime,
      durationMinutes = 30,
      attendeeName,
      attendeeEmail,
      attendeePhone = '',
      leadId = null,
      timezone = 'Asia/Kolkata',
      reminderChannel = 'EMAIL',
      notes = '',
    } = req.body || {};

    if (!title || !startTime || !attendeeName || !attendeeEmail) {
      return res.status(400).json({ success: false, message: 'title, startTime, attendeeName, and attendeeEmail are required.' });
    }

    const start = new Date(startTime);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid startTime.' });
    }
    const dur = Math.min(Math.max(Number(durationMinutes) || 30, 10), 240);
    const end = new Date(start.getTime() + dur * 60 * 1000);

    // Strict overlap & duplicate booking prevention
    const conflict = await findOverlappingAppointment({ workspaceId: req.workspaceId, startTime: start, endTime: end });
    if (conflict) {
      return res.status(409).json({
        success: false,
        code: 'BOOKING_CONFLICT',
        message: `Time slot conflicts with existing appointment "${conflict.title}" (${new Date(conflict.startTime).toISOString()}).`,
      });
    }

    const slotLockKey = `${req.workspaceId}:${start.toISOString()}`;
    const reminderScheduledFor = new Date(start.getTime() - 60 * 60 * 1000);

    const appointment = await Appointment.create({
      workspaceId: req.workspaceId,
      leadId: leadId && mongoose.Types.ObjectId.isValid(leadId) ? leadId : null,
      title: String(title).trim(),
      startTime: start,
      endTime: end,
      durationMinutes: dur,
      timezone,
      status: 'CONFIRMED',
      provider: 'INTERNAL',
      attendeeName: String(attendeeName).trim(),
      attendeeEmail: String(attendeeEmail).toLowerCase().trim(),
      attendeePhone: String(attendeePhone).trim(),
      bookedBy: 'MANUAL_DASHBOARD',
      reminderChannel,
      reminderScheduledFor,
      notes,
      slotLockKey,
      history: [{ action: 'BOOKED', toStart: start, actor: req.user?.email || 'client', note: `Booked for ${attendeeName}` }],
    });

    if (appointment.leadId) {
      await Lead.findByIdAndUpdate(appointment.leadId, {
        $set: { stage: 'Demo_Booked' },
        $push: {
          activityHistory: {
            type: 'APPOINTMENT_BOOKED',
            message: `Appointment "${appointment.title}" booked for ${start.toISOString()}`,
            actor: req.user?.email || 'client',
            metadata: { appointmentId: appointment._id },
            timestamp: new Date(),
          },
        },
      });
    }

    return res.status(201).json({ success: true, appointment });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_BOOKING',
        message: 'That exact time slot was just booked. Please choose another time.',
      });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.patch('/appointments/:id/reschedule', async (req, res) => {
  try {
    const { startTime, durationMinutes, note = '' } = req.body || {};
    const appt = await Appointment.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (appt.status === 'CANCELLED') {
      return res.status(400).json({ success: false, message: 'Cancelled appointments cannot be rescheduled.' });
    }

    const newStart = new Date(startTime);
    if (Number.isNaN(newStart.getTime())) {
      return res.status(400).json({ success: false, message: 'Valid new startTime is required.' });
    }
    const dur = Math.min(Math.max(Number(durationMinutes) || appt.durationMinutes || 30, 10), 240);
    const newEnd = new Date(newStart.getTime() + dur * 60 * 1000);

    const conflict = await findOverlappingAppointment({
      workspaceId: req.workspaceId,
      startTime: newStart,
      endTime: newEnd,
      excludeId: appt._id,
    });
    if (conflict) {
      return res.status(409).json({
        success: false,
        code: 'BOOKING_CONFLICT',
        message: `New time conflicts with "${conflict.title}".`,
      });
    }

    const oldStart = appt.startTime;
    appt.startTime = newStart;
    appt.endTime = newEnd;
    appt.durationMinutes = dur;
    appt.status = 'RESCHEDULED';
    appt.slotLockKey = `${req.workspaceId}:${newStart.toISOString()}`;
    appt.reminderSent = false;
    appt.reminderSentAt = null;
    appt.reminderScheduledFor = new Date(newStart.getTime() - 60 * 60 * 1000);
    appt.history.push({ action: 'RESCHEDULED', fromStart: oldStart, toStart: newStart, actor: req.user?.email || 'client', note });
    await appt.save();

    return res.json({ success: true, appointment: appt });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, code: 'DUPLICATE_BOOKING', message: 'Target slot is already booked.' });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.patch('/appointments/:id/cancel', async (req, res) => {
  try {
    const { reason = 'Cancelled by client' } = req.body || {};
    const appt = await Appointment.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });

    appt.status = 'CANCELLED';
    appt.cancelReason = String(reason).slice(0, 300);
    appt.slotLockKey = undefined; // Free slot so another customer can book it cleanly
    appt.history.push({ action: 'CANCELLED', fromStart: appt.startTime, actor: req.user?.email || 'client', note: appt.cancelReason });
    await appt.save();

    return res.json({ success: true, appointment: appt });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/appointments/reminders/dispatch', async (req, res) => {
  try {
    const now = new Date();
    const due = await Appointment.find({
      workspaceId: req.workspaceId,
      status: { $in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] },
      reminderSent: false,
      reminderScheduledFor: { $lte: now },
      startTime: { $gt: now },
    });

    for (const appt of due) {
      appt.reminderSent = true;
      appt.reminderSentAt = now;
      appt.history.push({
        action: 'REMINDER_SENT',
        toStart: appt.startTime,
        actor: 'AUTOMATION',
        note: `Reminder dispatched via ${appt.reminderChannel || 'EMAIL'}`,
      });
      await appt.save();
    }

    return res.json({ success: true, dispatchedCount: due.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
