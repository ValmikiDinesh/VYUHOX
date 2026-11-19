import express from 'express';
import crypto from 'crypto';
import { Wallet } from '../models/Wallet.js';
import { WalletLedger } from '../models/WalletLedger.js';
import { PaymentOrder } from '../models/PaymentOrder.js';
import { AuditLog } from '../models/AuditLog.js';
import { authMiddleware } from '../middleware/auth.js';
import { WalletLedgerService } from '../services/billing/WalletLedgerService.js';
import { CurrencyExchangeService } from '../services/billing/CurrencyExchangeService.js';

const router = express.Router();

/**
 * GET /api/wallet/exchange-rate
 * Public / Authenticated: Returns live dynamic USD to INR exchange rate and metadata
 */
router.get('/exchange-rate', async (req, res) => {
  try {
    const info = await CurrencyExchangeService.getExchangeRateInfo();
    return res.json({
      success: true,
      exchangeRate: info.usdToInr,
      ...info,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/wallet - Get wallet balance and transaction ledger
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    let wallet = await Wallet.findOne({ workspaceId });
    if (!wallet) {
      wallet = await Wallet.create({
        workspaceId,
        balanceUSD: 50.0,
        transactions: [
          {
            type: 'BONUS',
            amountUSD: 50.0,
            description: 'Complimentary Starter Credit',
            referenceId: `START_${Date.now()}`,
          },
        ],
      });

      // Record in decoupled ledger
      await WalletLedger.create({
        workspaceId,
        walletId: wallet._id,
        type: 'BONUS',
        amountUSD: 50.0,
        balanceBeforeUSD: 0,
        balanceAfterUSD: 50.0,
        description: 'Complimentary Starter Credit',
        referenceId: `START_${Date.now()}`,
        gateway: 'SYSTEM_BONUS',
        actorType: 'SYSTEM',
      }).catch(() => null);
    }

    // Sort transactions latest first
    const sortedTransactions = [...(wallet.transactions || [])].sort((a, b) => b.timestamp - a.timestamp);
    const exchangeRateInfo = await CurrencyExchangeService.getExchangeRateInfo();

    return res.json({
      success: true,
      wallet: {
        _id: wallet._id,
        workspaceId: wallet.workspaceId,
        balanceUSD: wallet.balanceUSD,
        autoRechargeEnabled: wallet.autoRechargeEnabled,
        rechargeThreshold: wallet.rechargeThreshold,
        rechargeAmount: wallet.rechargeAmount,
        transactions: sortedTransactions,
      },
      exchangeRate: exchangeRateInfo.usdToInr,
      exchangeRateInfo,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/wallet/create-recharge-order
 * Initiates an authorized recharge order for Stripe or Razorpay checkout
 */
router.post('/create-recharge-order', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const userId = req.user?._id;
    const { amountUSD, currency = 'USD', paymentMethod = 'STRIPE' } = req.body;

    const parsedUSD = parseFloat(amountUSD);
    if (isNaN(parsedUSD) || parsedUSD <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive amountUSD is required.' });
    }

    const provider = String(paymentMethod).toUpperCase().includes('RAZOR') || currency === 'INR'
      ? 'RAZORPAY'
      : 'STRIPE';

    const exchangeRate = await CurrencyExchangeService.getUsdToInrRate();
    const amountLocal = currency === 'INR' ? Math.round(parsedUSD * exchangeRate * 100) / 100 : parsedUSD;
    const orderId = `ORD_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const order = await PaymentOrder.create({
      orderId,
      workspaceId,
      userId,
      provider,
      purpose: 'WALLET_RECHARGE',
      amountUSD: parsedUSD,
      amountLocal,
      currency,
      status: 'CREATED',
      metadata: {
        requestedByEmail: req.user?.email,
        workspaceName: req.workspace?.name,
        exchangeRate,
      },
    });

    return res.json({
      success: true,
      order: {
        orderId: order.orderId,
        provider: order.provider,
        amountUSD: order.amountUSD,
        amountLocal: order.amountLocal,
        exchangeRate,
        currency: order.currency,
        status: order.status,
        expiresAt: order.expiresAt,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/wallet/add-funds - Add funds / recharge wallet
 * 
 * SECURITY HARDENED (WP-01):
 * Direct unverified client-side balance modifications are strictly prohibited.
 * Balance updates must settle via cryptographically signed webhooks (/api/billing/webhook/stripe or /api/billing/webhook/razorpay).
 * 
 * Exceptions:
 * 1. Superadmin manual adjustments (with mandatory AuditLog entry).
 * 2. Automated test environments passing x-test-simulate-payment: true header.
 */
router.post('/add-funds', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { amountUSD, paymentMethod = 'Credit Card' } = req.body;

    const parsedAmount = parseFloat(amountUSD);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive amount is required' });
    }

    const isSuperadmin = req.user?.role === 'superadmin';
    const isTestSimulated = process.env.NODE_ENV === 'test' && req.headers['x-test-simulate-payment'] === 'true';

    // BLOCK unverified direct client modification in standard production
    if (!isSuperadmin && !isTestSimulated) {
      return res.status(403).json({
        success: false,
        error: 'UNAUTHORIZED_PAYMENT_MUTATION',
        message: 'Direct balance updates without verified payment gateway settlement are prohibited. Please create an order via POST /api/wallet/create-recharge-order and complete settlement via verified gateway webhook.',
      });
    }

    // Process authorized credit via WalletLedgerService
    const creditResult = await WalletLedgerService.recordCredit({
      workspaceId,
      amountUSD: parsedAmount,
      description: isSuperadmin
        ? `Superadmin Manual Credit Adjustment via ${paymentMethod}`
        : `Simulated Test Settlement via ${paymentMethod}`,
      referenceId: `TX_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      gateway: isSuperadmin ? 'MANUAL_SUPERADMIN' : 'INTERNAL',
      actorType: isSuperadmin ? 'SUPERADMIN' : 'SYSTEM',
      actorId: req.user?._id?.toString() || null,
      metadata: { paymentMethod, authorizedBy: req.user?.email },
    });

    // Record audit trail if superadmin manual credit
    if (isSuperadmin) {
      await AuditLog.create({
        adminId: req.user?._id || null,
        adminEmail: req.user?.email || 'admin@vyuhox.ai',
        adminName: req.user?.name || 'Super Admin',
        actionType: 'WALLET_CREDITED',
        targetWorkspaceId: workspaceId,
        details: `Manual wallet credit of $${parsedAmount} for workspace ${workspaceId}`,
        metadata: { workspaceId, amountUSD: parsedAmount, balanceAfterUSD: creditResult.balanceUSD },
      }).catch((err) => {
        console.warn('[WalletRoutes] AuditLog warning:', err.message);
      });
    }

    if (req.app.get('io')) {
      req.app.get('io').to(workspaceId.toString()).emit('walletUpdated', {
        balanceUSD: creditResult.balanceUSD,
        transaction: creditResult.wallet?.transactions?.slice(-1)[0],
      });
    }

    return res.json({
      success: true,
      wallet: creditResult.wallet,
      ledger: creditResult.ledger,
      balanceUSD: creditResult.balanceUSD,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/wallet/ledger
 * Returns paginated, auditable WalletLedger history for the active workspace
 */
router.get('/ledger', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const { page = 1, limit = 50, type } = req.query;
    const filter = { workspaceId };
    if (type && type !== 'ALL') filter.type = type;

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [entries, total] = await Promise.all([
      WalletLedger.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit, 10)).lean(),
      WalletLedger.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      total,
      page: parseInt(page, 10),
      totalPages: Math.ceil(total / parseInt(limit, 10)),
      entries,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/wallet/reconcile
 * Runs non-destructive reconciliation of legacy embedded transactions into WalletLedger
 */
router.post('/reconcile', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    if (!workspaceId) {
      return res.status(400).json({ success: false, message: 'Active workspace required' });
    }

    const summary = await WalletLedgerService.reconcileWallet(workspaceId);
    return res.json({ success: true, reconciliation: summary });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/wallet/settings - Update auto-recharge settings
 */
router.post('/settings', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { autoRechargeEnabled, rechargeThreshold, rechargeAmount } = req.body;

    const wallet = await Wallet.findOne({ workspaceId });
    if (!wallet) {
      return res.status(404).json({ success: false, message: 'Wallet not found' });
    }

    if (autoRechargeEnabled !== undefined) wallet.autoRechargeEnabled = autoRechargeEnabled;
    if (rechargeThreshold !== undefined) wallet.rechargeThreshold = rechargeThreshold;
    if (rechargeAmount !== undefined) wallet.rechargeAmount = rechargeAmount;

    await wallet.save();
    return res.json({ success: true, wallet });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/wallet/deduct - Deduct usage (called by autonomous AI actions)
 */
router.post('/deduct', authMiddleware, async (req, res) => {
  try {
    const workspaceId = req.workspaceId;
    const { amountUSD, description, service } = req.body;

    const parsedAmount = parseFloat(amountUSD);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive amount is required' });
    }

    const debitResult = await WalletLedgerService.recordDebit({
      workspaceId,
      amountUSD: parsedAmount,
      description: description || `GTM API Usage: ${service || 'Autonomous Agent'}`,
      referenceId: `USE_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      actorType: 'AI_AGENT',
      metadata: { service: service || 'AUTONOMOUS_WORKFLOW' },
    });

    if (req.app.get('io')) {
      req.app.get('io').to(workspaceId.toString()).emit('walletUpdated', {
        balanceUSD: debitResult.balanceUSD,
        transaction: debitResult.wallet?.transactions?.slice(-1)[0],
      });
    }

    return res.json({
      success: true,
      balanceUSD: debitResult.balanceUSD,
      transaction: debitResult.wallet?.transactions?.slice(-1)[0],
      ledger: debitResult.ledger,
    });
  } catch (error) {
    const isInsufficient = error.message && error.message.includes('Insufficient');
    return res.status(isInsufficient ? 402 : 500).json({
      success: false,
      message: error.message || 'Error deducting wallet balance.',
    });
  }
});

export default router;
