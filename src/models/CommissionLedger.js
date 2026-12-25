import mongoose from 'mongoose';

const commissionLedgerSchema = new mongoose.Schema(
  {
    ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'CommissionRule', required: true },
    ruleName: { type: String, default: '' },
    partnerType: { type: String, default: 'AFFILIATE' },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    orderId: { type: String, required: true, index: true },
    invoiceNumber: { type: String, default: '' },
    currency: { type: String, enum: ['INR', 'USD'], required: true },
    baseAmount: { type: Number, required: true, min: 0 },
    commissionAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'PAID', 'REVERSED'],
      default: 'PENDING',
    },
  },
  { timestamps: true }
);

commissionLedgerSchema.index({ orderId: 1, ruleId: 1 }, { unique: true });

export const CommissionLedger = mongoose.model('CommissionLedger', commissionLedgerSchema);
export default CommissionLedger;
