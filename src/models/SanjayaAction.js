import mongoose from 'mongoose';

const sanjayaActionSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    actionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      set: (v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined),
    },
    actionType: {
      type: String,
      enum: ['SCRAPE_BATCH', 'VOICE_CALL', 'SEND_MESSAGES', 'STRATEGY_EXECUTION', 'CUSTOM'],
      default: 'SCRAPE_BATCH',
    },
    status: {
      type: String,
      enum: [
        'STAGED',
        'CLAIMED',
        'EXECUTING',
        'COMPLETED',
        'FAILED',
        'EXPIRED',
        'SETTLED',
        'RECONCILIATION_REQUIRED',
      ],
      default: 'STAGED',
      index: true,
    },
    executionStage: {
      type: String,
      enum: [
        'STAGED',
        'CLAIMED',
        'DEBIT_COMMITTED',
        'DISPATCHING_SCRAPER',
        'WORK_COMPLETED',
        'WORK_FAILED',
        'SETTLED',
        'RECONCILIATION_REQUIRED',
      ],
      default: 'STAGED',
      index: true,
    },
    claimToken: {
      type: String,
    },
    fencingToken: {
      type: Number,
      default: 0,
    },
    leaseExpiresAt: {
      type: Date,
      index: true,
    },
    deliveredCount: {
      type: Number,
      default: 0,
    },
    intent: {
      type: String,
      required: true,
    },
    parameters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    payloadHash: {
      type: String,
      required: true,
    },
    stagedCostUSD: {
      type: Number,
      default: 0,
    },
    settledCostUSD: {
      type: Number,
      default: 0,
    },
    refundedAmountUSD: {
      type: Number,
      default: 0,
    },
    debitReferenceId: {
      type: String,
    },
    refundReferenceId: {
      type: String,
    },
    executionResult: {
      type: mongoose.Schema.Types.Mixed,
    },
    errorMessage: {
      type: String,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook: Normalize idempotencyKey so null/empty string is omitted completely
sanjayaActionSchema.pre('save', function (next) {
  if (typeof this.idempotencyKey === 'string') {
    const trimmed = this.idempotencyKey.trim();
    if (trimmed.length > 0) {
      this.idempotencyKey = trimmed;
    } else {
      this.idempotencyKey = undefined;
    }
  } else {
    this.idempotencyKey = undefined;
  }
  next();
});

// Indexes
sanjayaActionSchema.index({ workspaceId: 1, actionId: 1 });
sanjayaActionSchema.index(
  { workspaceId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string', $gt: '' } },
    name: 'idx_workspace_idempotencyKey_unique',
  }
);
sanjayaActionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'idx_sanjayaaction_expiresAt_ttl' });
sanjayaActionSchema.index({ status: 1, leaseExpiresAt: 1 });

export const SanjayaAction = mongoose.models.SanjayaAction || mongoose.model('SanjayaAction', sanjayaActionSchema);
export default SanjayaAction;
