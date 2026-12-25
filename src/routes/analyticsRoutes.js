import express from 'express';
import { Workspace } from '../models/Workspace.js';
import { SocialPost } from '../models/SocialPost.js';
import { SocialAccountConfig } from '../models/SocialAccountConfig.js';
import { AdCampaign } from '../models/AdCampaign.js';
import { Lead } from '../models/Lead.js';
import { Deal } from '../models/Deal.js';
import { Customer } from '../models/Customer.js';
import { Invoice } from '../models/Invoice.js';
import { CallLog } from '../models/CallLog.js';
import { Appointment } from '../models/Appointment.js';
import { authMiddleware, verifyWorkspaceAccess } from '../middleware/auth.js';

const router = express.Router();

router.use(authMiddleware, verifyWorkspaceAccess('workspaceId'));

function parseDateWindow(query = {}) {
  const days = query.days ? Math.min(Math.max(Number(query.days) || 30, 1), 365) : null;
  let from = query.from ? new Date(query.from) : null;
  let to = query.to ? new Date(query.to) : null;
  if (from && Number.isNaN(from.getTime())) from = null;
  if (to && Number.isNaN(to.getTime())) to = null;
  if (!from && days) {
    from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  }
  if (to && String(query.to).length <= 10) {
    to.setHours(23, 59, 59, 999);
  }
  const dateFilter = {};
  if (from) dateFilter.$gte = from;
  if (to) dateFilter.$lte = to;
  return {
    from,
    to,
    matchCreatedAt: Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {},
    matchStartTime: Object.keys(dateFilter).length > 0 ? { startTime: dateFilter } : {},
  };
}

export const METRIC_DEFINITIONS = {
  invoicedRevenue: { definition: 'Sum of net PAID invoices issued in workspace currency (excludes refunded/failed).', source: 'Invoice', dataType: 'ACTUAL' },
  closedWonDealValue: { definition: 'Sum of Deal.value for deals moved to WON or CUSTOMER (tracked separately from Invoice revenue to avoid double-counting).', source: 'Deal', dataType: 'ACTUAL' },
  expectedPipelineRevenue: { definition: 'Weighted sum of open Deal.value × probability / 100.', source: 'Deal', dataType: 'ESTIMATE' },
  roas: { definition: 'Attributed campaign revenue ÷ ad spend (0 when spend is 0).', source: 'AdCampaign', dataType: 'ACTUAL' },
  cpl: { definition: 'Ad spend ÷ campaign leads (0 when leads is 0).', source: 'AdCampaign', dataType: 'ACTUAL' },
  cpa: { definition: 'Ad spend ÷ campaign conversions (0 when conversions is 0).', source: 'AdCampaign', dataType: 'ACTUAL' },
  engagementRate: { definition: '(Likes + Comments + Shares) ÷ Impressions × 100.', source: 'SocialPost', dataType: 'ACTUAL' },
  leadConversionRate: { definition: 'Distinct leads in stage "Won" ÷ total distinct leads × 100.', source: 'Lead', dataType: 'ACTUAL' },
  winRate: { definition: 'Won deals ÷ (Won + Lost deals) × 100.', source: 'Deal', dataType: 'ACTUAL' },
};

