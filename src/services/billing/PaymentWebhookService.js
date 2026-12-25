import crypto from 'crypto';
import mongoose from 'mongoose';
import { PaymentEvent } from '../../models/PaymentEvent.js';
import { PaymentOrder } from '../../models/PaymentOrder.js';
import { Wallet } from '../../models/Wallet.js';
import { PlatformConfig } from '../../models/PlatformConfig.js';
import { WalletLedgerService } from './WalletLedgerService.js';
import { FlywheelEngine } from '../flywheel/FlywheelEngine.js';
import { CurrencyExchangeService } from './CurrencyExchangeService.js';
import { SubscriptionService } from './SubscriptionService.js';
import { Subscription } from '../../models/Subscription.js';
import { revealSecret } from '../../utils/secretVault.js';

export class PaymentWebhookService {
  /**
   * Cryptographically verifies Stripe HMAC-SHA256 webhook signatures
   */
  static verifyStripeSignature(rawBody, signatureHeader, secret, toleranceSeconds = 300) {
    if (!rawBody || !signatureHeader || !secret) {
      return { valid: false, error: 'Missing rawBody, signatureHeader, or secret.' };
    }

    const rawBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf-8');

    // Parse t=timestamp,v1=signature
    const parts = signatureHeader.split(',');
    let timestamp = null;
    const signatures = [];

    for (const part of parts) {
      const [key, value] = part.trim().split('=');
      if (key === 't') timestamp = value;
      if (key === 'v1') signatures.push(value);
    }

    if (!timestamp || signatures.length === 0) {
      return { valid: false, error: 'Malformed stripe-signature header.' };
    }

    // Tolerance check (anti-replay)
    const now = Math.floor(Date.now() / 1000);
    const parsedTs = parseInt(timestamp, 10);
    if (isNaN(parsedTs) || (toleranceSeconds > 0 && Math.abs(now - parsedTs) > toleranceSeconds)) {
      return { valid: false, error: 'Webhook timestamp outside tolerance window (replay attack protection).' };
    }

    const signedPayload = `${timestamp}.${rawBuffer.toString('utf-8')}`;
    const expectedSig = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');

    const expectedBuf = Buffer.from(expectedSig, 'hex');
    let matched = false;

    for (const sig of signatures) {
      const sigBuf = Buffer.from(sig, 'hex');
      if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        matched = true;
        break;
      }
    }

    if (!matched) {
      return { valid: false, error: 'Cryptographic signature mismatch.' };
    }

