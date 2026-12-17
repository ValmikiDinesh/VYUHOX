import mongoose from 'mongoose';

/**
 * WorkspaceAsset Schema
 * Provides database-backed, multi-tenant asset ownership and authorization tracking.
 * Guarantees that assets uploaded or authorized by Workspace A can never leak into Workspace B.
 */
const workspaceAssetSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    userId: {
      type: String,
      default: null,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    originalUrl: {
      type: String,
      trim: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
    },
    originalName: {
      type: String,
      default: '',
      trim: true,
    },
    mimeType: {
      type: String,
      default: 'image/jpeg',
    },
    size: {
      type: Number,
      default: 0,
    },
    assetType: {
      type: String,
      enum: ['PRODUCT_IMAGE', 'LOGO', 'B_ROLL_VIDEO', 'ATTACHMENT', 'GENERAL', 'IMAGE', 'VIDEO', 'AUDIO', 'PRESENTATION', 'DOCUMENT', 'OG_IMAGE', 'AD_CREATIVE'],
      default: 'IMAGE',
    },
    providerUsed: {
      type: String,
      default: null,
    },
    modelUsed: {
      type: String,
      default: null,
    },
    mediaTaskType: {
      type: String,
      default: null,
    },
    generationPrompt: {
      type: String,
      default: null,
    },
    artDirectorSpec: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    aspectRatio: {
      type: String,
      default: '1:1',
    },
    linkedModule: {
      type: String,
      enum: [
        'social', 'paidAds', 'seoAeo', 'sanjaya', 'brandKit', 'crm', 'strategy', 'general',
        'SOCIAL_STUDIO', 'PAID_ADS', 'SEO_AEO', 'SANJAYA', 'BRAND_KIT', 'CRM', 'STRATEGY', 'GENERAL', 'SMOKE_TEST',
        null
      ],
      default: 'general',
    },
    linkedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    durabilityStatus: {
      type: String,
      enum: ['PERSISTED', 'EXTERNAL_TEMP', 'PERMANENT'],
      default: 'PERSISTED',
    },
    variants: [{
      type: mongoose.Schema.Types.Mixed,
      default: [],
    }],
    status: {
      type: String,
      enum: ['PRIVATE', 'PUBLISHED', 'ARCHIVED'],
      default: 'PRIVATE',
      index: true,
    },
    publishedUrl: {
      type: String,
      default: null,
    },
    storagePath: {
      type: String,
      default: null,
    },
    storageKey: {
      type: String,
      default: null,
      index: true,
    },
    storageProvider: {
      type: String,
      enum: ['r2', 'local'],
      default: 'local',
    },
    userAuthorized: {
      type: Boolean,
      default: true,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    revocationTx: {
      txId: {
        type: String,
        default: null,
        index: true,
      },
      phase: {
        type: String,
        enum: ['IDLE', 'LOCK_ACQUIRED', 'FILE_QUARANTINED', 'DB_COMMITTED', 'COMPLETED'],
        default: 'IDLE',
        index: true,
      },
      quarantineFilename: {
        type: String,
        default: null,
      },
      targetPubFile: {
        type: String,
        default: null,
      },
      initiatedAt: {
        type: Date,
        default: null,
      },
      hostInstance: {
        type: String,
        default: null,
      },
      recoveryNotes: {
        type: String,
        default: null,
      },
    },
  },
  { timestamps: true }
);

workspaceAssetSchema.pre('validate', function () {
  if (!this.url && this.originalUrl) {
    this.url = this.originalUrl;
  }
  if (!this.originalUrl && this.url) {
    this.originalUrl = this.url;
  }
  if (!this.filename) {
    this.filename = `asset-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.bin`;
  }
});

workspaceAssetSchema.index({ workspaceId: 1, userAuthorized: 1 });

export const WorkspaceAsset = mongoose.model('WorkspaceAsset', workspaceAssetSchema);
export default WorkspaceAsset;

