import express from 'express';
import { Lead } from '../models/Lead.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';
import { AiOutreachDrafter } from '../services/messaging/AiOutreachDrafter.js';

const router = express.Router();

/**
 * Sanitizes a CSV cell against Formula Injection (CSV injection attacks)
 * and escapes double quotes according to RFC 4180.
 *
 * Dangerous trigger characters at start of cell: =, +, -, @, \t, \r
 * are prefixed with a single quote (') to force spreadsheet engines to treat them as text.
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);

  // CSV Formula Injection mitigation (Excel, Google Sheets, LibreOffice Calc)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }

  // Escape internal double quotes by doubling them per RFC 4180
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Core CSV Export Handler
 * Streams or generates formatted CSV scoped strictly to the authorized workspaceId
 * with optional stage, source, status, verificationStatus, or search filtering.
 */
export const handleCsvExport = async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const { stage, source, search, verificationStatus, status } = req.query;
    const query = { workspaceId };

    if (stage && stage !== 'ALL') {
      query.stage = stage;
    }
    if (source && source !== 'ALL') {
      query.source = source;
    }
    if (verificationStatus && verificationStatus !== 'ALL') {
      query.verificationStatus = verificationStatus;
    }
    if (status && status !== 'ALL' && !query.stage) {
      query.stage = status;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
      ];
    }

    const leads = await Lead.find(query).sort('-createdAt').lean();

    const headers = [
      'Name',
      'Company',
      'Website',
      'Title',
      'Email',
      'VerificationStatus',
      'MXHost',
      'Phone',
      'Stage',
      'Score',
      'Source',
      'Location',
      'CreatedAt',
    ];

    const headerLine = headers.map(sanitizeCsvCell).join(',');
    const rows = leads.map((l) =>
      [
        sanitizeCsvCell(l.name || ''),
        sanitizeCsvCell(l.company || ''),
        sanitizeCsvCell(l.website || ''),
        sanitizeCsvCell(l.title || ''),
        sanitizeCsvCell(l.email || ''),
        sanitizeCsvCell(l.verificationStatus || 'UNVERIFIED'),
        sanitizeCsvCell(l.mxHost || ''),
        sanitizeCsvCell(l.phone || ''),
        sanitizeCsvCell(l.stage || 'Prospect'),
        sanitizeCsvCell(typeof l.score === 'number' ? l.score : 50),
        sanitizeCsvCell(l.source || 'Scraper'),
        sanitizeCsvCell(l.location || ''),
        sanitizeCsvCell(l.createdAt ? new Date(l.createdAt).toISOString() : ''),
      ].join(',')
    );

    const csvContent = [headerLine, ...rows].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="vyuhox-leads-${workspaceId}.csv"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error('[LeadRoutes] CSV Export error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Ingests leads with workspace-scoped deduplication.
 * Updates matching lead by normalized email or phone within the same workspace,
 * or creates a new lead.
 */
async function ingestLeadsDeduplicated(workspaceId, leads, defaultSource = 'Scraper') {
  const results = [];
  for (const item of leads) {
    const normEmail = item.email ? String(item.email).toLowerCase().trim() : '';
    const normPhone = item.phone ? String(item.phone).trim() : '';
    const name = item.name || 'Unknown Contact';

    let existing = null;
    if (normEmail) {
      existing = await Lead.findOne({ workspaceId, email: normEmail });
    }
    if (!existing && normPhone) {
      existing = await Lead.findOne({ workspaceId, phone: normPhone });
    }

    if (existing) {
      if (name && name !== 'Unknown Contact') existing.name = name;
      if (item.company) existing.company = item.company;
      if (item.website) existing.website = item.website;
      if (item.title) existing.title = item.title;
      if (item.location) existing.location = item.location;
      if (item.stage) existing.stage = item.stage;
      if (item.score !== undefined) existing.score = item.score;
      if (item.verificationStatus) existing.verificationStatus = item.verificationStatus;
      if (item.channels) existing.channels = { ...existing.channels, ...item.channels };
      if (item.notes) existing.notes = item.notes;
      if (item.tags && Array.isArray(item.tags)) {
        existing.tags = Array.from(new Set([...(existing.tags || []), ...item.tags]));
      }
      await existing.save();
      results.push(existing);
    } else {
      const created = await Lead.create({
        workspaceId,
        name,
        email: normEmail,
        phone: normPhone,
        company: item.company || '',
        website: item.website || '',
        title: item.title || '',
        location: item.location || '',
        verificationStatus: item.verificationStatus || (normEmail.includes('@') ? 'VERIFIED' : 'UNVERIFIED'),
        stage: item.stage || 'Prospect',
        score: item.score !== undefined ? item.score : 65,
        source: item.source || defaultSource,
        channels: item.channels || {
          whatsapp: normPhone,
          telegram: '',
          email: normEmail,
          phone: normPhone,
        },
        notes: item.notes || '',
        tags: item.tags || ['Imported'],
      });
      results.push(created);
    }
  }
  return results;
}

// GET /api/leads - Filtered list of leads for active workspace
router.get('/', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { stage, source, search, sort = '-createdAt', limit = 100, page = 1 } = req.query;
    const workspaceId = req.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const query = { workspaceId };

    if (stage && stage !== 'ALL') {
      query.stage = stage;
    }
    if (source && source !== 'ALL') {
      query.source = source;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [leads, total] = await Promise.all([
      Lead.find(query).sort(sort).skip(skip).limit(parseInt(limit)).lean(),
      Lead.countDocuments(query),
    ]);

    return res.json({
      success: true,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
      leads,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/leads/export - Enriched CSV export
router.get('/export', authMiddleware, verifyWorkspaceAccess('workspaceId'), handleCsvExport);

// GET /api/leads/export/csv - Enriched CSV export alias
router.get('/export/csv', authMiddleware, verifyWorkspaceAccess('workspaceId'), handleCsvExport);

// GET /api/leads/:id - Get single lead
router.get('/:id', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const lead = await Lead.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }
    return res.json({ success: true, lead });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads - Create new lead with workspace-scoped deduplication
router.post('/', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const { name, email, phone, company, title, stage, score, source, channels, notes, tags } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Lead name is required' });
    }

    const normalizedEmail = email ? String(email).toLowerCase().trim() : '';
    const normalizedPhone = phone ? String(phone).trim() : '';

    // Check for existing lead with same email or phone in THIS workspace
    let existingLead = null;
    if (normalizedEmail) {
      existingLead = await Lead.findOne({ workspaceId, email: normalizedEmail });
    }
    if (!existingLead && normalizedPhone) {
      existingLead = await Lead.findOne({ workspaceId, phone: normalizedPhone });
    }

    if (existingLead) {
      if (name) existingLead.name = name;
      if (company) existingLead.company = company;
      if (title) existingLead.title = title;
      if (stage) existingLead.stage = stage;
      if (score !== undefined) existingLead.score = score;
      if (source) existingLead.source = source;
      if (channels) existingLead.channels = { ...existingLead.channels, ...channels };
      if (notes) existingLead.notes = notes;
      if (tags && Array.isArray(tags)) {
        existingLead.tags = Array.from(new Set([...(existingLead.tags || []), ...tags]));
      }
      await existingLead.save();

      if (req.app.get('io')) {
        req.app.get('io').to(workspaceId.toString()).emit('leadUpdated', existingLead);
      }

      return res.status(200).json({ success: true, lead: existingLead, deduplicated: true });
    }

    const lead = await Lead.create({
      workspaceId,
      name,
      email: normalizedEmail,
      phone: normalizedPhone,
      company: company || '',
      title: title || '',
      stage: stage || 'Prospect',
      score: score !== undefined ? score : 65,
      source: source || 'Inbound',
      channels: channels || { whatsapp: '', telegram: '', email: normalizedEmail, phone: normalizedPhone },
      notes: notes || '',
      tags: tags || [],
    });

    if (req.app.get('io')) {
      req.app.get('io').to(workspaceId.toString()).emit('leadCreated', lead);
    }

    // Prepare specialized, customized script for newly created lead without auto-dispatching
    AiOutreachDrafter.draftScriptsForLeads(workspaceId, { leadIds: [lead._id], io: req.app.get('io') }).catch((err) => {
      console.warn('[LeadRoutes] Script draft error:', err.message);
    });

    return res.status(201).json({ success: true, lead, deduplicated: false });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/leads/:id - Update lead details
router.put('/:id', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspaceId },
      req.body,
      { new: true }
    );
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    if (req.app.get('io')) {
      req.app.get('io').to(req.workspaceId.toString()).emit('leadUpdated', lead);
    }

    return res.json({ success: true, lead });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/leads/:id/stage - Update lead pipeline stage
router.patch('/:id/stage', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { stage } = req.body;
    const validStages = ['Prospect', 'Contacted', 'Qualified', 'Demo_Booked', 'Won', 'Lost'];
    if (!validStages.includes(stage)) {
      return res.status(400).json({ success: false, message: 'Invalid stage value' });
    }

    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, workspaceId: req.workspaceId },
      { stage, lastContactedAt: new Date() },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    if (req.app.get('io')) {
      req.app.get('io').to(req.workspaceId.toString()).emit('leadStageChanged', {
        leadId: lead._id,
        stage: lead.stage,
        lead,
      });
    }

    return res.json({ success: true, lead });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/leads/:id - Delete lead
router.delete('/:id', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const lead = await Lead.findOneAndDelete({ _id: req.params.id, workspaceId: req.workspaceId });
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found' });
    }

    if (req.app.get('io')) {
      req.app.get('io').to(req.workspaceId.toString()).emit('leadDeleted', { leadId: req.params.id });
    }

    return res.json({ success: true, message: 'Lead deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/bulk-import - Bulk import leads with deduplication
router.post('/bulk-import', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { leads = [] } = req.body;

    if (!Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ success: false, message: 'Valid array of leads is required' });
    }

    const ingested = await ingestLeadsDeduplicated(workspaceId, leads, 'Scraper');

    const insertedIds = ingested.map((l) => l._id);
    AiOutreachDrafter.draftScriptsForLeads(workspaceId, { leadIds: insertedIds, io: req.app.get('io') }).catch((err) => {
      console.warn('[LeadRoutes] Bulk script draft error:', err.message);
    });

    return res.status(201).json({ success: true, count: ingested.length, leads: ingested });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/import - Alias for bulk import with deduplication
router.post('/import', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { leads = [] } = req.body;

    if (!Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ success: false, message: 'Valid array of leads is required' });
    }

    const ingested = await ingestLeadsDeduplicated(workspaceId, leads, 'Scraper');

    const importedIds = ingested.map((l) => l._id);
    AiOutreachDrafter.draftScriptsForLeads(workspaceId, { leadIds: importedIds, io: req.app.get('io') }).catch((err) => {
      console.warn('[LeadRoutes] Import script draft error:', err.message);
    });

    return res.status(201).json({ success: true, count: ingested.length, leads: ingested });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/bulk-action - Execute bulk operation on selected leads
router.post('/bulk-action', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { leadIds = [], action, targetStage } = req.body;
    const workspaceId = req.workspaceId;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ success: false, message: 'leadIds array is required' });
    }

    let modifiedCount = 0;

    if (action === 'UPDATE_STAGE' && targetStage) {
      const result = await Lead.updateMany(
        { _id: { $in: leadIds }, workspaceId },
        { stage: targetStage, lastContactedAt: new Date() }
      );
      modifiedCount = result.modifiedCount;
    } else if (action === 'DELETE') {
      const result = await Lead.deleteMany({ _id: { $in: leadIds }, workspaceId });
      modifiedCount = result.deletedCount;
    } else if (action === 'TRIGGER_VOICE_CALL') {
      const result = await Lead.updateMany(
        { _id: { $in: leadIds }, workspaceId },
        { stage: 'Contacted', lastContactedAt: new Date() }
      );
      modifiedCount = result.modifiedCount;
    } else if (action === 'PUSH_EMAIL_CAMPAIGN') {
      const result = await Lead.updateMany(
        { _id: { $in: leadIds }, workspaceId },
        { stage: 'Contacted', lastContactedAt: new Date() }
      );
      modifiedCount = result.modifiedCount;
    } else if (action === 'SEND_WHATSAPP') {
      const result = await Lead.updateMany(
        { _id: { $in: leadIds }, workspaceId },
        { stage: 'Contacted', lastContactedAt: new Date() }
      );
      modifiedCount = result.modifiedCount;
    }

    if (req.app.get('io')) {
      req.app.get('io').to(workspaceId.toString()).emit('leadsBulkUpdated', {
        action,
        count: modifiedCount,
        leadIds,
      });
    }

    return res.json({ success: true, action, modifiedCount });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/:id/approve-and-send - Client reviews, edits, and approves sending message to an individual lead
router.post('/:id/approve-and-send', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { channel = 'AUTO', customText = '', subject = '', senderName = '' } = req.body;
    const workspaceId = req.workspaceId;
    const leadId = req.params.id;

    const result = await AiOutreachDrafter.approveAndSendLead({
      workspaceId,
      leadId,
      channel,
      customText,
      subject,
      senderName,
      io: req.app.get('io'),
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    console.error('[LeadRoutes] Approve and send single lead error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/approve-and-send-all - 1-Click bulk approve & send all pending/selected leads at once
router.post('/approve-and-send-all', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { leadIds = [], channel = 'AUTO' } = req.body;
    const workspaceId = req.workspaceId;

    const result = await AiOutreachDrafter.approveAndSendAllLeads({
      workspaceId,
      leadIds,
      channel,
      io: req.app.get('io'),
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    console.error('[LeadRoutes] 1-Click approve and send all error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/:id/generate-draft - Regenerate or update customized script for a single lead
router.post('/:id/generate-draft', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const leadId = req.params.id;

    const lead = await Lead.findOne({ _id: leadId, workspaceId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });

    const catalog = await AiOutreachDrafter.extractOwnerCatalog(workspaceId);
    const drafts = await AiOutreachDrafter.draftForLead({ lead, catalog, customGoal: req.body?.customGoal || '' });

    lead.metadata = {
      ...(lead.metadata || {}),
      outreachDrafts: drafts,
      outreachStatus: lead.stage === 'Contacted' ? 'SENT' : 'AWAITING_APPROVAL',
      draftedAt: new Date(),
    };
    await lead.save();

    return res.json({ success: true, lead, drafts });
  } catch (error) {
    console.error('[LeadRoutes] Generate draft error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/leads/generate-drafts-all - Generate customized scripts for all pending leads
router.post('/generate-drafts-all', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { leadIds = [] } = req.body;

    const result = await AiOutreachDrafter.draftScriptsForLeads(workspaceId, {
      leadIds,
      io: req.app.get('io'),
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    console.error('[LeadRoutes] Generate drafts all error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
