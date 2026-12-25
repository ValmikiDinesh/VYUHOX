import crypto from 'crypto';
import { LifecycleEvent } from '../../models/LifecycleEvent.js';
import { BusinessBrain } from '../../models/BusinessBrain.js';
import { BusinessProfile } from '../../models/BusinessProfile.js';
import { GtmStrategy } from '../../models/GtmStrategy.js';
import { SocialPost } from '../../models/SocialPost.js';
import { AdCampaign } from '../../models/AdCampaign.js';
import { Lead } from '../../models/Lead.js';
import { Deal } from '../../models/Deal.js';
import { Customer } from '../../models/Customer.js';
import { Invoice } from '../../models/Invoice.js';
import { CallLog } from '../../models/CallLog.js';
import { Appointment } from '../../models/Appointment.js';
import { AuditLog } from '../../models/AuditLog.js';
import { agentEventBus } from '../agents/AgentEventBus.js';

/**
 * Canonical 12-Link Shared Event Contract Registry (Single Source of Truth)
 * Reuses Developer 1's BusinessBrain, UniversalBusinessContext, Sanjaya & existing AgentEventBus.
 */
export const LIFECYCLE_CONTRACTS = {
  ONBOARDING_COMPLETED: { source: 'ONBOARDING', target: 'BUSINESS_BRAIN', requiredKeys: ['businessName'] },
  WORKSPACE_CONTEXT_UPDATED: { source: 'WORKSPACE', target: 'UNIVERSAL_BUSINESS_CONTEXT', requiredKeys: ['currency'] },
  STRATEGY_SOCIAL_ALIGNED: { source: 'GTM_STRATEGY', target: 'SOCIAL_MEDIA', requiredKeys: ['strategyId'] },
  STRATEGY_ADS_ALIGNED: { source: 'GTM_STRATEGY', target: 'PAID_ADS', requiredKeys: ['strategyId'] },
  PAID_AD_LEAD_CAPTURED: { source: 'PAID_ADS', target: 'CRM', requiredKeys: ['leadId'] },
  SOCIAL_LEAD_CAPTURED: { source: 'SOCIAL_MEDIA', target: 'CRM', requiredKeys: ['leadId'] },
  CRM_OPPORTUNITY_CREATED: { source: 'CRM', target: 'SALES_PIPELINE', requiredKeys: ['leadId', 'dealId'] },
  CRM_VOICE_OUTREACH_QUEUED: { source: 'CRM', target: 'VOICE', requiredKeys: ['leadId', 'callId'] },
  VOICE_APPOINTMENT_BOOKED: { source: 'VOICE', target: 'APPOINTMENTS', requiredKeys: ['appointmentId'] },
  SALES_REVENUE_RECORDED: { source: 'SALES_PIPELINE', target: 'ANALYTICS', requiredKeys: ['dealId'] },
  MARKETING_METRICS_UPDATED: { source: 'MARKETING', target: 'ANALYTICS', requiredKeys: ['channel'] },
  ANALYTICS_SANJAYA_SYNCED: { source: 'ANALYTICS', target: 'SANJAYA', requiredKeys: ['snapshot'] },
};

const customHandlers = new Map();

export function registerLifecycleHandler(eventName, fn) {
  customHandlers.set(eventName, fn);
}

export function clearCustomLifecycleHandler(eventName) {
  customHandlers.delete(eventName);
}

async function runDefaultHandler(eventDoc) {
  const custom = customHandlers.get(eventDoc.eventName);
  if (custom) {
    return custom(eventDoc);
  }
  if (eventDoc.payload?.__simulateFailure === true) {
    throw new Error('SIMULATED_DOWNSTREAM_OUTAGE: Temporary integration failure');
  }
  // Forward cleanly through existing Developer 1 AgentEventBus (no duplicate orchestration!)
  await agentEventBus.recordActivity({
    workspaceId: eventDoc.workspaceId,
    agentRole: 'CEO',
    actionTitle: `${eventDoc.sourceModule} → ${eventDoc.targetModule}: ${eventDoc.eventName}`,
    description: `Lifecycle event ${eventDoc.eventName} processed safely.`,
    category: 'CROSS_FEEDBACK',
    metadata: { eventId: eventDoc._id, correlationId: eventDoc.correlationId, payload: eventDoc.payload },
  });
  return { acknowledged: true, forwardedToAgentEventBus: true, processedAt: new Date().toISOString() };
}

