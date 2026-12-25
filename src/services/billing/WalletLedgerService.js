import mongoose from 'mongoose';
import { Wallet } from '../../models/Wallet.js';
import { WalletLedger } from '../../models/WalletLedger.js';

export class WalletLedgerService {
  /**
   * Atomically records a credit transaction in Wallet and WalletLedger (CA-04)
   * Guaranteed atomicity: updates Wallet balance and creates WalletLedger entry within
   * an ACID transaction. If session is provided, reuses it (checking inTransaction).
   * If no session is provided, safely manages an internal session and transaction.
   */
  static async recordCredit({
    workspaceId,
    walletId,
    amountUSD,
    description,
    referenceId,
    idempotencyKey = null,
    gateway = 'INTERNAL',
    gatewayEventId = null,
    orderId = null,
    actorType = 'SYSTEM',
    actorId = null,
    metadata = {},
    session = null,
  }) {
    if (!workspaceId || !amountUSD || Number(amountUSD) <= 0) {
      throw new Error('Valid workspaceId and positive amountUSD are required for credit.');
    }

    const cleanAmount = Math.round(Number(amountUSD) * 100) / 100;
    const ref =
      referenceId ||
      idempotencyKey ||
      `CR_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const executeOperation = async (activeSession) => {
      // Prevent duplicate referenceId in ledger
      const existingEntry = await WalletLedger.findOne({ referenceId: ref }).session(activeSession);
      if (existingEntry) {
        const currentWallet = await Wallet.findOne({ workspaceId }).session(activeSession);
        return {
          success: true,
          duplicate: true,
          wallet: currentWallet,
          ledger: existingEntry,
          balanceUSD: existingEntry.balanceAfterUSD,
          newBalanceUSD: existingEntry.balanceAfterUSD,
          message: `Transaction ${ref} already recorded in ledger.`,
        };
      }

      const wallet = await Wallet.findOneAndUpdate(
        { workspaceId },
        {
          $setOnInsert: { workspaceId },
          $inc: { balanceUSD: cleanAmount },
          $push: {
            transactions: {
              type: 'CREDIT',
              amountUSD: cleanAmount,
              description,
              timestamp: new Date(),
              referenceId: ref,
            },
          },
        },
        { new: true, upsert: true, session: activeSession }
      );

      const balanceAfterUSD = Math.round((wallet.balanceUSD || 0) * 100) / 100;
      const balanceBeforeUSD = Math.round((balanceAfterUSD - cleanAmount) * 100) / 100;
      if (wallet.balanceUSD !== balanceAfterUSD) {
        await Wallet.updateOne({ _id: wallet._id }, { $set: { balanceUSD: balanceAfterUSD } }, { session: activeSession });
        wallet.balanceUSD = balanceAfterUSD;
      }

      // Append to decoupled WalletLedger
      const [ledger] = await WalletLedger.create(
        [
          {
            workspaceId,
            walletId: wallet._id,
            type: 'CREDIT',
            amountUSD: cleanAmount,
            balanceBeforeUSD,
            balanceAfterUSD,
            description,
            referenceId: ref,
            gateway,
            gatewayEventId,
            orderId,
            actorType,
            actorId,
            metadata,
            timestamp: new Date(),
          },
        ],
        { session: activeSession }
      );

      return {
        success: true,
        wallet,
        ledger,
        balanceUSD: balanceAfterUSD,
        newBalanceUSD: balanceAfterUSD,
      };
    };

    // Session and transaction orchestration
    if (session) {
      if (typeof session.inTransaction === 'function' && session.inTransaction()) {
        return executeOperation(session);
      }
      let result;
      await session.withTransaction(async () => {
        result = await executeOperation(session);
      });
      return result;
    }

    // No session supplied: create and manage internal session and transaction
    const internalSession = await mongoose.startSession();
    try {
      let result;
      await internalSession.withTransaction(async () => {
        result = await executeOperation(internalSession);
      });
      return result;
    } finally {
      await internalSession.endSession();
    }
  }

  /**
   * Atomically records a debit transaction in Wallet and WalletLedger (CA-04)
   * Guaranteed atomicity: updates Wallet balance and creates WalletLedger entry within
   * an ACID transaction. If session is provided, reuses it. If no session is provided,
   * safely creates and manages an internal session and transaction.
   */
  static async recordDebit({
    workspaceId,
    amountUSD,
    description,
    referenceId,
    idempotencyKey = null,
    actorType = 'AI_AGENT',
    actorId = null,
    metadata = {},
    session = null,
  }) {
    if (!workspaceId || !amountUSD || Number(amountUSD) <= 0) {
      throw new Error('Valid workspaceId and positive amountUSD are required for debit.');
    }

    const cleanAmount = Math.round(Number(amountUSD) * 100) / 100;
    const ref =
      referenceId ||
      idempotencyKey ||
      `DB_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const executeOperation = async (activeSession) => {
      const existingEntry = await WalletLedger.findOne({ referenceId: ref }).session(activeSession);
      if (existingEntry) {
        const currentWallet = await Wallet.findOne({ workspaceId }).session(activeSession);
        return {
          success: true,
          duplicate: true,
          wallet: currentWallet,
          ledger: existingEntry,
          balanceUSD: existingEntry.balanceAfterUSD,
          newBalanceUSD: existingEntry.balanceAfterUSD,
          message: `Transaction ${ref} already recorded in ledger.`,
        };
      }

      // Atomic conditional balance check + decrement prevents concurrent overdrafts / race conditions
      const wallet = await Wallet.findOneAndUpdate(
        { workspaceId, balanceUSD: { $gte: cleanAmount } },
        {
          $inc: { balanceUSD: -cleanAmount },
          $push: {
            transactions: {
              type: 'DEBIT',
              amountUSD: cleanAmount,
              description,
              timestamp: new Date(),
              referenceId: ref,
            },
          },
        },
        { new: true, session: activeSession }
      );

      if (!wallet) {
        const existingWallet = await Wallet.findOne({ workspaceId }).session(activeSession).lean();
        const err = new Error(
          `Insufficient wallet balance ($${existingWallet?.balanceUSD || 0}) for required debit ($${cleanAmount}).`
        );
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }

      const balanceAfterUSD = Math.max(0, Math.round((wallet.balanceUSD || 0) * 100) / 100);
      const balanceBeforeUSD = Math.round((balanceAfterUSD + cleanAmount) * 100) / 100;
      if (wallet.balanceUSD !== balanceAfterUSD) {
        await Wallet.updateOne({ _id: wallet._id }, { $set: { balanceUSD: balanceAfterUSD } }, { session: activeSession });
        wallet.balanceUSD = balanceAfterUSD;
      }

      const [ledger] = await WalletLedger.create(
        [
          {
            workspaceId,
            walletId: wallet._id,
            type: 'DEBIT',
            amountUSD: cleanAmount,
            balanceBeforeUSD,
            balanceAfterUSD,
            description,
            referenceId: ref,
            gateway: 'INTERNAL',
            actorType,
            actorId,
            metadata,
            timestamp: new Date(),
          },
        ],
        { session: activeSession }
      );

      return {
        success: true,
        wallet,
        ledger,
        balanceUSD: balanceAfterUSD,
        newBalanceUSD: balanceAfterUSD,
      };
    };

    if (session) {
      if (typeof session.inTransaction === 'function' && session.inTransaction()) {
        return executeOperation(session);
      }
      let result;
      await session.withTransaction(async () => {
        result = await executeOperation(session);
      });
      return result;
    }

    const internalSession = await mongoose.startSession();
    try {
      let result;
      await internalSession.withTransaction(async () => {
        result = await executeOperation(internalSession);
      });
      return result;
    } finally {
      await internalSession.endSession();
    }
  }

