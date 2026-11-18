/**
 * VYUHOX Database Migration: PaymentEvent Provider-Scoped Idempotency Index
 * 
 * PURPOSE (CA-03):
 * 1. Convert PaymentEvent idempotency from single-field gatewayEventId uniqueness
 *    to compound unique index on { provider: 1, gatewayEventId: 1 }.
 * 2. Allows distinct providers (e.g. Stripe and Razorpay) to independently track events
 *    without collision if gateway IDs ever overlap.
 * 3. Pre-migration conflict detection: audits all documents for duplicate (provider, gatewayEventId)
 *    combinations before attempting index creation.
 * 4. Safe & Reversible: records index metadata in _migration_snapshots; down() restores original index.
 * 
 * SAFETY RULES:
 * - Default mode is DRY-RUN (node scripts/migrations/migrate-payment-event-provider-index.js --dry-run).
 * - Requires explicit --execute flag and matching --confirm-db.
 * - ZERO execution on production MongoDB Atlas.
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const TARGET_DB_NAME = process.env.TARGET_DB_NAME || 'vyuhox_test';
const SNAPSHOT_COLLECTION = '_migration_snapshots';
const MIGRATION_KEY = 'migrate-payment-event-provider-index';

export async function up({
  isDryRun = true,
  targetDbName = TARGET_DB_NAME,
} = {}) {
  console.log(`\n======================================================`);
  console.log(`💳 VYUHOX PAYMENT EVENT INDEX MIGRATION (UP - CA-03)`);
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (Audit only, no index modifications)' : 'LIVE EXECUTION'}`);
  console.log(`Target Database: ${targetDbName}`);
  console.log(`======================================================\n`);

  const currentDb = mongoose.connection.name;
  if (currentDb !== targetDbName) {
    throw new Error(
      `[DATABASE NAME ASSERTION FAILED] Current connection is to '${currentDb}', expected '${targetDbName}'. Aborting.`
    );
  }

  const paymentEventsCol = mongoose.connection.collection('paymentevents');
  const snapshotsCol = mongoose.connection.collection(SNAPSHOT_COLLECTION);

  // 1. Audit existing indexes
  const existingIndexes = await paymentEventsCol.indexes();
  console.log(`[AUDIT] Found ${existingIndexes.length} existing index(es) on 'paymentevents':`);
  existingIndexes.forEach((idx) => {
    console.log(`  - ${idx.name}: ${JSON.stringify(idx.key)} (unique: ${Boolean(idx.unique)})`);
  });

  // 2. Conflict Detection: Find any existing duplicate (provider, gatewayEventId) combinations
  const duplicates = await paymentEventsCol.aggregate([
    {
      $group: {
        _id: { provider: '$provider', gatewayEventId: '$gatewayEventId' },
        count: { $sum: 1 },
        docs: { $push: { _id: '$_id', createdAt: '$createdAt', status: '$status' } },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();

  if (duplicates.length > 0) {
    console.error(`\n❌ [CONFLICT DETECTED] Found ${duplicates.length} duplicate (provider, gatewayEventId) group(s):`);
    duplicates.forEach((d) => {
      console.error(`  - Provider: ${d._id.provider}, GatewayEventId: ${d._id.gatewayEventId} (Count: ${d.count})`);
      d.docs.forEach((doc) => console.error(`      ID: ${doc._id}, Status: ${doc.status}, CreatedAt: ${doc.createdAt}`));
    });
    throw new Error(
      `Pre-migration conflict check failed: ${duplicates.length} duplicate record(s) exist. Clean duplicates before creating compound unique index.`
    );
  }

  console.log(`\n✅ [CONFLICT AUDIT PASS] Zero conflicting duplicate (provider, gatewayEventId) records found.`);

  const hasLegacySingleIndex = existingIndexes.some((idx) => idx.name === 'gatewayEventId_1');
  const hasCompoundIndex = existingIndexes.some((idx) => idx.name === 'provider_1_gatewayEventId_1');

  if (isDryRun) {
    console.log('\n[DRY-RUN] Planned changes:');
    if (hasLegacySingleIndex) {
      console.log('  - Drop index: gatewayEventId_1');
    }
    if (!hasCompoundIndex) {
      console.log('  - Create index: provider_1_gatewayEventId_1 { provider: 1, gatewayEventId: 1 } (unique: true)');
    } else {
      console.log('  - Compound index provider_1_gatewayEventId_1 already exists.');
    }
    console.log('\n[DRY-RUN COMPLETE] No database modifications were made.\n');
    return { success: true, isDryRun: true, conflictsFound: 0 };
  }

  // Record pre-migration state in snapshots
  await snapshotsCol.insertOne({
    migrationKey: MIGRATION_KEY,
    action: 'UP',
    timestamp: new Date(),
    previousIndexes: existingIndexes,
  });

  // Drop legacy index if present
  if (hasLegacySingleIndex) {
    console.log(`[EXECUTION] Dropping legacy single-field index 'gatewayEventId_1'...`);
    await paymentEventsCol.dropIndex('gatewayEventId_1');
    console.log(`  ✓ Dropped index 'gatewayEventId_1'`);
  }

  // Create compound unique index
  if (!hasCompoundIndex) {
    console.log(`[EXECUTION] Creating compound unique index 'provider_1_gatewayEventId_1'...`);
    await paymentEventsCol.createIndex(
      { provider: 1, gatewayEventId: 1 },
      { unique: true, background: true, name: 'provider_1_gatewayEventId_1' }
    );
    console.log(`  ✓ Created compound unique index 'provider_1_gatewayEventId_1'`);
  }

  console.log(`\n🎉 [MIGRATION UP COMPLETE] Compound unique index on (provider, gatewayEventId) is active.\n`);
  return { success: true, isDryRun: false };
}

export async function down({
  isDryRun = true,
  targetDbName = TARGET_DB_NAME,
} = {}) {
  console.log(`\n======================================================`);
  console.log(`⏪ VYUHOX PAYMENT EVENT INDEX MIGRATION ROLLBACK (DOWN)`);
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (Audit only, no index modifications)' : 'LIVE EXECUTION'}`);
  console.log(`Target Database: ${targetDbName}`);
  console.log(`======================================================\n`);

  const currentDb = mongoose.connection.name;
  if (currentDb !== targetDbName) {
    throw new Error(
      `[DATABASE NAME ASSERTION FAILED] Current connection is to '${currentDb}', expected '${targetDbName}'. Aborting.`
    );
  }

  const paymentEventsCol = mongoose.connection.collection('paymentevents');
  const existingIndexes = await paymentEventsCol.indexes();

  const hasCompoundIndex = existingIndexes.some((idx) => idx.name === 'provider_1_gatewayEventId_1');
  const hasLegacySingleIndex = existingIndexes.some((idx) => idx.name === 'gatewayEventId_1');

  if (isDryRun) {
    console.log('[DRY-RUN] Planned rollback changes:');
    if (hasCompoundIndex) console.log('  - Drop index: provider_1_gatewayEventId_1');
    if (!hasLegacySingleIndex) console.log('  - Re-create index: gatewayEventId_1 { gatewayEventId: 1 } (unique: true)');
    console.log('\n[DRY-RUN COMPLETE] No database modifications were made.\n');
    return { success: true, isDryRun: true };
  }

  if (hasCompoundIndex) {
    console.log(`[ROLLBACK] Dropping compound index 'provider_1_gatewayEventId_1'...`);
    await paymentEventsCol.dropIndex('provider_1_gatewayEventId_1');
    console.log(`  ✓ Dropped compound index`);
  }

  if (!hasLegacySingleIndex) {
    console.log(`[ROLLBACK] Restoring legacy single-field index 'gatewayEventId_1'...`);
    await paymentEventsCol.createIndex(
      { gatewayEventId: 1 },
      { unique: true, background: true, name: 'gatewayEventId_1' }
    );
    console.log(`  ✓ Restored legacy index 'gatewayEventId_1'`);
  }

  console.log(`\n⏪ [ROLLBACK DOWN COMPLETE] Reverted to legacy index configuration.\n`);
  return { success: true, isDryRun: false };
}
