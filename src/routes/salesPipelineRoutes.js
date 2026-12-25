import express from 'express';
import mongoose from 'mongoose';
import { PipelineConfig, DEFAULT_PIPELINE_STAGES } from '../models/PipelineConfig.js';
import { Deal } from '../models/Deal.js';
import { Customer } from '../models/Customer.js';
import { Lead } from '../models/Lead.js';
import { Workspace } from '../models/Workspace.js';
import { User } from '../models/User.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';
import { authMiddleware, verifyWorkspaceAccess, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authMiddleware, verifyWorkspaceAccess('workspaceId'));

async function getOrCreatePipeline(workspaceId) {
  let cfg = await PipelineConfig.findOne({ workspaceId });
  if (!cfg) {
    cfg = await PipelineConfig.create({
      workspaceId,
      stages: DEFAULT_PIPELINE_STAGES.map((s) => ({ ...s })),
    });
  }
  return cfg;
}

async function promoteDealToCustomer({ deal, actorEmail }) {
  let customer = null;
  const lead = deal.leadId ? await Lead.findById(deal.leadId).lean() : null;
  const email = (lead?.email || '').toLowerCase().trim();
  const companyName = lead?.company || deal.title || 'Customer';

  if (deal.customerId) {
    customer = await Customer.findOne({ _id: deal.customerId, workspaceId: deal.workspaceId });
  }
  if (!customer && email) {
    customer = await Customer.findOne({ workspaceId: deal.workspaceId, email });
  }

  if (!customer) {
    customer = await Customer.create({
      workspaceId: deal.workspaceId,
      companyName,
      contactName: lead?.name || '',
      email,
      phone: lead?.phone || '',
      originLeadId: lead?._id || null,
      dealIds: [deal._id],
      currency: deal.currency,
      totalLifetimeValue: Number(deal.value || 0),
      status: 'ACTIVE',
      history: [
        {
          type: 'CUSTOMER_CREATED',
          message: `Created from won deal "${deal.title}" (${deal.currency} ${deal.value})`,
          actor: actorEmail || 'SYSTEM',
        },
      ],
    });
  } else {
    if (!customer.dealIds.some((id) => String(id) === String(deal._id))) {
      customer.dealIds.push(deal._id);
      customer.totalLifetimeValue = Math.round(((customer.totalLifetimeValue || 0) + Number(deal.value || 0)) * 100) / 100;
    }
    customer.history.push({
      type: 'DEAL_WON',
      message: `Won deal "${deal.title}" (${deal.currency} ${deal.value})`,
      actor: actorEmail || 'SYSTEM',
    });
    await customer.save();
  }

  deal.customerId = customer._id;
  return customer;
}

// ============================================================================
// 1. CONFIGURABLE SALES STAGES
// ============================================================================