  /**
   * Non-destructive reconciliation of embedded transactions into WalletLedger
   * Preserves customer balances and never duplicates existing ledger records.
   */
  static async reconcileWallet(workspaceId) {
    const wallet = await Wallet.findOne({ workspaceId });
    if (!wallet) return { reconciledCount: 0, totalTransactions: 0, currentBalanceUSD: 0 };

    let reconciledCount = 0;
    let runningBalance = 0;

    const existingLedgerRefs = new Set(
      (await WalletLedger.find({ workspaceId }).select('referenceId').lean()).map((l) => l.referenceId)
    );

    for (let i = 0; i < wallet.transactions.length; i++) {
      const tx = wallet.transactions[i];
      const ref = tx.referenceId || `TX_LEGACY_${i}_${tx._id || Date.now()}`;

      if (existingLedgerRefs.has(ref)) {
        continue;
      }

      const isCredit = tx.type === 'CREDIT' || tx.type === 'BONUS' || tx.type === 'REFUND';
      const balanceBefore = runningBalance;
      runningBalance = isCredit
        ? Math.round((runningBalance + tx.amountUSD) * 100) / 100
        : Math.max(0, Math.round((runningBalance - tx.amountUSD) * 100) / 100);

      await WalletLedger.create({
        workspaceId,
        walletId: wallet._id,
        type: tx.type || 'CREDIT',
        amountUSD: tx.amountUSD,
        balanceBeforeUSD: balanceBefore,
        balanceAfterUSD: runningBalance,
        description: tx.description || 'Legacy Transaction Import',
        referenceId: ref,
        gateway: 'LEGACY_MIGRATION',
        actorType: 'LEGACY_MIGRATION',
        timestamp: tx.timestamp || new Date(),
      });

      existingLedgerRefs.add(ref);
      reconciledCount++;
    }

    return {
      reconciledCount,
      totalTransactions: wallet.transactions.length,
      currentBalanceUSD: wallet.balanceUSD,
    };
  }

