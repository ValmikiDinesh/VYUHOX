import crypto from 'crypto';
import { VoiceWebhookOutbox } from '../../models/VoiceWebhookOutbox.js';
import { Lead } from '../../models/Lead.js';
import { Conversation } from '../../models/Conversation.js';
import { CallLog } from '../../models/CallLog.js';

export class VoiceWebhookOutboxService {
  /**
   * Persist an outbox record for pending CRM and notification side effects.
   */
  static async recordPendingSideEffects({
    callId,
    workspaceId,
    leadId,
    targetStage,
    targetScore,
    aiSummary,
    actionItems,
    isVoicemail,
  }) {
    const hasLead = Boolean(leadId);

    return await VoiceWebhookOutbox.findOneAndUpdate(
      { callId },
      {
        $setOnInsert: {
          callId,
          workspaceId,
          leadId: leadId || null,
          hasLead,
          targetStage,
          targetScore,
          aiSummary: aiSummary || '',
          actionItems: actionItems || [],
          isVoicemail: Boolean(isVoicemail),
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
      },
      { upsert: true, new: true }
    );
  }

  /**
   * Atomically claim an eligible outbox item with a lease and unique fencing claimToken.
   * Eligible items:
   * 1. Status is PENDING or FAILED with attempts < maxAttempts.
   * 2. Status is PROCESSING but lease has expired (leaseExpiresAt < now) with attempts < maxAttempts.
   */
  static async claimOutboxItem(callId, { leaseDurationMs = 30000, maxAttempts = 5 } = {}) {
    const now = new Date();
    const leaseExpiresAt = new Date(Date.now() + leaseDurationMs);
    const claimToken = `${process.pid}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

    const item = await VoiceWebhookOutbox.findOneAndUpdate(
      {
        callId,
        $or: [
          { status: { $in: ['PENDING', 'FAILED'] } },
          { status: 'PROCESSING', leaseExpiresAt: { $lt: now } },
        ],
        attempts: { $lt: maxAttempts },
      },
      {
        $set: {
          status: 'PROCESSING',
          claimToken,
          claimedAt: now,
          leaseExpiresAt,
        },
        $inc: { attempts: 1 },
      },
      { new: true }
    );

    return item;
  }

  /**
   * Process a single outbox record atomically with crash resilience, idempotent mutations,
   * lease validation, and decoupled socket notification.
   */
  static async processOutboxItem(callId, io = null, { leaseDurationMs = 30000, maxAttempts = 5 } = {}) {
    const item = await VoiceWebhookOutboxService.claimOutboxItem(callId, {
      leaseDurationMs,
      maxAttempts,
    });

    if (!item) {
      // Either already in active processing, already completed, or in DEAD_LETTER
      return null;
    }

    try {
      let updatedLead = null;

      // 1. Business Mutation: Lead Stage & Score
      const hasLead = Boolean(item.hasLead || item.leadId);
      if (hasLead) {
        if (!item.leadId) {
          throw new Error(`Inconsistent outbox record: hasLead is true but leadId is null for callId: ${callId}`);
        }

        // Strict workspace-scoped lookup
        const lead = await Lead.findOne({
          _id: item.leadId,
          workspaceId: item.workspaceId,
        });

        if (!lead) {
          // Explicit error: Lead was expected but does not exist in this workspace!
          throw new Error(
            `Broken lead reference: Lead ${item.leadId} not found in workspace ${item.workspaceId}. Mutation aborted.`
          );
        }

        // Idempotent lead update
        lead.stage = item.targetStage;
        lead.score = Math.max(lead.score || 0, item.targetScore);

        // Update lastContactedAt only if not set or if newer than current recorded timestamp
        const callTime = item.createdAt || new Date();
        if (!lead.lastContactedAt || lead.lastContactedAt < callTime) {
          lead.lastContactedAt = callTime;
        }

        await lead.save();
        updatedLead = lead;

        // 2. Business Mutation: Omnichannel Conversation Deal State
        const conv = await Conversation.findOne({
          workspaceId: item.workspaceId,
          leadId: item.leadId,
        });

        if (conv) {
          conv.dealState = conv.dealState || {};
          conv.dealState.dealStage = item.isVoicemail ? 'QUALIFYING' : 'DEMO_SCHEDULED';
          conv.dealState.coreNeed = item.aiSummary;
          conv.dealState.agreedTerms = item.actionItems?.join('; ') || 'Demo Scheduled';
          conv.dealState.lastUpdated = new Date();
          await conv.save();
        }
      }

      // 3. Mark Business Side-Effects COMPLETED in Outbox with Claim Token Fencing
      // This strictly prevents an old worker whose lease expired from overwriting a newer worker's state
      const completed = await VoiceWebhookOutbox.findOneAndUpdate(
        {
          callId,
          claimToken: item.claimToken,
          status: 'PROCESSING',
        },
        {
          $set: {
            status: 'COMPLETED',
            processedAt: new Date(),
            lastError: null,
          },
        },
        { new: true }
      );

      if (!completed) {
        throw new Error(
          `Outbox lease expired or claim was overtaken by another worker for callId: ${callId} (claimToken: ${item.claimToken})`
        );
      }

      // 4. Decoupled Real-Time Socket.IO Notification Delivery
      // Failure to emit socket events does NOT roll back or invalidate the completed business transaction!
      const callLog = await CallLog.findOne({ callId }).populate('leadId').lean();

      if (io && callLog && callLog.workspaceId) {
        try {
          if (updatedLead) {
            io.to(callLog.workspaceId.toString()).emit('leadStageChanged', {
              leadId: updatedLead._id,
              stage: item.targetStage,
              score: updatedLead.score,
            });
          }
          io.to(callLog.workspaceId.toString()).emit('call:completed', {
            callId,
            callLog,
            lead: updatedLead,
            isVoicemail: item.isVoicemail,
          });

          await VoiceWebhookOutbox.updateOne(
            { callId },
            {
              $set: {
                'notificationState.status': 'DELIVERED',
                'notificationState.deliveredAt': new Date(),
                'notificationState.lastError': null,
              },
              $inc: { 'notificationState.attempts': 1 },
            }
          );
        } catch (socketErr) {
          await VoiceWebhookOutbox.updateOne(
            { callId },
            {
              $set: {
                'notificationState.status': 'FAILED',
                'notificationState.lastError': socketErr.message,
              },
              $inc: { 'notificationState.attempts': 1 },
            }
          );
        }
      }

      return { success: true, item: completed, lead: updatedLead, callLog };
    } catch (err) {
      // Transition to DEAD_LETTER if max attempts exhausted, else FAILED
      const isTerminal = item.attempts >= maxAttempts;
      const nextStatus = isTerminal ? 'DEAD_LETTER' : 'FAILED';

      await VoiceWebhookOutbox.updateOne(
        { callId, claimToken: item.claimToken },
        {
          $set: {
            status: nextStatus,
            lastError: err.message,
          },
          $push: {
            errorHistory: {
              error: err.message,
              timestamp: new Date(),
              attempt: item.attempts,
            },
          },
        }
      );

      throw err;
    }
  }

  /**
   * Reconcile pending, failed, or expired processing outbox items on startup or periodic cron.
   * Multi-worker safe: uses atomic findOneAndUpdate claims so concurrent instances do not collide.
   */
  static async reconcilePendingOutbox(io = null, { batchSize = 100, maxAttempts = 5 } = {}) {
    const now = new Date();

    // 1. Move exhausted attempts into DEAD_LETTER state so they are preserved for operator review
    await VoiceWebhookOutbox.updateMany(
      {
        status: { $in: ['PENDING', 'FAILED', 'PROCESSING'] },
        attempts: { $gte: maxAttempts },
      },
      {
        $set: { status: 'DEAD_LETTER' },
      }
    );

    // 2. Query eligible items: PENDING, FAILED, or expired PROCESSING leases
    const eligibleItems = await VoiceWebhookOutbox.find({
      attempts: { $lt: maxAttempts },
      $or: [
        { status: { $in: ['PENDING', 'FAILED'] } },
        { status: 'PROCESSING', leaseExpiresAt: { $lt: now } },
      ],
    })
      .select('callId')
      .limit(batchSize)
      .lean();

    let processedCount = 0;
    for (const record of eligibleItems) {
      try {
        const result = await VoiceWebhookOutboxService.processOutboxItem(record.callId, io, {
          maxAttempts,
        });
        if (result) {
          processedCount++;
        }
      } catch (err) {
        console.error(`[VoiceWebhookOutboxService] Reconciliation failed for callId ${record.callId}:`, err.message);
      }
    }

    return processedCount;
  }
}
