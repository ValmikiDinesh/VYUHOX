import mongoose from 'mongoose';

const publicInquirySchema = new mongoose.Schema(
  {
    inquiryType: {
      type: String,
      enum: ['CONTACT', 'NEWSLETTER', 'DEMO'],
      default: 'CONTACT',
      index: true,
    },
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    company: {
      type: String,
      trim: true,
      default: '',
    },
    teamSize: {
      type: String,
      trim: true,
      default: '',
    },
    primaryInterest: {
      type: String,
      trim: true,
      default: '',
    },
    message: {
      type: String,
      trim: true,
      default: '',
    },
    sourcePath: {
      type: String,
      default: '/contact',
    },
    country: {
      type: String,
      default: 'IN',
    },
    status: {
      type: String,
      enum: ['NEW', 'REVIEWED', 'CONVERTED', 'UNSUBSCRIBED'],
      default: 'NEW',
    },
    referenceCode: {
      type: String,
      trim: true,
      index: true,
      default: () => `INQ-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
    },
    adminNotes: {
      type: String,
      trim: true,
      default: '',
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

publicInquirySchema.index({ inquiryType: 1, createdAt: -1 });

export const PublicInquiry = mongoose.model('PublicInquiry', publicInquirySchema);
export default PublicInquiry;
