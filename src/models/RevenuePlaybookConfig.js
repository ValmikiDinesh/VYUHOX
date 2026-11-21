import mongoose from 'mongoose';

/**
 * src/models/RevenuePlaybookConfig.js
 * 
 * WP-07: Workspace-Scoped Autonomous Revenue Playbook Configuration
 * Configures all 6 autonomous revenue playbooks, global kill switch, daily message caps,
 * and autonomy levels (L1 - L5).
 */

const revenuePlaybookConfigSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    // Global Safety Controls
    killSwitchActive: {
      type: Boolean,
      default: false,
    },
    dailyMessageCap: {
      type: Number,
      default: 100,
      min: 1,
    },
    autonomyDefault: {
      type: String,
      enum: ['L1', 'L2', 'L3', 'L4', 'L5'],
      default: 'L3',
    },
    // Playbook 1: 60-Second Speed-to-Lead
    speedToLead: {
      enabled: { type: Boolean, default: true },
      maxResponseDelaySec: { type: Number, default: 60 },
      autonomyLevel: {
        type: String,
        enum: ['L1', 'L2', 'L3', 'L4', 'L5'],
        default: 'L3',
      },
      channels: {
        type: [{ type: String, enum: ['SMS', 'WHATSAPP', 'EMAIL', 'VOICE'] }],
        default: ['SMS', 'WHATSAPP'],
      },
    },
    // Playbook 2: Missed Call Text-Back
    missedCallTextBack: {
      enabled: { type: Boolean, default: true },
      responseDelaySec: { type: Number, default: 30 },
      channels: {
        type: [{ type: String, enum: ['SMS', 'WHATSAPP'] }],
        default: ['SMS', 'WHATSAPP'],
      },
      messageTemplateHint: { type: String, default: '' },
    },
    // Playbook 3: Quotes & Payment-Link Follow-Up Bridge
    quoteFollowUp: {
      enabled: { type: Boolean, default: true },
      followUpScheduleDays: {
        type: [Number],
        default: [2, 5, 10],
      },
      channels: {
        type: [{ type: String, enum: ['EMAIL', 'WHATSAPP', 'SMS'] }],
        default: ['EMAIL', 'WHATSAPP', 'SMS'],
      },
    },
    // Playbook 4: 30/60/90 Day Customer Re-Engagement
    customerReEngagement: {
      enabled: { type: Boolean, default: true },
      intervalsDays: {
        type: [Number],
        default: [30, 60, 90],
      },
      channels: {
        type: [{ type: String, enum: ['EMAIL', 'WHATSAPP', 'SMS'] }],
        default: ['EMAIL', 'WHATSAPP', 'SMS'],
      },
    },
    // Playbook 5: Verified Review-to-SEO/AEO Local Authority Bridge
    reviewAutomation: {
      enabled: { type: Boolean, default: true },
      triggerOn: {
        type: String,
        enum: ['PAYMENT_RECEIVED', 'QUOTE_PAID', 'MANUAL'],
        default: 'PAYMENT_RECEIVED',
      },
      autoPublishToSeoAeo: { type: Boolean, default: true },
      targetReviewUrl: { type: String, default: '' },
    },
    // Playbook 6: 24/7 Inbound AI Voice Receptionist & Calendar Booking
    inboundVoiceReceptionist: {
      enabled: { type: Boolean, default: true },
      voiceName: { type: String, default: 'Maya' },
      greetingText: { type: String, default: '' },
      businessHoursOnly: { type: Boolean, default: false },
      fallbackForwardNumber: { type: String, default: '' },
      slotDurationMinutes: { type: Number, default: 30 },
    },
  },
  { timestamps: true }
);

export const RevenuePlaybookConfig = mongoose.model('RevenuePlaybookConfig', revenuePlaybookConfigSchema);
export default RevenuePlaybookConfig;
