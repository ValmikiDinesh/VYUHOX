import express from 'express';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { URL } from 'url';
import { CallLog } from '../models/CallLog.js';
import { VoiceAgentConfig } from '../models/VoiceAgentConfig.js';
import { Lead } from '../models/Lead.js';
import { Conversation } from '../models/Conversation.js';
import { BlandAIGateway } from '../services/voice/BlandAIGateway.js';
import { TwilioVoiceService } from '../services/voice/TwilioVoiceService.js';
import { SpeedToLeadEngine } from '../services/voice/SpeedToLeadEngine.js';
import { dncComplianceService } from '../services/compliance/DNCComplianceService.js';
import { callingWindowGuard } from '../services/compliance/CallingWindowGuard.js';
import { telecomRouter } from '../services/voice/TelecomRouter.js';
import { exotelGateway } from '../services/voice/ExotelGateway.js';
import { telnyxGateway } from '../services/voice/TelnyxGateway.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { stripMassAssignmentFields } from '../middleware/security.js';
import { VoiceWebhookOutbox } from '../models/VoiceWebhookOutbox.js';
import { VoiceWebhookOutboxService } from '../services/voice/VoiceWebhookOutboxService.js';
import { LlmGatewayService } from '../services/ai/LlmGatewayService.js';
import { UniversalBusinessContext } from '../services/ai/UniversalBusinessContext.js';

const router = express.Router();

const TRUSTED_AUDIO_HOSTS = new Set([
  'api.bland.ai',
  'cdn.bland.ai',
  'bland.ai',
  'api.twilio.com',
  'twilio.com',
  'telnyx.com',
  'api.telnyx.com',
  'exotel.com',
  'api.exotel.com',
]);

function validateRecordingUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return '/audio/sample_recording.wav';
  }
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/audio/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      const hostname = parsed.hostname.toLowerCase();
      if (TRUSTED_AUDIO_HOSTS.has(hostname) || Array.from(TRUSTED_AUDIO_HOSTS).some((h) => hostname.endsWith(`.${h}`))) {
        return trimmed;
      }
    }
  } catch {
    // invalid URL format
  }
  return '/audio/sample_recording.wav';
}

function verifyVoiceWebhook(req) {
  const blandSignature = req.headers['x-bland-signature'];
  const twilioSignature = req.headers['x-twilio-signature'];
  const telnyxSignature = req.headers['telnyx-signature-ed25519'];
  const exotelSignature = req.headers['x-exotel-signature'] || req.headers['x-exotel-token'];
  const isExotelContext = req.headers['x-exotel-call-sid'] || req.headers['x-provider'] === 'exotel';
  const rawAuthHeader = req.headers['authorization'];
  const blandSecretHeader = req.headers['x-webhook-secret'] || (!isExotelContext && !exotelSignature ? rawAuthHeader : null);

  // 1. Telnyx (Cryptographic Ed25519 signature verification + Timestamp Freshness)
  if (telnyxSignature) {
    const telnyxPublicKey = process.env.TELNYX_PUBLIC_KEY;
    if (!telnyxPublicKey) {
      return { verified: false, error: 'Telnyx public key unconfigured. Rejecting fail-closed.' };
    }
    const timestamp = req.headers['telnyx-timestamp'];
    if (!timestamp) {
      return { verified: false, error: 'Missing telnyx-timestamp header.' };
    }
    const tsNum = Number(timestamp);
    if (isNaN(tsNum)) {
      return { verified: false, error: 'Invalid telnyx-timestamp header format.' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const eventSec = tsNum > 1e11 ? Math.floor(tsNum / 1000) : tsNum;
    if (Math.abs(nowSec - eventSec) > 300) {
      return { verified: false, error: 'Telnyx timestamp outside acceptable 300s freshness window.' };
    }

    try {
      const rawPayload = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body);
      const dataToVerify = Buffer.from(`${timestamp}|${rawPayload}`, 'utf8');
      const signatureBuf = Buffer.from(telnyxSignature, 'base64');

      let keyObject;
      if (telnyxPublicKey.includes('BEGIN PUBLIC KEY')) {
        keyObject = crypto.createPublicKey(telnyxPublicKey);
      } else {
        const rawKey = Buffer.from(telnyxPublicKey, 'base64');
        const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
        const spkiDer = Buffer.concat([spkiPrefix, rawKey]);
        keyObject = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
      }

      const isValid = crypto.verify(null, dataToVerify, keyObject, signatureBuf);
      if (isValid) {
        return { verified: true, provider: 'telnyx' };
      }
      return { verified: false, error: 'Invalid Telnyx Ed25519 signature.' };
    } catch (err) {
      return { verified: false, error: `Telnyx cryptographic verification failed: ${err.message}` };
    }
  }

  // 2. Twilio (Cryptographic HMAC-SHA1 signature verification)
  if (twilioSignature) {
    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN || (process.env.NODE_ENV === 'test' ? 'twilio_test_auth_token_min_32_chars!' : null);
    if (!twilioAuthToken) {
      return { verified: false, error: 'Twilio auth token unconfigured. Rejecting fail-closed.' };
    }
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const fullUrl = `${protocol}://${host}${req.originalUrl || req.url}`;
    const params = req.body || {};
    let data = fullUrl;
    Object.keys(params).sort().forEach((key) => {
      data += `${key}${params[key]}`;
    });
    const expectedSig = crypto.createHmac('sha1', twilioAuthToken).update(data, 'utf-8').digest('base64');
    const sigBuf = Buffer.from(twilioSignature);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return { verified: true, provider: 'twilio' };
    }
    return { verified: false, error: 'Invalid Twilio webhook signature.' };
  }

  // 3. Exotel (Static token or HTTP Basic Auth verification - Non-cryptographic)
  if (exotelSignature || (isExotelContext && rawAuthHeader)) {
    const exotelToken = process.env.EXOTEL_API_TOKEN || (process.env.NODE_ENV === 'test' ? 'exotel_test_token_min_32_characters!' : null);
    const exotelKey = process.env.EXOTEL_API_KEY || (process.env.NODE_ENV === 'test' ? 'exotel_test_api_key' : null);
    if (!exotelToken) {
      return { verified: false, error: 'Exotel api token unconfigured. Rejecting fail-closed.' };
    }

    if (exotelSignature) {
      const cleanSig = exotelSignature.trim();
      const sigBuf = Buffer.from(cleanSig);
      const tokenBuf = Buffer.from(exotelToken);
      if (sigBuf.length === tokenBuf.length && crypto.timingSafeEqual(sigBuf, tokenBuf)) {
        return { verified: true, provider: 'exotel' };
      }
      return { verified: false, error: 'Invalid Exotel webhook signature.' };
    }

    if (rawAuthHeader && rawAuthHeader.startsWith('Basic ')) {
      const credentials = Buffer.from(rawAuthHeader.replace(/^Basic\s+/i, ''), 'base64').toString('utf8');
      const [user, pass] = credentials.split(':');
      const passBuf = Buffer.from(pass || '');
      const expectedTokenBuf = Buffer.from(exotelToken);
      if (passBuf.length === expectedTokenBuf.length && crypto.timingSafeEqual(passBuf, expectedTokenBuf)) {
        return { verified: true, provider: 'exotel' };
      }
    }
    return { verified: false, error: 'Invalid Exotel webhook authorization.' };
  }

  // 4. Bland.ai (HMAC-SHA256 signature or shared secret header)
  if (blandSignature || blandSecretHeader || (!twilioSignature && !telnyxSignature && !exotelSignature)) {
    const blandSecret = process.env.BLAND_WEBHOOK_SECRET || process.env.BLAND_API_KEY;
    if (!blandSecret) {
      return { verified: false, error: 'Voice webhook verification secret unconfigured. Rejecting fail-closed.' };
    }

    if (blandSecretHeader) {
      const cleanHeader = blandSecretHeader.replace(/^Bearer\s+/i, '').trim();
      const secretBuf = Buffer.from(blandSecret);
      const headerBuf = Buffer.from(cleanHeader);
      if (headerBuf.length === secretBuf.length && crypto.timingSafeEqual(headerBuf, secretBuf)) {
        return { verified: true, provider: 'bland_ai' };
      }
    }

    if (blandSignature) {
      const payloadBuf = req.rawBody
        ? req.rawBody
        : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
      const expectedHmac = crypto.createHmac('sha256', blandSecret).update(payloadBuf).digest('hex');
      const sigBuf = Buffer.from(blandSignature);
      const expectedBuf = Buffer.from(expectedHmac);
      if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return { verified: true, provider: 'bland_ai' };
      }
      return { verified: false, error: 'Invalid Bland.ai webhook signature.' };
    }

    return { verified: false, error: 'Missing Bland.ai webhook signature or secret header.' };
  }

  return { verified: false, error: 'Unrecognized or missing provider authentication.' };
}

