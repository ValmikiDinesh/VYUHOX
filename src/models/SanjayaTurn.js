import mongoose from 'mongoose';

const sanjayaTurnSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SanjayaSession',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    tokens: {
      type: Number,
      default: 0,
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

// Chronological retrieval index within a conversation session
sanjayaTurnSchema.index({ sessionId: 1, createdAt: 1 });

export const SanjayaTurn = mongoose.model('SanjayaTurn', sanjayaTurnSchema);
export default SanjayaTurn;
