import express from 'express';
import multer from 'multer';
import { SanjayaVoiceCommander } from '../services/ai/SanjayaVoiceCommander.js';
import { LlmGatewayService } from '../services/ai/LlmGatewayService.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { Workspace } from '../models/Workspace.js';
import { SanjayaSession } from '../models/SanjayaSession.js';
import { SanjayaTurn } from '../models/SanjayaTurn.js';
import { SanjayaAction } from '../models/SanjayaAction.js';
import { AgentActivityLog } from '../models/AgentActivityLog.js';
import { AutonomyGovernanceService } from '../services/governance/AutonomyGovernanceService.js';
import { CoFounderIntelligenceService } from '../services/ai/CoFounderIntelligenceService.js';
import { CampaignOrchestratorService } from '../services/ai/CampaignOrchestratorService.js';

const router = express.Router();

const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/') || file.mimetype === 'video/webm' || file.mimetype === 'application/octet-stream') {
      cb(null, true);
    } else {
      cb(new Error('Invalid audio file type. Supported types: audio/webm, audio/mp4, audio/ogg, audio/wav, audio/mpeg.'));
    }
  },
});

/**
 * POST /api/sanjaya/transcribe-audio
 * Multilingual speech-to-text audio transcription via Centralized Enterprise AI Gateway
 * Guaranteed Zero-Key Client Inheritance
 */
router.post(
  '/transcribe-audio',
  authMiddleware,
  (req, res, next) => {
    uploadAudio.single('audio')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ success: false, message: err.message });
      }
      next();
    });
  },
  verifyWorkspaceAccess('workspaceId'),
  async (req, res) => {
    try {
      const workspaceId = req.workspaceId;
      if (!workspaceId) {
        return res.status(400).json({ success: false, message: 'workspaceId is required' });
      }

      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ success: false, message: 'Audio file is required.' });
      }

      const mimeType = req.file.mimetype || 'audio/webm';
      const languageHint = req.body.languageHint || 'auto';

      const result = await LlmGatewayService.transcribeAudio({
        workspaceId,
        audioBuffer: req.file.buffer,
        mimeType,
        languageHint,
      });

      return res.json({
        success: true,
        transcript: result.transcript,
        detectedLanguage: result.detectedLanguage,
        languageStyle: result.languageStyle,
        provider: result.provider,
        model: result.model,
      });
    } catch (error) {
      console.error('[POST /api/sanjaya/transcribe-audio Error]:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
);

/**
 * GET /api/sanjaya/welcome
 * Dynamic LLM-generated human Co-Founder welcome greeting and contextual starter prompts
 * 100% Zero-Key Client Inheritance
 */
router.get('/welcome', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const userName = req.user?.name || 'Founder';

    // Ensure Living Business Dossier is trained
    await CoFounderIntelligenceService.ensureBusinessDossier(workspaceId).catch(() => null);

    const contextBlock = await CoFounderIntelligenceService.buildCoFounderContextPrompt(workspaceId);

    const welcomePrompt = `You are an elite AI Co-Founder greeting the founder (${userName}) opening a new strategy session.
Using the business dossier and live telemetry below, formulate a warm, razor-sharp, peer-to-peer opening greeting (max 2 concise sentences) and 3-4 context-specific high-ROI starter commands tailored specifically to what this business needs right now.
ZERO robotic "Commander" roleplay. ZERO chatbot fluff.

CONTEXT:
${contextBlock}

Output STRICTLY valid JSON:
{
  "spokenText": "Punchy 1-2 sentence spoken greeting in conversational English",
  "detailedMessage": "Complete warm, sharp greeting acknowledging recent telemetry or top priorities",
  "starterPrompts": [
    { "label": "Short button label with emoji", "command": "Exact command to trigger", "agent": "Sarah | Ethan | Maya | Marcus | Alexander" }
  ]
}`;

    try {
      const llmRes = await LlmGatewayService.execute({
        workspaceId,
        module: 'sanjaya',
        tier: 'fast',
        prompt: welcomePrompt,
        systemInstruction: 'You are an elite AI Co-Founder and Corporate Strategist. Output strictly valid JSON.',
        jsonResponse: true,
        maxOutputTokens: 600,
        temperature: 0.3,
        timeoutMs: 10000,
      });

      const parsed = llmRes?.parsedJson;
      if (parsed && (parsed.spokenText || parsed.detailedMessage)) {
        return res.json({
          success: true,
          spokenText: parsed.spokenText,
          detailedMessage: parsed.detailedMessage,
          starterPrompts: Array.isArray(parsed.starterPrompts) ? parsed.starterPrompts : [],
          llmTelemetry: {
            provider: llmRes.provider,
            model: llmRes.model,
            latencyMs: llmRes.latencyMs,
            liveLlm: true,
          },
        });
      }
    } catch (llmErr) {
      console.warn('[GET /api/sanjaya/welcome LLM note]:', llmErr.message);
    }

    return res.json({
      success: true,
      spokenText: `Welcome back ${userName}. Let's review our pipeline and top growth moves.`,
      detailedMessage: `Good to connect, ${userName}. Your autonomous growth engine is active. Where should we focus our capital and pipeline today?`,
      starterPrompts: [
        { label: '📊 Audit Lead Pipeline', command: 'Audit our CRM leads and identify high intent buyers', agent: 'Sarah' },
        { label: '⚡ Top Revenue Moves', command: 'What are our top 2 revenue moves and autonomous playbooks this month?', agent: 'Alexander' },
        { label: '📢 Create Social Post', command: 'Ethan draft a LinkedIn post about our latest achievements', agent: 'Ethan' },
      ],
      llmTelemetry: {
        provider: 'gateway',
        model: 'system',
        latencyMs: 10,
        liveLlm: false,
      },
    });
  } catch (error) {
    console.error('[GET /api/sanjaya/welcome Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/sanjaya/command
 * Processes voice and text commands through SANJAYA's celestial intelligence matrix
 */
router.post('/command', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { commandText, confirmed, customParams, actionId, uiContext } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;
    const workspaceId = req.workspaceId;
    const userName = req.user?.name || 'Commander';
    const io = req.app.get('io');

    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'Workspace context is required for Sanjaya to process directives.',
      });
    }

    if (!commandText || !commandText.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Command text is required for Sanjaya to process.',
      });
    }

    const result = await SanjayaVoiceCommander.processCommand({
      commandText: commandText.trim(),
      workspaceId,
      userName,
      userId: req.user?._id,
      sessionId: req.body?.sessionId || customParams?.sessionId,
      io,
      confirmed: !!confirmed,
      customParams,
      actionId: actionId || customParams?.actionId,
      idempotencyKey,
      uiContext: uiContext || customParams?.uiContext,
    });

    if (result && result.error === 'INSUFFICIENT_FUNDS') {
      return res.status(402).json(result);
    }
    if (result && (result.error === 'IDEMPOTENCY_PAYLOAD_MISMATCH' || result.error === 'ACTION_IN_PROGRESS')) {
      return res.status(409).json(result);
    }
    if (result && (result.error === 'WORKSPACE_NOT_FOUND' || result.error === 'ACTION_NOT_FOUND')) {
      return res.status(404).json(result);
    }
    if (result && (result.error === 'WORKSPACE_CONTEXT_REQUIRED' || result.error === 'DEBIT_FAILED')) {
      return res.status(400).json(result);
    }

    // Broadcast to workspace room so all screens update in real-time
    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('sanjaya:executed', result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Route Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Sanjaya encountered an execution obstacle.',
    });
  }
});

