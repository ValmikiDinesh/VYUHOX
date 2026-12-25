import mongoose from 'mongoose';

const lifecycleEventSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    correlationId: {
      type: String,
      default: '',
      index: true,
    },
    eventName: {
      type: String,
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    sourceModule: { type: String, required: true },
    targetModule: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSED', 'FAILED', 'DEAD_LETTER'],
      default: 'PENDING',
      index: true,
    },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1 },
    lastError: { type: String, default: '' },
    nextRetryAt: { type: Date, default: null },
    processedAt: { type: Date, default: null },
    actor: { type: String, default: 'SYSTEM' },
  },
  { timestamps: true }
);

lifecycleEventSchema.index({ workspaceId: 1, createdAt: -1 });

export const LifecycleEvent = mongoose.model('LifecycleEvent', lifecycleEventSchema);
export default LifecycleEvent;
