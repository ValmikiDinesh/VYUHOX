import mongoose from 'mongoose';

const dealSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
    stageKey: { type: String, required: true, uppercase: true, trim: true, default: 'OPPORTUNITY', index: true },
    currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
    value: { type: Number, default: 0, min: 0 },
    probability: { type: Number, default: 45, min: 0, max: 100 },
    expectedRevenue: { type: Number, default: 0, min: 0 },
    owner: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      name: { type: String, default: '' },
      email: { type: String, default: '' },
    },
    expectedCloseDate: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    lostReason: { type: String, trim: true, default: '' },
    sourceChannel: { type: String, default: '' },
    negotiations: [
      {
        summary: { type: String, required: true },
        proposedValue: { type: Number, default: 0 },
        status: { type: String, enum: ['OPEN', 'ACCEPTED', 'COUNTERED', 'REJECTED'], default: 'OPEN' },
        actor: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    activities: [
      {
        type: { type: String, enum: ['FOLLOW_UP', 'CALL', 'EMAIL', 'MEETING', 'NOTE', 'STAGE_CHANGE'], default: 'NOTE' },
        message: { type: String, required: true },
        dueAt: { type: Date, default: null },
        actor: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    stageHistory: [
      {
        fromStage: { type: String, default: null },
        toStage: { type: String, required: true },
        actor: { type: String, default: '' },
        note: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

dealSchema.pre('save', function (next) {
  this.expectedRevenue = Math.round(((Number(this.value || 0) * Number(this.probability || 0)) / 100) * 100) / 100;
  next();
});

export const Deal = mongoose.model('Deal', dealSchema);
export default Deal;
