import mongoose from 'mongoose';

const discountCouponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    description: { type: String, default: '', trim: true },
    type: {
      type: String,
      enum: ['PERCENT', 'FIXED'],
      required: true,
      default: 'PERCENT',
    },
    // For PERCENT type (0-100)
    percentOff: { type: Number, default: 0, min: 0, max: 100 },
    // Independent currency-specific FIXED discounts (zero FX conversion!)
    amountOffINR: { type: Number, default: 0, min: 0 },
    amountOffUSD: { type: Number, default: 0, min: 0 },

    applicablePlanCodes: { type: [String], default: [] }, // empty = all plans
    maxRedemptions: { type: Number, default: 0, min: 0 }, // 0 = unlimited
    redemptionCount: { type: Number, default: 0, min: 0 },
    validFrom: { type: Date, default: Date.now },
    validUntil: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: String, default: 'SUPER_ADMIN' },
  },
  { timestamps: true }
);

export const DiscountCoupon = mongoose.model('DiscountCoupon', discountCouponSchema);
export default DiscountCoupon;
