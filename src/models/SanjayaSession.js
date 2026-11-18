import mongoose from 'mongoose';

const sanjayaSessionSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionTitle: {
      type: String,
      default: 'New Conversation',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for querying active sessions by tenant and user
sanjayaSessionSchema.index({ workspaceId: 1, userId: 1, isActive: 1 });

export const SanjayaSession = mongoose.model('SanjayaSession', sanjayaSessionSchema);
export default SanjayaSession;
