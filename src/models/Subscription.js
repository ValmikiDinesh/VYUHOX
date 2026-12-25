import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PricingPlan',
      default: null,
    },
    planCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      default: 'NONE',
    },
    planName: {
      type: String,
      default: 'Free Audit',
    },
    status: {
      type: String,
      enum: ['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'],
      default: 'TRIALING',
      index: true,
    },
    billingCycle: {
      type: String,
      enum: ['MONTHLY', 'ANNUAL'],
      default: 'MONTHLY',
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      required: true,
      default: 'INR',
    },
    paymentGateway: {
      type: String,
      enum: ['razorpay', 'stripe'],
      default: 'razorpay',
    },
    unitPrice: { type: Number, default: 0, min: 0 },
    discountCode: { type: String, default: '' },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxRatePercent: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, default: 0, min: 0 },

    trialStartedAt: { type: Date, default: null },
    trialEndsAt: { type: Date, default: null },
    hasUsedTrial: { type: Boolean, default: false },

    currentPeriodStart: { type: Date, default: Date.now },
    currentPeriodEnd: { type: Date, default: null, index: true },

    cancelAtPeriodEnd: { type: Boolean, default: false },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: '' },

    pendingDowngradePlanCode: { type: String, default: null },

    usage: {
      leadsUsed: { type: Number, default: 0, min: 0 },
      voiceMinutesUsed: { type: Number, default: 0, min: 0 },
      whatsappMessagesUsed: { type: Number, default: 0, min: 0 },
      resetAt: { type: Date, default: Date.now },
    },
    entitlements: {
      leadsPerMonth: { type: Number, default: 500 },
      voiceMinutesPerMonth: { type: Number, default: 60 },
      whatsappMessages: { type: Number, default: 1000 },
      features: { type: [String], default: [] },
      includedAgents: { type: [String], default: [] },
    },

    lastPaymentOrderId: { type: String, default: null },
    lastInvoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
  },
  { timestamps: true }
);

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
export default Subscription;
