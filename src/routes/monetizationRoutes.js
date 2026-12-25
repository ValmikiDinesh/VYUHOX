import express from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { PricingPlan } from '../models/PricingPlan.js';
import { Subscription } from '../models/Subscription.js';
import { Invoice } from '../models/Invoice.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { PaymentEvent } from '../models/PaymentEvent.js';
import { WalletLedger } from '../models/WalletLedger.js';
import { Workspace } from '../models/Workspace.js';
import { DiscountCoupon } from '../models/DiscountCoupon.js';
import { CommissionRule } from '../models/CommissionRule.js';
import { CommissionLedger } from '../models/CommissionLedger.js';
import { RefundRecord } from '../models/RefundRecord.js';
import { AuditLog } from '../models/AuditLog.js';
import { authMiddleware, verifyWorkspaceAccess, requireSuperAdmin } from '../middleware/auth.js';
import { SubscriptionService } from '../services/billing/SubscriptionService.js';
import { PaymentWebhookService } from '../services/billing/PaymentWebhookService.js';
import { WalletLedgerService } from '../services/billing/WalletLedgerService.js';

const router = express.Router();

async function audit(req, { actionType, targetWorkspaceId = null, targetWorkspaceName = '', details = '', metadata = {} }) {
  try {
    await AuditLog.create({
      adminId: req.user?._id || null,
      adminEmail: req.user?.email || 'system',
      adminName: req.user?.name || 'Super Admin',
      actionType,
      targetWorkspaceId,
      targetWorkspaceName,
      details,
      metadata,
      ipAddress: req.ip || '127.0.0.1',
    });
  } catch (err) {
    console.warn('[MonetizationRoutes] Audit warning:', err.message);
  }
}

// ============================================================================
// PUBLIC / CATALOG ENDPOINTS (Country-based Independent INR/USD Pricing)
// ============================================================================

// GET /api/monetization/plans?country=IN|US
router.get('/plans', async (req, res) => {
  try {
    const rawCountry = String(req.query?.country || 'IN').toUpperCase();
    const currency = rawCountry === 'IN' ? 'INR' : 'USD';
    const plans = await PricingPlan.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean();

    const formatted = plans.map((p) => {
      const monthly = SubscriptionService.getPlanPriceForCurrency(p, currency, 'MONTHLY');
      const annual = SubscriptionService.getPlanPriceForCurrency(p, currency, 'ANNUAL');
      return {
        ...p,
        displayCurrency: currency,
        displayMonthlyPrice: monthly.monthlyEquivalent,
        displayAnnualMonthlyPrice: annual.monthlyEquivalent,
        displayAnnualTotal: annual.subtotal,
        paymentGateway: currency === 'INR' ? 'razorpay' : 'stripe',
      };
    });

    return res.json({ success: true, currency, plans: formatted });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load plans.' });
  }
});

// GET /api/monetization/coupons/validate
router.get('/coupons/validate', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { code, planCode, billingCycle = 'MONTHLY' } = req.query || {};
    const ws = await Workspace.findById(req.workspaceId).lean();
    const plan = await PricingPlan.findOne({ planId: String(planCode || '').toUpperCase(), isActive: true }).lean();
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    const quote = await SubscriptionService.quotePlanPrice({
      workspace: ws,
      plan,
      billingCycle,
      couponCode: String(code || ''),
    });
    return res.json({ success: true, quote });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// ============================================================================
// CLIENT SUBSCRIPTION, INVOICES & TRANSACTIONS (Strictly Tenant-Isolated)
// ============================================================================

// GET /api/monetization/subscription
router.get('/subscription', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const [workspace, subscription, plans] = await Promise.all([
      Workspace.findById(workspaceId).lean(),
      Subscription.findOne({ workspaceId }).lean(),
      PricingPlan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
    ]);

    return res.json({
      success: true,
      currency: workspace?.currency || 'INR',
      paymentGateway: workspace?.paymentGateway || 'razorpay',
      subscription,
      plans,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load subscription.' });
  }
});

// POST /api/monetization/subscription/trial
router.post('/subscription/trial', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { planCode, trialDays = 14 } = req.body || {};
    if (!planCode) return res.status(400).json({ success: false, message: 'planCode is required.' });
    const sub = await SubscriptionService.startTrial({
      workspaceId: req.workspaceId,
      planCode,
      trialDays: Math.min(Math.max(Number(trialDays) || 14, 1), 30),
    });
    return res.status(201).json({ success: true, subscription: sub });
  } catch (err) {
    const status = err.message.startsWith('TRIAL_ALREADY_USED') ? 409 : 400;
    return res.status(status).json({ success: false, message: err.message });
  }
});

