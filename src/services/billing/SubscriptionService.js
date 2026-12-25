import crypto from 'crypto';
import mongoose from 'mongoose';
import { PricingPlan } from '../../models/PricingPlan.js';
import { Subscription } from '../../models/Subscription.js';
import { Workspace } from '../../models/Workspace.js';
import { PaymentOrder } from '../../models/PaymentOrder.js';
import { DiscountCoupon } from '../../models/DiscountCoupon.js';
import { CommissionRule } from '../../models/CommissionRule.js';
import { CommissionLedger } from '../../models/CommissionLedger.js';
import { PlatformConfig } from '../../models/PlatformConfig.js';
import { InvoiceService } from './InvoiceService.js';

export class SubscriptionService {
  /**
   * Resolves independent currency-specific pricing (NEVER multiplies by hardcoded FX!).
   */
  static getPlanPriceForCurrency(plan, currency = 'INR', billingCycle = 'MONTHLY') {
    const isINR = String(currency).toUpperCase() === 'INR';
    const isAnnual = String(billingCycle).toUpperCase() === 'ANNUAL';
    const bucket = isINR ? plan.priceINR : plan.priceUSD;
    const monthlyEquivalent = isAnnual ? Number(bucket?.annualMonthly ?? bucket?.monthly ?? 0) : Number(bucket?.monthly ?? 0);
    const subtotal = isAnnual ? Math.round(monthlyEquivalent * 12 * 100) / 100 : Math.round(monthlyEquivalent * 100) / 100;
    return {
      currency: isINR ? 'INR' : 'USD',
      billingCycle: isAnnual ? 'ANNUAL' : 'MONTHLY',
      monthlyEquivalent,
      subtotal,
    };
  }

  /**
   * Maps a PricingPlan.planId into Workspace.subscription.planTier enum safely.
   */
  static mapPlanCodeToWorkspaceTier(planCode) {
    const c = String(planCode || '').toUpperCase();
    if (c === 'TOOL_MODE' || c === 'STARTER') return 'TOOL_MODE';
    if (c === 'GROWTH' || c === 'AI_COMPANY_STARTER' || c === 'AI_COMPANY') return 'AI_COMPANY_STARTER';
    if (c === 'SCALE' || c === 'AI_COMPANY_SCALE' || c === 'ENTERPRISE') return 'AI_COMPANY_SCALE';
    if (c === 'CUSTOM_VIP') return 'CUSTOM_VIP';
    return 'CUSTOM';
  }

  /**
   * Validates coupon against plan, dates, redemption limits & calculates currency-specific discount.
   */
  static async evaluateCoupon({ code, planCode, currency, subtotal }) {
    if (!code || !String(code).trim()) {
      return { valid: false, discountCode: '', discountAmount: 0, coupon: null };
    }
    const cleanCode = String(code).trim().toUpperCase();
    const coupon = await DiscountCoupon.findOne({ code: cleanCode, isActive: true });
    if (!coupon) {
      throw new Error(`COUPON_INVALID: Discount code "${cleanCode}" was not found or is inactive.`);
    }
    const now = new Date();
    if (coupon.validFrom && coupon.validFrom > now) {
      throw new Error(`COUPON_NOT_STARTED: Discount code "${cleanCode}" is not active yet.`);
    }
    if (coupon.validUntil && coupon.validUntil < now) {
      throw new Error(`COUPON_EXPIRED: Discount code "${cleanCode}" has expired.`);
    }
    if (coupon.maxRedemptions > 0 && coupon.redemptionCount >= coupon.maxRedemptions) {
      throw new Error(`COUPON_EXHAUSTED: Discount code "${cleanCode}" has reached its redemption limit.`);
    }
    if (
      Array.isArray(coupon.applicablePlanCodes) &&
      coupon.applicablePlanCodes.length > 0 &&
      planCode &&
      !coupon.applicablePlanCodes.map((p) => p.toUpperCase()).includes(String(planCode).toUpperCase())
    ) {
      throw new Error(`COUPON_NOT_APPLICABLE: Code "${cleanCode}" does not apply to plan ${planCode}.`);
    }

    let discountAmount = 0;
    if (coupon.type === 'PERCENT') {
      discountAmount = Math.round(((subtotal * Number(coupon.percentOff || 0)) / 100) * 100) / 100;
    } else {
      const isINR = String(currency).toUpperCase() === 'INR';
      discountAmount = isINR ? Number(coupon.amountOffINR || 0) : Number(coupon.amountOffUSD || 0);
    }

    discountAmount = Math.min(Math.max(discountAmount, 0), subtotal);
    return {
      valid: true,
      discountCode: coupon.code,
      discountAmount: Math.round(discountAmount * 100) / 100,
      coupon,
    };
  }

