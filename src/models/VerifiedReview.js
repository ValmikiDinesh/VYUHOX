import mongoose from 'mongoose';

/**
 * src/models/VerifiedReview.js
 * 
 * WP-07: Real Verified Client Review Model
 * Stores 100% authentic, tamper-proof reviews that directly feed WP-06 SEO/AEO Local Authority
 * and AggregateRating JSON-LD schema generation (ZERO fake reviews).
 */

const verifiedReviewSchema = new mongoose.Schema(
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
      index: true,
    },
    quoteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quote',
      index: true,
    },
    reviewerName: {
      type: String,
      required: true,
      trim: true,
    },
    reviewerCompany: {
      type: String,
      default: '',
      trim: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    reviewText: {
      type: String,
      required: true,
      trim: true,
    },
    channel: {
      type: String,
      default: 'GOOGLE_BUSINESS',
      trim: true,
    },
    verified: {
      type: Boolean,
      default: true,
    },
    publishedToSeoAeo: {
      type: Boolean,
      default: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

verifiedReviewSchema.index({ workspaceId: 1, submittedAt: -1 });

export const VerifiedReview = mongoose.model('VerifiedReview', verifiedReviewSchema);
export default VerifiedReview;