async function buildUnifiedReport(workspaceId, query) {
  const win = parseDateWindow(query);
  const [ws, posts, socialCfg, campaigns, leads, deals, customers, invoices, calls, appointments] = await Promise.all([
    Workspace.findById(workspaceId).select('name currency billingRegion').lean(),
    SocialPost.find({ workspaceId, ...win.matchCreatedAt }).lean(),
    SocialAccountConfig.findOne({ workspaceId }).lean(),
    AdCampaign.find({ workspaceId, ...win.matchCreatedAt }).lean(),
    Lead.find({ workspaceId, ...win.matchCreatedAt }).lean(),
    Deal.find({ workspaceId, ...win.matchCreatedAt }).lean(),
    Customer.find({ workspaceId, ...win.matchCreatedAt }).lean(),
    Invoice.find({ workspaceId, status: 'PAID', ...win.matchCreatedAt }).lean(),
    CallLog.find({ workspaceId, ...win.matchCreatedAt }).lean(),
    Appointment.find({ workspaceId, ...win.matchStartTime }).lean(),
  ]);

  const currency = ws?.currency || 'INR';

  // B. Organic Marketing
  let publishedPosts = 0;
  let reach = 0;
  let impressions = 0;
  let likes = 0;
  let comments = 0;
  let shares = 0;
  let clicks = 0;
  for (const p of posts) {
    if (p.status === 'PUBLISHED') publishedPosts++;
    const m = p.metrics || {};
    reach += Number(m.reach || 0);
    impressions += Number(m.impressions || 0);
    likes += Number(m.likes || 0);
    comments += Number(m.comments || 0);
    shares += Number(m.shares || 0);
    clicks += Number(m.clicks || 0);
  }
  const engagement = likes + comments + shares;
  const engagementRate = impressions > 0 ? +((engagement / impressions) * 100).toFixed(2) : 0;
  let followers = 0;
  for (const key of ['instagram', 'tiktok', 'youtube', 'twitter', 'linkedin', 'facebook']) {
    const a = socialCfg?.connectedAccounts?.[key];
    if (a?.connected) followers += Number(a.followers || a.subscribers || 0);
  }
  const organic = {
    source: 'SocialPost & SocialAccountConfig',
    dataType: 'ACTUAL',
    totalPosts: posts.length,
    publishedPosts,
    reach,
    impressions,
    engagement,
    engagementRate,
    clicks,
    followers,
  };

  // C. Paid Advertising
  let adSpend = 0;
  let adLeads = 0;
  let adConversions = 0;
  let adRevenue = 0;
  let adClicks = 0;
  let adImpressions = 0;
  for (const c of campaigns) {
    const m = c.metrics || {};
    adSpend += Number(m.spend || c.totalSpend || 0);
    adLeads += Number(m.leads || 0);
    adConversions += Number(m.conversions || 0);
    adRevenue += Number(m.revenue || 0);
    adClicks += Number(m.clicks || 0);
    adImpressions += Number(m.impressions || 0);
  }
  const paidAds = {
    source: 'AdCampaign',
    dataType: 'ACTUAL',
    currency,
    campaignsCount: campaigns.length,
    spend: +adSpend.toFixed(2),
    impressions: adImpressions,
    clicks: adClicks,
    leads: adLeads,
    cpl: adLeads > 0 ? +(adSpend / adLeads).toFixed(2) : 0,
    conversions: adConversions,
    cpa: adConversions > 0 ? +(adSpend / adConversions).toFixed(2) : 0,
    roas: adSpend > 0 && adRevenue > 0 ? +(adRevenue / adSpend).toFixed(2) : 0,
  };

  // D. CRM (distinct Lead records counted once)
  let qualifiedLeads = 0;
  let wonLeads = 0;
  let activeFollowUps = 0;
  const leadsBySource = {};
  for (const l of leads) {
    const src = l.sourceChannel || l.source || 'UNKNOWN';
    leadsBySource[src] = (leadsBySource[src] || 0) + 1;
    if (l.qualification?.status === 'QUALIFIED' || l.stage === 'Qualified') qualifiedLeads++;
    if (l.stage === 'Won') wonLeads++;
    if (l.followUp?.status && ['SCHEDULED', 'OVERDUE', 'ESCALATED'].includes(l.followUp.status)) activeFollowUps++;
  }
  const crm = {
    source: 'Lead',
    dataType: 'ACTUAL',
    totalLeads: leads.length,
    qualifiedLeads,
    activeFollowUps,
    wonLeads,
    conversionRate: leads.length > 0 ? +((wonLeads / leads.length) * 100).toFixed(2) : 0,
    leadsBySource,
  };

  // E. Sales Pipeline & Customers
  let pipelineValue = 0;
  let expectedPipelineRevenue = 0;
  let wonDeals = 0;
  let lostDeals = 0;
  let closedWonDealValue = 0;
  for (const d of deals) {
    const val = Number(d.value || 0);
    if (d.stageKey === 'WON' || d.stageKey === 'CUSTOMER') {
      wonDeals++;
      closedWonDealValue += val;
    } else if (d.stageKey === 'LOST') {
      lostDeals++;
    } else {
      pipelineValue += val;
      expectedPipelineRevenue += Number(d.expectedRevenue || 0);
    }
  }
  const closedCount = wonDeals + lostDeals;
  const sales = {
    source: 'Deal & Customer',
    currency,
    totalDeals: deals.length,
    pipelineValue: +pipelineValue.toFixed(2),
    expectedPipelineRevenue: +expectedPipelineRevenue.toFixed(2), // ESTIMATE
    wonDeals,
    lostDeals,
    closedWonDealValue: +closedWonDealValue.toFixed(2), // ACTUAL (tracked separately from Invoice!)
    customersCount: customers.length,
    winRate: closedCount > 0 ? +((wonDeals / closedCount) * 100).toFixed(2) : 0,
  };

  // Actual Invoiced Revenue (currency-consistent, no double counting with closedWonDealValue)
  const invoicedRevenue = +invoices
    .filter((inv) => String(inv.currency || currency).toUpperCase() === currency)
    .reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0)
    .toFixed(2);

  // F. Voice & Appointments
  const callOutcomes = {};
  for (const c of calls) {
    const o = c.outcome || 'PENDING';
    callOutcomes[o] = (callOutcomes[o] || 0) + 1;
  }
  let completedBookings = 0;
  let cancelledBookings = 0;
  let noShows = 0;
  for (const a of appointments) {
    if (a.status === 'COMPLETED') completedBookings++;
    if (a.status === 'CANCELLED') cancelledBookings++;
    if (a.status === 'NO_SHOW') noShows++;
  }
  const voice = {
    source: 'CallLog & Appointment',
    dataType: 'ACTUAL',
    totalCalls: calls.length,
    callOutcomes,
    totalAppointments: appointments.length,
    completedBookings,
    cancelledBookings,
    noShows,
  };

  // A. Business Overview & Connected End-to-End Funnel
  const overview = {
    currency,
    dataIntegrityNote: 'invoicedRevenue (Invoice PAID) and closedWonDealValue (Deal WON) are reported separately to prevent double-counting. expectedPipelineRevenue is an ESTIMATE.',
    actual: {
      invoicedRevenue,
      closedWonDealValue: sales.closedWonDealValue,
      totalLeads: crm.totalLeads,
      qualifiedLeads: crm.qualifiedLeads,
      wonDeals: sales.wonDeals,
      customers: sales.customersCount,
      leadConversionRate: crm.conversionRate,
      salesWinRate: sales.winRate,
    },
    estimates: {
      expectedPipelineRevenue: sales.expectedPipelineRevenue,
    },
    funnel: [
      { stage: 'Marketing Reach', count: organic.reach + paidAds.impressions, dataType: 'ACTUAL' },
      { stage: 'CRM Leads Captured', count: crm.totalLeads, dataType: 'ACTUAL' },
      { stage: 'Qualified Leads', count: crm.qualifiedLeads, dataType: 'ACTUAL' },
      { stage: 'Opportunities / Deals', count: sales.totalDeals, dataType: 'ACTUAL' },
      { stage: 'Won Deals', count: sales.wonDeals, dataType: 'ACTUAL' },
      { stage: 'Customers', count: sales.customersCount, dataType: 'ACTUAL' },
    ],
  };

  return {
    workspace: { id: workspaceId, name: ws?.name || '', currency, billingRegion: ws?.billingRegion || 'IN' },
    window: { from: win.from, to: win.to },
    overview,
    organic,
    paidAds,
    crm,
    sales,
    voice,
    definitions: METRIC_DEFINITIONS,
  };
}

