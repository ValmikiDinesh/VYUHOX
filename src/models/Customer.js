import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    companyName: { type: String, required: true, trim: true },
    contactName: { type: String, default: '', trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    originLeadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    dealIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Deal' }],
    currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
    totalLifetimeValue: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['ACTIVE', 'AT_RISK', 'CHURNED'], default: 'ACTIVE', index: true },
    history: [
      {
        type: { type: String, required: true },
        message: { type: String, required: true },
        actor: { type: String, default: 'SYSTEM' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

customerSchema.index({ workspaceId: 1, email: 1 });

export const Customer = mongoose.model('Customer', customerSchema);
export default Customer;
