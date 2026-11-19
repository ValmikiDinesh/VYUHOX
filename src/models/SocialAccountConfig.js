import mongoose from 'mongoose';

const postingScheduleSlotSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: String,
      enum: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
      required: true,
    },
    timeSlot: {
      type: String,
      required: true, // e.g. "10:30", "15:00", "19:00"
    },
    preferredType: {
      type: String,
      enum: ['REEL', 'CAROUSEL', 'STATIC_GRAPHIC', 'TEXT_THREAD'],
      default: 'REEL',
    },
  },
  { _id: false }
);

const socialAccountConfigSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      unique: true,
      index: true,
    },
    brandVoice: {
      tone: { type: String, default: 'Authoritative, Data-Driven & Visionary' },
      style: { type: String, default: 'Punchy hooks, high-energy cadence, zero corporate fluff' },
      targetAudience: { type: String, default: 'Founders, discerning customers, and decision-makers' },
      keywords: { type: [String], default: ['Bespoke Excellence', 'Quality Products', 'Autonomous Scale'] },
    },
    defaultHashtags: {
      type: [String],
      default: ['#SaaSGrowth', '#AIAutomation', '#GTM', '#BuildInPublic', '#TechFounders'],
    },
    autopilotEnabled: {
      type: Boolean,
      default: true,
    },
    publishingMode: {
      type: String,
      enum: ['AUTOPILOT', 'REVIEW_APPROVE'],
      default: 'AUTOPILOT',
    },
    connectedAccounts: {
      instagram: {
        connected: { type: Boolean, default: false },
        username: { type: String, default: '' },
        followers: { type: Number, default: 0 },
        accessToken: { type: String, default: '' },
        oauthConnected: { type: Boolean, default: false },
        connectedAt: { type: Date, default: null },
      },
      tiktok: {
        connected: { type: Boolean, default: false },
        username: { type: String, default: '' },
        followers: { type: Number, default: 0 },
        accessToken: { type: String, default: '' },
        oauthConnected: { type: Boolean, default: false },
        connectedAt: { type: Date, default: null },
      },
      youtube: {
        connected: { type: Boolean, default: false },
        channelName: { type: String, default: '' },
        subscribers: { type: Number, default: 0 },
        accessToken: { type: String, default: '' },
        oauthConnected: { type: Boolean, default: false },
        connectedAt: { type: Date, default: null },
      },
      twitter: {
        connected: { type: Boolean, default: false },
        handle: { type: String, default: '' },
        followers: { type: Number, default: 0 },
        accessToken: { type: String, default: '' },
        oauthConnected: { type: Boolean, default: false },
        connectedAt: { type: Date, default: null },
      },
      linkedin: {
        connected: { type: Boolean, default: false },
        companyName: { type: String, default: '' },
        followers: { type: Number, default: 0 },
        accessToken: { type: String, default: '' },
        oauthConnected: { type: Boolean, default: false },
        connectedAt: { type: Date, default: null },
      },
      facebook: {
        connected: { type: Boolean, default: false },
        pageName: { type: String, default: '' },
        followers: { type: Number, default: 0 },
        adAccountId: { type: String, default: '' },
        accessToken: { type: String, default: '' },
        oauthConnected: { type: Boolean, default: false },
        connectedAt: { type: Date, default: null },
      },
    },
    postingSchedule: {
      type: [postingScheduleSlotSchema],
      default: [
        { dayOfWeek: 'MON', timeSlot: '10:00', preferredType: 'REEL' },
        { dayOfWeek: 'MON', timeSlot: '18:30', preferredType: 'CAROUSEL' },
        { dayOfWeek: 'TUE', timeSlot: '12:00', preferredType: 'REEL' },
        { dayOfWeek: 'WED', timeSlot: '09:30', preferredType: 'STATIC_GRAPHIC' },
        { dayOfWeek: 'WED', timeSlot: '17:00', preferredType: 'REEL' },
        { dayOfWeek: 'THU', timeSlot: '11:00', preferredType: 'TEXT_THREAD' },
        { dayOfWeek: 'FRI', timeSlot: '14:30', preferredType: 'REEL' },
        { dayOfWeek: 'SAT', timeSlot: '16:00', preferredType: 'CAROUSEL' },
        { dayOfWeek: 'SUN', timeSlot: '19:30', preferredType: 'REEL' },
      ],
    },
    videoSettings: {
      voiceId: { type: String, default: 'maya_energetic' },
      language: { type: String, default: 'en-US' },
      tone: { type: String, default: 'aggressive_challenger' },
      subtitleStyle: { type: String, default: 'karaoke_neon_glow' },
      watermarkEnabled: { type: Boolean, default: true },
      bgMusicVolume: { type: Number, default: 0.18 },
    },
  },
  { timestamps: true }
);

export const SocialAccountConfig = mongoose.model('SocialAccountConfig', socialAccountConfigSchema);
export default SocialAccountConfig;
