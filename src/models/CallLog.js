import mongoose from 'mongoose';

const transcriptEntrySchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['assistant', 'user', 'system', 'human_rep'],
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

const whisperEntrySchema = new mongoose.Schema({
  message: {
    type: String,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

const callLogSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: false,
      default: null,
      index: true,
    },
    callId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    direction: {
      type: String,
      enum: ['OUTBOUND', 'INBOUND'],
      default: 'OUTBOUND',
    },
    fromNumber: {
      type: String,
      default: '+1 (800) 555-0199',
    },
    toNumber: {
      type: String,
      required: false,
      default: '+919059701784',
    },
    status: {
      type: String,
      enum: ['queued', 'in-progress', 'completed', 'busy', 'no-answer', 'failed', 'transferred', 'voicemail'],
      default: 'queued',
      index: true,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    recordingUrl: {
      type: String,
      default: '',
    },
    transcript: [transcriptEntrySchema],
    aiSummary: {
      type: String,
      default: '',
    },
    actionItems: [
      {
        type: String,
      },
    ],
    sentiment: {
      type: String,
      enum: ['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'HIGH_INTENT'],
      default: 'NEUTRAL',
    },
    sentimentScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 75,
    },
    takenOver: {
      type: Boolean,
      default: false,
    },
    takenOverBy: {
      type: String,
      default: '',
    },
    whisperHistory: [whisperEntrySchema],
    speedToLeadTriggered: {
      type: Boolean,
      default: false,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
    },
    // --- Phase 8: Voice Operations, Consent & Outcome Tracking ---
    provider: {
      type: String,
      enum: ['EXOTEL', 'TELNYX', 'BLAND_AI', 'TWILIO', 'SANDBOX_TEST'],
      default: 'SANDBOX_TEST',
    },
    purpose: {
      type: String,
      enum: ['LEAD_FOLLOW_UP', 'APPOINTMENT_CALL', 'CUSTOMER_COMMS', 'INBOUND_RECEPTION'],
      default: 'LEAD_FOLLOW_UP',
    },
    outcome: {
      type: String,
      enum: ['PENDING', 'INTERESTED', 'CALLBACK_REQUESTED', 'BOOKED', 'NOT_INTERESTED', 'NO_ANSWER', 'VOICEMAIL', 'ESCALATED_TO_HUMAN'],
      default: 'PENDING',
      index: true,
    },
    recordingConsent: {
      type: Boolean,
      default: false,
    },
    escalatedToHuman: {
      type: Boolean,
      default: false,
    },
    escalationReason: {
      type: String,
      default: '',
    },
    processedWebhookEventIds: {
      type: [String],
      default: [],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

callLogSchema.index({ workspaceId: 1, createdAt: -1 });

export const CallLog = mongoose.model('CallLog', callLogSchema);
