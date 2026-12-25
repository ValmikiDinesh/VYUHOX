import mongoose from 'mongoose';

const paymentOrderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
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
    provider: {
      type: String,
      enum: ['STRIPE', 'RAZORPAY', 'TEST_GATEWAY'],
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ['WALLET_RECHARGE', 'SUBSCRIPTION_PURCHASE', 'PLAN_UPGRADE', 'SUBSCRIPTION_RENEWAL'],
      default: 'WALLET_RECHARGE',
      index: true,
    },
    planTier: {
      type: String,
      default: null,
    },
    amountUSD: {
      type: Number,
      required: true,
      min: 0.01,
    },
    amountLocal: {
      type: Number,
      required: true,
      min: 0.01,
    },
    currency: {
      type: String,
      enum: ['USD', 'INR'],
      default: 'USD',
    },
    status: {
      type: String,
      enum: ['CREATED', 'PAID', 'EXPIRED', 'FAILED', 'CANCELLED'],
      default: 'CREATED',
      index: true,
    },
    gatewayOrderId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    paidAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours validity
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

paymentOrderSchema.index({ workspaceId: 1, createdAt: -1 });

export const PaymentOrder = mongoose.model('PaymentOrder', paymentOrderSchema);
export default PaymentOrder;
