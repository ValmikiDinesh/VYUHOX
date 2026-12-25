import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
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
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
    },
    orderId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    paymentEventId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      required: true,
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountCode: { type: String, default: '' },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxLabel: { type: String, default: 'GST' },
    taxRatePercent: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['ISSUED', 'PAID', 'VOID', 'REFUNDED', 'PARTIALLY_REFUNDED', 'FAILED'],
      default: 'ISSUED',
      index: true,
    },
    lineItems: [
      {
        description: { type: String, required: true },
        quantity: { type: Number, default: 1 },
        unitPrice: { type: Number, required: true },
        amount: { type: Number, required: true },
      },
    ],
    billingDetails: {
      companyName: { type: String, default: '' },
      email: { type: String, default: '' },
      country: { type: String, default: 'IN' },
      gstin: { type: String, default: '' },
    },
    issuedAt: { type: Date, default: Date.now },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    refundAmount: { type: Number, default: 0, min: 0 },
    refundReason: { type: String, default: '' },
  },
  { timestamps: true }
);

invoiceSchema.index({ workspaceId: 1, createdAt: -1 });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
export default Invoice;
