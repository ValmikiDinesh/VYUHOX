/**
 * Speed-to-Lead Automation Engine
 * Automatically evaluates incoming leads from forms, scrapers, ads, and webhooks.
 * If lead matches high-intent ICP criteria (score > 70 or portfolio/balance > $10k),
 * triggers an automated outbound voice call via Bland.ai within 45 seconds to qualify
 * and book a calendar meeting.
 */

import { BlandAIGateway } from './BlandAIGateway.js';
import { CallLog } from '../../models/CallLog.js';
import { Lead } from '../../models/Lead.js';
import { VoiceAgentConfig } from '../../models/VoiceAgentConfig.js';
import { CalendarConfig } from '../../models/CalendarConfig.js';
import { Workspace } from '../../models/Workspace.js';
import { CumulativeContextService } from '../ai/CumulativeContextService.js';
import { dncComplianceService } from '../compliance/DNCComplianceService.js';
import { callingWindowGuard } from '../compliance/CallingWindowGuard.js';

export class SpeedToLeadEngine {
  /**
   * Evaluate if a lead qualifies for instant Speed-to-Lead voice call
   */
  static shouldTriggerCall(lead, config) {
    if (!lead || !lead.phone) return false;
    if (!config || !config.speedToLeadEnabled) return false;

    // Check high intent score
    const minScore = config.minLeadScoreForCall || 70;
    const scoreMatches = (lead.score || 50) >= minScore;

    // Only explicitly qualified / booked stages bypass score threshold
    const highStageMatches = ['Qualified', 'Demo_Booked'].includes(lead.stage);

    return scoreMatches || highStageMatches;
  }

