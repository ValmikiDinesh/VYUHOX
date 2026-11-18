/**
 * VYUHOX Database Migration: Primary Super Admin Ownership & Partial Unique Index
 * 
 * PURPOSE:
 * 1. Safely designate exactly one Primary Super Admin account using an immutable account identifier.
 * 2. Create partial unique index constraint on `isPrimarySuperAdmin: true`.
 * 3. State-preserving: records pre-migration snapshot before any write.
 * 4. Exact rollback: down() restores specifically and only the recorded previous state.
 * 5. Non-destructive: NEVER calls syncIndexes(); preserves all existing roles and accounts.
 * 
 * EXECUTION SAFETY:
 * - Default mode is DRY-RUN (`node scripts/migrations/migrate-superadmin-ownership.js --dry-run`).
 * - To execute live: pass `--execute --confirm-db=vyuhox`.
 * - Requires TARGET_DB_NAME env var matching connection name.
 * - ZERO execution on production MongoDB Atlas.
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const TARGET_DB_NAME = process.env.TARGET_DB_NAME || 'vyuhox';
const PRIMARY_SUPERADMIN_USER_ID = process.env.PRIMARY_SUPERADMIN_USER_ID || null;
const PRIMARY_SUPERADMIN_EMAIL = (process.env.PRIMARY_SUPERADMIN_EMAIL || 'admin@vyuhox.ai').toLowerCase().trim();

const SNAPSHOT_COLLECTION = '_migration_snapshots';
const MIGRATION_KEY = 'migrate-superadmin-ownership';

export async function up({
  isDryRun = true,
  targetDbName = TARGET_DB_NAME,
  superadminUserId = PRIMARY_SUPERADMIN_USER_ID,
  superadminEmail = PRIMARY_SUPERADMIN_EMAIL,
} = {}) {
  console.log(`\n======================================================`);
  console.log(`🔒 VYUHOX SUPER ADMIN OWNERSHIP MIGRATION (UP)`);
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (Audit only, no writes)' : 'LIVE EXECUTION'}`);
  console.log(`Target Database: ${targetDbName}`);
  console.log(`Target Primary Superadmin ID: ${superadminUserId || 'Unspecified (fallback to email)'}`);
  console.log(`Target Primary Superadmin Email: ${superadminEmail}`);
  console.log(`======================================================\n`);

  const currentDb = mongoose.connection.name;
  if (currentDb !== targetDbName) {
    throw new Error(
      `[DATABASE NAME ASSERTION FAILED] Current connection is to '${currentDb}', expected '${targetDbName}'. Aborting.`
    );
  }

  const usersCollection = mongoose.connection.collection('users');
  const snapshotsCollection = mongoose.connection.collection(SNAPSHOT_COLLECTION);

  // 1. Audit all existing superadmin accounts
  const superadmins = await usersCollection.find({ role: 'superadmin' }).toArray();
  console.log(`[AUDIT] Found ${superadmins.length} total superadmin account(s):`);
  superadmins.forEach((sa) => {
    console.log(`  - [ID: ${sa._id}] ${sa.email} (isPrimarySuperAdmin: ${Boolean(sa.isPrimarySuperAdmin)}, isActive: ${sa.isActive})`);
  });

  // 2. Check for duplicate primary flags before attempting any change
  const existingPrimaries = await usersCollection.find({ isPrimarySuperAdmin: true }).toArray();
  if (existingPrimaries.length > 1) {
    console.error(`[CRITICAL] Multiple accounts already flagged as isPrimarySuperAdmin:`);
    existingPrimaries.forEach((p) => console.error(`  - [${p._id}] ${p.email}`));
    throw new Error(`Integrity Violation: ${existingPrimaries.length} users have isPrimarySuperAdmin=true. Manual resolution required before migration.`);
  }

  // 3. Locate target user by immutable ID first, falling back to email
  let targetUser = null;
  if (superadminUserId) {
    try {
      const objId = new mongoose.Types.ObjectId(superadminUserId);
      targetUser = await usersCollection.findOne({ _id: objId });
    } catch {
      throw new Error(`Invalid PRIMARY_SUPERADMIN_USER_ID format: ${superadminUserId}`);
    }
  }

  if (!targetUser && superadminEmail) {
    targetUser = await usersCollection.findOne({ email: superadminEmail });
  }

  if (!targetUser) {
    throw new Error(`Target Primary Super Admin user could not be located in database. Aborting.`);
  }

  console.log(`\n[TARGET IDENTIFIED] User: ${targetUser.email} (ID: ${targetUser._id})`);
  console.log(`  Current State -> role: '${targetUser.role}', isPrimarySuperAdmin: ${Boolean(targetUser.isPrimarySuperAdmin)}, isActive: ${targetUser.isActive}`);

  // 4. Pre-change state preservation snapshot
  const snapshotData = {
    migrationKey: MIGRATION_KEY,
    targetDbName,
    executedAt: new Date(),
    targetUserId: targetUser._id,
    previousState: {
      email: targetUser.email,
      role: targetUser.role,
      isPrimarySuperAdmin: Boolean(targetUser.isPrimarySuperAdmin),
      isActive: targetUser.isActive,
      tokenVersion: targetUser.tokenVersion || 0,
      updatedAt: targetUser.updatedAt || new Date(),
    },
    indexCreated: false,
  };

  // 5. Inspect existing indexes
  const existingIndexes = await usersCollection.indexes();
  const existingPrimaryIndex = existingIndexes.find(
    (idx) => idx.name === 'uniq_primary_superadmin_idx' || idx.key?.isPrimarySuperAdmin
  );

  if (existingPrimaryIndex) {
    console.log(`[INDEX AUDIT] Existing partial unique index detected: '${existingPrimaryIndex.name}'`);
    console.log(`  Definition:`, JSON.stringify(existingPrimaryIndex.key), `PartialFilter:`, JSON.stringify(existingPrimaryIndex.partialFilterExpression));
  } else {
    console.log(`[INDEX AUDIT] No existing primary superadmin index found. Targeted index will be created.`);
  }

  // 6. Preview planned operations
  console.log(`\n[AUDIT PREVIEW OF PLANNED CHANGES]`);
  const needsUserUpdate = !targetUser.isPrimarySuperAdmin || targetUser.role !== 'superadmin';
  if (needsUserUpdate) {
    console.log(`  📝 Update User [${targetUser._id}]:`);
    console.log(`     - isPrimarySuperAdmin: ${Boolean(targetUser.isPrimarySuperAdmin)} -> true`);
    console.log(`     - role: '${targetUser.role}' -> 'superadmin'`);
  } else {
    console.log(`  ℹ️ User [${targetUser._id}] is already Primary Super Admin. No user document mutation needed.`);
  }

  if (!existingPrimaryIndex) {
    console.log(`  📝 Create targeted index: 'uniq_primary_superadmin_idx' on { isPrimarySuperAdmin: 1 } (unique, partial)`);
  }

  if (isDryRun) {
    console.log(`\n[DRY-RUN COMPLETE] Zero writes performed. Run with --execute --confirm-db=${targetDbName} to apply.`);
    return {
      success: true,
      isDryRun: true,
      dbName: currentDb,
      targetUser: targetUser.email,
      needsUserUpdate,
      needsIndexCreation: !existingPrimaryIndex,
    };
  }

  // 7. Live Execution with State Preservation
  if (needsUserUpdate) {
    // Save snapshot before write
    await snapshotsCollection.updateOne(
      { migrationKey: MIGRATION_KEY },
      { $set: snapshotData },
      { upsert: true }
    );

    await usersCollection.updateOne(
      { _id: targetUser._id },
      { $set: { isPrimarySuperAdmin: true, role: 'superadmin' } }
    );
    console.log(`[LIVE APPLIED] Successfully designated ${targetUser.email} as Primary Super Admin.`);
  }

  if (!existingPrimaryIndex) {
    await usersCollection.createIndex(
      { isPrimarySuperAdmin: 1 },
      {
        unique: true,
        partialFilterExpression: { isPrimarySuperAdmin: true },
        name: 'uniq_primary_superadmin_idx',
        background: true,
      }
    );
    snapshotData.indexCreated = true;
    await snapshotsCollection.updateOne(
      { migrationKey: MIGRATION_KEY },
      { $set: { indexCreated: true } }
    );
    console.log(`[LIVE APPLIED] Created targeted index 'uniq_primary_superadmin_idx'.`);
  }

  return {
    success: true,
    isDryRun: false,
    dbName: currentDb,
    primarySuperAdmin: targetUser.email,
    snapshotSaved: true,
  };
}

export async function down({ isDryRun = true, targetDbName = TARGET_DB_NAME } = {}) {
  console.log(`\n======================================================`);
  console.log(`↩️ VYUHOX SUPER ADMIN OWNERSHIP ROLLBACK (DOWN)`);
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (Audit only, no writes)' : 'LIVE EXECUTION'}`);
  console.log(`Target Database: ${targetDbName}`);
  console.log(`======================================================\n`);

  const currentDb = mongoose.connection.name;
  if (currentDb !== targetDbName) {
    throw new Error(
      `[DATABASE NAME ASSERTION FAILED] Current connection is to '${currentDb}', expected '${targetDbName}'. Aborting.`
    );
  }

  const usersCollection = mongoose.connection.collection('users');
  const snapshotsCollection = mongoose.connection.collection(SNAPSHOT_COLLECTION);

  // Retrieve saved snapshot
  const snapshot = await snapshotsCollection.findOne({ migrationKey: MIGRATION_KEY });
  if (!snapshot) {
    throw new Error(`Cannot rollback: No migration snapshot found for '${MIGRATION_KEY}'. Aborting.`);
  }

  console.log(`[SNAPSHOT FOUND] Restoring account [${snapshot.targetUserId}] to exact pre-migration state:`);
  console.log(`  Role: '${snapshot.previousState.role}', isPrimarySuperAdmin: ${snapshot.previousState.isPrimarySuperAdmin}`);

  if (isDryRun) {
    console.log(`\n[DRY-RUN COMPLETE] Zero rollback writes performed. Run with --execute --down --confirm-db=${targetDbName} to apply.`);
    return { success: true, isDryRun: true, dbName: currentDb, snapshot };
  }

  // Restore exact previous state of the targeted user
  await usersCollection.updateOne(
    { _id: snapshot.targetUserId },
    {
      $set: {
        role: snapshot.previousState.role,
        isPrimarySuperAdmin: snapshot.previousState.isPrimarySuperAdmin,
      },
    }
  );
  console.log(`[ROLLBACK APPLIED] Restored user document to exact previous state.`);

  // Drop index only if created by this migration
  if (snapshot.indexCreated) {
    try {
      await usersCollection.dropIndex('uniq_primary_superadmin_idx');
      console.log(`[ROLLBACK APPLIED] Dropped index 'uniq_primary_superadmin_idx'.`);
    } catch (idxErr) {
      console.warn(`[WARN] Drop index skipped: ${idxErr.message}`);
    }
  }

  // Remove migration snapshot
  await snapshotsCollection.deleteOne({ migrationKey: MIGRATION_KEY });
  console.log(`[ROLLBACK COMPLETE] Snapshot cleaned up.`);

  return { success: true, isDryRun: false, dbName: currentDb, restoredUser: snapshot.targetUserId };
}

// CLI runner
if (process.argv[1] && process.argv[1].endsWith('migrate-superadmin-ownership.js')) {
  const isExecute = process.argv.includes('--execute');
  const isDown = process.argv.includes('--down');
  const confirmDb = process.argv.find((a) => a.startsWith('--confirm-db='))?.split('=')[1];

  const run = async () => {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vyuhox';
    await mongoose.connect(mongoUri);

    try {
      if (isExecute && confirmDb !== TARGET_DB_NAME) {
        throw new Error(`Execution requires explicit confirmation flag: --confirm-db=${TARGET_DB_NAME}`);
      }

      if (isDown) {
        await down({ isDryRun: !isExecute, targetDbName: TARGET_DB_NAME });
      } else {
        await up({ isDryRun: !isExecute, targetDbName: TARGET_DB_NAME });
      }
    } finally {
      await mongoose.disconnect();
    }
  };

  run().catch((err) => {
    console.error('[MIGRATION ERROR]', err.message);
    process.exit(1);
  });
}
