import mongoose from 'mongoose';

const refundRecordSchema = new mongoose.Schema(
  {
    refundId: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    currency: { type: String, enum: ['INR', 'USD'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    amountUSD: { type: Number, required: true, min: 0 },
    reason: { type: String, default: 'Requested refund', trim: true },
    creditToWallet: { type: Boolean, default: false },
    walletLedgerRef: { type: String, default: null },
    status: {
      type: String,
      enum: ['PROCESSED', 'FAILED'],
      default: 'PROCESSED',
    },
    processedBy: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const RefundRecord = mongoose.model('RefundRecord', refundRecordSchema);
export default RefundRecord;
