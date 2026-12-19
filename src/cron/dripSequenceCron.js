/**
 * src/cron/dripSequenceCron.js
 *
 * Background Scheduler for Multi-Step Drip Sequences (EMAIL / WHATSAPP / SMS).
 * Evaluates active DripSequence campaigns, enforces DNC + opt-out + kill-switch guards,
 * dispatches due steps idempotently, and logs sent messages into Omnichannel Conversations.
 */

import { DripSequence } from '../models/DripSequence.js';
import { Lead } from '../models/Lead.js';
import { Quote } from '../models/Quote.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { RevenuePlaybookConfig } from '../models/RevenuePlaybookConfig.js';
import { dncComplianceService } from '../services/compliance/DNCComplianceService.js';
import { EmailSequenceService } from '../services/messaging/EmailSequenceService.js';
import { SMSService } from '../services/messaging/SMSService.js';
import { aiSensyGateway } from '../services/messaging/AiSensyGateway.js';

let intervalHandle = null;
let initialTimeoutHandle = null;

export async function processActiveDripSequences(io = null, { now = new Date() } = {}) {
  const sequences = await DripSequence.find({ status: 'ACTIVE', activeLeadIds: { $exists: true, $ne: [] } });
  let dispatchedCount = 0;

  for (const seq of sequences) {
    try {
      if (!Array.isArray(seq.steps) || seq.steps.length === 0) continue;
      const playbookCfg = await RevenuePlaybookConfig.findOne({ workspaceId: seq.workspaceId }).select('killSwitchActive').lean();
      if (playbookCfg?.killSwitchActive) continue;

      const sortedSteps = [...seq.steps].sort((a, b) => (a.stepNumber || 0) - (b.stepNumber || 0));

      for (const leadId of seq.activeLeadIds) {
        const lead = await Lead.findOne({ _id: leadId, workspaceId: seq.workspaceId });
        if (!lead) continue;

        const compliance = await dncComplianceService.evaluateOutboundCompliance({
          workspaceId: seq.workspaceId,
          lead,
          channel: seq.channel || 'EMAIL',
          category: seq.category || 'UTILITY',
        });
        if (!compliance.allowed) {
          continue;
        }

        // Quote-Paid Invariant: Never send drip follow-up if lead has an already PAID quote on this workspace
        const paidQuote = await Quote.findOne({ workspaceId: seq.workspaceId, leadId: lead._id, status: 'PAID' }).select('_id').lean();
        if (paidQuote) {
          await DripSequence.updateOne({ _id: seq._id }, { $pull: { activeLeadIds: lead._id } }).catch(() => {});
          continue;
        }

        const stepProgress = lead.metadata?.dripProgress?.[String(seq._id)] || { lastStep: 0, lastSentAt: null };
        const nextStep = sortedSteps.find((s) => (s.stepNumber || 1) > (stepProgress.lastStep || 0));
        if (!nextStep) continue;

        const anchorTime = stepProgress.lastSentAt ? new Date(stepProgress.lastSentAt).getTime() : new Date(seq.updatedAt || seq.createdAt).getTime();
        const delayMs = Math.max(0, Number(nextStep.delayDays || 0)) * 24 * 60 * 60 * 1000;
        if (now.getTime() < anchorTime + delayMs) continue;

        const bodyText = String(nextStep.bodyTemplate || '')
          .replace(/\{\{\s*name\s*\}\}/gi, lead.name || 'there')
          .replace(/\{\{\s*company\s*\}\}/gi, lead.company || 'your team');
        const subjectText = String(nextStep.subject || seq.name || 'Follow-up')
          .replace(/\{\{\s*name\s*\}\}/gi, lead.name || 'there');

        let sendRes = { success: false, provider: 'NONE' };
        if (process.env.NODE_ENV === 'test' || process.env.DISABLE_EXTERNAL_NOTIFICATIONS === 'true') {
          sendRes = { success: true, provider: 'TEST_SANDBOX' };
        } else if (seq.channel === 'EMAIL' && lead.email) {
          sendRes = await EmailSequenceService.sendEmail({
            to: lead.email,
            subject: subjectText,
            bodyHtml: `<p>${bodyText.replace(/\n/g, '<br/>')}</p>`,
          });
        } else if (seq.channel === 'WHATSAPP' && lead.phone) {
          sendRes = await aiSensyGateway.sendWhatsAppMessage({
            toPhone: lead.phone,
            leadName: lead.name || 'Prospect',
            messageText: bodyText,
            workspaceId: seq.workspaceId,
          });
        } else if (seq.channel === 'SMS' && lead.phone) {
          sendRes = await SMSService.sendMessage({ to: lead.phone, content: bodyText });
        }

        if (!sendRes?.success) continue;

        let conv = await Conversation.findOne({ workspaceId: seq.workspaceId, leadId: lead._id });
        if (!conv) {
          conv = await Conversation.create({
            workspaceId: seq.workspaceId,
            leadId: lead._id,
            activeChannel: seq.channel,
            lastMessageSnippet: bodyText.slice(0, 100),
            lastMessageAt: now,
          });
        } else {
          conv.lastMessageSnippet = bodyText.slice(0, 100);
          conv.lastMessageAt = now;
          await conv.save();
        }

        await Message.create({
          conversationId: conv._id,
          workspaceId: seq.workspaceId,
          leadId: lead._id,
          direction: 'OUTBOUND',
          channel: seq.channel,
          senderName: `Drip: ${seq.name}`,
          content: bodyText,
          status: 'SENT',
          metadata: { dripSequenceId: seq._id, stepNumber: nextStep.stepNumber, provider: sendRes.provider },
        });

        lead.metadata = {
          ...(lead.metadata || {}),
          dripProgress: {
            ...(lead.metadata?.dripProgress || {}),
            [String(seq._id)]: { lastStep: nextStep.stepNumber, lastSentAt: now.toISOString() },
          },
        };
        lead.markModified('metadata');
        await lead.save();

        dispatchedCount++;
        if (io && seq.workspaceId) {
          io.to(seq.workspaceId.toString()).emit('drip:step_dispatched', {
            sequenceId: seq._id,
            leadId: lead._id,
            stepNumber: nextStep.stepNumber,
          });
        }
      }
    } catch (seqErr) {
      console.warn('[DripSequenceCron] Sequence processing warning:', seqErr.message);
    }
  }

  return { processedSequences: sequences.length, dispatchedCount };
}

export function initDripSequenceCron(io = null) {
  if (process.env.NODE_ENV === 'test') return;
  stopDripSequenceCron();

  initialTimeoutHandle = setTimeout(() => {
    processActiveDripSequences(io).catch(() => {});
  }, 45000);
  if (typeof initialTimeoutHandle.unref === 'function') initialTimeoutHandle.unref();

  intervalHandle = setInterval(() => {
    processActiveDripSequences(io).catch(() => {});
  }, 10 * 60 * 1000);
  if (typeof intervalHandle.unref === 'function') intervalHandle.unref();

  console.log('[CRON] Drip Sequence Execution Scheduler initialized (10m interval).');
}

export function stopDripSequenceCron() {
  if (initialTimeoutHandle) {
    clearTimeout(initialTimeoutHandle);
    initialTimeoutHandle = null;
  }
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

export default { initDripSequenceCron, stopDripSequenceCron, processActiveDripSequences };