/**
 * POST /api/sanjaya/one-brief-campaign
 * One-Brief Multi-Channel Campaign Orchestrator
 * Synthesizes Social Posts + Paid Ads + CRM Sequences via Centralized LlmGatewayService
 */
router.post('/one-brief-campaign', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { brief, channels, targetLanguage } = req.body;
    const workspaceId = req.workspaceId;
    const io = req.app.get('io');

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'workspaceId is required' });
    }
    if (!brief || !brief.trim()) {
      return res.status(400).json({ success: false, message: 'Campaign brief text is required' });
    }

    const result = await CampaignOrchestratorService.orchestrateMultiChannelCampaign({
      workspaceId,
      brief: brief.trim(),
      channels: Array.isArray(channels) ? channels : ['social', 'paidAds', 'crmOutreach'],
      targetLanguage: targetLanguage || 'en-US',
      io,
    });

    if (!result.success || result.liveLlm === false) {
      return res.status(503).json(result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[POST /api/sanjaya/one-brief-campaign Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/sanjaya/authorize-action
 * Physical 1-click confirmation endpoint for financial transactions
 */
router.post('/authorize-action', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { commandText, parameters, actionId } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;
    const workspaceId = req.workspaceId;
    const userName = req.user?.name || 'Commander';
    const io = req.app.get('io');

    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'Workspace context is required to authorize actions.',
      });
    }

    // Emergency Kill Switch Check: block all authorizations if Emergency Stop is active
    const ws = await Workspace.findById(workspaceId).lean();
    if (ws?.governance?.emergencyStop === true) {
      return res.status(403).json({
        success: false,
        error: 'EMERGENCY_STOP_ACTIVE',
        message: 'Emergency Stop Kill Switch is currently ACTIVE. All action authorizations are frozen.',
        speechResponse: 'Commander, the Emergency Stop Kill Switch is active. All action authorizations are frozen.',
      });
    }

    // Tenant Isolation Check on nested action parameters
    if (parameters?.workspaceId && parameters.workspaceId.toString() !== workspaceId.toString() && req.user?.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Security & Privacy Policy Violation: Cross-tenant action authorization is strictly forbidden.',
      });
    }

    const result = await SanjayaVoiceCommander.processCommand({
      commandText: commandText || 'Execute confirmed batch',
      workspaceId,
      userName,
      userId: req.user?._id,
      sessionId: req.body?.sessionId || parameters?.sessionId,
      io,
      confirmed: true,
      customParams: parameters,
      actionId: actionId || parameters?.actionId,
      idempotencyKey,
    });

    if (result && result.error === 'INSUFFICIENT_FUNDS') {
      return res.status(402).json(result);
    }
    if (result && (result.error === 'IDEMPOTENCY_PAYLOAD_MISMATCH' || result.error === 'ACTION_IN_PROGRESS')) {
      return res.status(409).json(result);
    }
    if (result && (result.error === 'WORKSPACE_NOT_FOUND' || result.error === 'ACTION_NOT_FOUND')) {
      return res.status(404).json(result);
    }
    if (result && (result.error === 'WORKSPACE_CONTEXT_REQUIRED' || result.error === 'DEBIT_FAILED')) {
      return res.status(400).json(result);
    }

    if (io && workspaceId) {
      io.to(workspaceId.toString()).emit('sanjaya:executed', result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Authorize Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Action authorization failed.',
    });
  }
});

