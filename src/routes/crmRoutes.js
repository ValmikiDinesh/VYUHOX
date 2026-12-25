import express from 'express';
import mongoose from 'mongoose';
import { Lead } from '../models/Lead.js';
import { Workspace } from '../models/Workspace.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';
import { User } from '../models/User.js';
import { BusinessBrain } from '../models/BusinessBrain.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

const captureRateLimit = new Map();

function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

/**
 * Deterministic lead intelligence scoring grounded in Developer 1's BusinessBrain (no second AI system).
 */
async function scoreLeadIntelligence(workspaceId, leadData) {
  let score = 30;
  const reasons = [];

  if (leadData.email && leadData.email.includes('@')) { score += 15; reasons.push('Valid email'); }
  if (normalizePhoneDigits(leadData.phone).length >= 10) { score += 15; reasons.push('Reachable phone'); }
  if (leadData.company?.trim()) { score += 10; reasons.push('Company provided'); }
  if (leadData.requirements?.trim()) { score += 15; reasons.push('Requirements stated'); }
  if (['AD_META', 'AD_GOOGLE', 'VOICE', 'WEBSITE_FORM'].includes(leadData.sourceChannel)) {
    score += 10;
    reasons.push(`High-intent source (${leadData.sourceChannel})`);
  }

  // Align against Developer 1's BusinessBrain ICP keywords when present
  const brain = await BusinessBrain.findOne({ workspaceId })
    .select('founderCalibration.icpKeywords founderCalibration.targetIcpTitle')
    .lean();
  const hay = `${leadData.title || ''} ${leadData.requirements || ''} ${leadData.company || ''}`.toLowerCase();
  const keywords = brain?.founderCalibration?.icpKeywords || [];
  if (keywords.some((k) => k && hay.includes(String(k).toLowerCase()))) {
    score += 15;
    reasons.push('Matches BusinessBrain ICP keyword');
  }

  score = Math.min(100, Math.max(0, score));
  const customerIntent = score >= 80 ? 'HIGH' : score >= 55 ? 'MEDIUM' : 'LOW';
  const priority = score >= 85 ? 'URGENT' : score >= 70 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW';
  return { score, customerIntent, priority, matchReason: reasons.join(' • ') };
}

/**
 * Workspace-scoped duplicate detector by email or phone digits.
 */
async function findDuplicateLead(workspaceId, { email, phone }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const phoneDigits = normalizePhoneDigits(phone);
  const orClauses = [];
  if (cleanEmail) orClauses.push({ email: cleanEmail });
  if (phoneDigits.length >= 10) {
    const suffix = phoneDigits.slice(-10);
    orClauses.push({ phone: { $regex: suffix } });
  }
  if (orClauses.length === 0) return null;
  return Lead.findOne({ workspaceId, $or: orClauses });
}

/**
 * Picks next eligible team member (round-robin by least recently assigned) inside the workspace.
 */
async function pickAutoAssignee(workspaceId) {
  const members = await WorkspaceMembership.find({
    workspaceId,
    status: 'ACTIVE',
    role: { $in: ['sdr', 'manager', 'admin', 'owner'] },
  }).lean();

  if (members.length === 0) return null;

  const userIds = members.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds }, isActive: true }).select('name email').lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  const eligible = members
    .filter((m) => userMap.has(String(m.userId)))
    .sort((a, b) => {
      const rank = { sdr: 0, manager: 1, admin: 2, owner: 3 };
      return (rank[a.role] ?? 9) - (rank[b.role] ?? 9);
    });

  if (eligible.length === 0) return null;

  const lastAssigned = await Lead.findOne({ workspaceId, 'assignedTo.userId': { $ne: null } })
    .sort({ 'assignedTo.assignedAt': -1 })
    .select('assignedTo.userId')
    .lean();

  let picked = eligible[0];
  if (lastAssigned?.assignedTo?.userId) {
    const idx = eligible.findIndex((m) => String(m.userId) === String(lastAssigned.assignedTo.userId));
    if (idx >= 0) picked = eligible[(idx + 1) % eligible.length];
  }

  const u = userMap.get(String(picked.userId));
  return { userId: picked.userId, name: u.name, email: u.email, assignedAt: new Date() };
}