  /**
   * Atomically records a REFUND credit in Wallet and WalletLedger (duplicate-safe via referenceId).
   */
  static async recordRefund({
    workspaceId,
    amountUSD,
    description = 'Refund',
    referenceId,
    orderId = null,
    actorType = 'SUPERADMIN',
    actorId = null,
    metadata = {},
    session = null,
  }) {
    if (!workspaceId || !amountUSD || Number(amountUSD) <= 0) {
      throw new Error('Valid workspaceId and positive amountUSD are required for refund.');
    }
    const cleanAmount = Math.round(Number(amountUSD) * 100) / 100;
    const ref = referenceId || `REF_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const executeOperation = async (activeSession) => {
      const existing = await WalletLedger.findOne({ referenceId: ref }).session(activeSession);
      if (existing) {
        const currentWallet = await Wallet.findOne({ workspaceId }).session(activeSession);
        return {
          success: true,
          duplicate: true,
          wallet: currentWallet,
          ledger: existing,
          balanceUSD: existing.balanceAfterUSD,
        };
      }

      const wallet = await Wallet.findOneAndUpdate(
        { workspaceId },
        {
          $setOnInsert: { workspaceId },
          $inc: { balanceUSD: cleanAmount },
          $push: {
            transactions: {
              type: 'REFUND',
              amountUSD: cleanAmount,
              description,
              timestamp: new Date(),
              referenceId: ref,
            },
          },
        },
        { new: true, upsert: true, session: activeSession }
      );

      const balanceAfterUSD = Math.round((wallet.balanceUSD || 0) * 100) / 100;
      const balanceBeforeUSD = Math.round((balanceAfterUSD - cleanAmount) * 100) / 100;

      const [ledger] = await WalletLedger.create(
        [
          {
            workspaceId,
            walletId: wallet._id,
            type: 'REFUND',
            amountUSD: cleanAmount,
            balanceBeforeUSD,
            balanceAfterUSD,
            description,
            referenceId: ref,
            gateway: 'INTERNAL',
            orderId,
            actorType,
            actorId: actorId ? String(actorId) : null,
            metadata,
            timestamp: new Date(),
          },
        ],
        { session: activeSession }
      );

      return { success: true, duplicate: false, wallet, ledger, balanceUSD: balanceAfterUSD };
    };

    if (session) {
      if (typeof session.inTransaction === 'function' && session.inTransaction()) {
        return executeOperation(session);
      }
      let result;
      await session.withTransaction(async () => {
        result = await executeOperation(session);
      });
      return result;
    }

    const internalSession = await mongoose.startSession();
    try {
      let result;
      await internalSession.withTransaction(async () => {
        result = await executeOperation(internalSession);
      });
      return result;
    } finally {
      await internalSession.endSession();
    }
  }
}

export default WalletLedgerService;
