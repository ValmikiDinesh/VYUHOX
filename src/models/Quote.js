import mongoose from 'mongoose';

/**
 * src/models/Quote.js
 * 
 * WP-07: Workspace-Scoped Native Regional Quote & Payment-Link Bridge Model
 * Strictly inherits currency and payment gateway from workspace regional lock
 * (INR ₹ / Razorpay + GST vs. USD $ / Stripe).
 */

const lineItemSchema = new mongoose.Schema({
  description: {
    type: String,
    required: true,
    trim: true,
  },
  quantity: {
    type: Number,
    required: true,
    default: 1,
    min: 1,
  },
  unitPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
});

const quoteSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true,
      index: true,
    },
    quoteNumber: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    lineItems: [lineItemSchema],
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    taxRatePercent: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      required: true,
    },
    paymentGateway: {
      type: String,
      enum: ['razorpay', 'stripe'],
      required: true,
    },
    gstin: {
      type: String,
      default: '',
      trim: true,
    },
    paymentLinkUrl: {
      type: String,
      default: '',
      trim: true,
    },
    paymentProviderLinkId: {
      type: String,
      default: '',
      trim: true,
    },
    attachedAssetIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'WorkspaceAsset',
      },
    ],
    status: {
      type: String,
      enum: ['DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'PAID', 'EXPIRED', 'DECLINED'],
      default: 'DRAFT',
      index: true,
    },
    sentAt: {
      type: Date,
    },
    paidAt: {
      type: Date,
    },
    expiresAt: {
      type: Date,
    },
    followUpStepsCompleted: {
      type: [Number],
      default: [],
    },
    notes: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

quoteSchema.index({ workspaceId: 1, quoteNumber: 1 }, { unique: true });
quoteSchema.index({ workspaceId: 1, status: 1 });

export const Quote = mongoose.model('Quote', quoteSchema);
export default Quote;