async function ingestLead({ workspaceId, payload, actor = 'SYSTEM' }) {
  const name = String(payload.name || '').trim();
  if (!name) throw new Error('Lead name is required.');

  const email = String(payload.email || '').trim().toLowerCase();
  const phone = String(payload.phone || '').trim();
  const company = String(payload.company || '').trim();
  const requirements = String(payload.requirements || '').trim();
  const allowedChannels = ['WEBSITE_FORM', 'AD_META', 'AD_GOOGLE', 'SOCIAL_DM', 'WHATSAPP', 'MANUAL', 'API', 'VOICE', 'SCRAPER', 'REFERRAL', 'IMPORT'];
  const sourceChannel = allowedChannels.includes(payload.sourceChannel) ? payload.sourceChannel : 'API';

  // Duplicate detection within workspace
  const existing = await findDuplicateLead(workspaceId, { email, phone });
  if (existing) {
    if (requirements && !existing.requirements.includes(requirements)) {
      existing.requirements = existing.requirements ? `${existing.requirements}\n${requirements}` : requirements;
    }
    if (!existing.company && company) existing.company = company;
    existing.activityHistory.push({
      type: 'DUPLICATE_MERGED',
      message: `Duplicate submission merged from ${sourceChannel}${requirements ? `: ${requirements}` : ''}`,
      actor,
      metadata: { sourceChannel, attribution: payload.sourceAttribution || {} },
      timestamp: new Date(),
    });
    await existing.save();
    return { lead: existing, duplicate: true };
  }

  const intel = await scoreLeadIntelligence(workspaceId, {
    email,
    phone,
    company,
    title: payload.title || '',
    requirements,
    sourceChannel,
  });

  const autoAssignee = payload.autoAssign !== false ? await pickAutoAssignee(workspaceId) : null;
  const now = new Date();
  const activityHistory = [
    {
      type: 'CAPTURED',
      message: `Lead captured via ${sourceChannel}${payload.source ? ` (${payload.source})` : ''}`,
      actor,
      metadata: { sourceChannel, attribution: payload.sourceAttribution || {} },
      timestamp: now,
    },
    {
      type: 'SCORED',
      message: `Scored ${intel.score}/100 (Intent: ${intel.customerIntent}, Priority: ${intel.priority})`,
      actor: 'LEAD_INTELLIGENCE',
      metadata: { matchReason: intel.matchReason },
      timestamp: now,
    },
  ];
  if (autoAssignee) {
    activityHistory.push({
      type: 'ASSIGNED',
      message: `Auto-assigned to ${autoAssignee.name} (${autoAssignee.email})`,
      actor: 'AUTOMATION',
      metadata: { assigneeId: autoAssignee.userId },
      timestamp: now,
    });
  }

  const lead = await Lead.create({
    workspaceId,
    name,
    email,
    phone,
    company,
    title: String(payload.title || '').trim(),
    source: payload.source || sourceChannel,
    sourceChannel,
    sourceAttribution: payload.sourceAttribution || {},
    requirements,
    stage: 'Prospect',
    score: intel.score,
    icpScore: intel.score,
    icpMatchReason: intel.matchReason,
    customerIntent: intel.customerIntent,
    priority: intel.priority,
    dealValue: Number(payload.dealValue) || 0,
    notes: String(payload.notes || '').trim(),
    assignedTo: autoAssignee || { userId: null, name: '', email: '', assignedAt: null },
    activityHistory,
  });

  return { lead, duplicate: false };
}

// ============================================================================
// PUBLIC / API / FORM / AD / VOICE LEAD CAPTURE (Rate-Limited, Scoped)
// ============================================================================

