import mongoose from 'mongoose';

const paymentEventSchema = new mongoose.Schema(
  {
    gatewayEventId: {
      type: String,
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['STRIPE', 'RAZORPAY', 'TEST_GATEWAY'],
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      index: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
      index: true,
    },
    orderId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    amountUSD: {
      type: Number,
      default: 0,
    },
    amountLocal: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSED', 'FAILED', 'IGNORED', 'DUPLICATE'],
      default: 'PENDING',
      index: true,
    },
    processedAt: {
      type: Date,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    rawEventHash: {
      type: String,
      required: true,
      index: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    reconciled: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

paymentEventSchema.index({ provider: 1, eventType: 1, createdAt: -1 });
// CA-03: Provider-scoped idempotency: compound unique index on provider + gatewayEventId
paymentEventSchema.index({ provider: 1, gatewayEventId: 1 }, { unique: true });

export const PaymentEvent = mongoose.model('PaymentEvent', paymentEventSchema);
export default PaymentEvent;