    return { valid: true, timestamp: parsedTs };
  }

  /**
   * Cryptographically verifies Razorpay HMAC-SHA256 webhook signatures
   */
  static verifyRazorpaySignature(rawBody, signatureHeader, secret) {
    if (!rawBody || !signatureHeader || !secret) {
      return { valid: false, error: 'Missing rawBody, signatureHeader, or secret.' };
    }

    const rawBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf-8');
    const expectedSig = crypto.createHmac('sha256', secret).update(rawBuffer).digest('hex');

    const expectedBuf = Buffer.from(expectedSig, 'utf-8');
    const receivedBuf = Buffer.from(signatureHeader.trim(), 'utf-8');

    if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
      return { valid: false, error: 'Razorpay signature mismatch.' };
    }

    return { valid: true };
  }

  /**
   * Resolves gateway secret from environment or PlatformConfig
   */
  static async resolveSecret(provider) {
    const isProd = process.env.NODE_ENV === 'production';
    const isTestEnv = process.env.NODE_ENV === 'test' && process.env.DISABLE_TEST_WEBHOOK_FALLBACK !== 'true';
    if (provider === 'STRIPE') {
      if (process.env.STRIPE_WEBHOOK_SECRET) return process.env.STRIPE_WEBHOOK_SECRET;
      const cfg = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
      const storedWebhookSecret = revealSecret(cfg?.integrations?.stripeGlobal?.webhookSecret);
      if (storedWebhookSecret) return storedWebhookSecret;
      if (!isProd && process.env.STRIPE_SECRET_KEY) return process.env.STRIPE_SECRET_KEY;
      return isTestEnv ? 'whsec_vyuhox_stripe_test_secret_32_chars_min' : null;
    }
    if (provider === 'RAZORPAY') {
      if (process.env.RAZORPAY_WEBHOOK_SECRET) return process.env.RAZORPAY_WEBHOOK_SECRET;
      const cfg = await PlatformConfig.findOne({ configKey: 'GLOBAL_CONFIG' }).lean();
      const storedWebhookSecret = revealSecret(cfg?.integrations?.razorpayIndia?.webhookSecret);
      if (storedWebhookSecret) return storedWebhookSecret;
      if (!isProd && process.env.RAZORPAY_KEY_SECRET) return process.env.RAZORPAY_KEY_SECRET;
      return isTestEnv ? 'rzp_sec_vyuhox_razorpay_test_secret_32_chars' : null;
    }
    return null;
  }

  /**
   * CA-01: Cross-field validates a recharge PaymentOrder against verified gateway payment details
   * Ensures:
   * - Order exists in the active session
   * - Order belongs to the workspace associated with the payment
   * - Expected amount matches actual gateway payment in correct minor units (cents / paise)
   * - Currency matches
   * - Gateway provider matches
   * - Order is in an eligible unpaid status (CREATED or PENDING) and has not expired
   * - Rejects mismatched, cancelled, expired, or invalid orders
   */
  static async validatePaymentOrder({
    orderId,
    workspaceId,
    provider,
    amountMinor,
    currency,
    session,
  }) {
    if (!orderId) {
      throw new Error('RECHARGE_ORDER_REQUIRED: Recharge settlements require a valid orderId in metadata.');
    }

    const order = await PaymentOrder.findOne({ orderId }).session(session);
    if (!order) {
      throw new Error(`ORDER_NOT_FOUND: PaymentOrder '${orderId}' does not exist.`);
    }

    // Verify workspace association
    if (!workspaceId || order.workspaceId.toString() !== workspaceId.toString()) {
      throw new Error(
        `ORDER_WORKSPACE_MISMATCH: Order ${orderId} belongs to workspace ${order.workspaceId}, not ${workspaceId}.`
      );
    }

    // Verify provider
    if (order.provider !== provider) {
      throw new Error(
        `ORDER_PROVIDER_MISMATCH: Order ${orderId} provider is ${order.provider}, but settlement received from ${provider}.`
      );
    }

    // Verify eligible unpaid state
    if (order.status !== 'CREATED' && order.status !== 'PENDING') {
      throw new Error(
        `ORDER_INVALID_STATE: Order ${orderId} cannot be settled from status '${order.status}'.`
      );
    }

    // Verify expiration
    if (order.expiresAt && new Date(order.expiresAt).getTime() < Date.now()) {
      throw new Error(`ORDER_EXPIRED: Order ${orderId} expired on ${order.expiresAt.toISOString()}.`);
    }

    // Verify currency match
    const normOrderCurrency = (order.currency || 'USD').toUpperCase();
    const normGatewayCurrency = (currency || 'USD').toUpperCase();
    if (normOrderCurrency !== normGatewayCurrency) {
      throw new Error(
        `ORDER_CURRENCY_MISMATCH: Order ${orderId} currency '${normOrderCurrency}' does not match gateway '${normGatewayCurrency}'.`
      );
    }

    // Verify amount based on provider minor units
    if (provider === 'STRIPE') {
      // Stripe minor unit: cents (100 cents = 1 USD)
      const expectedCents = Math.round(order.amountUSD * 100);
      if (Math.abs(expectedCents - amountMinor) > 1) {
        throw new Error(
          `ORDER_AMOUNT_MISMATCH: Stripe amount (${amountMinor} cents) does not match order amount (${expectedCents} cents / $${order.amountUSD}).`
        );
      }
    } else if (provider === 'RAZORPAY') {
      // Razorpay minor unit: paise (100 paise = 1 INR)
      if (normOrderCurrency === 'INR') {
        const expectedPaise = Math.round(order.amountLocal * 100);
        if (Math.abs(expectedPaise - amountMinor) > 1) {
          throw new Error(
            `ORDER_AMOUNT_MISMATCH: Razorpay amount (${amountMinor} paise) does not match order amount (${expectedPaise} paise / ₹${order.amountLocal}).`
          );
        }
      } else {
        const receivedINR = amountMinor / 100;
        const exchangeRate = order.metadata?.exchangeRate || (await CurrencyExchangeService.getUsdToInrRate());
        const receivedUSD = Math.round((receivedINR / exchangeRate) * 100) / 100;
        if (Math.abs(order.amountUSD - receivedUSD) > 0.05) {
          throw new Error(
            `ORDER_AMOUNT_MISMATCH: Razorpay amount (₹${receivedINR} / $${receivedUSD}) does not match order amount ($${order.amountUSD}).`
          );
        }
      }
    }

    return order;
  }

  /**
   * Helper to verify whether a MongoDB duplicate key error is strictly an idempotency conflict
   * on the PaymentEvent { provider, gatewayEventId } index AND that the original
   * event was actually successfully persisted with status: 'PROCESSED'.
   * 
   * Protects against falsely classifying unrelated duplicate keys (e.g. User email, Workspace slug)
   * or rolled-back/failed transactions as successful payments.
   */
  static async handleDuplicatePaymentError({ error, provider, gatewayEventId }) {
    if (!error || (error.code !== 11000 && !error.message?.includes('E11000'))) {
      return null;
    }

    // Verify error is specifically on paymentevents { provider, gatewayEventId } index
    const isPaymentEventDuplicate =
      (error.keyPattern && error.keyPattern.provider && error.keyPattern.gatewayEventId) ||
      error.message?.includes('provider_1_gatewayEventId_1') ||
      (error.message?.includes('paymentevents') && error.message?.includes('gatewayEventId'));

    if (!isPaymentEventDuplicate) {
      // Unrelated duplicate key error on another collection (e.g. users, workspaces)
      // Propagate error immediately!
      return null;
    }

    // Verify that the original payment event was actually persisted successfully with PROCESSED
    const originalEvent = await PaymentEvent.findOne({ provider, gatewayEventId });
    if (originalEvent && originalEvent.status === 'PROCESSED') {
      return {
        success: true,
        idempotent: true,
        provider,
        gatewayEventId,
        message: `Duplicate ${provider} event ${gatewayEventId} already recorded and deduplicated.`,
        eventId: originalEvent._id,
      };
    }

    // Original event failed, rolled back, or does not exist with PROCESSED: do NOT return false success
    return null;
  }

  /**
   * Core Stripe Webhook Processor (CA-01, CA-02, CA-03, C1)
   */
  static async processStripeWebhook({ rawBody, signature, io = null, bypassSignature = false }) {
    if (!bypassSignature) {
      const secret = await this.resolveSecret('STRIPE');
      const verifyRes = this.verifyStripeSignature(rawBody, signature, secret);
      if (!verifyRes.valid) {
        throw new Error(`Stripe Webhook Signature Verification Failed: ${verifyRes.error}`);
      }
    }

    const event = JSON.parse(rawBody.toString('utf-8'));
    const gatewayEventId = event.id;
    const eventType = event.type;

    if (!gatewayEventId) {
      throw new Error('Malformed Stripe event: missing event.id');
    }

    // 1. CA-03 Provider-Scoped Idempotency Check: Prevent duplicate credit if already processed
    const existing = await PaymentEvent.findOne({ provider: 'STRIPE', gatewayEventId });
    if (existing && existing.status === 'PROCESSED') {
      return {
        success: true,
        idempotent: true,
        provider: 'STRIPE',
        message: `Stripe event ${gatewayEventId} already processed. Skipping duplicate.`,
        eventId: existing._id,
      };
    }

    const rawEventHash = crypto.createHash('sha256').update(rawBody).digest('hex');

    // 2. Extract Event Data
    const dataObj = event.data?.object || {};
    const metadata = dataObj.metadata || {};
    const workspaceId = metadata.workspaceId || dataObj.client_reference_id;
    const orderId = metadata.orderId || null;
    const isSubscription = metadata.isSubscription === 'true' || eventType.startsWith('customer.subscription');
    const planTier = metadata.planTier || 'AI_COMPANY';

    // Amount handling: Stripe sends amount in cents
    const amountInCents = dataObj.amount_total || dataObj.amount || 0;
    const amountUSD = Math.round((amountInCents / 100) * 100) / 100;
    const currency = (dataObj.currency || 'usd').toUpperCase();

    // Only process successful settlement events
    const isFailed = eventType === 'payment_intent.payment_failed' ||
                     eventType === 'invoice.payment_failed';
    const isSettled = eventType === 'checkout.session.completed' ||
                      eventType === 'payment_intent.succeeded' ||
                      eventType === 'invoice.payment_succeeded';

    if (isFailed) {
      await PaymentEvent.findOneAndUpdate(
        { provider: 'STRIPE', gatewayEventId },
        {
          provider: 'STRIPE',
          eventType,
          workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
          orderId,
          amountUSD,
          amountLocal: amountUSD,
          currency,
          status: 'FAILED',
          errorMessage: dataObj.last_payment_error?.message || 'Stripe payment failed',
          rawEventHash,
          payload: { eventType, status: dataObj.status, failureCode: dataObj.last_payment_error?.code },
          reconciled: false,
        },
        { upsert: true, new: true }
      );
      if (orderId) {
        await PaymentOrder.updateOne(
          { orderId, status: { $in: ['CREATED', 'PENDING'] } },
          { $set: { status: 'FAILED' } }
        );
      }
      if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) && isSubscription) {
        await Subscription.updateOne(
          { workspaceId },
          { $set: { status: 'PAST_DUE' } }
        );
      }
      return { success: true, failed: true, provider: 'STRIPE', eventType, gatewayEventId };
    }

    if (!isSettled) {
      await PaymentEvent.findOneAndUpdate(
        { provider: 'STRIPE', gatewayEventId },
        {
          provider: 'STRIPE',
          eventType,
          workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
          status: 'IGNORED',
          rawEventHash,
          payload: { eventType, status: dataObj.status },
        },
        { upsert: true, new: true }
      );
      return { success: true, ignored: true, eventType };
    }

    // 3. Multi-Document Transactional Settlement
    const session = await mongoose.startSession();
    try {
      let settlementResult = null;
      try {
        await session.withTransaction(async () => {
          // A. Record PaymentEvent as PROCESSED
          await PaymentEvent.create(
            [
              {
                gatewayEventId,
                provider: 'STRIPE',
                eventType,
                workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
                orderId,
                amountUSD,
                amountLocal: amountUSD,
                currency,
                status: 'PROCESSED',
                processedAt: new Date(),
                rawEventHash,
                payload: {
                  sessionId: dataObj.id,
                  customer: dataObj.customer,
                  paymentStatus: dataObj.payment_status || dataObj.status,
                },
                reconciled: true,
              },
            ],
            { session }
          );

          // B. CA-01 & C1: Route to Order-Backed Subscription Settlement, Legacy Provisioning, OR Wallet Recharge
          if (orderId && isSubscription) {
            const validatedOrder = await this.validatePaymentOrder({
              orderId,
              workspaceId,
              provider: 'STRIPE',
              amountMinor: amountInCents,
              currency,
              session,
            });
            validatedOrder.status = 'PAID';
            validatedOrder.paidAt = new Date();
            validatedOrder.gatewayOrderId = dataObj.id;
            await validatedOrder.save({ session });

            settlementResult = await SubscriptionService.activateOrRenewFromOrder({
              order: validatedOrder,
              paymentEventId: gatewayEventId,
              session,
            });
          } else if (isSubscription || metadata.action === 'PROVISION_WORKSPACE') {
            settlementResult = await FlywheelEngine.handlePaymentSuccess({
              agencyName: metadata.companyName || metadata.agencyName,
              adminEmail: metadata.email || dataObj.customer_details?.email,
              planTier,
              stripeSessionId: dataObj.id,
              amountUSD,
              session,
            });
          } else {
            // CA-01: Recharge PaymentOrder cross-field validation
            const validatedOrder = await this.validatePaymentOrder({
              orderId,
              workspaceId,
              provider: 'STRIPE',
              amountMinor: amountInCents,
              currency,
              session,
            });

            // Mark PaymentOrder PAID
            validatedOrder.status = 'PAID';
            validatedOrder.paidAt = new Date();
            validatedOrder.gatewayOrderId = dataObj.id;
            await validatedOrder.save({ session });

            // Atomically credit wallet via WalletLedgerService
            settlementResult = await WalletLedgerService.recordCredit({
              workspaceId,
              amountUSD,
              description: `Stripe Wallet Recharge (${currency} ${amountUSD.toFixed(2)})`,
              referenceId: `stripe_${gatewayEventId}`,
              gateway: 'STRIPE',
              gatewayEventId,
              orderId: validatedOrder.orderId,
              actorType: 'PAYMENT_GATEWAY',
              metadata: { stripeSessionId: dataObj.id, currency },
              session,
            });
          }
        });
      } catch (txnError) {
        const idempotentRes = await this.handleDuplicatePaymentError({
          error: txnError,
          provider: 'STRIPE',
          gatewayEventId,
        });
        if (idempotentRes) {
          return idempotentRes;
        }
        throw txnError;
      }

      // Broadcast real-time balance update
      if (io && workspaceId) {
        io.to(workspaceId.toString()).emit('walletUpdated', {
          balanceUSD: settlementResult?.wallet?.balanceUSD,
          provider: 'STRIPE',
          amountUSD,
        });
      }

      // CA-02: Zero credential leakage in webhook response
      return {
        success: true,
        settled: true,
        gatewayEventId,
        provider: 'STRIPE',
        amountUSD,
        ...(settlementResult?.invoice ? { invoiceNumber: settlementResult.invoice.invoiceNumber, subscriptionStatus: settlementResult.subscription?.status } : {}),
        ...(isSubscription ? { action: orderId ? 'SUBSCRIPTION_SETTLED' : 'PROVISION_WORKSPACE', workspaceId: settlementResult?.workspace?._id || settlementResult?.subscription?.workspaceId } : {}),
      };
    } finally {
      await session.endSession();
    }
  }

  /**
   * Core Razorpay Webhook Processor (CA-01, CA-02, CA-03, C1)
   */
  static async processRazorpayWebhook({ rawBody, signature, io = null, bypassSignature = false }) {
    if (!bypassSignature) {
      const secret = await this.resolveSecret('RAZORPAY');
      const verifyRes = this.verifyRazorpaySignature(rawBody, signature, secret);
      if (!verifyRes.valid) {
        throw new Error(`Razorpay Webhook Signature Verification Failed: ${verifyRes.error}`);
      }
    }

    const event = JSON.parse(rawBody.toString('utf-8'));
    const gatewayEventId = event.event_id || event.payload?.payment?.entity?.id || `rzp_evt_${Date.now()}`;
    const eventType = event.event;

    // 1. CA-03 Provider-Scoped Idempotency check
    const existing = await PaymentEvent.findOne({ provider: 'RAZORPAY', gatewayEventId });
    if (existing && existing.status === 'PROCESSED') {
      return {
        success: true,
        idempotent: true,
        provider: 'RAZORPAY',
        message: `Razorpay event ${gatewayEventId} already processed. Skipping duplicate.`,
        eventId: existing._id,
      };
    }

    const rawEventHash = crypto.createHash('sha256').update(rawBody).digest('hex');

    const paymentEntity = event.payload?.payment?.entity || {};
    const notes = paymentEntity.notes || {};
    const workspaceId = notes.workspaceId || notes.client_reference_id;
    const orderId = notes.orderId || paymentEntity.order_id || null;
    const isSubscription = notes.isSubscription === 'true' || eventType.includes('subscription');
    const planTier = notes.planTier || 'AI_COMPANY';

    // Amount in paise (1 INR = 100 paise)
    const amountInPaise = paymentEntity.amount || 0;
    const amountINR = Math.round((amountInPaise / 100) * 100) / 100;
    const exchangeRate = await CurrencyExchangeService.getUsdToInrRate();
    const amountUSD = Math.round((amountINR / exchangeRate) * 100) / 100;

    const isFailed = eventType === 'payment.failed';
    const isSettled = eventType === 'payment.captured' || eventType === 'order.paid';

    if (isFailed) {
      await PaymentEvent.findOneAndUpdate(
        { provider: 'RAZORPAY', gatewayEventId },
        {
          provider: 'RAZORPAY',
          eventType,
          workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
          orderId,
          amountUSD,
          amountLocal: amountINR,
          currency: 'INR',
          status: 'FAILED',
          errorMessage: paymentEntity.error_description || 'Razorpay payment failed',
          rawEventHash,
          payload: { eventType, status: paymentEntity.status, errorCode: paymentEntity.error_code },
          reconciled: false,
        },
        { upsert: true, new: true }
      );
      if (orderId) {
        await PaymentOrder.updateOne(
          { orderId, status: { $in: ['CREATED', 'PENDING'] } },
          { $set: { status: 'FAILED' } }
        );
      }
      if (workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) && isSubscription) {
        await Subscription.updateOne(
          { workspaceId },
          { $set: { status: 'PAST_DUE' } }
        );
      }
      return { success: true, failed: true, provider: 'RAZORPAY', eventType, gatewayEventId };
    }

    if (!isSettled) {
      await PaymentEvent.findOneAndUpdate(
        { provider: 'RAZORPAY', gatewayEventId },
        {
          provider: 'RAZORPAY',
          eventType,
          workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
          status: 'IGNORED',
          rawEventHash,
          payload: { eventType, status: paymentEntity.status },
        },
        { upsert: true, new: true }
      );
      return { success: true, ignored: true, eventType };
    }

    const session = await mongoose.startSession();
    try {
      let settlementResult = null;
      try {
        await session.withTransaction(async () => {
          await PaymentEvent.create(
            [
              {
                gatewayEventId,
                provider: 'RAZORPAY',
                eventType,
                workspaceId: workspaceId && mongoose.Types.ObjectId.isValid(workspaceId) ? workspaceId : null,
                orderId,
                amountUSD,
                amountLocal: amountINR,
                currency: 'INR',
                status: 'PROCESSED',
                processedAt: new Date(),
                rawEventHash,
                payload: {
                  paymentId: paymentEntity.id,
                  orderId: paymentEntity.order_id,
                  method: paymentEntity.method,
                },
                reconciled: true,
              },
            ],
            { session }
          );

          if (orderId && isSubscription) {
            const validatedOrder = await this.validatePaymentOrder({
              orderId,
              workspaceId,
              provider: 'RAZORPAY',
              amountMinor: amountInPaise,
              currency: paymentEntity.currency || 'INR',
              session,
            });
            validatedOrder.status = 'PAID';
            validatedOrder.paidAt = new Date();
            validatedOrder.gatewayOrderId = paymentEntity.id;
            await validatedOrder.save({ session });

            settlementResult = await SubscriptionService.activateOrRenewFromOrder({
              order: validatedOrder,
              paymentEventId: gatewayEventId,
              session,
            });
          } else if (isSubscription || notes.action === 'PROVISION_WORKSPACE') {
            settlementResult = await FlywheelEngine.handlePaymentSuccess({
              agencyName: notes.companyName || notes.agencyName,
              adminEmail: notes.email || paymentEntity.email,
              planTier,
              stripeSessionId: paymentEntity.id,
              amountUSD,
              session,
            });
          } else {
            // CA-01: Razorpay PaymentOrder cross-field validation
            const validatedOrder = await this.validatePaymentOrder({
              orderId,
              workspaceId,
              provider: 'RAZORPAY',
              amountMinor: amountInPaise,
              currency: paymentEntity.currency || 'INR',
              session,
            });

            // Mark PaymentOrder PAID
            validatedOrder.status = 'PAID';
            validatedOrder.paidAt = new Date();
            validatedOrder.gatewayOrderId = paymentEntity.id;
            await validatedOrder.save({ session });

            // Atomically credit wallet via WalletLedgerService
            settlementResult = await WalletLedgerService.recordCredit({
              workspaceId,
              amountUSD,
              description: `Razorpay UPI/Netbanking Recharge (₹${amountINR.toLocaleString('en-IN')})`,
              referenceId: `razorpay_${gatewayEventId}`,
              gateway: 'RAZORPAY',
              gatewayEventId,
              orderId: validatedOrder.orderId,
              actorType: 'PAYMENT_GATEWAY',
              metadata: { razorpayPaymentId: paymentEntity.id, method: paymentEntity.method, amountINR },
              session,
            });
          }
        });
      } catch (txnError) {
        const idempotentRes = await this.handleDuplicatePaymentError({
          error: txnError,
          provider: 'RAZORPAY',
          gatewayEventId,
        });
        if (idempotentRes) {
          return idempotentRes;
        }
        throw txnError;
      }

      if (io && workspaceId) {
        io.to(workspaceId.toString()).emit('walletUpdated', {
          balanceUSD: settlementResult?.wallet?.balanceUSD,
          provider: 'RAZORPAY',
          amountUSD,
          amountINR,
        });
      }

      // CA-02: Zero credential leakage in webhook response
      return {
        success: true,
        settled: true,
        gatewayEventId,
        provider: 'RAZORPAY',
        amountUSD,
        amountINR,
        ...(settlementResult?.invoice ? { invoiceNumber: settlementResult.invoice.invoiceNumber, subscriptionStatus: settlementResult.subscription?.status } : {}),
        ...(isSubscription ? { action: orderId ? 'SUBSCRIPTION_SETTLED' : 'PROVISION_WORKSPACE', workspaceId: settlementResult?.workspace?._id || settlementResult?.subscription?.workspaceId } : {}),
      };
    } finally {
      await session.endSession();
    }
  }
}

export default PaymentWebhookService;