router.get('/stages', async (req, res) => {
  try {
    const cfg = await getOrCreatePipeline(req.workspaceId);
    return res.json({ success: true, pipeline: cfg });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/stages', requireRole('owner', 'admin', 'superadmin'), async (req, res) => {
  try {
    const { name, stages } = req.body || {};
    if (!Array.isArray(stages) || stages.length < 3) {
      return res.status(400).json({ success: false, message: 'At least 3 pipeline stages are required.' });
    }
    const normalized = stages.map((s, idx) => ({
      key: String(s.key || s.label || `STAGE_${idx + 1}`).toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
      label: String(s.label || s.key).trim(),
      order: Number.isFinite(Number(s.order)) ? Number(s.order) : idx + 1,
      probability: Math.min(100, Math.max(0, Number(s.probability ?? 50))),
      category: ['OPEN', 'WON', 'LOST', 'CUSTOMER'].includes(s.category) ? s.category : 'OPEN',
      isSystem: Boolean(s.isSystem),
    }));

    const cfg = await PipelineConfig.findOneAndUpdate(
      { workspaceId: req.workspaceId },
      {
        $set: {
          ...(name ? { name: String(name).trim() } : {}),
          stages: normalized.sort((a, b) => a.order - b.order),
          updatedBy: req.user?.email || 'admin',
        },
      },
      { upsert: true, new: true }
    );
    return res.json({ success: true, pipeline: cfg });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 2. LEAD-TO-OPPORTUNITY CONVERSION & DEALS
// ============================================================================

router.post('/leads/:leadId/convert-to-opportunity', async (req, res) => {
  try {
    const lead = await Lead.findOne({ _id: req.params.leadId, workspaceId: req.workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    const [ws, pipeline] = await Promise.all([
      Workspace.findById(req.workspaceId).select('currency').lean(),
      getOrCreatePipeline(req.workspaceId),
    ]);
    const oppStage = pipeline.stages.find((s) => s.key === 'OPPORTUNITY') || pipeline.stages[0];
    const value = Number(req.body?.value ?? lead.dealValue ?? 0);

    const deal = await Deal.create({
      workspaceId: req.workspaceId,
      title: req.body?.title || `${lead.company || lead.name} — Opportunity`,
      leadId: lead._id,
      stageKey: oppStage.key,
      currency: ws?.currency || 'INR',
      value,
      probability: oppStage.probability,
      sourceChannel: lead.sourceChannel || lead.source || '',
      owner: lead.assignedTo?.userId
        ? { userId: lead.assignedTo.userId, name: lead.assignedTo.name, email: lead.assignedTo.email }
        : { userId: req.user?._id, name: req.user?.name || '', email: req.user?.email || '' },
      expectedCloseDate: req.body?.expectedCloseDate || null,
      stageHistory: [{ fromStage: null, toStage: oppStage.key, actor: req.user?.email || 'client', note: 'Converted from lead' }],
      activities: [{ type: 'STAGE_CHANGE', message: `Lead "${lead.name}" converted to opportunity`, actor: req.user?.email || 'client' }],
    });

    lead.stage = 'Qualified';
    lead.dealValue = value || lead.dealValue;
    lead.activityHistory.push({
      type: 'OPPORTUNITY_CREATED',
      message: `Converted to opportunity "${deal.title}" (${deal.currency} ${deal.value})`,
      actor: req.user?.email || 'client',
      metadata: { dealId: deal._id },
      timestamp: new Date(),
    });
    await lead.save();

    return res.status(201).json({ success: true, deal, lead });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/deals', async (req, res) => {
  try {
    const filter = { workspaceId: req.workspaceId };
    if (req.query?.stageKey) filter.stageKey = String(req.query.stageKey).toUpperCase();
    const deals = await Deal.find(filter).sort({ updatedAt: -1 }).limit(250).lean();
    return res.json({ success: true, deals, total: deals.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/deals', async (req, res) => {
  try {
    const { title, value = 0, stageKey = 'OPPORTUNITY', expectedCloseDate = null, leadId = null } = req.body || {};
    if (!title) return res.status(400).json({ success: false, message: 'Deal title is required.' });
    const [ws, pipeline] = await Promise.all([
      Workspace.findById(req.workspaceId).select('currency').lean(),
      getOrCreatePipeline(req.workspaceId),
    ]);
    const st = pipeline.stages.find((s) => s.key === String(stageKey).toUpperCase()) || pipeline.stages[0];
    const deal = await Deal.create({
      workspaceId: req.workspaceId,
      title: String(title).trim(),
      leadId: leadId && mongoose.Types.ObjectId.isValid(leadId) ? leadId : null,
      stageKey: st.key,
      currency: ws?.currency || 'INR',
      value: Number(value) || 0,
      probability: st.probability,
      owner: { userId: req.user?._id, name: req.user?.name || '', email: req.user?.email || '' },
      expectedCloseDate,
      stageHistory: [{ fromStage: null, toStage: st.key, actor: req.user?.email || 'client', note: 'Deal created' }],
    });
    return res.status(201).json({ success: true, deal });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/deals/:id', async (req, res) => {
  try {
    const deal = await Deal.findOne({ _id: req.params.id, workspaceId: req.workspaceId }).lean();
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found.' });
    return res.json({ success: true, deal });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/deals/:id/stage', async (req, res) => {
  try {
    const { stageKey, lostReason = '', note = '' } = req.body || {};
    const deal = await Deal.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found.' });

    const pipeline = await getOrCreatePipeline(req.workspaceId);
    const targetStage = pipeline.stages.find((s) => s.key === String(stageKey || '').toUpperCase());
    if (!targetStage) {
      return res.status(400).json({ success: false, message: `Invalid stageKey "${stageKey}" for this pipeline.` });
    }

    if (targetStage.category === 'LOST' && !String(lostReason).trim()) {
      return res.status(400).json({ success: false, message: 'lostReason is required when marking a deal Lost.' });
    }

    const fromStage = deal.stageKey;
    deal.stageKey = targetStage.key;
    deal.probability = targetStage.probability;
    deal.stageHistory.push({ fromStage, toStage: targetStage.key, actor: req.user?.email || 'client', note: note || lostReason });
    deal.activities.push({
      type: 'STAGE_CHANGE',
      message: `Moved from ${fromStage} to ${targetStage.label}${lostReason ? ` (Reason: ${lostReason})` : ''}`,
      actor: req.user?.email || 'client',
    });

    let customer = null;
    if (targetStage.category === 'WON' || targetStage.category === 'CUSTOMER') {
      deal.closedAt = deal.closedAt || new Date();
      customer = await promoteDealToCustomer({ deal, actorEmail: req.user?.email });
      if (deal.leadId) {
        await Lead.findByIdAndUpdate(deal.leadId, {
          $set: { stage: 'Won', dealValue: deal.value, convertedAt: new Date() },
        });
      }
    } else if (targetStage.category === 'LOST') {
      deal.closedAt = new Date();
      deal.lostReason = String(lostReason).trim();
      if (deal.leadId) {
        await Lead.findByIdAndUpdate(deal.leadId, { $set: { stage: 'Lost' } });
      }
    }

    await deal.save();
    return res.json({ success: true, deal, customer });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.patch('/deals/:id/owner', async (req, res) => {
  try {
    const { userId } = req.body || {};
    const deal = await Deal.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found.' });
    const membership = await WorkspaceMembership.findOne({ workspaceId: req.workspaceId, userId, status: 'ACTIVE' }).lean();
    const user = await User.findById(userId).select('name email workspaceId').lean();
    if (!user || (!membership && String(user.workspaceId) !== String(req.workspaceId))) {
      return res.status(403).json({ success: false, message: 'Owner must belong to this workspace.' });
    }
    deal.owner = { userId: user._id, name: user.name, email: user.email };
    deal.activities.push({ type: 'NOTE', message: `Deal reassigned to ${user.name}`, actor: req.user?.email || 'client' });
    await deal.save();
    return res.json({ success: true, deal });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/deals/:id/negotiations', async (req, res) => {
  try {
    const { summary, proposedValue = 0, status = 'OPEN' } = req.body || {};
    if (!summary) return res.status(400).json({ success: false, message: 'Negotiation summary required.' });
    const deal = await Deal.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found.' });
    deal.negotiations.push({ summary, proposedValue: Number(proposedValue) || deal.value, status, actor: req.user?.email || 'client' });
    deal.activities.push({ type: 'NOTE', message: `Negotiation: ${summary}`, actor: req.user?.email || 'client' });
    await deal.save();
    return res.json({ success: true, deal });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/deals/:id/activities', async (req, res) => {
  try {
    const { type = 'FOLLOW_UP', message, dueAt = null } = req.body || {};
    if (!message) return res.status(400).json({ success: false, message: 'Activity message required.' });
    const deal = await Deal.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found.' });
    deal.activities.push({ type, message, dueAt, actor: req.user?.email || 'client' });
    await deal.save();
    return res.json({ success: true, deal });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// ============================================================================
// 3. CUSTOMERS & CONVERSION REPORTS
// ============================================================================

router.get('/customers', async (req, res) => {
  try {
    const customers = await Customer.find({ workspaceId: req.workspaceId }).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, customers, total: customers.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/customers/:id', async (req, res) => {
  try {
    const customer = await Customer.findOne({ _id: req.params.id, workspaceId: req.workspaceId }).lean();
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found.' });
    return res.json({ success: true, customer });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/reports/conversion', async (req, res) => {
  try {
    const [pipeline, deals, customers] = await Promise.all([
      getOrCreatePipeline(req.workspaceId),
      Deal.find({ workspaceId: req.workspaceId }).lean(),
      Customer.countDocuments({ workspaceId: req.workspaceId }),
    ]);

    const byStage = {};
    for (const s of pipeline.stages) {
      byStage[s.key] = { label: s.label, count: 0, value: 0, expectedRevenue: 0 };
    }
    const lostReasons = {};
    let totalPipelineValue = 0;
    let totalExpectedRevenue = 0;
    let wonCount = 0;
    let lostCount = 0;
    let wonRevenue = 0;

    for (const d of deals) {
      if (!byStage[d.stageKey]) byStage[d.stageKey] = { label: d.stageKey, count: 0, value: 0, expectedRevenue: 0 };
      byStage[d.stageKey].count++;
      byStage[d.stageKey].value += Number(d.value || 0);
      byStage[d.stageKey].expectedRevenue += Number(d.expectedRevenue || 0);
      totalPipelineValue += Number(d.value || 0);
      totalExpectedRevenue += Number(d.expectedRevenue || 0);

      if (d.stageKey === 'WON' || d.stageKey === 'CUSTOMER') {
        wonCount++;
        wonRevenue += Number(d.value || 0);
      } else if (d.stageKey === 'LOST') {
        lostCount++;
        const r = d.lostReason || 'Unspecified';
        lostReasons[r] = (lostReasons[r] || 0) + 1;
      }
    }

    const closedTotal = wonCount + lostCount;
    return res.json({
      success: true,
      summary: {
        totalDeals: deals.length,
        wonCount,
        lostCount,
        customersCount: customers,
        winRatePercent: closedTotal > 0 ? +((wonCount / closedTotal) * 100).toFixed(2) : 0,
        totalPipelineValue: +totalPipelineValue.toFixed(2),
        totalExpectedRevenue: +totalExpectedRevenue.toFixed(2),
        wonRevenue: +wonRevenue.toFixed(2),
      },
      byStage,
      lostReasons,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