router.get('/overview', async (req, res) => {
  try {
    const report = await buildUnifiedReport(req.workspaceId, req.query);
    return res.json({ success: true, report });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/organic', async (req, res) => {
  const report = await buildUnifiedReport(req.workspaceId, req.query);
  return res.json({ success: true, currency: report.workspace.currency, window: report.window, organic: report.organic });
});

router.get('/paid-ads', async (req, res) => {
  const report = await buildUnifiedReport(req.workspaceId, req.query);
  return res.json({ success: true, currency: report.workspace.currency, window: report.window, paidAds: report.paidAds });
});

router.get('/crm', async (req, res) => {
  const report = await buildUnifiedReport(req.workspaceId, req.query);
  return res.json({ success: true, window: report.window, crm: report.crm });
});

router.get('/sales', async (req, res) => {
  const report = await buildUnifiedReport(req.workspaceId, req.query);
  return res.json({ success: true, currency: report.workspace.currency, window: report.window, sales: report.sales });
});

router.get('/voice', async (req, res) => {
  const report = await buildUnifiedReport(req.workspaceId, req.query);
  return res.json({ success: true, window: report.window, voice: report.voice });
});

// Structured reporting packet for Developer 1's Sanjaya Co-Founder integration
router.get('/sanjaya-context', async (req, res) => {
  const report = await buildUnifiedReport(req.workspaceId, req.query);
  return res.json({
    success: true,
    sanjayaMetrics: {
      currency: report.workspace.currency,
      invoicedRevenue: report.overview.actual.invoicedRevenue,
      closedWonDealValue: report.overview.actual.closedWonDealValue,
      expectedPipelineRevenueEstimate: report.overview.estimates.expectedPipelineRevenue,
      totalLeads: report.crm.totalLeads,
      qualifiedLeads: report.crm.qualifiedLeads,
      wonDeals: report.sales.wonDeals,
      winRatePercent: report.sales.winRate,
      adSpend: report.paidAds.spend,
      roas: report.paidAds.roas,
      organicReach: report.organic.reach,
      voiceCalls: report.voice.totalCalls,
      appointments: report.voice.totalAppointments,
    },
    definitions: METRIC_DEFINITIONS,
  });
});

export default router;