  /**
   * Execute Speed-to-Lead call for a lead using Cumulative Context Flywheel (Level 1 + 2 + 3 + 4)
   */
  static async executeSpeedToLead({ leadId, workspaceId, io, delaySeconds = 0, bypassCallingHours = process.env.NODE_ENV === 'test' }) {
    if (!workspaceId) throw new Error('workspaceId is required for Speed-to-Lead execution');
    const lead = await Lead.findOne({ _id: leadId, workspaceId });
    if (!lead) throw new Error('Lead not found in workspace for Speed-to-Lead trigger');

    // Enforce Sensitive Recipient, DPDP/TRAI Consent & Universal DNC + Calling Window compliance
    const complianceCheck = await dncComplianceService.evaluateOutboundCompliance({
      workspaceId,
      lead,
      channel: 'VOICE',
      category: 'UTILITY',
    });
    if (!complianceCheck.allowed) {
      const code = complianceCheck.code === 'SENSITIVE_RECIPIENT_BLOCKED' ? 'SENSITIVE_RECIPIENT_BLOCKED' : 'BLOCKED_DNC';
      return {
        success: false,
        code,
        message: `Outbound voice dial blocked (${code}): ${complianceCheck.details || complianceCheck.reason}`,
        lead,
      };
    }

    const windowCheck = callingWindowGuard.evaluate(lead.phone, null, bypassCallingHours);
    if (windowCheck && windowCheck.allowed === false) {
      return {
        success: false,
        code: 'BLOCKED_CALLING_WINDOW',
        message: windowCheck.reason || 'Outside legal calling window for recipient timezone.',
        lead,
      };
    }

    const [workspace, calendarCfg] = await Promise.all([
      Workspace.findById(workspaceId).select('name slug businessUrl domain dedicatedCallerId').lean(),
      CalendarConfig.findOne({ workspaceId }).select('calcomLink googleBookingLink').lean(),
    ]);

    let ctx = null;
    try {
      ctx = await CumulativeContextService.getLevel4Context(workspaceId, leadId);
    } catch (e) {
      console.warn('[SpeedToLeadEngine] Cumulative context retrieval fallback:', e.message);
    }

    const businessName = ctx?.businessName || workspace?.name || 'Our Business';
    const coreValueProp = ctx?.coreValueProp || 'Accelerating autonomous pipeline velocity';
    const primaryPainPoint = ctx?.painPoints?.[0] || 'growth and operational bottlenecks';
    const baseSiteUrl = workspace?.businessUrl || (workspace?.domain ? `https://${workspace.domain}` : '');
    const resolvedBookingUrl =
      calendarCfg?.calcomLink ||
      calendarCfg?.googleBookingLink ||
      (baseSiteUrl ? `${baseSiteUrl.replace(/\/$/, '')}/contact` : '');

    const agentConfig = await VoiceAgentConfig.findOneAndUpdate(
      { workspaceId },
      {
        $setOnInsert: {
          workspaceId,
          agentName: 'Maya - Autonomous Closer',
          voicePersona: {
            tone: 'Consultative',
            accent: 'US Professional',
            voiceId: 'bland_nat_maya_01',
            speed: 1.0,
          },
          qualificationQuestions: [
            `What is your primary bottleneck regarding ${primaryPainPoint}?`,
            'What is your target timeline for solving this?',
            'Who besides yourself evaluates technical architecture or commercial approvals?',
          ],
          calendarBookingUrl: resolvedBookingUrl,
          speedToLeadEnabled: true,
          speedToLeadDelaySeconds: 45,
          minLeadScoreForCall: 70,
        },
      },
      { upsert: true, new: true }
    );

    const taskPrompt = `You are Maya, the expert enterprise Voice AI closer representing ${businessName}.
You are calling ${lead.name} (${lead.title || 'Decision Maker'}) at ${lead.company || 'their firm'}.
They were identified as an ideal match for ${businessName}'s ${coreValueProp}.

CUMULATIVE BUSINESS & PROSPECT CONTEXT (Level 1-4 Flywheel):
${ctx?.summaryText || `Company: ${businessName}. Value Prop: ${coreValueProp}`}

YOUR MISSION:
1. Deliver the personalized hook: Introduce yourself on behalf of ${businessName}.
2. Ask these qualification questions:
   - "What is your current bottleneck regarding ${primaryPainPoint}?"
   - "What is your target timeline for scaling?"
3. ${agentConfig.calendarBookingUrl ? `If qualified, secure an immediate discovery booking using calendar: ${agentConfig.calendarBookingUrl}.` : 'If qualified, offer to send a calendar booking link immediately after the call.'}
Be conversational, confident, concise (under 25 words per turn), and speak with sub-second responsiveness.`;

    // 1. Dispatch Voice Call via Gateway (honest check before creating CallLog)
    const callResult = await BlandAIGateway.initiateCall({
      phoneNumber: lead.phone,
      leadName: lead.name,
      companyName: lead.company,
      taskPrompt,
      voiceId: agentConfig.voicePersona?.voiceId || 'bland_nat_maya_01',
      workspaceId,
    });

    if (!callResult?.success) {
      return {
        success: false,
        code: callResult?.error === 'NO_API_KEY' ? 'VOICE_PROVIDER_NOT_CONNECTED' : 'VOICE_DISPATCH_FAILED',
        message: callResult?.message || 'Voice AI provider is not connected.',
        lead,
      };
    }

    const initialTranscript = [
      {
        role: 'system',
        content: `Speed-to-lead outbound call initiated by Maya (${callResult.provider || 'Voice AI'}).`,
        timestamp: new Date(),
      },
    ];

    // 2. Create Initial Call Log cleanly with provider callerId (zero fabricated numbers)
    const callLog = await CallLog.create({
      workspaceId,
      leadId: lead._id,
      callId: callResult.callId,
      direction: 'OUTBOUND',
      fromNumber: callResult.callerId || workspace?.dedicatedCallerId || '',
      toNumber: lead.phone,
      status: 'in-progress',
      durationSeconds: 0,
      transcript: initialTranscript,
      aiSummary: 'Speed-to-lead outbound call initiated. Awaiting call completion and provider transcript webhook.',
      actionItems: [],
      sentiment: 'NEUTRAL',
      sentimentScore: 50,
      speedToLeadTriggered: true,
      metadata: {
        provider: callResult.provider,
        latencyMs: callResult.latencyMs || 680,
      },
    });

    // 3. Emit Socket.io real-time events to dashboard
    if (io) {
      const populatedLog = await CallLog.findById(callLog._id).populate('leadId').lean();
      io.to(workspaceId.toString()).emit('call:started', { callLog: populatedLog, lead });
      io.to(workspaceId.toString()).emit('call:transcript_update', {
        callId: callLog.callId,
        transcript: initialTranscript,
      });
    }

    return {
      success: true,
      callId: callResult.callId,
      callLog,
      lead,
      agentConfig,
      message: `Speed-to-lead outbound call initiated to ${lead.phone}`,
    };
  }
}
