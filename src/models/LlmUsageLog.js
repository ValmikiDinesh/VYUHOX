import mongoose from 'mongoose';

const llmUsageLogSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      index: true,
      required: false,
    },
    module: {
      type: String,
      required: true,
      index: true,
    },
    tier: {
      type: String,
      enum: ['fast', 'balanced', 'deep'],
      default: 'balanced',
    },
    provider: {
      type: String,
      required: true,
      index: true,
    },
    model: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'ERROR', 'FAILOVER'],
      default: 'SUCCESS',
      index: true,
    },
    latencyMs: {
      type: Number,
      default: 0,
    },
    promptChars: {
      type: Number,
      default: 0,
    },
    outputChars: {
      type: Number,
      default: 0,
    },
    estimatedTokens: {
      type: Number,
      default: 0,
    },
    estimatedCostUSD: {
      type: Number,
      default: 0,
    },
    errorMessage: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

llmUsageLogSchema.index({ createdAt: -1 });
llmUsageLogSchema.index({ workspaceId: 1, createdAt: -1 });

export const LlmUsageLog = mongoose.model('LlmUsageLog', llmUsageLogSchema);
