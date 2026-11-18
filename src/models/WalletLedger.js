import mongoose from 'mongoose';

const walletLedgerSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wallet',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['CREDIT', 'DEBIT', 'BONUS', 'REFUND'],
      required: true,
    },
    amountUSD: {
      type: Number,
      required: true,
      min: 0,
    },
    balanceBeforeUSD: {
      type: Number,
      required: true,
    },
    balanceAfterUSD: {
      type: Number,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    referenceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    gateway: {
      type: String,
      enum: ['STRIPE', 'RAZORPAY', 'MANUAL_SUPERADMIN', 'SYSTEM_BONUS', 'AI_AGENT_USAGE', 'INTERNAL', 'LEGACY_MIGRATION'],
      default: 'INTERNAL',
      index: true,
    },
    gatewayEventId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    orderId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    actorType: {
      type: String,
      enum: ['USER', 'AI_AGENT', 'PAYMENT_GATEWAY', 'SUPERADMIN', 'SYSTEM', 'LEGACY_MIGRATION'],
      default: 'SYSTEM',
    },
    actorId: {
      type: String,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

walletLedgerSchema.index({ workspaceId: 1, createdAt: -1 });
walletLedgerSchema.index({ workspaceId: 1, type: 1 });

export const WalletLedger = mongoose.model('WalletLedger', walletLedgerSchema);
export default WalletLedger;