router.post('/capture/:workspaceId', async (req, res) => {
  try {
    const { workspaceId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
      return res.status(400).json({ success: false, message: 'Invalid workspaceId.' });
    }
    const key = `${req.ip}:${workspaceId}`;
    const now = Date.now();
    const hits = (captureRateLimit.get(key) || []).filter((ts) => now - ts < 60000);
    if (hits.length >= 60) {
      return res.status(429).json({ success: false, message: 'Rate limit exceeded. Try again shortly.' });
    }
    hits.push(now);
    captureRateLimit.set(key, hits);

    const ws = await Workspace.findById(workspaceId).select('_id status').lean();
    if (!ws || ws.status === 'SUSPENDED') {
      return res.status(404).json({ success: false, message: 'Workspace unavailable for lead capture.' });
    }

    const { lead, duplicate } = await ingestLead({
      workspaceId,
      payload: { ...(req.body || {}), sourceChannel: req.body?.sourceChannel || 'API' },
      actor: req.body?.sourceChannel || 'API_CAPTURE',
    });

    const io = req.app?.get?.('io');
    if (io) {
      io.to(String(workspaceId)).emit('crm:lead_captured', { leadId: lead._id, duplicate, sourceChannel: lead.sourceChannel });
    }

    return res.status(duplicate ? 200 : 201).json({ success: true, duplicate, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// ============================================================================
// PROTECTED CRM WORKSPACE ENDPOINTS
// ============================================================================

router.use(authMiddleware, verifyWorkspaceAccess('workspaceId'));

router.get('/leads', async (req, res) => {
  try {
    const { stage, sourceChannel, priority, assignedUserId, qualificationStatus, search } = req.query || {};
    const filter = { workspaceId: req.workspaceId };
    if (stage) filter.stage = stage;
    if (sourceChannel) filter.sourceChannel = sourceChannel;
    if (priority) filter.priority = priority;
    if (qualificationStatus) filter['qualification.status'] = qualificationStatus;
    if (assignedUserId && mongoose.Types.ObjectId.isValid(assignedUserId)) filter['assignedTo.userId'] = assignedUserId;
    if (search && typeof search === 'string' && search.trim()) {
      const re = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: re }, { email: re }, { company: re }, { phone: re }];
    }

    const leads = await Lead.find(filter).sort({ createdAt: -1 }).limit(250).lean();
    return res.json({ success: true, leads, total: leads.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load CRM leads.' });
  }
});

router.post('/leads', async (req, res) => {
  try {
    const { lead, duplicate } = await ingestLead({
      workspaceId: req.workspaceId,
      payload: { ...(req.body || {}), sourceChannel: req.body?.sourceChannel || 'MANUAL' },
      actor: req.user?.email || 'manual',
    });
    return res.status(duplicate ? 200 : 201).json({ success: true, duplicate, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/leads/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid lead ID.' });
    }
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId }).lean();
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });
    return res.json({ success: true, lead });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/leads/:id/assign', async (req, res) => {
  try {
    const { userId } = req.body || {};
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: 'Valid assignee userId is required.' });
    }
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    const membership = await WorkspaceMembership.findOne({ workspaceId: req.workspaceId, userId, status: 'ACTIVE' }).lean();
    const user = await User.findById(userId).select('name email workspaceId').lean();
    if (!user || (!membership && String(user.workspaceId) !== String(req.workspaceId))) {
      return res.status(403).json({ success: false, message: 'Assignee does not belong to this workspace.' });
    }

    lead.assignedTo = { userId: user._id, name: user.name, email: user.email, assignedAt: new Date() };
    lead.activityHistory.push({
      type: 'ASSIGNED',
      message: `Assigned to ${user.name} (${user.email})`,
      actor: req.user?.email || 'client',
      timestamp: new Date(),
    });
    await lead.save();
    return res.json({ success: true, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/leads/:id/qualify', async (req, res) => {
  try {
    const { status = 'QUALIFIED', budget = '', authority = '', need = '', timeline = '' } = req.body || {};
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    lead.qualification = {
      status: ['UNQUALIFIED', 'IN_PROGRESS', 'QUALIFIED', 'DISQUALIFIED'].includes(status) ? status : 'QUALIFIED',
      budget,
      authority,
      need,
      timeline,
      qualifiedBy: req.user?.email || 'client',
      qualifiedAt: new Date(),
    };
    if (lead.qualification.status === 'QUALIFIED') {
      lead.stage = 'Qualified';
      lead.customerIntent = 'HIGH';
      lead.priority = lead.priority === 'URGENT' ? 'URGENT' : 'HIGH';
      lead.score = Math.max(lead.score || 0, 80);
    } else if (lead.qualification.status === 'DISQUALIFIED') {
      lead.stage = 'Lost';
      lead.customerIntent = 'LOW';
      lead.priority = 'LOW';
    }

    lead.activityHistory.push({
      type: 'QUALIFIED',
      message: `Qualification set to ${lead.qualification.status}${need ? ` — Need: ${need}` : ''}`,
      actor: req.user?.email || 'client',
      metadata: { budget, authority, need, timeline },
      timestamp: new Date(),
    });
    await lead.save();
    return res.json({ success: true, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/leads/:id/notes', async (req, res) => {
  try {
    const note = String(req.body?.note || '').trim();
    if (!note) return res.status(400).json({ success: false, message: 'Note text is required.' });
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    lead.notes = lead.notes ? `${lead.notes}\n${note}` : note;
    lead.activityHistory.push({
      type: 'NOTE',
      message: note,
      actor: req.user?.email || 'client',
      timestamp: new Date(),
    });
    await lead.save();
    return res.json({ success: true, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/leads/:id/follow-up', async (req, res) => {
  try {
    const { dueAt, note = '', status = 'SCHEDULED' } = req.body || {};
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    if (status === 'COMPLETED') {
      lead.followUp.status = 'COMPLETED';
      lead.lastContactedAt = new Date();
      lead.activityHistory.push({
        type: 'FOLLOW_UP_COMPLETED',
        message: note || 'Follow-up completed',
        actor: req.user?.email || 'client',
        timestamp: new Date(),
      });
    } else {
      const parsedDate = dueAt ? new Date(dueAt) : new Date(Date.now() + 24 * 60 * 60 * 1000);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ success: false, message: 'Valid dueAt date is required.' });
      }
      lead.followUp = {
        dueAt: parsedDate,
        note: String(note || 'Follow up with lead').slice(0, 500),
        status: 'SCHEDULED',
        reminderSentAt: null,
        escalatedAt: null,
      };
      lead.activityHistory.push({
        type: 'FOLLOW_UP_SCHEDULED',
        message: `Follow-up scheduled for ${parsedDate.toISOString()}${note ? `: ${note}` : ''}`,
        actor: req.user?.email || 'client',
        timestamp: new Date(),
      });
    }
    await lead.save();
    return res.json({ success: true, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/leads/:id/convert', async (req, res) => {
  try {
    const { dealValue = 0, note = '' } = req.body || {};
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    lead.stage = 'Won';
    lead.dealValue = Number(dealValue) || lead.dealValue || 0;
    lead.convertedAt = new Date();
    lead.activityHistory.push({
      type: 'CONVERTED',
      message: `Lead converted (Deal Value: ${lead.dealValue})${note ? ` — ${note}` : ''}`,
      actor: req.user?.email || 'client',
      timestamp: new Date(),
    });
    await lead.save();
    return res.json({ success: true, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/automations/run-escalations', async (req, res) => {
  try {
    const now = new Date();
    const overdue = await Lead.find({
      workspaceId: req.workspaceId,
      'followUp.status': { $in: ['SCHEDULED', 'OVERDUE'] },
      'followUp.dueAt': { $lt: now },
    });

    let escalatedCount = 0;
    for (const lead of overdue) {
      lead.followUp.status = 'ESCALATED';
      lead.followUp.escalatedAt = now;
      lead.priority = 'URGENT';
      lead.activityHistory.push({
        type: 'ESCALATED',
        message: `Overdue follow-up escalated (was due ${new Date(lead.followUp.dueAt).toISOString()})`,
        actor: 'AUTOMATION',
        timestamp: now,
      });
      await lead.save();
      escalatedCount++;
    }

    const io = req.app?.get?.('io');
    if (io && escalatedCount > 0) {
      io.to(String(req.workspaceId)).emit('crm:followups_escalated', { escalatedCount });
    }

    return res.json({ success: true, escalatedCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const leads = await Lead.find({ workspaceId: req.workspaceId }).lean();
    const bySource = {};
    const byStage = {};
    const byPriority = {};
    let overdueFollowUps = 0;
    let qualifiedCount = 0;
    let convertedCount = 0;
    let totalPipelineValue = 0;

    const now = Date.now();
    for (const l of leads) {
      const src = l.sourceChannel || l.source || 'UNKNOWN';
      bySource[src] = (bySource[src] || 0) + 1;
      byStage[l.stage] = (byStage[l.stage] || 0) + 1;
      byPriority[l.priority || 'MEDIUM'] = (byPriority[l.priority || 'MEDIUM'] || 0) + 1;
      if (l.qualification?.status === 'QUALIFIED') qualifiedCount++;
      if (l.stage === 'Won') { convertedCount++; totalPipelineValue += Number(l.dealValue || 0); }
      if (l.followUp?.dueAt && new Date(l.followUp.dueAt).getTime() < now && ['SCHEDULED', 'OVERDUE', 'ESCALATED'].includes(l.followUp.status)) {
        overdueFollowUps++;
      }
    }

    return res.json({
      success: true,
      totals: {
        totalLeads: leads.length,
        qualifiedCount,
        convertedCount,
        conversionRate: leads.length > 0 ? +((convertedCount / leads.length) * 100).toFixed(2) : 0,
        overdueFollowUps,
        totalWonValue: +totalPipelineValue.toFixed(2),
      },
      bySource,
      byStage,
      byPriority,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
