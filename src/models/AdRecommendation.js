import mongoose from 'mongoose';

/**
 * AdRecommendation — Strictly separates suggested optimizations from executed actions.
 * No recommendation can spend money or alter budgets until explicitly approved & executed by the client.
 */
const adRecommendationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdCampaign',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['PERFORMANCE', 'AUDIENCE', 'CREATIVE', 'BUDGET'],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'MEDIUM',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    rationale: {
      type: String,
      required: true,
      trim: true,
    },
    currentValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    proposedValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXECUTED'],
      default: 'PENDING',
      index: true,
    },
    isExecuted: {
      type: Boolean,
      default: false,
      index: true,
    },
    reviewedBy: {
      type: String,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    executedBy: {
      type: String,
      default: null,
    },
    executedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const AdRecommendation = mongoose.model('AdRecommendation', adRecommendationSchema);
export default AdRecommendation;