export class LifecycleIntegrationService {
  static async emitEvent({
    workspaceId,
    eventName,
    payload = {},
    idempotencyKey = null,
    correlationId = '',
    actor = 'SYSTEM',
    maxAttempts = 3,
  }) {
    const contract = LIFECYCLE_CONTRACTS[eventName];
    if (!contract) {
      throw new Error(`UNKNOWN_LIFECYCLE_EVENT: "${eventName}" is not a registered contract.`);
    }
    for (const reqKey of contract.requiredKeys) {
      if (payload[reqKey] === undefined || payload[reqKey] === null || payload[reqKey] === '') {
        throw new Error(`INVALID_EVENT_PAYLOAD: Event "${eventName}" requires "${reqKey}".`);
      }
    }

    const idemKey = idempotencyKey || `${workspaceId}:${eventName}:${crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16)}`;
    const existing = await LifecycleEvent.findOne({ idempotencyKey: idemKey });
    if (existing && existing.status === 'PROCESSED') {
      return { success: true, duplicate: true, event: existing };
    }

    const doc = existing || await LifecycleEvent.create({
      workspaceId,
      correlationId: correlationId || `cor_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      eventName,
      idempotencyKey: idemKey,
      sourceModule: contract.source,
      targetModule: contract.target,
      payload,
      status: 'PENDING',
      attempts: 0,
      maxAttempts,
      actor,
    });

    return this.executeEvent(doc);
  }

  static async executeEvent(doc) {
    doc.attempts = (doc.attempts || 0) + 1;
    try {
      const result = await runDefaultHandler(doc);
      doc.status = 'PROCESSED';
      doc.result = result;
      doc.lastError = '';
      doc.nextRetryAt = null;
      doc.processedAt = new Date();
      await doc.save();

      await AuditLog.create({
        adminEmail: doc.actor || 'SYSTEM',
        actionType: 'GOVERNANCE_UPDATED',
        targetWorkspaceId: doc.workspaceId,
        details: `[Lifecycle] ${doc.eventName} (${doc.sourceModule}→${doc.targetModule}) PROCESSED`,
        metadata: { eventId: doc._id, correlationId: doc.correlationId },
      }).catch(() => {});

      return { success: true, duplicate: false, event: doc };
    } catch (err) {
      doc.lastError = err.message || 'Unknown integration error';
      if (doc.attempts >= doc.maxAttempts) {
        doc.status = 'DEAD_LETTER';
        doc.nextRetryAt = null;
      } else {
        doc.status = 'FAILED';
        doc.nextRetryAt = new Date(Date.now() + doc.attempts * 5 * 60 * 1000);
      }
      await doc.save();
      return { success: false, duplicate: false, event: doc, error: doc.lastError };
    }
  }

  static async retryEvent({ eventId, workspaceId, actor = 'SYSTEM', overridePayload = null }) {
    const doc = await LifecycleEvent.findOne({ _id: eventId, workspaceId });
    if (!doc) throw new Error('LIFECYCLE_EVENT_NOT_FOUND');
    if (doc.status === 'PROCESSED') return { success: true, duplicate: true, event: doc };
    if (overridePayload && typeof overridePayload === 'object') {
      doc.payload = overridePayload;
    }
    doc.actor = actor;
    return this.executeEvent(doc);
  }

  static async getIntegrationStatus(workspaceId) {
    const [profile, brain, strategy, posts, campaigns, leads, deals, customers, invoices, calls, appointments, events] = await Promise.all([
      BusinessProfile.countDocuments({ workspaceId }),
      BusinessBrain.countDocuments({ workspaceId }),
      GtmStrategy.countDocuments({ workspaceId }),
      SocialPost.countDocuments({ workspaceId }),
      AdCampaign.countDocuments({ workspaceId }),
      Lead.countDocuments({ workspaceId }),
      Deal.countDocuments({ workspaceId }),
      Customer.countDocuments({ workspaceId }),
      Invoice.countDocuments({ workspaceId, status: 'PAID' }),
      CallLog.countDocuments({ workspaceId }),
      Appointment.countDocuments({ workspaceId }),
      LifecycleEvent.find({ workspaceId }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    const processed = events.filter((e) => e.status === 'PROCESSED').length;
    const failed = events.filter((e) => e.status === 'FAILED').length;
    const deadLetter = events.filter((e) => e.status === 'DEAD_LETTER').length;

    return {
      links: [
        { id: 1, name: 'Onboarding ↔ BusinessBrain', connected: profile > 0 && brain > 0, counts: { profile, brain } },
        { id: 2, name: 'Workspace ↔ UniversalBusinessContext', connected: true, counts: { workspaceId } },
        { id: 3, name: 'GTM Strategy ↔ Social Media Manager', connected: strategy > 0 || posts > 0, counts: { strategy, posts } },
        { id: 4, name: 'GTM Strategy ↔ Paid Ads Optimizer', connected: strategy > 0 || campaigns > 0, counts: { strategy, campaigns } },
        { id: 5, name: 'Paid Ads ↔ CRM', connected: campaigns > 0 && leads > 0, counts: { campaigns, leads } },
        { id: 6, name: 'Social Media ↔ CRM', connected: posts > 0 && leads > 0, counts: { posts, leads } },
        { id: 7, name: 'CRM ↔ Sales Pipeline', connected: leads > 0 && deals > 0, counts: { leads, deals } },
        { id: 8, name: 'CRM ↔ Voice', connected: leads > 0 && calls > 0, counts: { leads, calls } },
        { id: 9, name: 'Voice ↔ Appointments', connected: calls > 0 && appointments > 0, counts: { calls, appointments } },
        { id: 10, name: 'Sales ↔ Analytics', connected: deals > 0 || customers > 0 || invoices > 0, counts: { deals, customers, invoices } },
        { id: 11, name: 'Marketing ↔ Analytics', connected: posts > 0 || campaigns > 0, counts: { posts, campaigns } },
        { id: 12, name: 'Analytics ↔ Sanjaya', connected: brain > 0, counts: { brain, invoices } },
      ],
      eventHealth: { total: events.length, processed, failed, deadLetter },
    };
  }
}

export default LifecycleIntegrationService;