  /**
   * Computes exact checkout breakdown using independent regional price book & live tax settings.
   */
  static async quotePlanPrice({ workspace, plan, billingCycle = 'MONTHLY', couponCode = '' }) {
    const currency = (workspace?.currency || (workspace?.billingCountry === 'IN' ? 'INR' : 'USD')).toUpperCase();
    const pricing = this.getPlanPriceForCurrency(plan, currency, billingCycle);
    const couponEval = await this.evaluateCoupon({
      code: couponCode,
      planCode: plan.planId,
      currency: pricing.currency,
      subtotal: pricing.subtotal,
    });

    const cfg = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).select('regionalPricing').lean();
    const regionKey = pricing.currency === 'INR' ? 'IN' : 'GLOBAL';
    const taxRatePercent = Number(
      regionKey === 'IN'
        ? (cfg?.regionalPricing?.IN?.gstRatePercent ?? 18)
        : (cfg?.regionalPricing?.GLOBAL?.taxRatePercent ?? 0)
    );
    const taxLabel = regionKey === 'IN' ? 'GST' : (cfg?.regionalPricing?.GLOBAL?.taxLabel || 'Tax');

    const taxableAmount = Math.max(0, Math.round((pricing.subtotal - couponEval.discountAmount) * 100) / 100);
    const taxAmount = Math.round(((taxableAmount * taxRatePercent) / 100) * 100) / 100;
    const totalAmount = Math.round((taxableAmount + taxAmount) * 100) / 100;

