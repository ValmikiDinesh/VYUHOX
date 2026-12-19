import mongoose from 'mongoose';

/**
 * ConsentLedger Schema
 * Immutable DPDP Act 2023 / TRAI DLT / TCPA consent & suppression provenance log.
 */
const consentLedgerSchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    channel: {
      type: String,
      enum: ['EMAIL', 'WHATSAPP', 'SMS', 'VOICE', 'TELEGRAM', 'LINKEDIN', 'INSTAGRAM', 'ALL'],
      default: 'ALL',
    },
    category: {
      type: String,
      enum: ['MARKETING', 'UTILITY', 'TRANSACTIONAL', 'OPT_OUT', 'SENSITIVE_BLOCK'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['GRANTED', 'REVOKED', 'BLOCKED'],
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: [
        'WEB_FORM',
        'WHATSAPP_OPTIN',
        'API',
        'MANUAL_ADMIN',
        'INBOUND_STOP',
        'SENSITIVE_GUARD',
        'DNC_SCRUB',
        'MARKETING_GATE',
      ],
      default: 'API',
    },
    regulation: {
      type: String,
      default: 'DPDP_2023_TRAI_DLT',
    },
    evidence: {
      ip: { type: String, default: '' },
      userAgent: { type: String, default: '' },
      consentTextVersion: { type: String, default: 'v1' },
      dltTemplateId: { type: String, default: '' },
      note: { type: String, default: '' },
    },
    recordedBy: {
      type: String,
      default: 'SYSTEM',
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

consentLedgerSchema.index({ workspaceId: 1, recordedAt: -1 });

export const ConsentLedger = mongoose.model('ConsentLedger', consentLedgerSchema);
export default ConsentLedger;
