import mongoose from 'mongoose';

const commissionRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    partnerType: {
      type: String,
      enum: ['AFFILIATE', 'AGENCY', 'RESELLER', 'PLATFORM_FEE'],
      default: 'AFFILIATE',
    },
    planCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: 'ALL',
    },
    percentage: { type: Number, default: 0, min: 0, max: 100 },
    flatFeeINR: { type: Number, default: 0, min: 0 },
    flatFeeUSD: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    notes: { type: String, default: '' },
    updatedBy: { type: String, default: 'SUPER_ADMIN' },
  },
  { timestamps: true }
);

export const CommissionRule = mongoose.model('CommissionRule', commissionRuleSchema);
export default CommissionRule;
