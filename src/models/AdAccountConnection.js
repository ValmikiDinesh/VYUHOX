import mongoose from 'mongoose';

const adAccountConnectionSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    platform: {
      type: String,
      enum: ['META', 'GOOGLE'],
      required: true,
      index: true,
    },
    accountId: {
      type: String,
      required: true,
      trim: true,
    },
    accountName: {
      type: String,
      default: '',
      trim: true,
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    accountType: {
      type: String,
      enum: ['LIVE', 'SANDBOX_TEST'],
      default: 'SANDBOX_TEST',
    },
    permissions: {
      type: [String],
      default: ['ads_read', 'ads_management'],
    },
    accessToken: {
      type: String,
      default: '',
    },
    refreshToken: {
      type: String,
      default: '',
    },
    tokenExpiresAt: {
      type: Date,
      default: null,
    },
    healthStatus: {
      type: String,
      enum: ['CONNECTED', 'EXPIRING_SOON', 'EXPIRED', 'DISCONNECTED', 'ERROR'],
      default: 'CONNECTED',
    },
    lastCheckedAt: {
      type: Date,
      default: Date.now,
    },
    lastError: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    connectedBy: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

adAccountConnectionSchema.index({ workspaceId: 1, platform: 1, accountId: 1 }, { unique: true });

export const AdAccountConnection = mongoose.model('AdAccountConnection', adAccountConnectionSchema);
export default AdAccountConnection;
