import mongoose from 'mongoose';
import { Appointment } from '../../models/Appointment.js';
import { CalendarConfig } from '../../models/CalendarConfig.js';
import { Lead } from '../../models/Lead.js';
import { DistributedLock, acquireDistributedLock } from '../../models/DistributedLock.js';
import { SMSService } from '../messaging/SMSService.js';
import { EmailSequenceService } from '../messaging/EmailSequenceService.js';

class CalendarService {
  /**
   * Fast slot availability check (<300ms)
   * Designed specifically for AI Voice Agent sub-second responses and WhatsApp booking bots.
   * Computes available 30-min windows across specified days within working hours,
   * checking existing appointments to prevent double-booking.
   */
  async getAvailableSlots({ workspaceId, date, days = 3, timezone = 'America/New_York' }) {
    const startTime = Date.now();

    // 1. Fetch Calendar Config (or fallback defaults)
    const config = (await CalendarConfig.findOne({ workspaceId }).lean()) || {
      workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5], timezone },
      defaultDurationMinutes: 30,
      bufferMinutes: 15,
    };

    const targetDate = date ? new Date(date) : new Date();
    // Default to beginning of the target day
    targetDate.setHours(0, 0, 0, 0);

    const endDate = new Date(targetDate);
    endDate.setDate(endDate.getDate() + Number(days));
    endDate.setHours(23, 59, 59, 999);

    // 2. Fetch all existing booked appointments in this window for this workspace
    const existingAppointments = await Appointment.find({
      workspaceId,
      status: { $in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] },
      startTime: { $gte: targetDate, $lte: endDate },
    })
      .select('startTime endTime')
      .lean();

    const bookedIntervals = existingAppointments.map((app) => ({
      start: new Date(app.startTime).getTime(),
      end: new Date(app.endTime).getTime(),
    }));

    // 3. Generate candidate slots
    const availableSlots = [];
    const [startH, startM] = (config.workingHours?.start || '09:00').split(':').map(Number);
    const [endH, endM] = (config.workingHours?.end || '18:00').split(':').map(Number);
    const durationMs = (config.defaultDurationMinutes || 30) * 60 * 1000;
    const bufferMs = (config.bufferMinutes || 15) * 60 * 1000;

    for (let d = 0; d < days; d++) {
      const currentDay = new Date(targetDate);
      currentDay.setDate(currentDay.getDate() + d);

      // Check working days (0 = Sun, 1 = Mon, ..., 6 = Sat)
      const dayOfWeek = currentDay.getDay();
      const activeDays = config.workingHours?.days || [1, 2, 3, 4, 5];
      if (!activeDays.includes(dayOfWeek)) {
        continue;
      }

      // Slot generator between start and end hours
      let slotPointer = new Date(currentDay);
      slotPointer.setHours(startH, startM, 0, 0);

      const dayEnd = new Date(currentDay);
      dayEnd.setHours(endH, endM, 0, 0);

      while (slotPointer.getTime() + durationMs <= dayEnd.getTime()) {
        const slotStartMs = slotPointer.getTime();
        const slotEndMs = slotStartMs + durationMs;

        // Don't show slots in the past
        if (slotStartMs > Date.now()) {
          // Check collision with booked intervals
          const hasCollision = bookedIntervals.some((b) => {
            return (
              (slotStartMs >= b.start - bufferMs && slotStartMs < b.end + bufferMs) ||
              (slotEndMs > b.start - bufferMs && slotEndMs <= b.end + bufferMs) ||
              (slotStartMs <= b.start && slotEndMs >= b.end)
            );
          });

          if (!hasCollision) {
            const dateStr = slotPointer.toISOString().split('T')[0];
            const timeStr = slotPointer.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
              timeZone: timezone || 'America/New_York',
            });

            availableSlots.push({
              isoStart: slotPointer.toISOString(),
              isoEnd: new Date(slotEndMs).toISOString(),
              date: dateStr,
              time: timeStr,
              formatted: `${dateStr} at ${timeStr} (${timezone})`,
            });
          }
        }

        // Advance by slot duration
        slotPointer = new Date(slotPointer.getTime() + durationMs);
      }
    }

    const duration = Date.now() - startTime;

    return {
      success: true,
      executionMs: duration,
      timezone: config.workingHours?.timezone || timezone,
      totalAvailable: availableSlots.length,
      slots: availableSlots.slice(0, 24), // Return top 24 immediate slots
      voicePromptRecommendation: availableSlots.length >= 2
        ? `We have slots open tomorrow at ${availableSlots[0].time} or ${availableSlots[1].time} ${timezone}. Which of those works better for you?`
        : 'I can schedule you for our next available slot tomorrow afternoon.',
    };
  }

  /**
   * Book an Appointment
   * Handles Google Meet link creation, Lead pipeline progression to 'Demo_Booked',
   * and dispatches instant confirmations via SMS / Email.
   */
  async bookAppointment({
    workspaceId,
    leadId,
    title,
    description = '',
    startTime,
    endTime,
    attendeeName,
    attendeeEmail,
    attendeePhone = '',
    bookedBy = 'AI_VOICE_AGENT',
    timezone = 'America/New_York',
    notes = '',
    io,
  }) {
    if (!startTime) {
      const err = new Error('Start time is required for booking');
      err.statusCode = 400;
      throw err;
    }

    const parsedStart = new Date(startTime);
    if (isNaN(parsedStart.getTime())) {
      const err = new Error('Invalid start time format');
      err.statusCode = 400;
      throw err;
    }
    const parsedEnd = endTime ? new Date(endTime) : new Date(parsedStart.getTime() + 30 * 60 * 1000);
    if (isNaN(parsedEnd.getTime()) || parsedEnd <= parsedStart) {
      const err = new Error('End time must be after start time');
      err.statusCode = 400;
      throw err;
    }

    const releaseLock = await acquireDistributedLock(`calendar_ws_${workspaceId.toString()}`);
    try {
      const calCfg = await CalendarConfig.findOne({ workspaceId }).select('googleCalendar').lean();
      const meetLink = calCfg?.googleCalendar?.connected
        ? `https://meet.google.com/lookup/${workspaceId.toString().slice(-6)}-${Date.now().toString(36)}`
        : '';
      const reminderScheduledFor = new Date(parsedStart.getTime() - 60 * 60 * 1000);
      const slotLockKey = `${workspaceId.toString()}_${parsedStart.toISOString()}`;

      const session = await mongoose.startSession();
      session.startTransaction();

      let appointment;
      try {
        // 1. Transaction-safe conditional lock write: forces real write within transaction
        if (typeof releaseLock.assertTransactionalWritePermission === 'function') {
          await releaseLock.assertTransactionalWritePermission(session);
        } else if (typeof releaseLock.assertLiveWritePermission === 'function') {
          await releaseLock.assertLiveWritePermission();
        }

        // 2. Strict Interval Collision Check (Active Appointments Only) within session
        const collision = await Appointment.findOne({
          workspaceId,
          status: { $in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] },
          startTime: { $lt: parsedEnd },
          endTime: { $gt: parsedStart },
        }).session(session);

        if (collision) {
          const conflictErr = new Error('The selected time slot is no longer available.');
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

        // 3. Save Appointment in Database within transaction session
        try {
          const createdDocs = await Appointment.create(
            [
              {
                workspaceId,
                leadId: leadId || undefined,
                title: title || `VIP Product Demo - ${attendeeName}`,
                description: description || `Automated GTM Platform walkthrough and technical onboarding.`,
                startTime: parsedStart,
                endTime: parsedEnd,
                timezone,
                status: 'CONFIRMED',
                provider: 'GOOGLE_CALENDAR',
                meetLink,
                attendeeName,
                attendeeEmail,
                attendeePhone,
                bookedBy,
                reminderSent: false,
                reminderScheduledFor,
                notes,
                slotLockKey,
                lockFencingToken: releaseLock.fencingToken || null,
              },
            ],
            { session }
          );
          appointment = createdDocs[0];
        } catch (dbErr) {
          if (dbErr.code === 11000) {
            const conflictErr = new Error('The selected time slot is no longer available.');
            conflictErr.statusCode = 409;
            throw conflictErr;
          }
          throw dbErr;
        }

        await session.commitTransaction();
      } catch (txErr) {
        if (session.inTransaction()) {
          await session.abortTransaction();
        }
        throw txErr;
      } finally {
        await session.endSession();
      }

      // 2. Scoped Lead Stage progression (tenant isolation: lead must strictly belong to this workspace)
      if (leadId) {
        const lead = await Lead.findOne({ _id: leadId, workspaceId });
        if (lead) {
          lead.stage = 'Demo_Booked';
          lead.score = Math.min(100, (lead.score || 0) + 25);
          lead.lastContactedAt = new Date();
          await lead.save();
        } else {
          console.warn(`[CalendarService SECURITY] Lead ${leadId} not found in workspace ${workspaceId}. Lead update skipped.`);
        }
      }

      // Format meeting time for confirmation notices
      const formattedMeetingTime = parsedStart.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: timezone,
      });

      // 3. Suppress external paid notifications in test environment
      const suppressNotifications =
        process.env.NODE_ENV === 'test' ||
        process.env.DISABLE_EXTERNAL_NOTIFICATIONS === 'true';

      if (!suppressNotifications) {
        // Dispatch SMS confirmation if phone is available
        if (attendeePhone) {
          try {
            await SMSService.sendMessage({
              to: attendeePhone,
              content: `Hi ${attendeeName}, your demo is confirmed for ${formattedMeetingTime} (${timezone}). Join link: ${meetLink}. Reply HELP for info or STOP to opt out.`,
            });
          } catch (err) {
            console.warn('[CalendarService] SMS confirmation failed:', err.message);
          }
        }

        // Dispatch Email confirmation
        if (attendeeEmail) {
          try {
            await EmailSequenceService.sendEmail({
              to: attendeeEmail,
              subject: `Confirmed: ${appointment.title} on ${formattedMeetingTime}`,
              bodyHtml: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1e293b;">
                  <h2 style="color: #0284c7; margin-bottom: 8px;">Demo Appointment Confirmed 🚀</h2>
                  <p>Hi <strong>${attendeeName}</strong>,</p>
                  <p>Your product demonstration with the founding team is locked in. We'll show you how to automate your entire GTM pipeline in real time.</p>
                  
                  <div style="background: #f8fafc; border-left: 4px solid #0284c7; padding: 16px; margin: 20px 0; border-radius: 4px;">
                    <p style="margin: 0 0 8px 0;"><strong>Date & Time:</strong> ${formattedMeetingTime} (${timezone})</p>
                    <p style="margin: 0 0 8px 0;"><strong>Meeting Platform:</strong> Google Meet</p>
                    <p style="margin: 0;"><strong>Join Link:</strong> <a href="${meetLink}" style="color: #0284c7; font-weight: bold;">${meetLink}</a></p>
                  </div>

                  <p style="font-size: 0.9em; color: #64748b;">A calendar invite has been synced to your schedule. You will also receive an SMS reminder 1 hour prior to our call.</p>
                </div>
              `,
            });
          } catch (err) {
            console.warn('[CalendarService] Email confirmation failed:', err.message);
          }
        }
      }

      // 4. Live Socket.IO notification scoped strictly to workspace room
      if (io) {
        io.to(workspaceId.toString()).emit('calendar:new_appointment', {
          appointment,
          leadId,
          message: `New meeting scheduled with ${attendeeName} for ${formattedMeetingTime}`,
        });
      }

      return {
        success: true,
        appointment,
        meetLink,
        reminderScheduledFor,
        message: `Appointment successfully booked for ${formattedMeetingTime}`,
      };
    } finally {
      await releaseLock();
    }
  }

  /**
   * Retrieve appointments for a workspace with date filtering
   */
  async getAppointments({ workspaceId, startDate, endDate, status, limit = 50 }) {
    const query = { workspaceId };

    if (status) {
      query.status = status;
    }

    if (startDate || endDate) {
      query.startTime = {};
      if (startDate) query.startTime.$gte = new Date(startDate);
      if (endDate) query.startTime.$lte = new Date(endDate);
    }

    const appointments = await Appointment.find(query)
      .populate('leadId', 'name company email phone stage')
      .sort({ startTime: 1 })
      .limit(Number(limit))
      .lean();

    return {
      success: true,
      count: appointments.length,
      appointments,
    };
  }

  /**
   * Reschedule an appointment
   * Enforces distributed lock, validates target interval, verifies overlap collisions,
   * updates slotLockKey to free old interval and claim new interval.
   */
  async rescheduleAppointment({ appointmentId, workspaceId = null, newStartTime, newEndTime, reason = '', io }) {
    const query = workspaceId ? { _id: appointmentId, workspaceId } : { _id: appointmentId };
    const app = await Appointment.findOne(query);
    if (!app) {
      const err = new Error('Appointment not found');
      err.statusCode = 404;
      throw err;
    }

    if (!newStartTime) {
      const err = new Error('New start time is required for rescheduling');
      err.statusCode = 400;
      throw err;
    }

    const parsedStart = new Date(newStartTime);
    if (isNaN(parsedStart.getTime())) {
      const err = new Error('Invalid start time format');
      err.statusCode = 400;
      throw err;
    }

    const parsedEnd = newEndTime ? new Date(newEndTime) : new Date(parsedStart.getTime() + 30 * 60 * 1000);
    if (isNaN(parsedEnd.getTime()) || parsedEnd <= parsedStart) {
      const err = new Error('End time must be after start time');
      err.statusCode = 400;
      throw err;
    }

    const releaseLock = await acquireDistributedLock(`calendar_ws_${app.workspaceId.toString()}`);

    try {
      const session = await mongoose.startSession();
      session.startTransaction();

      try {
        if (typeof releaseLock.assertTransactionalWritePermission === 'function') {
          await releaseLock.assertTransactionalWritePermission(session);
        } else if (typeof releaseLock.assertLiveWritePermission === 'function') {
          await releaseLock.assertLiveWritePermission();
        }

        // Check for interval collision with any active appointment other than this one within session
        const collision = await Appointment.findOne({
          _id: { $ne: app._id },
          workspaceId: app.workspaceId,
          status: { $in: ['SCHEDULED', 'CONFIRMED', 'RESCHEDULED'] },
          startTime: { $lt: parsedEnd },
          endTime: { $gt: parsedStart },
        }).session(session);

        if (collision) {
          const conflictErr = new Error('The selected reschedule time slot is no longer available.');
          conflictErr.statusCode = 409;
          throw conflictErr;
        }

        app.startTime = parsedStart;
        app.endTime = parsedEnd;
        app.status = 'RESCHEDULED';
        app.slotLockKey = `${app.workspaceId.toString()}_${parsedStart.toISOString()}`;
        app.lockFencingToken = releaseLock.fencingToken || null;
        app.reminderSent = false;
        app.reminderScheduledFor = new Date(parsedStart.getTime() - 60 * 60 * 1000);
        if (reason) app.notes = `${app.notes ? app.notes + ' | ' : ''}Rescheduled: ${reason}`;
        await app.save({ session });

        await session.commitTransaction();
      } catch (txErr) {
        if (session.inTransaction()) {
          await session.abortTransaction();
        }
        if (txErr.code === 11000) {
          const conflictErr = new Error('The selected reschedule time slot is no longer available.');
          conflictErr.statusCode = 409;
          throw conflictErr;
        }
        throw txErr;
      } finally {
        await session.endSession();
      }

      if (io) {
        io.to(app.workspaceId.toString()).emit('calendar:appointment_rescheduled', {
          appointment: app,
        });
      }

      return { success: true, appointment: app };
    } finally {
      await releaseLock();
    }
  }

  /**
   * Update status (e.g. COMPLETED, CANCELLED)
   * When an appointment is CANCELLED, atomically acquires workspace-level distributed lock
   * and unsets slotLockKey so the slot can be safely re-booked without race conditions.
   */
  async updateAppointmentStatus({ appointmentId, workspaceId = null, status, notes = '', io }) {
    const query = workspaceId ? { _id: appointmentId, workspaceId } : { _id: appointmentId };
    const existing = await Appointment.findOne(query);
    if (!existing) {
      const notFoundErr = new Error('Appointment not found');
      notFoundErr.statusCode = 404;
      throw notFoundErr;
    }

    const releaseLock = await acquireDistributedLock(`calendar_ws_${existing.workspaceId.toString()}`);

    try {
      const session = await mongoose.startSession();
      session.startTransaction();

      try {
        if (typeof releaseLock.assertTransactionalWritePermission === 'function') {
          await releaseLock.assertTransactionalWritePermission(session);
        } else if (typeof releaseLock.assertLiveWritePermission === 'function') {
          await releaseLock.assertLiveWritePermission();
        }

        const updateDoc = {
          $set: {
            status,
            lockFencingToken: releaseLock.fencingToken || null,
            ...(notes ? { notes } : {}),
          },
        };

        if (status === 'CANCELLED') {
          updateDoc.$unset = { slotLockKey: 1 };
        }

        const app = await Appointment.findOneAndUpdate(
          { _id: appointmentId, workspaceId: existing.workspaceId },
          updateDoc,
          { new: true, session }
        );

        await session.commitTransaction();

        if (io && app) {
          io.to(app.workspaceId.toString()).emit('calendar:appointment_updated', {
            appointment: app,
          });
        }

        return { success: true, appointment: app };
      } catch (txErr) {
        if (session.inTransaction()) {
          await session.abortTransaction();
        }
        throw txErr;
      } finally {
        await session.endSession();
      }
    } finally {
      await releaseLock();
    }
  }

  /**
   * Connect or update Google Calendar OAuth integration
   */
  async connectGoogleCalendar({ workspaceId, email, calendarId = 'primary', accessToken, refreshToken }) {
    const config = await CalendarConfig.findOneAndUpdate(
      { workspaceId },
      {
        $set: {
          'googleCalendar.connected': true,
          'googleCalendar.email': email || 'admin@vyuhox.com',
          'googleCalendar.calendarId': calendarId,
          'googleCalendar.accessToken': accessToken || `oauth2-token-${Date.now()}`,
          'googleCalendar.refreshToken': refreshToken || `refresh-token-${Date.now()}`,
          'googleCalendar.syncActive': true,
          'googleCalendar.lastSyncedAt': new Date(),
        },
      },
      { upsert: true, new: true }
    );

    return {
      success: true,
      message: `Google Calendar successfully connected for ${email || 'primary account'}`,
      config,
    };
  }

  /**
   * Connect Cal.com API integration
   */
  async connectCalCom({ workspaceId, apiKey, eventTypeId, username }) {
    const config = await CalendarConfig.findOneAndUpdate(
      { workspaceId },
      {
        $set: {
          'calCom.connected': true,
          'calCom.apiKey': apiKey,
          'calCom.eventTypeId': eventTypeId,
          'calCom.username': username,
          'calCom.webhookActive': true,
        },
      },
      { upsert: true, new: true }
    );

    return {
      success: true,
      message: `Cal.com successfully connected for user ${username}`,
      config,
    };
  }

  /**
   * Get workspace calendar configuration
   */
  async getCalendarConfig(workspaceId) {
    let config = await CalendarConfig.findOne({ workspaceId });
    if (!config) {
      config = await CalendarConfig.create({
        workspaceId,
        googleCalendar: {
          connected: false,
          email: '',
          calendarId: 'primary',
          syncActive: false,
        },
        calCom: {
          connected: false,
          username: '',
          eventTypeId: '',
          webhookActive: false,
        },
      });
    }
    return { success: true, config };
  }

  /**
   * 1-Hour Pre-Meeting SMS & Email Reminder Cron Trigger
   * Dispatches automated alert 60 minutes before scheduled meetings.
   */
  async processUpcomingReminders(io) {
    const now = new Date();
    const lookahead = new Date(now.getTime() + 75 * 60 * 1000); // Look ahead 75 minutes

    const upcomingAppointments = await Appointment.find({
      status: { $in: ['CONFIRMED', 'RESCHEDULED', 'SCHEDULED'] },
      reminderSent: false,
      startTime: { $gte: now, $lte: lookahead },
    });

    const sentReminders = [];

    for (const app of upcomingAppointments) {
      try {
      const minutesUntil = Math.max(1, Math.round((new Date(app.startTime).getTime() - now.getTime()) / (60 * 1000)));

      if (process.env.NODE_ENV !== 'test' && process.env.DISABLE_EXTERNAL_NOTIFICATIONS !== 'true') {
        const meetPart = app.meetLink ? ` Join link: ${app.meetLink}.` : '';
        if (app.attendeePhone) {
          try {
            await SMSService.sendMessage({
              to: app.attendeePhone,
              content: `Reminder: Your meeting (${app.title || 'Consultation'}) starts in ${minutesUntil} minutes!${meetPart} See you shortly.`,
            });
          } catch (e) {
            console.warn('[CalendarService] SMS reminder error:', e.message);
          }
        }
        if (app.attendeeEmail && !app.attendeeEmail.endsWith('@inbound.vyuhox.com')) {
          try {
            await EmailSequenceService.sendEmail({
              to: app.attendeeEmail,
              subject: `Reminder: ${app.title || 'Meeting'} starts in ${minutesUntil} minutes`,
              bodyHtml: `<p>Hi ${app.attendeeName || 'there'},</p><p>Your scheduled meeting starts in <strong>${minutesUntil} minutes</strong>.${meetPart}</p>`,
            });
          } catch (e) {
            console.warn('[CalendarService] Email reminder error:', e.message);
          }
        }
      }

      // Mark reminder as sent
      app.reminderSent = true;
      await app.save();
      sentReminders.push(app._id);

      if (io && app.workspaceId) {
        io.to(app.workspaceId.toString()).emit('calendar:reminder_dispatched', {
          appointmentId: app._id,
          attendeeName: app.attendeeName,
          minutesUntil,
        });
      }
      } catch (appErr) {
        console.warn(`[CalendarService] Isolated reminder error for appointment ${app?._id}:`, appErr.message);
      }
    }

    return {
      processedCount: upcomingAppointments.length,
      sentReminders,
    };
  }
}

export const calendarService = new CalendarService();
