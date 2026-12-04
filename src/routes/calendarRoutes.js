import express from 'express';
import mongoose from 'mongoose';
import { calendarService } from '../services/calendar/CalendarService.js';
import { Workspace } from '../models/Workspace.js';
import { Lead } from '../models/Lead.js';
import { Appointment } from '../models/Appointment.js';
import { authMiddleware, verifyWorkspaceAccess, requireSuperAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * Sliding Window In-Memory Rate Limiter
 */
function createSlidingWindowRateLimiter({ windowMs, maxRequests, message }) {
  const store = new Map();
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of store.entries()) {
      const valid = timestamps.filter((t) => now - t < windowMs);
      if (valid.length === 0) store.delete(key);
      else store.set(key, valid);
    }
  }, 2 * 60 * 1000);
  cleanupTimer.unref();

  return (req, res, next) => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null) || req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let timestamps = store.get(ip) || [];
    timestamps = timestamps.filter((t) => now - t < windowMs);
    if (timestamps.length >= maxRequests) {
      return res.status(429).json({
        success: false,
        message: message || 'Too many requests. Please try again later.',
      });
    }
    timestamps.push(now);
    store.set(ip, timestamps);
    next();
  };
}

const bookingRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many booking attempts from this network. Please wait 15 minutes before trying again.',
});

const slotsRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Too many availability checks from this network. Please try again shortly.',
});

/**
 * GET /api/calendar/slots
 * Instant slot availability check (<300ms) for AI Voice Agent and WhatsApp bots
 */
router.get('/slots', slotsRateLimiter, async (req, res) => {
  try {
    const { workspaceId, date, days, timezone } = req.query;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    const workspace = await Workspace.findById(workspaceId).select('_id');
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const result = await calendarService.getAvailableSlots({
      workspaceId,
      date,
      days: days ? Number(days) : 3,
      timezone: timezone || 'America/New_York',
    });

    return res.json(result);
  } catch (error) {
    console.error('[CalendarRoutes] Error checking slots:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/calendar/book
 * Schedule an appointment with automatic Google Meet link and SMS reminder trigger
 */
router.post('/book', bookingRateLimiter, async (req, res) => {
  try {
    const io = req.app.get('io');
    const {
      workspaceId,
      leadId,
      title,
      description,
      startTime,
      endTime,
      attendeeName,
      attendeeEmail,
      attendeePhone,
      bookedBy,
      timezone,
      notes,
    } = req.body;

    if (!workspaceId || !startTime || !attendeeName || !attendeeEmail) {
      return res.status(400).json({
        success: false,
        message: 'workspaceId, startTime, attendeeName, and attendeeEmail are required',
      });
    }
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId format' });
    }

    const workspace = await Workspace.findById(workspaceId).select('_id');
    if (!workspace) {
      return res.status(404).json({ success: false, message: 'Workspace not found' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(attendeeEmail.trim())) {
      return res.status(400).json({ success: false, message: 'A valid attendee email address is required.' });
    }

    const parsedStart = new Date(startTime);
    if (isNaN(parsedStart.getTime()) || parsedStart.getTime() < Date.now() - 60000) {
      return res.status(400).json({ success: false, message: 'Start time must be a valid future date and time.' });
    }

    if (attendeeName.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Attendee name must be 100 characters or fewer.' });
    }
    if (title && title.length > 200) {
      return res.status(400).json({ success: false, message: 'Title must be 200 characters or fewer.' });
    }
    if (notes && notes.length > 2000) {
      return res.status(400).json({ success: false, message: 'Notes must be 2000 characters or fewer.' });
    }

    const result = await calendarService.bookAppointment({
      workspaceId,
      leadId,
      title,
      description,
      startTime,
      endTime,
      attendeeName,
      attendeeEmail,
      attendeePhone,
      bookedBy: bookedBy || 'AI_VOICE_AGENT',
      timezone: timezone || 'America/New_York',
      notes,
      io,
    });

    return res.status(201).json(result);
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({ success: false, message: error.message });
    }
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('[CalendarRoutes] Error booking appointment:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/calendar/appointments
 * List appointments with filters
 */
router.get('/appointments', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { startDate, endDate, status, limit } = req.query;

    const result = await calendarService.getAppointments({
      workspaceId,
      startDate,
      endDate,
      status,
      limit: limit ? Number(limit) : 50,
    });

    return res.json(result);
  } catch (error) {
    console.error('[CalendarRoutes] Error fetching appointments:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PATCH /api/calendar/appointments/:id
 * Update status or reschedule
 */
router.patch('/appointments/:id', authMiddleware, async (req, res) => {
  try {
    const io = req.app.get('io');
    const { id } = req.params;
    const { status, notes, newStartTime, newEndTime, rescheduleReason } = req.body;

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    if (req.user.role !== 'superadmin' && appointment.workspaceId.toString() !== req.workspaceId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant data access is strictly forbidden.',
      });
    }

    if (newEndTime && !newStartTime) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported duration-only update: newStartTime is required when providing newEndTime.',
      });
    }

    if (newStartTime) {
      const result = await calendarService.rescheduleAppointment({
        appointmentId: id,
        workspaceId: appointment.workspaceId,
        newStartTime,
        newEndTime,
        reason: rescheduleReason,
        io,
      });
      return res.json(result);
    }

    const result = await calendarService.updateAppointmentStatus({
      appointmentId: id,
      workspaceId: appointment.workspaceId,
      status,
      notes,
      io,
    });

    return res.json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    console.error('[CalendarRoutes] Error updating appointment:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/calendar/config
 * Get calendar connection settings
 */
router.get('/config', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const result = await calendarService.getCalendarConfig(workspaceId);
    return res.json(result);
  } catch (error) {
    console.error('[CalendarRoutes] Error fetching calendar config:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/calendar/google/connect
 * Connect Google Calendar OAuth
 */
router.post('/google/connect', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { email, calendarId, accessToken, refreshToken } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }

    const result = await calendarService.connectGoogleCalendar({
      workspaceId,
      email,
      calendarId,
      accessToken,
      refreshToken,
    });

    return res.json(result);
  } catch (error) {
    console.error('[CalendarRoutes] Error connecting Google Calendar:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/calendar/calcom/connect
 * Connect Cal.com API
 */
router.post('/calcom/connect', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { apiKey, eventTypeId, username } = req.body;
    const workspaceId = req.workspaceId;
    if (!workspaceId || !apiKey || !username) {
      return res.status(400).json({ success: false, message: 'workspaceId, apiKey, and username are required' });
    }

    const result = await calendarService.connectCalCom({
      workspaceId,
      apiKey,
      eventTypeId,
      username,
    });

    return res.json(result);
  } catch (error) {
    console.error('[CalendarRoutes] Error connecting Cal.com:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/calendar/reminders/process
 * Trigger reminder dispatch check
 */
router.post('/reminders/process', authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const io = req.app.get('io');
    const result = await calendarService.processUpcomingReminders(io);
    return res.json({ success: true, result });
  } catch (error) {
    console.error('[CalendarRoutes] Error processing reminders:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