/**
 * GET /api/sanjaya/suggestions
 * Returns tailored voice commands based on current business context & Jarvis briefing
 */
router.get('/suggestions', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const briefingData = await SanjayaVoiceCommander.getSuggestionsAndBriefing(req.workspaceId);
    return res.json({
      success: true,
      agentName: 'SANJAYA (सञ्जय)',
      title: 'Autonomous Voice Commander & Strategist',
      origin: 'Indian Puranas • Divya-Drishti Celestial Vision',
      ...briefingData,
    });
  } catch (err) {
    console.warn('[GET /api/sanjaya/suggestions Error]:', err.message);
    const defaultSuggestions = [
      { label: 'Find 50 verified buyers in my target market', category: 'SCRAPE' },
      { label: 'Have Maya call our highest intent lead', category: 'CALL' },
      { label: 'Show my revenue and pipeline stats', category: 'METRICS' },
      { label: 'Dispatch WhatsApp outreach sequence', category: 'OUTREACH' },
      { label: 'Give me Alexander Vance CEO briefing', category: 'BRIEFING' },
      { label: 'Switch to Autonomous AI Company mode', category: 'MODE' },
      { label: 'Open Google & Meta Ads Manager', category: 'NAVIGATE' },
      { label: 'Top up compute wallet with ₹2500', category: 'WALLET' },
    ];
    return res.json({
      success: true,
      agentName: 'SANJAYA (सञ्जय)',
      title: 'Autonomous Voice Commander & Strategist',
      origin: 'Indian Puranas • Divya-Drishti Celestial Vision',
      suggestions: defaultSuggestions,
    });
  }
});

/**
 * POST /api/sanjaya/heartbeat
 * Heartbeat renewal for actively executing actions
 */
router.post('/heartbeat', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { actionId, fencingToken, leaseDurationMs } = req.body;
    const workspaceId = req.workspaceId;

    if (!actionId || fencingToken === undefined) {
      return res.status(400).json({
        success: false,
        message: 'actionId and fencingToken are required for heartbeat renewal.',
      });
    }

    const result = await SanjayaVoiceCommander.heartbeat({
      actionId,
      fencingToken: Number(fencingToken),
      leaseDurationMs: leaseDurationMs ? Number(leaseDurationMs) : undefined,
      workspaceId,
    });

    if (!result.success) {
      return res.status(409).json(result);
    }

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Heartbeat Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to renew action heartbeat.',
    });
  }
});

/**
 * POST /api/sanjaya/recover-stranded
 * Worker/Admin trigger to inspect and recover stranded directives with expired leases
 */
router.post('/recover-stranded', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.user?.role === 'superadmin' && !req.body?.workspaceId ? null : req.workspaceId;
    const results = await SanjayaVoiceCommander.recoverStrandedActions({ workspaceId });
    return res.json({
      success: true,
      message: `Recovery cycle complete: ${results.recoveredCount} actions evaluated.`,
      ...results,
    });
  } catch (error) {
    console.error('[Sanjaya Recover Stranded Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to recover stranded actions.',
    });
  }
});

/**
 * POST /api/sanjaya/resolve-reconciliation
 * Admin resolution endpoint for actions held in RECONCILIATION_REQUIRED
 */