// POST /api/monetization/subscription/checkout
router.post('/subscription/checkout', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { planCode, billingCycle = 'MONTHLY', couponCode = '' } = req.body || {};
    if (!planCode) return res.status(400).json({ success: false, message: 'planCode is required.' });

    const { order, quote, plan } = await SubscriptionService.createSubscriptionOrder({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      planCode,
      billingCycle,
      couponCode,
      purpose: 'SUBSCRIPTION_PURCHASE',
    });

    return res.status(201).json({
      success: true,
      sandboxMode: process.env.NODE_ENV !== 'production',
      order,
      quote,
      plan: { planId: plan.planId, name: plan.name },
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/monetization/subscription/change-plan (Upgrade creates order; downgrade scheduled)
router.post('/subscription/change-plan', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { planCode, billingCycle = 'MONTHLY', couponCode = '' } = req.body || {};
    if (!planCode) return res.status(400).json({ success: false, message: 'planCode is required.' });

    const [ws, currentSub, targetPlan] = await Promise.all([
      Workspace.findById(req.workspaceId).lean(),
      Subscription.findOne({ workspaceId: req.workspaceId }),
      PricingPlan.findOne({ planId: String(planCode).toUpperCase(), isActive: true }),
    ]);

    if (!targetPlan) return res.status(404).json({ success: false, message: 'Target plan not found.' });

    const currency = ws?.currency || 'INR';
    const targetPrice = SubscriptionService.getPlanPriceForCurrency(targetPlan, currency, billingCycle);
    const currentPrice = currentSub ? Number(currentSub.unitPrice || 0) : 0;

    if (currentSub && currentSub.status === 'ACTIVE' && targetPrice.subtotal < currentPrice) {
      currentSub.pendingDowngradePlanCode = targetPlan.planId;
      await currentSub.save();
      return res.json({
        success: true,
        action: 'DOWNGRADE_SCHEDULED',
        message: `Downgrade to ${targetPlan.name} scheduled at period end.`,
        subscription: currentSub,
      });
    }

    const { order, quote } = await SubscriptionService.createSubscriptionOrder({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      planCode: targetPlan.planId,
      billingCycle,
      couponCode,
      purpose: 'PLAN_UPGRADE',
    });

    return res.status(201).json({
      success: true,
      action: 'UPGRADE_ORDER_CREATED',
      order,
      quote,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/monetization/subscription/renew
router.post('/subscription/renew', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const sub = await Subscription.findOne({ workspaceId: req.workspaceId }).lean();
    if (!sub) return res.status(404).json({ success: false, message: 'No subscription found to renew.' });

    const { order, quote } = await SubscriptionService.createSubscriptionOrder({
      workspaceId: req.workspaceId,
      userId: req.user._id,
      planCode: sub.pendingDowngradePlanCode || sub.planCode,
      billingCycle: sub.billingCycle,
      purpose: 'SUBSCRIPTION_RENEWAL',
    });

    return res.status(201).json({ success: true, order, quote });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// POST /api/monetization/subscription/cancel
router.post('/subscription/cancel', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const { immediate = false, reason = '' } = req.body || {};
    const sub = await SubscriptionService.cancelSubscription({
      workspaceId: req.workspaceId,
      immediate: Boolean(immediate),
      reason,
    });
    return res.json({ success: true, subscription: sub });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// GET /api/monetization/invoices (strictly own workspace)
router.get('/invoices', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const invoices = await Invoice.find({ workspaceId: req.workspaceId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ success: true, invoices });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load invoices.' });
  }
});

// GET /api/monetization/invoices/:invoiceId (strictly own workspace)
router.get('/invoices/:invoiceId', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.invoiceId)) {
      return res.status(400).json({ success: false, message: 'Invalid invoice ID.' });
    }
    const invoice = await Invoice.findOne({ _id: req.params.invoiceId, workspaceId: req.workspaceId }).lean();
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found.' });
    return res.json({ success: true, invoice });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load invoice.' });
  }
});

// GET /api/monetization/transactions
router.get('/transactions', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  try {
    const [orders, ledger] = await Promise.all([
      PaymentOrder.find({ workspaceId: req.workspaceId }).sort({ createdAt: -1 }).limit(100).lean(),
      WalletLedger.find({ workspaceId: req.workspaceId }).sort({ timestamp: -1 }).limit(100).lean(),
    ]);
    return res.json({ success: true, orders, ledger });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Failed to load transactions.' });
  }
});

// POST /api/monetization/sandbox/simulate-webhook (STRICTLY DISABLED IN PRODUCTION!)
router.post('/sandbox/simulate-webhook', authMiddleware, verifyWorkspaceAccess('workspaceId'), async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      code: 'SANDBOX_DISABLED_IN_PRODUCTION',
      message: 'Sandbox payment simulation is strictly forbidden in production.',
    });
  }

  try {
    const { orderId, outcome = 'SUCCESS', eventId = null } = req.body || {};
    const order = await PaymentOrder.findOne({ orderId, workspaceId: req.workspaceId }).lean();
    if (!order) return res.status(404).json({ success: false, message: 'Order not found in this workspace.' });

    const evtId = eventId || `sbx_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const isSuccess = outcome !== 'FAILED';

    if (order.provider === 'RAZORPAY') {
      const secret = await PaymentWebhookService.resolveSecret('RAZORPAY');
      const payloadObj = {
        event_id: evtId,
        event: isSuccess ? 'payment.captured' : 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: `pay_${evtId}`,
              order_id: order.orderId,
              amount: Math.round(order.amountLocal * 100),
              currency: 'INR',
              status: isSuccess ? 'captured' : 'failed',
              error_description: isSuccess ? undefined : 'Sandbox simulated card decline',
              notes: {
                workspaceId: String(order.workspaceId),
                orderId: order.orderId,
                isSubscription: order.metadata?.isSubscription ? 'true' : 'false',
                planTier: order.planTier || 'STARTER',
              },
            },
          },
        },
      };
      const rawBody = Buffer.from(JSON.stringify(payloadObj));
      const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
      const result = await PaymentWebhookService.processRazorpayWebhook({ rawBody, signature: sig, io: req.app?.get?.('io') });
      return res.json({ success: true, sandbox: true, result });
    } else {
      const secret = await PaymentWebhookService.resolveSecret('STRIPE');
      const ts = Math.floor(Date.now() / 1000);
      const payloadObj = {
        id: evtId,
        type: isSuccess ? 'checkout.session.completed' : 'payment_intent.payment_failed',
        data: {
          object: {
            id: `cs_${evtId}`,
            amount_total: Math.round(order.amountUSD * 100),
            amount: Math.round(order.amountUSD * 100),
            currency: 'usd',
            payment_status: isSuccess ? 'paid' : 'unpaid',
            last_payment_error: isSuccess ? undefined : { message: 'Sandbox simulated decline', code: 'card_declined' },
            metadata: {
              workspaceId: String(order.workspaceId),
              orderId: order.orderId,
              isSubscription: order.metadata?.isSubscription ? 'true' : 'false',
              planTier: order.planTier || 'STARTER',
            },
          },
        },
      };
      const rawBody = Buffer.from(JSON.stringify(payloadObj));
      const signed = `${ts}.${rawBody.toString('utf-8')}`;
      const v1 = crypto.createHmac('sha256', secret).update(signed).digest('hex');
      const result = await PaymentWebhookService.processStripeWebhook({
        rawBody,
        signature: `t=${ts},v1=${v1}`,
        io: req.app?.get?.('io'),
      });
      return res.json({ success: true, sandbox: true, result });
    }
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// ============================================================================
// SUPER ADMIN MONETIZATION MANAGEMENT (Strictly requireSuperAdmin + Audited)
// ============================================================================

router.use('/admin', authMiddleware, requireSuperAdmin);

// POST /api/monetization/admin/plans
router.post('/admin/plans', async (req, res) => {
  try {
    const { planId, name, tagline, category, priceINR, priceUSD, features, limits, includedAgents, isActive = true } = req.body || {};
    if (!planId || !name || !priceINR?.monthly || !priceUSD?.monthly) {
      return res.status(400).json({ success: false, message: 'planId, name, independent priceINR.monthly, and priceUSD.monthly are required.' });
    }
    const created = await PricingPlan.create({
      planId: String(planId).toUpperCase().trim(),
      name: String(name).trim(),
      tagline: tagline || '',
      category: category || 'CLIENT_AI',
      priceINR: {
        monthly: Number(priceINR.monthly),
        annualMonthly: Number(priceINR.annualMonthly ?? priceINR.monthly),
      },
      priceUSD: {
        monthly: Number(priceUSD.monthly),
        annualMonthly: Number(priceUSD.annualMonthly ?? priceUSD.monthly),
      },
      features: Array.isArray(features) ? features : [],
      includedAgents: Array.isArray(includedAgents) ? includedAgents : [],
      limits: limits || {},
      isActive: Boolean(isActive),
    });

    await audit(req, {
      actionType: 'PLAN_MODIFIED',
      details: `Created plan ${created.planId} (INR ₹${created.priceINR.monthly}/mo, USD $${created.priceUSD.monthly}/mo)`,
      metadata: { planId: created.planId, priceINR: created.priceINR, priceUSD: created.priceUSD },
    });

    return res.status(201).json({ success: true, plan: created });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// PUT /api/monetization/admin/plans/:id
router.put('/admin/plans/:id', async (req, res) => {
  try {
    const updated = await PricingPlan.findByIdAndUpdate(req.params.id, req.body || {}, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Plan not found.' });
    await audit(req, {
      actionType: 'PLAN_MODIFIED',
      details: `Updated plan ${updated.planId} (isActive=${updated.isActive})`,
      metadata: { planId: updated.planId },
    });
    return res.json({ success: true, plan: updated });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// PATCH /api/monetization/admin/plans/:id/toggle
router.patch('/admin/plans/:id/toggle', async (req, res) => {
  try {
    const plan = await PricingPlan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
    plan.isActive = !plan.isActive;
    await plan.save();
    await audit(req, {
      actionType: 'PLAN_MODIFIED',
      details: `Plan ${plan.planId} ${plan.isActive ? 'activated' : 'deactivated'}`,
      metadata: { planId: plan.planId, isActive: plan.isActive },
    });
    return res.json({ success: true, plan });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Discounts CRUD
router.get('/admin/discounts', async (req, res) => {
  const discounts = await DiscountCoupon.find({}).sort({ createdAt: -1 }).lean();
  return res.json({ success: true, discounts });
});

router.post('/admin/discounts', async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.code || !body.type) {
      return res.status(400).json({ success: false, message: 'code and type are required.' });
    }
    const created = await DiscountCoupon.create({
      code: String(body.code).toUpperCase().trim(),
      description: body.description || '',
      type: body.type,
      percentOff: Number(body.percentOff || 0),
      amountOffINR: Number(body.amountOffINR || 0),
      amountOffUSD: Number(body.amountOffUSD || 0),
      applicablePlanCodes: Array.isArray(body.applicablePlanCodes) ? body.applicablePlanCodes : [],
      maxRedemptions: Number(body.maxRedemptions || 0),
      validUntil: body.validUntil || null,
      isActive: body.isActive !== false,
      createdBy: req.user.email,
    });
    await audit(req, {
      actionType: 'DISCOUNT_UPDATED',
      details: `Created discount coupon ${created.code}`,
      metadata: { couponId: created._id, code: created.code },
    });
    return res.status(201).json({ success: true, discount: created });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Commissions CRUD & Ledger
router.get('/admin/commissions', async (req, res) => {
  const [rules, ledger] = await Promise.all([
    CommissionRule.find({}).sort({ createdAt: -1 }).lean(),
    CommissionLedger.find({}).sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  return res.json({ success: true, rules, ledger });
});

router.post('/admin/commissions', async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.name) return res.status(400).json({ success: false, message: 'Rule name is required.' });
    const rule = await CommissionRule.create({
      name: String(body.name).trim(),
      partnerType: body.partnerType || 'AFFILIATE',
      planCode: String(body.planCode || 'ALL').toUpperCase(),
      percentage: Number(body.percentage || 0),
      flatFeeINR: Number(body.flatFeeINR || 0),
      flatFeeUSD: Number(body.flatFeeUSD || 0),
      isActive: body.isActive !== false,
      notes: body.notes || '',
      updatedBy: req.user.email,
    });
    await audit(req, {
      actionType: 'COMMISSION_UPDATED',
      details: `Created commission rule "${rule.name}" (${rule.percentage}%)`,
      metadata: { ruleId: rule._id, planCode: rule.planCode },
    });
    return res.status(201).json({ success: true, rule });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Admin Subscriptions & Expiry Sweep
router.get('/admin/subscriptions', async (req, res) => {
  const subscriptions = await Subscription.find({}).sort({ updatedAt: -1 }).limit(200).lean();
  return res.json({ success: true, subscriptions });
});

router.post('/admin/subscriptions/expire-due', async (req, res) => {
  const summary = await SubscriptionService.expireDueSubscriptions();
  await audit(req, {
    actionType: 'SUBSCRIPTION_MODIFIED',
    details: `Executed subscription expiry sweep (expired=${summary.expiredCount}, cancelled=${summary.cancelledCount})`,
    metadata: summary,
  });
  return res.json({ success: true, ...summary });
});

// Admin Transactions, Invoices & Failed Payments
router.get('/admin/transactions', async (req, res) => {
  const [orders, invoices, refunds] = await Promise.all([
    PaymentOrder.find({}).sort({ createdAt: -1 }).limit(150).lean(),
    Invoice.find({}).sort({ createdAt: -1 }).limit(150).lean(),
    RefundRecord.find({}).sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  return res.json({ success: true, orders, invoices, refunds });
});

router.get('/admin/failed-payments', async (req, res) => {
  const [failedOrders, failedEvents] = await Promise.all([
    PaymentOrder.find({ status: 'FAILED' }).sort({ updatedAt: -1 }).limit(100).lean(),
    PaymentEvent.find({ status: 'FAILED' }).select('-payload').sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  return res.json({ success: true, failedOrders, failedEvents });
});

// POST /api/monetization/admin/orders/:orderId/refund — Idempotent refund + invoice update + optional wallet credit
router.post('/admin/orders/:orderId/refund', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { amount, reason = 'Admin refund', creditToWallet = false, refundId = null } = req.body || {};

    const order = await PaymentOrder.findOne({ orderId });
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (order.status !== 'PAID') {
      return res.status(400).json({ success: false, message: 'Only PAID orders can be refunded.' });
    }

    const rId = refundId || `REF_${orderId}_${crypto.createHash('sha256').update(`${orderId}:${amount || order.amountLocal}:${reason}`).digest('hex').slice(0, 8)}`;
    const existingRefund = await RefundRecord.findOne({ refundId: rId });
    if (existingRefund) {
      return res.json({ success: true, duplicate: true, refund: existingRefund });
    }

    const refundAmount = amount ? Math.min(Number(amount), Number(order.amountLocal)) : Number(order.amountLocal);
    if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive refund amount required.' });
    }

    const invoice = await Invoice.findOne({ orderId });
    let walletLedgerRef = null;
    const amountUSD = order.currency === 'USD'
      ? refundAmount
      : Math.round(((refundAmount / order.amountLocal) * order.amountUSD) * 100) / 100;

    if (creditToWallet && amountUSD > 0) {
      walletLedgerRef = `refund_ledger_${rId}`;
      await WalletLedgerService.recordRefund({
        workspaceId: order.workspaceId,
        amountUSD,
        description: `Refund for order ${orderId}: ${reason}`,
        referenceId: walletLedgerRef,
        orderId,
        actorType: 'SUPERADMIN',
        actorId: req.user._id,
      });
    }

    const refund = await RefundRecord.create({
      refundId: rId,
      orderId,
      invoiceId: invoice?._id || null,
      workspaceId: order.workspaceId,
      currency: order.currency,
      amount: refundAmount,
      amountUSD,
      reason,
      creditToWallet: Boolean(creditToWallet),
      walletLedgerRef,
      status: 'PROCESSED',
      processedBy: req.user.email,
    });

    if (invoice) {
      const totalRefunded = Math.round(((invoice.refundAmount || 0) + refundAmount) * 100) / 100;
      invoice.refundAmount = totalRefunded;
      invoice.refundedAt = new Date();
      invoice.refundReason = reason;
      invoice.status = totalRefunded >= invoice.totalAmount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
      await invoice.save();
    }

    await CommissionLedger.updateMany({ orderId }, { $set: { status: 'REVERSED' } });

    await audit(req, {
      actionType: 'REFUND_PROCESSED',
      targetWorkspaceId: order.workspaceId,
      details: `Refunded ${order.currency} ${refundAmount} for order ${orderId} (${reason})`,
      metadata: { orderId, refundId: rId, refundAmount, creditToWallet },
    });

    return res.status(201).json({ success: true, refund, invoice });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

export default router;
