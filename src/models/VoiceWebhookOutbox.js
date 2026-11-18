import mongoose from 'mongoose';

const voiceWebhookOutboxSchema = new mongoose.Schema(
  {
    callId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true,
    },
    hasLead: {
      type: Boolean,
      default: false,
    },
    targetStage: {
      type: String,
      required: true,
    },
    targetScore: {
      type: Number,
      required: true,
    },
    aiSummary: {
      type: String,
      default: '',
    },
    actionItems: {
      type: [String],
      default: [],
    },
    isVoicemail: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'DEAD_LETTER'],
      default: 'PENDING',
      index: true,
    },
    claimToken: {
      type: String,
      default: null,
      index: true,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    leaseExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastError: {
      type: String,
      default: null,
    },
    errorHistory: [
      {
        error: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        attempt: { type: Number, required: true },
      },
    ],
    notificationState: {
      status: {
        type: String,
        enum: ['PENDING', 'DELIVERED', 'FAILED'],
        default: 'PENDING',
      },
      attempts: {
        type: Number,
        default: 0,
      },
      lastError: {
        type: String,
        default: null,
      },
      deliveredAt: {
        type: Date,
        default: null,
      },
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const VoiceWebhookOutbox = mongoose.model('VoiceWebhookOutbox', voiceWebhookOutboxSchema);
