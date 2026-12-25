import mongoose from 'mongoose';

const operationalAlertSchema = new mongoose.Schema(
  {
    severity: {
      type: String,
      enum: ['INFO', 'WARNING', 'CRITICAL'],
      default: 'WARNING',
      index: true,
    },
    category: {
      type: String,
      enum: ['HEALTH', 'SECURITY', 'BILLING', 'WEBHOOK', 'JOB', 'QUOTA', 'INTEGRATION', 'COMPLIANCE'],
      default: 'HEALTH',
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    source: {
      type: String,
      default: 'SUPER_ADMIN',
      trim: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'],
      default: 'OPEN',
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    createdBy: {
      type: String,
      default: 'SYSTEM',
    },
    acknowledgedBy: {
      type: String,
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedBy: {
      type: String,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNote: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

operationalAlertSchema.index({ status: 1, severity: 1, createdAt: -1 });

export const OperationalAlert = mongoose.model('OperationalAlert', operationalAlertSchema);
export default OperationalAlert;
