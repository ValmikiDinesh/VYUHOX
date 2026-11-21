import mongoose from 'mongoose';

/**
 * src/models/PlaybookExecutionLog.js
 * 
 * WP-07: Immutable Playbook Execution Audit & Telemetry Log
 * Records every autonomous playbook trigger, approval state, generated message,
 * strict DNC/Kill-switch blocks, and LLM telemetry.
 */

const playbookExecutionLogSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    playbookKey: {
      type: String,
      required: true,
      enum: [
        'speedToLead',
        'missedCallTextBack',
        'quoteFollowUp',
        'customerReEngagement',
        'reviewAutomation',
        'inboundVoiceReceptionist',
      ],
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      index: true,
    },
    quoteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quote',
      index: true,
    },
    callLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallLog',
      index: true,
    },
    stepKey: {
      type: String,
      default: 'DEFAULT',
      trim: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ['SMS', 'WHATSAPP', 'EMAIL', 'VOICE', 'SYSTEM'],
      default: 'SMS',
    },
    status: {
      type: String,
      required: true,
      enum: [
        'EXECUTED',
        'PENDING_APPROVAL',
        'BLOCKED_DNC',
        'BLOCKED_KILL_SWITCH',
        'CANCELLED_PAID',
        'FAILED_LLM_UNAVAILABLE',
      ],
      index: true,
    },
    generatedMessage: {
      type: String,
      default: '',
    },
    scheduledFor: {
      type: Date,
      default: Date.now,
    },
    executedAt: {
      type: Date,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    llmTelemetry: {
      provider: { type: String, default: 'none' },
      model: { type: String, default: 'none' },
      latencyMs: { type: Number, default: 0 },
      estimatedTokens: { type: Number, default: 0 },
      liveLlm: { type: Boolean, default: false },
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

playbookExecutionLogSchema.index({ workspaceId: 1, createdAt: -1 });
playbookExecutionLogSchema.index({ workspaceId: 1, status: 1 });

export const PlaybookExecutionLog = mongoose.model('PlaybookExecutionLog', playbookExecutionLogSchema);
export default PlaybookExecutionLog;