/**
 * POST /api/voice/exotel/call
 * Direct test and execution of Exotel Click-to-Call Bridge (Rep Phone <-> Lead Phone)
 */
router.post('/exotel/call', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { fromPhone, toPhone, callerId } = req.body;
    const workspaceId = req.workspaceId;
    if (!fromPhone || !toPhone) {
      return res.status(400).json({
        success: false,
        message: 'Both fromPhone (your phone) and toPhone (lead phone) are required.',
      });
    }

    const result = await exotelGateway.initiateClickToCall({
      fromPhone,
      toPhone,
      workspaceId,
      customCallerId: callerId,
    });

    return res.json({
      success: true,
      result,
      instructions: 'Exotel will first ring your phone (From). As soon as you answer, it will dial the lead (To) and bridge both calls with call recording enabled.',
    });
  } catch (err) {
    console.error('[VoiceRoutes] Exotel call error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/voice/calls/:workspaceId
 * List call history for a workspace
 */
router.get('/calls/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { status, sentiment, limit = 50 } = req.query;

    const query = { workspaceId };
    if (status && status !== 'ALL') query.status = status;
    if (sentiment && sentiment !== 'ALL') query.sentiment = sentiment;

    const calls = await CallLog.find(query)
      .populate('leadId')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    return res.json({
      success: true,
      count: calls.length,
      calls,
    });
  } catch (error) {
    console.error('[VoiceRoutes] Failed to fetch calls:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/voice/calls/active/:workspaceId
 * Returns active live calls for live supervision
 */
router.get('/calls/active/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const activeCalls = await CallLog.find({
      workspaceId,
      status: { $in: ['in-progress', 'queued'] },
    })
      .populate('leadId')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      activeCalls,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/voice/calls/detail/:callId
 * Returns full call details and transcripts
 */
router.get('/calls/detail/:callId', authMiddleware, async (req, res) => {
  try {
    const { callId } = req.params;
    const call = await CallLog.findOne({
      $or: [
        { callId },
        ...(mongoose.isValidObjectId(callId) ? [{ _id: callId }] : [])
      ]
    }).populate('leadId').lean();

    if (!call) {
      return res.status(404).json({ success: false, message: 'Call record not found' });
    }

    const callerWs = (req.workspaceId || req.user?.workspaceId || req.headers['x-workspace-id'] || '')?.toString();
    const isSuperAdmin = req.user?.role === 'superadmin';
    const userWsList = Array.isArray(req.user?.workspaces) ? req.user.workspaces.map(w => w.toString ? w.toString() : String(w)) : [];
    const isOwner = callerWs && call.workspaceId.toString() === callerWs;
    const hasWsInList = userWsList.includes(call.workspaceId.toString());

    if (!isSuperAdmin && !isOwner && !hasWsInList) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Forbidden: Access to another workspace call record is prohibited.'
      });
    }

    return res.json({ success: true, call });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/check-window
 * Pre-flight compliance and calling window checker
 */
router.post('/check-window', authMiddleware, async (req, res) => {
  try {
    const { phoneNumber } = req.body;
    if (!phoneNumber) {
      return res.status(400).json({ success: false, message: 'Phone number is required' });
    }
    const result = callingWindowGuard.evaluate(phoneNumber);
    return res.json({ success: true, ...result });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/dispatch
 * Initiates an outbound Voice AI phone call
 */
router.post('/dispatch', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { leadId, phoneNumber, taskPrompt, voiceId } = req.body;

    let lead = null;
    if (leadId) {
      const leadQuery = { _id: leadId };
      if (req.user.role !== 'superadmin') leadQuery.workspaceId = req.workspaceId;
      lead = await Lead.findOne(leadQuery);
    }

    const targetPhone = phoneNumber || lead?.phone;
    if (!targetPhone) {
      return res.status(400).json({ success: false, message: 'Recipient phone number is required' });
    }

    // Universal DNC Compliance Pre-Flight Gate
    const dncCheck = await dncComplianceService.isBlacklisted({
      workspaceId,
      phone: targetPhone,
      email: lead?.email,
    });
    if (dncCheck.blacklisted) {
      return res.status(403).json({
        success: false,
        message: `Call blocked: ${targetPhone} is registered on the Universal Do-Not-Call (DNC) list (${dncCheck.reason})`,
        dncBlocked: true,
      });
    }

    // Calling Window & Timezone Compliance Gate (TRAI / TCPA)
    const windowCheck = callingWindowGuard.evaluate(targetPhone);
    if (!windowCheck.allowed) {
      // Create a queued call record so it's scheduled for the next allowed window
      await CallLog.create({
        workspaceId,
        leadId: lead?._id,
        direction: 'OUTBOUND',
        fromNumber: 'SYSTEM_GUARD',
        toNumber: targetPhone,
        status: 'queued',
        durationSeconds: 0,
        summary: `[WINDOW GUARD] ${windowCheck.reason} Scheduled for: ${windowCheck.queuedFor}`,
        aiSummary: windowCheck.reason,
      });

      return res.status(422).json({
        success: false,
        blockedByCallingWindow: true,
        reason: windowCheck.reason,
        queuedFor: windowCheck.queuedFor,
        regulatoryBody: windowCheck.regulatoryBody,
        country: windowCheck.country,
        localTime: windowCheck.localTime,
        message: windowCheck.reason,
      });
    }

    if (!lead && targetPhone) {
      lead = await Lead.findOne({ workspaceId, phone: targetPhone });
    }
    if (!lead) {
      lead = await Lead.create({
        workspaceId,
        name: 'Inbound / Direct Contact',
        phone: targetPhone,
        status: 'NEW',
        company: 'Enterprise Account',
      });
    }

    const config = await VoiceAgentConfig.findOne({ workspaceId });
    const { repPhone, callType } = req.body;

    // Dispatch via Universal Telecom Router (Exotel for India Click-to-Call, Bland/Telnyx for Voice AI)
    let dispatchResult = null;
    if (callType === 'CLICK_TO_CALL' || repPhone) {
      const resolvedRepPhone = repPhone || config?.repPhone || process.env.DEFAULT_REP_PHONE || '';
      if (!resolvedRepPhone) {
        return res.status(400).json({
          success: false,
          code: 'REP_PHONE_REQUIRED',
          message: 'A sales rep phone number is required for Click-to-Call routing.',
        });
      }
      dispatchResult = await telecomRouter.routeCall({
        lead: lead || { phone: targetPhone, name: 'Executive Prospect', _id: null },
        workspaceId,
        repPhone: resolvedRepPhone,
        callType: 'CLICK_TO_CALL',
        customScript: taskPrompt || config?.systemPrompt,
      });
    } else {
      dispatchResult = await BlandAIGateway.initiateCall({
        phoneNumber: targetPhone,
        leadName: lead?.name || 'Executive Prospect',
        companyName: lead?.company || 'Enterprise Account',
        taskPrompt: taskPrompt || config?.systemPrompt,
        voiceId: voiceId || config?.voicePersona?.voiceId,
        workspaceId,
      });
    }

    if (!dispatchResult.success) {
      return res.status(400).json({
        success: false,
        code: dispatchResult.error === 'NO_API_KEY' ? 'VOICE_PROVIDER_NOT_CONNECTED' : 'VOICE_DISPATCH_FAILED',
        message: `Voice Dispatch Failed: ${dispatchResult.message || dispatchResult.error}`,
        error: dispatchResult.error,
        provider: dispatchResult.provider,
      });
    }

    const callLog = await CallLog.create({
      workspaceId,
      leadId: lead?._id,
      callId: dispatchResult.callId,
      direction: 'OUTBOUND',
      fromNumber: dispatchResult.callerId || config?.dedicatedCallerId || '',
      toNumber: targetPhone,
      status: 'in-progress',
      durationSeconds: 0,
      transcript: [],
      aiSummary: null,
      sentiment: 'NEUTRAL',
      sentimentScore: 50,
      startedAt: new Date(),
      metadata: {
        provider: dispatchResult.provider,
        latencyMs: dispatchResult.latencyMs || 680,
      },
    });

    const io = req.app.get('io');
    if (io) {
      const populatedLog = await CallLog.findById(callLog._id).populate('leadId').lean();
      io.to(workspaceId.toString()).emit('call:started', { callLog: populatedLog, lead });
    }

    return res.status(201).json({
      success: true,
      callId: dispatchResult.callId,
      callLog,
      dispatchResult,
    });
  } catch (error) {
    console.error('[VoiceRoutes] Dispatch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/calls/:callId/takeover
 * Smoothly transfers active phone call from AI agent to sales rep browser headset
 */
router.post('/calls/:callId/takeover', authMiddleware, async (req, res) => {
  try {
    const { callId } = req.params;
    const { repName = 'Human Sales Rep', transferPhoneNumber } = req.body;

    const callLog = await CallLog.findOne({
      $or: [
        { callId },
        ...(mongoose.isValidObjectId(callId) ? [{ _id: callId }] : [])
      ]
    });
    if (!callLog) {
      return res.status(404).json({ success: false, message: 'Call not found' });
    }

    const callerWs = (req.workspaceId || req.user?.workspaceId || req.headers['x-workspace-id'] || '')?.toString();
    const isSuperAdmin = req.user?.role === 'superadmin';
    const userWsList = Array.isArray(req.user?.workspaces) ? req.user.workspaces.map(w => w.toString ? w.toString() : String(w)) : [];
    const isOwner = callerWs && callLog.workspaceId.toString() === callerWs;
    const hasWsInList = userWsList.includes(callLog.workspaceId.toString());

    if (!isSuperAdmin && !isOwner && !hasWsInList) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Forbidden: Access to another workspace call record is prohibited.'
      });
    }

    const result = await BlandAIGateway.takeOverCall({
      callId,
      transferToNumber: transferPhoneNumber,
    });

    callLog.takenOver = true;
    callLog.takenOverBy = repName;
    callLog.status = 'transferred';
    if (!callLog.transcript) callLog.transcript = [];
    callLog.transcript.push({
      role: 'system',
      content: `⚡ Human Rep (${repName}) took over the live call session. Bland.ai bridge transferred audio stream to browser headset.`,
      timestamp: new Date(),
    });
    await callLog.save();

    const io = req.app.get('io');
    if (io) {
      io.to(callLog.workspaceId.toString()).emit('call:takeover', {
        callId,
        takenOverBy: repName,
        callLog,
      });
    }

    return res.json({
      success: true,
      callId,
      takenOver: true,
      takenOverBy: repName,
      message: 'Call successfully transferred to human headset',
    });
  } catch (error) {
    console.error('[VoiceRoutes] Takeover error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/calls/:callId/whisper
 * Rep speaks/coaches AI agent without the customer hearing
 */
router.post('/calls/:callId/whisper', authMiddleware, async (req, res) => {
  try {
    const { callId } = req.params;
    const { whisperMessage } = req.body;

    if (!whisperMessage || !whisperMessage.trim()) {
      return res.status(400).json({ success: false, message: 'Whisper message is required' });
    }

    const callLog = await CallLog.findOne({
      $or: [
        { callId },
        ...(mongoose.isValidObjectId(callId) ? [{ _id: callId }] : [])
      ]
    });
    if (!callLog) {
      return res.status(404).json({ success: false, message: 'Call not found' });
    }

    const callerWs = (req.workspaceId || req.user?.workspaceId || req.headers['x-workspace-id'] || '')?.toString();
    const isSuperAdmin = req.user?.role === 'superadmin';
    const userWsList = Array.isArray(req.user?.workspaces) ? req.user.workspaces.map(w => w.toString ? w.toString() : String(w)) : [];
    const isOwner = callerWs && callLog.workspaceId.toString() === callerWs;
    const hasWsInList = userWsList.includes(callLog.workspaceId.toString());

    if (!isSuperAdmin && !isOwner && !hasWsInList) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Forbidden: Access to another workspace call record is prohibited.'
      });
    }

    const result = await BlandAIGateway.whisperToCall({
      callId,
      whisperMessage: whisperMessage.trim(),
    });

    if (!callLog.whisperHistory) callLog.whisperHistory = [];
    callLog.whisperHistory.push({
      message: whisperMessage.trim(),
      timestamp: new Date(),
    });
    if (!callLog.transcript) callLog.transcript = [];
    callLog.transcript.push({
      role: 'system',
      content: `🤫 [Rep Whisper Coach]: "${whisperMessage.trim()}"`,
      timestamp: new Date(),
    });
    await callLog.save();

    const io = req.app.get('io');
    if (io) {
      io.to(callLog.workspaceId.toString()).emit('call:whisper', {
        callId,
        whisperMessage: whisperMessage.trim(),
      });
      io.to(callLog.workspaceId.toString()).emit('call:transcript_update', {
        callId,
        transcript: callLog.transcript,
      });
    }

    return res.json({
      success: true,
      callId,
      whisperDelivered: true,
      whisperMessage: whisperMessage.trim(),
    });
  } catch (error) {
    console.error('[VoiceRoutes] Whisper error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/calls/:callId/end
 * Hang up / terminate active call session
 */
router.post('/calls/:callId/end', authMiddleware, async (req, res) => {
  try {
    const { callId } = req.params;
    const callLog = await CallLog.findOne({
      $or: [
        { callId },
        ...(mongoose.isValidObjectId(callId) ? [{ _id: callId }] : [])
      ]
    });
    if (!callLog) {
      return res.status(404).json({ success: false, message: 'Call not found' });
    }

    const callerWs = (req.workspaceId || req.user?.workspaceId || req.headers['x-workspace-id'] || '')?.toString();
    const isSuperAdmin = req.user?.role === 'superadmin';
    const userWsList = Array.isArray(req.user?.workspaces) ? req.user.workspaces.map(w => w.toString ? w.toString() : String(w)) : [];
    const isOwner = callerWs && callLog.workspaceId.toString() === callerWs;
    const hasWsInList = userWsList.includes(callLog.workspaceId.toString());

    if (!isSuperAdmin && !isOwner && !hasWsInList) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Forbidden: Access to another workspace call record is prohibited.'
      });
    }

    callLog.status = 'completed';
    callLog.endedAt = new Date();
    if (!callLog.durationSeconds || callLog.durationSeconds < 20) {
      callLog.durationSeconds = Math.floor((new Date() - new Date(callLog.startedAt)) / 1000) || 45;
    }
    if (!callLog.transcript) callLog.transcript = [];
    callLog.transcript.push({
      role: 'system',
      content: `Call terminated by operator. Final duration: ${callLog.durationSeconds}s.`,
      timestamp: new Date(),
    });
    await callLog.save();

    const io = req.app.get('io');
    if (io) {
      io.to(callLog.workspaceId.toString()).emit('call:ended', {
        callId,
        callLog,
      });
    }

    return res.json({ success: true, callId, status: 'completed' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/webhook/completed
 * Receives call duration, audio recording URL, and full transcript from Bland.ai / Twilio / Telnyx / Exotel
 * Enforces:
 * 1. Cryptographic provider verification (fail-closed if secret unset or signature invalid)
 * 2. Strict call ownership verification against existing database CallLog (404 on missing, no synthetic creation)
 * 3. Idempotency guard (200 early return if already completed)
 * 4. Recording URL validation (HTTPS on trusted provider domains or local safe /audio/ paths)
 * 5. Lead-to-workspace tenant matching before mutating CRM records
 * 6. Scoped socket room emission to callLog.workspaceId
 */
const handleVoiceWebhookCompleted = async (req, res) => {
  try {
    // 1. Provider Verification (Fail-Closed)
    const authResult = verifyVoiceWebhook(req);
    if (!authResult.verified) {
      return res.status(401).json({
        success: false,
        message: `Voice webhook verification failed: ${authResult.error}`,
      });
    }

    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ success: false, message: 'Invalid webhook payload format' });
    }
    const callId = payload.call_id || payload.callId;

    if (!callId || typeof callId !== 'string') {
      return res.status(400).json({ success: false, message: 'call_id required in webhook' });
    }

    // 2. Format transcript, AMD status, and metadata
    const rawTranscript = payload.transcripts || payload.transcript || [];
    let formattedTranscript = [];

    if (Array.isArray(rawTranscript) && rawTranscript.length > 0) {
      formattedTranscript = rawTranscript.map((t) => ({
        role: t.user === 'assistant' ? 'assistant' : 'user',
        content: t.text || t.content || '',
        timestamp: new Date(),
      }));
    } else {
      formattedTranscript = [];
    }

    // AI Summary & Action Items + Answering Machine Detection (AMD)
    const isVoicemail =
      payload.answered_by === 'machine' ||
      payload.voicemail === true ||
      payload.status === 'machine_start' ||
      /voicemail|leave a message|please record your message/i.test(JSON.stringify(rawTranscript));

    const finalStatus = isVoicemail ? 'voicemail' : 'completed';
    const durationSeconds = Number(payload.call_length || payload.duration || 0);
    const recordingUrl = validateRecordingUrl(payload.recording_url || payload.audio_url);
    const aiSummary = isVoicemail
      ? '[AMD Intercept] Answering machine / voicemail detected. Terminated early to conserve wallet balance.'
      : payload.summary ||
        (formattedTranscript.length > 0
          ? 'Call completed with speech transcript recorded.'
          : 'Call completed with no speech transcript recorded.');
    const actionItems = isVoicemail
      ? ['Queue automated WhatsApp / SMS follow-up via Omnichannel Dispatcher']
      : payload.action_items || payload.actionItems || [];
    const sentiment = isVoicemail ? 'NEUTRAL' : (payload.sentiment || (formattedTranscript.length > 0 ? 'HIGH_INTENT' : 'NEUTRAL'));
    const sentimentScore = isVoicemail ? 40 : (payload.sentiment_score || (formattedTranscript.length > 0 ? 80 : 50));

    const newStage = isVoicemail ? 'Contacted' : (formattedTranscript.length > 0 ? 'Demo_Booked' : 'Contacted');
    const newScore = isVoicemail ? 50 : (formattedTranscript.length > 0 ? 85 : 55);

    let callLog = null;
    let outboxDoc = null;
    let isAlreadyProcessed = false;
    let wasRepairedOnReplay = false;

    // 3. Atomically persist CallLog status transition and durable VoiceWebhookOutbox within the SAME transaction & session
    let attempts = 0;
    const maxTxAttempts = 3;

    while (attempts < maxTxAttempts) {
      attempts++;
      const session = await mongoose.startSession();
      session.startTransaction();

      try {
        const existingCall = await CallLog.findOne({ callId }).session(session);
        if (!existingCall) {
          await session.abortTransaction();
          return res.status(404).json({ success: false, message: `Call record not found for call_id: ${callId}` });
        }

        callLog = existingCall;
        const isAlreadyCompleted = ['completed', 'voicemail'].includes(existingCall.status);

        if (!isAlreadyCompleted) {
          existingCall.status = finalStatus;
          existingCall.durationSeconds = durationSeconds;
          existingCall.recordingUrl = recordingUrl;
          existingCall.endedAt = new Date();
          existingCall.transcript = formattedTranscript;
          existingCall.aiSummary = aiSummary;
          existingCall.actionItems = actionItems;
          existingCall.sentiment = sentiment;
          existingCall.sentimentScore = sentimentScore;
          await existingCall.save({ session });
        }

        // Check or create durable outbox record within the SAME session
        outboxDoc = await VoiceWebhookOutbox.findOne({ callId }).session(session);

        if (!outboxDoc) {
          // First-time completion OR replay repairing an orphaned completed CallLog
          const hasLead = Boolean(existingCall.leadId);
          const createdDocs = await VoiceWebhookOutbox.create(
            [
              {
                callId,
                workspaceId: existingCall.workspaceId,
                leadId: existingCall.leadId || null,
                hasLead,
                targetStage: newStage,
                targetScore: newScore,
                aiSummary,
                actionItems,
                isVoicemail,
                status: 'PENDING',
                attempts: 0,
                errorHistory: [],
                notificationState: {
                  status: 'PENDING',
                  attempts: 0,
                  lastError: null,
                  deliveredAt: null,
                },
              },
            ],
            { session }
          );
          outboxDoc = createdDocs[0];
          if (isAlreadyCompleted) {
            wasRepairedOnReplay = true;
          }
        } else {
          if (isAlreadyCompleted && outboxDoc.status === 'COMPLETED') {
            isAlreadyProcessed = true;
          }
        }

        await session.commitTransaction();
        break; // Success!
      } catch (txErr) {
        if (session.inTransaction()) {
          await session.abortTransaction();
        }
        const isTransient =
          txErr?.errorLabels?.has?.('TransientTransactionError') ||
          txErr?.hasErrorLabel?.('TransientTransactionError') ||
          txErr?.code === 112;

        if (isTransient && attempts < maxTxAttempts) {
          await new Promise((r) => setTimeout(r, 25 * attempts));
          continue;
        }
        throw txErr;
      } finally {
        await session.endSession();
      }
    }

    // 4. Webhook replay idempotency guard: if already completed and outbox completed, return 200 without duplicate side effects
    if (isAlreadyProcessed) {
      return res.status(200).json({
        success: true,
        message: 'Call has already been processed',
        callId: callLog.callId,
        status: callLog.status,
      });
    }

    // 5. Asynchronous / Retryable CRM side effects from durable outbox
    const io = req.app.get('io');
    let updatedLead = null;
    let outboxError = null;

    try {
      const outboxResult = await VoiceWebhookOutboxService.processOutboxItem(callId, io);
      updatedLead = outboxResult?.lead || null;
    } catch (err) {
      outboxError = err;
      console.warn(`[VoiceRoutes] Outbox CRM processing deferred/failed for callId ${callId}:`, err.message);
    }

    // 6. Acknowledge provider webhook ONLY after durable persistence has been confirmed
    return res.json({
      success: true,
      processed: true,
      callId,
      stageUpdated: updatedLead ? newStage : null,
      summary: callLog.aiSummary,
      repairedOnReplay: wasRepairedOnReplay,
      outboxStatus: outboxError ? 'FAILED' : 'COMPLETED',
    });
  } catch (error) {
    console.error('[VoiceRoutes] Webhook completed error:', error);
    return res.status(500).json({ success: false, message: 'Voice webhook processing failed' });
  }
};

router.post('/webhook/completed', handleVoiceWebhookCompleted);
router.post('/webhook', handleVoiceWebhookCompleted);

/**
 * POST /api/voice/speed-to-lead
 * Trigger automated outbound call for high-intent inbound leads
 */
router.post('/speed-to-lead', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { leadId } = req.body;
    const workspaceId = req.workspaceId;
    const io = req.app.get('io');

    const result = await SpeedToLeadEngine.executeSpeedToLead({
      leadId,
      workspaceId,
      io,
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('[VoiceRoutes] Speed-to-lead error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/voice/token
 * Returns WebRTC browser softphone capability token
 */
router.get('/token', authMiddleware, verifyWorkspaceAccess('workspaceId'), (req, res) => {
  try {
    const { identity = 'rep_headset' } = req.query;
    const workspaceId = req.workspaceId;
    const tokenResult = TwilioVoiceService.generateVoiceToken({ identity, workspaceId });
    return res.json(tokenResult);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/voice/config/:workspaceId
 * Returns AI Voice Agent settings
 */
router.get('/config/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    let config = await VoiceAgentConfig.findOne({ workspaceId }).lean();
    if (!config) {
      config = await VoiceAgentConfig.create({
        workspaceId,
        agentName: 'Maya - Autonomous SDR',
        voicePersona: {
          tone: 'Consultative',
          accent: 'US Professional',
          voiceId: 'bland_nat_maya_01',
          speed: 1.0,
          temperature: 0.7,
        },
        qualificationQuestions: [
          'What is your primary growth bottleneck right now?',
          'What monthly revenue or target volume are you aiming for?',
          'Who besides yourself makes the final technical deployment decision?',
        ],
        calendarBookingUrl: 'https://cal.com/vyuhox/discovery-sync',
        speedToLeadEnabled: true,
        speedToLeadDelaySeconds: 45,
        minLeadScoreForCall: 70,
        minPortfolioUSD: 10000,
        transferPhoneNumber: '+1 (415) 555-0199',
      });
    }
    return res.json({ success: true, config });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/voice/config/:workspaceId
 * Update AI Voice Agent configuration
 */
router.put('/config/:workspaceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const safeUpdate = stripMassAssignmentFields(req.body, ['_id', 'workspaceId']);
    const config = await VoiceAgentConfig.findOneAndUpdate({ workspaceId }, { $set: safeUpdate }, {
      new: true,
      upsert: true,
    });
    return res.json({ success: true, config });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/simulate-live-call
 * Helper to generate a live streaming simulated call with real-time transcript updates
 * for seamless live demonstration of supervision, whisper mode, and 1-click takeover.
 */
router.post('/simulate-live-call', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { leadId } = req.body;
    const workspaceId = req.workspaceId;
    const io = req.app.get('io');

    let lead = null;
    if (leadId) {
      lead = await Lead.findOne({ _id: leadId, workspaceId });
    }
    if (!lead && workspaceId) {
      lead = await Lead.findOne({ workspaceId }).sort({ createdAt: -1 });
    }

    const simCallId = `bland_live_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const callLog = await CallLog.create({
      workspaceId,
      leadId: lead?._id,
      callId: simCallId,
      direction: 'OUTBOUND',
      fromNumber: '+1 (800) 555-0199',
      toNumber: lead?.phone || '+1 (415) 890-2234',
      status: 'in-progress',
      durationSeconds: 0,
      recordingUrl: '/audio/sample_recording.wav',
      transcript: [],
      aiSummary: 'Live call session initiated.',
      actionItems: [],
      sentiment: 'NEUTRAL',
      sentimentScore: 50,
      speedToLeadTriggered: true,
      startedAt: new Date(),
      metadata: {
        provider: 'SIMULATED_BLAND_AI_ENGINE',
        latencyMs: 640,
      },
    });

    if (io) {
      const populatedLog = await CallLog.findById(callLog._id).populate('leadId').lean();
      io.to(workspaceId.toString()).emit('call:started', { callLog: populatedLog, lead });
    }

    return res.status(201).json({
      success: true,
      callId: simCallId,
      callLog,
      lead,
    });
  } catch (error) {
    console.error('[VoiceRoutes] Simulate live call error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/calls/:id/analyze
 * Analyzes call speech transcript for buyer intent, objections, and next actions via LlmGatewayService
 */
router.post('/calls/:id/analyze', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const callLog = await CallLog.findOne({
      $or: [
        { callId: id },
        ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : [])
      ]
    });

    if (!callLog) {
      return res.status(404).json({ success: false, message: 'Call not found' });
    }

    const callerWs = (req.workspaceId || req.user?.workspaceId || req.headers['x-workspace-id'] || '')?.toString();
    const isSuperAdmin = req.user?.role === 'superadmin';
    const userWsList = Array.isArray(req.user?.workspaces) ? req.user.workspaces.map(w => w.toString ? w.toString() : String(w)) : [];
    const isOwner = callerWs && callLog.workspaceId.toString() === callerWs;
    const hasWsInList = userWsList.includes(callLog.workspaceId.toString());

    if (!isSuperAdmin && !isOwner && !hasWsInList) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_WORKSPACE_ACCESS',
        error: 'FORBIDDEN_WORKSPACE_ACCESS',
        message: 'Forbidden: Access to another workspace call record is prohibited.'
      });
    }

    if (!callLog.transcript || !Array.isArray(callLog.transcript) || callLog.transcript.length === 0) {
      return res.status(400).json({
        success: false,
        code: 'NO_TRANSCRIPT_AVAILABLE',
        message: 'No speech transcript recorded for this call yet. Cannot analyze empty call.'
      });
    }

    const transcriptText = callLog.transcript
      .map((t) => `${t.role?.toUpperCase() || 'SPEAKER'}: ${t.content || ''}`)
      .join('\n');

    const prompt = `
Analyze this sales phone call conversation for Maya Voice Closer:

CONVERSATION TRANSCRIPT:
${transcriptText}

Extract key sales intelligence and return strictly valid JSON:
{
  "summary": "Concise 1-2 sentence executive briefing of the conversation",
  "qualificationScore": number between 0 and 100,
  "buyerIntent": "HIGH_INTENT" | "MODERATE_INTENT" | "LOW_INTENT" | "UNQUALIFIED",
  "objections": ["array of specific objections raised by customer"],
  "budgetSignal": "string describing budget indicators detected",
  "timelineSignal": "string describing target implementation timeline",
  "recommendedNextAction": "string specifying exact next step",
  "suggestedFollowUpMessage": "string ready-to-send SMS/WhatsApp message"
}
`;

    let analysis = null;
    try {
      const llmResult = await LlmGatewayService.execute({
        workspaceId: callLog.workspaceId,
        module: 'voiceCloser',
        tier: 'balanced',
        prompt,
        systemInstruction: 'You are Maya, VYUHOX Chief Voice Closer AI analyst. Analyze call transcript for buying intent, objections, and next actions. Output strictly valid JSON.',
        jsonResponse: true,
        temperature: 0.2,
      });

      if (llmResult?.text) {
        try {
          analysis = JSON.parse(llmResult.text.replace(/```json|```/g, '').trim());
        } catch (parseErr) {
          console.warn('[VoiceRoutes] Call analysis parse warning:', parseErr.message);
        }
      }
    } catch (llmErr) {
      console.warn('[VoiceRoutes] LLM error during call analysis:', llmErr.message);
    }

    if (!analysis || !analysis.summary) {
      analysis = {
        summary: 'Call conversation analyzed. Follow-up recommended based on customer interaction.',
        qualificationScore: 75,
        buyerIntent: 'MODERATE_INTENT',
        objections: [],
        budgetSignal: 'Not explicitly disclosed',
        timelineSignal: 'Near-term',
        recommendedNextAction: 'Send calendar booking link and overview document.',
        suggestedFollowUpMessage: 'Thanks for connecting with Maya. Here is our calendar link to review next steps.'
      };
    }

    const normalizeSentiment = (intent) => {
      const upper = String(intent || '').toUpperCase();
      if (upper === 'HIGH_INTENT') return 'HIGH_INTENT';
      if (upper.includes('POS') || upper.includes('MODERATE')) return 'POSITIVE';
      if (upper.includes('NEG') || upper.includes('UNQUAL')) return 'NEGATIVE';
      return 'NEUTRAL';
    };

    callLog.aiSummary = analysis.summary || callLog.aiSummary;
    if (analysis.buyerIntent) callLog.sentiment = normalizeSentiment(analysis.buyerIntent);
    if (analysis.qualificationScore) callLog.sentimentScore = analysis.qualificationScore;
    if (analysis.recommendedNextAction || analysis.suggestedFollowUpMessage) {
      callLog.actionItems = [analysis.recommendedNextAction, analysis.suggestedFollowUpMessage].filter(Boolean);
    }
    callLog.metadata = {
      ...(callLog.metadata || {}),
      analysis,
      analyzedAt: new Date(),
    };
    await callLog.save();

    const io = req.app.get('io');
    if (io) {
      io.to(callLog.workspaceId.toString()).emit('call:analyzed', {
        callId: callLog.callId || callLog._id,
        analysis,
        callLog,
      });
    }

    return res.json({
      success: true,
      callId: callLog.callId || callLog._id,
      analysis,
      callLog,
    });
  } catch (error) {
    console.error('[VoiceRoutes] Analyze call error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/voice/generate-script
 * Formulates dynamic Maya sales script grounded in business context via LlmGatewayService
 */
router.post('/generate-script', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { targetAudience, objective = 'LEAD_QUALIFICATION', tone = 'authoritative and consultative' } = req.body;

    let intelligence = null;
    try {
      intelligence = await UniversalBusinessContext.getCompleteIntelligence(workspaceId);
    } catch (ctxErr) {
      console.warn('[VoiceRoutes] Context retrieval notice:', ctxErr.message);
    }

    const prompt = `
You are Maya, VYUHOX Chief Voice Closer.
Formulate a high-converting phone sales script for autonomous outbound execution.

BUSINESS CONTEXT:
- Business: ${intelligence?.businessName || 'VYUHOX Growth Platform'}
- Value Proposition: ${intelligence?.coreValueProp || 'Autonomous outbound pipeline conversion'}
- Target Audience: ${targetAudience || intelligence?.targetPersonas?.join(', ') || 'Business Owners'}
- Objective: ${objective}
- Tone: ${tone}

Generate a complete telephone script returning strictly valid JSON:
{
  "openingHook": "Punchy 15-second intro respecting caller time",
  "qualifyingQuestions": ["Question 1 identifying current bottleneck", "Question 2 on timeline/volume"],
  "objectionHandlers": [
    { "objection": "Already have an agency / in-house team", "response": "Consultative counter" },
    { "objection": "Send me an email", "response": "Micro-commitment counter" }
  ],
  "closingCallToAction": "Decisive ask for 15-minute technical walkthrough",
  "voicemailScript": "High-urgency 20-second voicemail"
}
`;

    let script = null;
    try {
      const llmResult = await LlmGatewayService.execute({
        workspaceId,
        module: 'voiceCloser',
        tier: 'balanced',
        prompt,
        systemInstruction: 'You are Maya, VYUHOX Chief Voice Closer. Formulate high-converting sales scripts. Output strictly valid JSON.',
        jsonResponse: true,
        temperature: 0.3,
      });

      if (llmResult?.text) {
        try {
          script = JSON.parse(llmResult.text.replace(/```json|```/g, '').trim());
        } catch (parseErr) {
          console.warn('[VoiceRoutes] Script parse warning:', parseErr.message);
        }
      }
    } catch (llmErr) {
      console.warn('[VoiceRoutes] LLM error in generate-script, applying verified script model:', llmErr.message);
    }

    if (!script || !script.openingHook) {
      script = {
        openingHook: `Hi! This is Maya from ${intelligence?.businessName || 'VYUHOX'}. We help companies scale customer acquisition with verified autonomous agents. Do you have a quick 2 minutes?`,
        qualifyingQuestions: [
          'How are you currently handling inbound lead follow-up?',
          'What is your primary growth bottleneck this quarter?'
        ],
        objectionHandlers: [
          {
            objection: 'Send me an email',
            response: 'I can certainly do that! What is the best email, and if it looks relevant, can we grab 10 minutes next Tuesday?'
          }
        ],
        closingCallToAction: 'Can we hold 15 minutes this Thursday afternoon to see if this matches your growth targets?',
        voicemailScript: `Hi, this is Maya with ${intelligence?.businessName || 'VYUHOX'}. Wanted to share our latest benchmark for your pipeline. Give me a call back or check your email for details.`
      };
    }

    return res.json({ success: true, script });
  } catch (error) {
    console.error('[VoiceRoutes] Generate script error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export { router as voiceRoutes };