    return {
      currency: pricing.currency,
      paymentGateway: pricing.currency === 'INR' ? 'razorpay' : 'stripe',
      billingCycle: pricing.billingCycle,
      unitPrice: pricing.subtotal,
      monthlyEquivalent: pricing.monthlyEquivalent,
      discountCode: couponEval.discountCode,
      discountAmount: couponEval.discountAmount,
      taxLabel,
      taxRatePercent,
      taxAmount,
      totalAmount,
    };
  }

  /**
   * Starts a free trial once per workspace.
   */
  static async startTrial({ workspaceId, planCode, trialDays = 14 }) {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) throw new Error('Workspace not found.');

    const existingSub = await Subscription.findOne({ workspaceId });
    if (existingSub?.hasUsedTrial) {
      throw new Error('TRIAL_ALREADY_USED: This workspace has already used its free trial.');
    }

    const plan = await PricingPlan.findOne({ planId: String(planCode).toUpperCase(), isActive: true });
    if (!plan) throw new Error('PLAN_NOT_FOUND: Active pricing plan not found.');

    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);

    const sub = await Subscription.findOneAndUpdate(
      { workspaceId },
      {
        $set: {
          planId: plan._id,
          planCode: plan.planId,
          planName: plan.name,
          status: 'TRIALING',
          currency: workspace.currency || 'INR',
          paymentGateway: workspace.paymentGateway || (workspace.currency === 'INR' ? 'razorpay' : 'stripe'),
          trialStartedAt: now,
          trialEndsAt,
          hasUsedTrial: true,
          currentPeriodStart: now,
          currentPeriodEnd: trialEndsAt,
          cancelAtPeriodEnd: false,
          entitlements: {
            leadsPerMonth: plan.limits?.leadsPerMonth ?? 500,
            voiceMinutesPerMonth: plan.limits?.voiceMinutesPerMonth ?? 60,
            whatsappMessages: plan.limits?.whatsappMessages ?? 1000,
            features: plan.features || [],
            includedAgents: plan.includedAgents || [],
          },
        },
      },
      { upsert: true, new: true }
    );

    workspace.subscription = {
      ...(workspace.subscription || {}),
      planTier: this.mapPlanCodeToWorkspaceTier(plan.planId),
      status: 'TRIALING',
      nextBillingDate: trialEndsAt,
    };
    await workspace.save();

    return sub;
  }

  /**
   * Creates a currency-locked PaymentOrder for subscription purchase, upgrade, or renewal.
   */
  static async createSubscriptionOrder({
    workspaceId,
    userId,
    planCode,
    billingCycle = 'MONTHLY',
    couponCode = '',
    purpose = 'SUBSCRIPTION_PURCHASE',
  }) {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) throw new Error('Workspace not found.');

    const plan = await PricingPlan.findOne({ planId: String(planCode).toUpperCase(), isActive: true });
    if (!plan) throw new Error('PLAN_NOT_FOUND: Selected plan is unavailable.');

    const quote = await this.quotePlanPrice({ workspace, plan, billingCycle, couponCode });
    const provider = quote.currency === 'INR' ? 'RAZORPAY' : 'STRIPE';
    const orderId = `SUB_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // For INR orders, store exact INR total in amountLocal and keep amountUSD strictly positive from USD price book (no hardcoded FX!)
    const usdEquiv = quote.currency === 'USD'
      ? quote.totalAmount
      : Math.max(0.01, this.getPlanPriceForCurrency(plan, 'USD', billingCycle).subtotal);

    const order = await PaymentOrder.create({
      orderId,
      workspaceId,
      userId,
      provider,
      purpose,
      planTier: plan.planId,
      amountUSD: Math.max(0.01, usdEquiv),
      amountLocal: Math.max(0.01, quote.totalAmount),
      currency: quote.currency,
      status: 'CREATED',
      metadata: {
        isSubscription: true,
        planId: String(plan._id),
        planCode: plan.planId,
        planName: plan.name,
        billingCycle: quote.billingCycle,
        subtotal: quote.unitPrice,
        discountCode: quote.discountCode,
        discountAmount: quote.discountAmount,
        taxLabel: quote.taxLabel,
        taxRatePercent: quote.taxRatePercent,
        taxAmount: quote.taxAmount,
        totalAmount: quote.totalAmount,
      },
    });

    return { order, quote, plan };
  }

  /**
   * Atomically activates/renews a Subscription, generates an Invoice, increments coupon usage,
   * and writes idempotent CommissionLedger entries within an active MongoDB session.
   */
  static async activateOrRenewFromOrder({ order, paymentEventId = null, session = null }) {
    const meta = order.metadata || {};
    const planCode = meta.planCode || order.planTier;
    const plan = await PricingPlan.findOne({ planId: String(planCode).toUpperCase() }).session(session);
    const billingCycle = meta.billingCycle === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY';
    const periodMs = (billingCycle === 'ANNUAL' ? 365 : 30) * 24 * 60 * 60 * 1000;

    const existingSub = await Subscription.findOne({ workspaceId: order.workspaceId }).session(session);
    const now = new Date();
    const baseStart =
      order.purpose === 'SUBSCRIPTION_RENEWAL' && existingSub?.currentPeriodEnd && existingSub.currentPeriodEnd > now
        ? existingSub.currentPeriodEnd
        : now;
    const newPeriodEnd = new Date(baseStart.getTime() + periodMs);

    const sub = await Subscription.findOneAndUpdate(
      { workspaceId: order.workspaceId },
      {
        $set: {
          planId: plan?._id || null,
          planCode: plan?.planId || planCode,
          planName: plan?.name || meta.planName || planCode,
          status: 'ACTIVE',
          billingCycle,
          currency: order.currency,
          paymentGateway: order.provider === 'RAZORPAY' ? 'razorpay' : 'stripe',
          unitPrice: Number(meta.subtotal ?? order.amountLocal),
          discountCode: meta.discountCode || '',
          discountAmount: Number(meta.discountAmount || 0),
          taxRatePercent: Number(meta.taxRatePercent || 0),
          taxAmount: Number(meta.taxAmount || 0),
          totalPrice: Number(meta.totalAmount ?? order.amountLocal),
          currentPeriodStart: baseStart,
          currentPeriodEnd: newPeriodEnd,
          cancelAtPeriodEnd: false,
          cancelledAt: null,
          cancelReason: '',
          pendingDowngradePlanCode: null,
          lastPaymentOrderId: order.orderId,
          entitlements: {
            leadsPerMonth: plan?.limits?.leadsPerMonth ?? 500,
            voiceMinutesPerMonth: plan?.limits?.voiceMinutesPerMonth ?? 60,
            whatsappMessages: plan?.limits?.whatsappMessages ?? 1000,
            features: plan?.features || [],
            includedAgents: plan?.includedAgents || [],
          },
        },
        $setOnInsert: {
          hasUsedTrial: false,
        },
      },
      { upsert: true, new: true, session }
    );

    const invoice = await InvoiceService.createPaidInvoice({
      workspaceId: order.workspaceId,
      subscriptionId: sub._id,
      orderId: order.orderId,
      paymentEventId,
      currency: order.currency,
      subtotal: Number(meta.subtotal ?? order.amountLocal),
      discountCode: meta.discountCode || '',
      discountAmount: Number(meta.discountAmount || 0),
      taxLabel: meta.taxLabel || (order.currency === 'INR' ? 'GST' : 'Tax'),
      taxRatePercent: Number(meta.taxRatePercent || 0),
      taxAmount: Number(meta.taxAmount || 0),
      totalAmount: Number(meta.totalAmount ?? order.amountLocal),
      description: `${sub.planName} (${billingCycle})`,
      session,
    });

    sub.lastInvoiceId = invoice._id;
    await sub.save({ session });

    await Workspace.findByIdAndUpdate(
      order.workspaceId,
      {
        $set: {
          'subscription.planTier': this.mapPlanCodeToWorkspaceTier(sub.planCode),
          'subscription.baseMonthlyFee': sub.unitPrice,
          'subscription.totalMonthlyFee': sub.totalPrice,
          'subscription.status': 'ACTIVE',
          'subscription.billingCycle': billingCycle,
          'subscription.nextBillingDate': newPeriodEnd,
          'leadUsage.monthlyIncludedQuota': sub.entitlements.leadsPerMonth,
        },
      },
      { session }
    );

    // Increment discount coupon redemption atomically
    if (meta.discountCode) {
      await DiscountCoupon.updateOne(
        { code: String(meta.discountCode).toUpperCase() },
        { $inc: { redemptionCount: 1 } },
        { session }
      );
    }

    // Record idempotent CommissionLedger entries for matching active rules
    const rules = await CommissionRule.find({
      isActive: true,
      $or: [{ planCode: 'ALL' }, { planCode: sub.planCode }],
    }).session(session);

    const baseAmt = Math.max(0, Number(meta.subtotal ?? order.amountLocal) - Number(meta.discountAmount || 0));
    for (const rule of rules) {
      const flat = order.currency === 'INR' ? Number(rule.flatFeeINR || 0) : Number(rule.flatFeeUSD || 0);
      const commissionAmount = Math.round(((baseAmt * Number(rule.percentage || 0)) / 100 + flat) * 100) / 100;
      if (commissionAmount <= 0) continue;
      await CommissionLedger.updateOne(
        { orderId: order.orderId, ruleId: rule._id },
        {
          $setOnInsert: {
            ruleId: rule._id,
            ruleName: rule.name,
            partnerType: rule.partnerType,
            workspaceId: order.workspaceId,
            orderId: order.orderId,
            invoiceNumber: invoice.invoiceNumber,
            currency: order.currency,
            baseAmount: baseAmt,
            commissionAmount,
            status: 'PENDING',
          },
        },
        { upsert: true, session }
      );
    }

    return { subscription: sub, invoice };
  }

  /**
   * Cancels subscription immediately or at period end.
   */
  static async cancelSubscription({ workspaceId, immediate = false, reason = '' }) {
    const sub = await Subscription.findOne({ workspaceId });
    if (!sub) throw new Error('SUBSCRIPTION_NOT_FOUND: No active subscription found.');

    const now = new Date();
    if (immediate) {
      sub.status = 'CANCELLED';
      sub.cancelledAt = now;
      sub.cancelAtPeriodEnd = false;
      sub.cancelReason = String(reason || 'Cancelled immediately by client').slice(0, 300);
      sub.currentPeriodEnd = now;
    } else {
      sub.cancelAtPeriodEnd = true;
      sub.cancelledAt = now;
      sub.cancelReason = String(reason || 'Scheduled cancellation at period end').slice(0, 300);
    }
    await sub.save();

    await Workspace.findByIdAndUpdate(workspaceId, {
      $set: { 'subscription.status': immediate ? 'CANCELLED' : 'CANCEL_AT_PERIOD_END' },
    });

    return sub;
  }

  /**
   * Marks overdue ACTIVE/TRIALING subscriptions as EXPIRED (or applies pending downgrades).
   */
  static async expireDueSubscriptions() {
    const now = new Date();
    const due = await Subscription.find({
      status: { $in: ['TRIALING', 'ACTIVE'] },
      currentPeriodEnd: { $lt: now },
    });

    let expiredCount = 0;
    let cancelledCount = 0;
    for (const sub of due) {
      if (sub.cancelAtPeriodEnd) {
        sub.status = 'CANCELLED';
        cancelledCount++;
      } else {
        sub.status = 'EXPIRED';
        expiredCount++;
      }
      await sub.save();
      await Workspace.findByIdAndUpdate(sub.workspaceId, {
        $set: { 'subscription.status': sub.status },
      });
    }

    return { processed: due.length, expiredCount, cancelledCount };
  }
}

export default SubscriptionService;