router.post('/resolve-reconciliation', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { actionId, resolution, deliveredCount, reason } = req.body;
    const workspaceId = req.workspaceId;
    const adminId = req.user?._id?.toString() || req.user?.email || 'ADMIN';

    if (!actionId || !resolution) {
      return res.status(400).json({
        success: false,
        message: 'actionId and resolution are required.',
      });
    }

    const result = await SanjayaVoiceCommander.resolveReconciliationAction({
      actionId,
      workspaceId,
      resolution,
      deliveredCount: deliveredCount !== undefined ? Number(deliveredCount) : 0,
      adminId,
      reason,
    });

    return res.json(result);
  } catch (error) {
    console.error('[Sanjaya Resolve Reconciliation Error]:', error);
    const status = error.message?.includes('not found') ? 404 : 400;
    return res.status(status).json({
      success: false,
      message: error.message || 'Failed to resolve reconciliation action.',
    });
  }
});

/**
 * GET /api/sanjaya/history
 * Rehydrates persistent conversation turns, receipts, authorization cards, agent timeline, and governance
 */
router.get('/history', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const userId = req.user?._id;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Workspace context is required.' });
    }

    // Find active session for user in this workspace
    let session = await SanjayaSession.findOne({
      workspaceId,
      userId,
      isActive: true,
    }).sort({ updatedAt: -1 });

    if (!session) {
      session = await SanjayaSession.findOne({
        workspaceId,
        isActive: true,
      }).sort({ updatedAt: -1 });
    }

    let rawTurns = [];
    if (session) {
      rawTurns = await SanjayaTurn.find({ sessionId: session._id })
        .sort({ createdAt: 1 })
        .limit(50)
        .lean();
    }

    // Rehydrate and verify live status of any authorization cards / actions
    const turns = await Promise.all(
      rawTurns.map(async (turn) => {
        const meta = { ...(turn.metadata || {}) };
        if (meta.actionId) {
          try {
            const actionDoc = await SanjayaAction.findOne({ actionId: meta.actionId, workspaceId }).lean();
            if (actionDoc) {
              if (actionDoc.status === 'COMPLETED' || actionDoc.status === 'SETTLED') {
                meta.authorized = true;
                meta.authorizationCard = null;
              } else if (actionDoc.status === 'STAGED') {
                meta.authorized = false;
                if (!meta.authorizationCard && actionDoc.parameters) {
                  meta.authorizationCard = {
                    actionId: actionDoc.actionId,
                    actionType: actionDoc.actionType,
                    parameters: actionDoc.parameters,
                    costUSD: actionDoc.parameters.costUSD,
                  };
                }
              }
            }
          } catch (actErr) {
            console.warn('[History Action Rehydration Warning]:', actErr.message);
          }
        }
        return {
          ...turn,
          metadata: meta,
        };
      })
    );

    // Fetch latest specialist agent activity timeline logs (up to 10)
    const agentTimeline = await AgentActivityLog.find({ workspaceId })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean()
      .catch(() => []);

    // Fetch governance metrics and spend meter
    const governance = await AutonomyGovernanceService.getWorkspaceGovernance(workspaceId);

    return res.json({
      success: true,
      sessionId: session?._id || null,
      turns,
      agentTimeline,
      governance,
    });
  } catch (error) {
    console.error('[GET /api/sanjaya/history Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve Sanjaya history.',
    });
  }
});

/**
 * POST /api/sanjaya/session/new
 * Archives active conversation thread and starts a clean, fresh session
 */
router.post('/session/new', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const userId = req.user?._id;
    const userName = req.user?.name || 'Commander';

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Workspace context is required.' });
    }

    // Archive existing active sessions
    await SanjayaSession.updateMany(
      { workspaceId, userId, isActive: true },
      { $set: { isActive: false } }
    );

    // Create fresh active session
    const newSession = await SanjayaSession.create({
      workspaceId,
      userId,
      sessionTitle: `Session with ${userName}`,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      sessionId: newSession._id,
      message: 'New conversation session started.',
    });
  } catch (error) {
    console.error('[POST /api/sanjaya/session/new Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to start new Sanjaya session.',
    });
  }
});

/**
 * POST /api/sanjaya/governance
 * Updates workspace 5-level autonomy, spend limits, and Emergency Kill Switch
 */
router.post('/governance', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const userId = req.user?._id;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Workspace context is required.' });
    }

    const { autonomyLevel, emergencyStop, maxSingleActionUSD, maxDailySpendUSD } = req.body;

    const updatedGov = await AutonomyGovernanceService.updateGovernanceSettings({
      workspaceId,
      userId,
      autonomyLevel,
      emergencyStop,
      maxSingleActionUSD,
      maxDailySpendUSD,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(workspaceId.toString()).emit('governance:updated', updatedGov);
    }

    return res.json({
      success: true,
      governance: updatedGov,
      message: 'Governance calibrated successfully.',
    });
  } catch (error) {
    console.error('[POST /api/sanjaya/governance Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update governance settings.',
    });
  }
});

export default router;
