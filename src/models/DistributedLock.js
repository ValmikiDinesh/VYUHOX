import mongoose from 'mongoose';

const distributedLockSchema = new mongoose.Schema(
  {
    lockKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    ownerId: {
      type: String,
      required: true,
    },
    fencingToken: {
      type: Number,
      required: true,
      default: 1,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
    lastHeartbeatAt: {
      type: Date,
      default: null,
    },
    lastWriteAt: {
      type: Date,
      default: null,
    },
    writeSequence: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export const DistributedLock = mongoose.model('DistributedLock', distributedLockSchema);

/**
 * Creates a lock release handle with heartbeat renewal, fencing token enforcement,
 * and live write permission verification.
 */
function createLockHandle(lockKey, ownerId, fencingToken, ttlMs) {
  let status = 'ACTIVE'; // 'ACTIVE' | 'INVALIDATED' | 'RELEASED'
  let invalidationReason = null;
  let isHeartbeatInFlight = false;
  const heartbeatMs = Math.max(1000, Math.floor(ttlMs / 3));

  const heartbeatInterval = setInterval(async () => {
    if (status !== 'ACTIVE' || isHeartbeatInFlight) return;
    isHeartbeatInFlight = true;

    try {
      const now = new Date();
      // Renewal checks current ownership, fencing token, and that current lease is not expired
      const updateRes = await DistributedLock.updateOne(
        {
          lockKey,
          ownerId,
          fencingToken,
          expiresAt: { $gt: now },
        },
        {
          $set: {
            expiresAt: new Date(Date.now() + ttlMs),
            lastHeartbeatAt: now,
          },
        }
      );

      if (updateRes.matchedCount === 0) {
        status = 'INVALIDATED';
        invalidationReason = 'Lock lease expired or was taken over by another process';
        clearInterval(heartbeatInterval);
      }
    } catch (err) {
      // Lease renewal DB/network errors are NEVER silently ignored!
      status = 'INVALIDATED';
      invalidationReason = `Heartbeat renewal database error: ${err.message}`;
      clearInterval(heartbeatInterval);
    } finally {
      isHeartbeatInFlight = false;
    }
  }, heartbeatMs);

  if (typeof heartbeatInterval.unref === 'function') {
    heartbeatInterval.unref();
  }

  const release = async () => {
    if (status === 'RELEASED') return;
    clearInterval(heartbeatInterval);
    status = 'RELEASED';
    try {
      // Owner-scoped and fencing-token-scoped delete: cannot delete a newer owner's lock!
      await DistributedLock.deleteOne({ lockKey, ownerId, fencingToken });
    } catch {
      // Ignore disconnect errors on release
    }
  };

  release.lockKey = lockKey;
  release.ownerId = ownerId;
  release.fencingToken = fencingToken;
  release.getStatus = () => status;
  release.isLost = () => status !== 'ACTIVE';
  release.getInvalidationReason = () => invalidationReason;

  release.markLost = (reason = 'Manually marked lost') => {
    status = 'INVALIDATED';
    invalidationReason = reason;
    clearInterval(heartbeatInterval);
  };

  /**
   * Fast synchronous check of local lease validity.
   */
  release.assertValid = () => {
    if (status !== 'ACTIVE') {
      const lostErr = new Error(
        `Distributed lock lease is no longer valid for '${lockKey}' (owner: ${ownerId}, token: ${fencingToken}). Reason: ${invalidationReason || status}`
      );
      lostErr.statusCode = 409;
      throw lostErr;
    }
  };

  /**
   * Live database verification that this owner and fencing token actively hold the lock in MongoDB.
   * Enforces fencing directly on the database level before executing protected writes.
   */
  release.assertLiveWritePermission = async () => {
    release.assertValid();

    const current = await DistributedLock.findOne({
      lockKey,
      ownerId,
      fencingToken,
      expiresAt: { $gt: new Date() },
    });

    if (!current) {
      status = 'INVALIDATED';
      invalidationReason = 'Live lock validation failed: lock taken over or lease expired';
      clearInterval(heartbeatInterval);
      const lostErr = new Error(
        `Distributed lock live fencing assertion failed for '${lockKey}'. Lock is no longer held by owner ${ownerId} (token ${fencingToken}).`
      );
      lostErr.statusCode = 409;
      throw lostErr;
    }

    return true;
  };

  /**
   * Enforces transactional write fencing inside a MongoDB session transaction.
   * Performs an atomic conditional mutation on the lock document itself matching:
   * 1. lockKey
   * 2. ownerId
   * 3. fencingToken
   * 4. unexpired lease (expiresAt > now)
   *
   * Forces a real database write ($set: lastWriteAt, $inc: writeSequence) within the transaction,
   * guaranteeing that any concurrent takeover conflicts with or invalidates this transaction.
   *
   * @param {mongoose.ClientSession} session
   * @returns {Promise<object>} The updated lock document
   */
  release.assertTransactionalWritePermission = async (session) => {
    release.assertValid();

    const now = new Date();
    const updated = await DistributedLock.findOneAndUpdate(
      {
        lockKey,
        ownerId,
        fencingToken,
        expiresAt: { $gt: now },
      },
      {
        $set: { lastWriteAt: now },
        $inc: { writeSequence: 1 },
      },
      { session, new: true }
    );

    if (!updated) {
      status = 'INVALIDATED';
      invalidationReason = 'Transactional lock write validation failed: lock taken over, expired, or fencing token mismatch';
      clearInterval(heartbeatInterval);
      const conflictErr = new Error(
        `Distributed lock transactional write validation failed for '${lockKey}'. Lock is no longer held by owner ${ownerId} (token ${fencingToken}) or lease expired.`
      );
      conflictErr.statusCode = 409;
      conflictErr.isStaleLock = true;
      throw conflictErr;
    }

    return updated;
  };

  return release;
}

/**
 * Acquire a distributed lock backed by MongoDB across independent Node.js processes.
 * Uses atomic document insertion and conditional lease renewal with monotonically increasing fencing tokens.
 *
 * @param {string} lockKey - Unique identifier for the lock (e.g. `calendar_workspace_${workspaceId}`)
 * @param {object} options
 * @param {number} options.ttlMs - Lock lease duration in milliseconds (default: 10,000ms)
 * @param {number} options.timeoutMs - Maximum time to wait for lock acquisition (default: 5,000ms)
 * @param {number} options.retryIntervalMs - Wait time between retries (default: 50ms)
 * @returns {Promise<Function>} releaseLock - Async function to release the lock safely
 */
export async function acquireDistributedLock(
  lockKey,
  { ttlMs = 10000, timeoutMs = 5000, retryIntervalMs = 50 } = {}
) {
  const ownerId = `${process.pid}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const now = new Date();
    const expiresAt = new Date(Date.now() + ttlMs);

    try {
      // Attempt direct insert with initial fencingToken: 1
      await DistributedLock.create({
        lockKey,
        ownerId,
        fencingToken: 1,
        expiresAt,
        lastHeartbeatAt: now,
      });
      return createLockHandle(lockKey, ownerId, 1, ttlMs);
    } catch (err) {
      if (err.code === 11000) {
        // Lock document exists: check if existing lease is expired and claim with incremented fencingToken
        const renewed = await DistributedLock.findOneAndUpdate(
          { lockKey, expiresAt: { $lt: now } },
          {
            $set: { ownerId, expiresAt, lastHeartbeatAt: now },
            $inc: { fencingToken: 1 },
          },
          { new: true }
        );

        if (renewed && renewed.ownerId === ownerId) {
          return createLockHandle(lockKey, ownerId, renewed.fencingToken, ttlMs);
        }

        // Lock is actively held; sleep and retry
        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        await new Promise((resolve) => setTimeout(resolve, Math.min(retryIntervalMs, remaining)));
      } else {
        throw err;
      }
    }
  }

  const timeoutErr = new Error(`Failed to acquire distributed lock for '${lockKey}' within ${timeoutMs}ms`);
  timeoutErr.statusCode = 503;
  throw timeoutErr;
}
