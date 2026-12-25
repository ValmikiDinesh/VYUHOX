import mongoose from 'mongoose';

export const DEFAULT_PIPELINE_STAGES = [
  { key: 'LEAD', label: 'Lead', order: 1, probability: 10, category: 'OPEN', isSystem: true },
  { key: 'QUALIFICATION', label: 'Qualification', order: 2, probability: 25, category: 'OPEN', isSystem: true },
  { key: 'OPPORTUNITY', label: 'Opportunity', order: 3, probability: 45, category: 'OPEN', isSystem: true },
  { key: 'FOLLOW_UP', label: 'Follow-up', order: 4, probability: 60, category: 'OPEN', isSystem: true },
  { key: 'NEGOTIATION', label: 'Negotiation', order: 5, probability: 80, category: 'OPEN', isSystem: true },
  { key: 'WON', label: 'Won', order: 6, probability: 100, category: 'WON', isSystem: true },
  { key: 'LOST', label: 'Lost', order: 7, probability: 0, category: 'LOST', isSystem: true },
  { key: 'CUSTOMER', label: 'Customer', order: 8, probability: 100, category: 'CUSTOMER', isSystem: true },
];

const stageSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, uppercase: true, trim: true },
    label: { type: String, required: true, trim: true },
    order: { type: Number, required: true },
    probability: { type: Number, default: 50, min: 0, max: 100 },
    category: { type: String, enum: ['OPEN', 'WON', 'LOST', 'CUSTOMER'], default: 'OPEN' },
    isSystem: { type: Boolean, default: false },
  },
  { _id: false }
);

const pipelineConfigSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    name: { type: String, default: 'Default Sales Pipeline' },
    stages: {
      type: [stageSchema],
      default: () => DEFAULT_PIPELINE_STAGES.map((s) => ({ ...s })),
    },
    updatedBy: { type: String, default: 'SYSTEM' },
  },
  { timestamps: true }
);

export const PipelineConfig = mongoose.model('PipelineConfig', pipelineConfigSchema);
export default PipelineConfig;
