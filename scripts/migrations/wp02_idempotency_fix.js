/**
 * Migration Script: WP-02 Idempotency Index & TTL Fix
 *
 * 1. Cleans existing SanjayaAction documents by unsetting null/empty idempotencyKey values.
 * 2. Drops legacy defective sparse index (workspaceId_1_idempotencyKey_1).
 * 3. Builds safe compound partial index with { idempotencyKey: { $type: "string", $gt: "" } }.
 * 4. Ensures expiresAt TTL index (expireAfterSeconds: 0).
 */

import mongoose from 'mongoose';

const MONGODB_URI =
  process.env.TEST_MONGODB_URI ||
  process.env.MONGODB_URI ||
  'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

async function runMigration() {
  console.log('========================================================================');
  console.log('🔄 RUNNING WP-02 IDEMPOTENCY & TTL INDEX MIGRATION');
  console.log(`🎯 Target DB: ${MONGODB_URI.split('@')[1] || MONGODB_URI}`);
  console.log('========================================================================');

  try {
    await mongoose.connect(MONGODB_URI);
    const db = mongoose.connection.db;
    const coll = db.collection('sanjayaactions');

    // 1. Data Normalization: Unset null or empty string idempotency keys
    const unsetResult = await coll.updateMany(
      { $or: [{ idempotencyKey: null }, { idempotencyKey: '' }] },
      { $unset: { idempotencyKey: '' } }
    );
    console.log(`[Normalization] Cleaned ${unsetResult.modifiedCount} documents with null/empty idempotencyKey.`);

    // 2. Drop legacy sparse index if present
    const existingIndexes = await coll.indexes();
    console.log('[Index Audit] Existing indexes:', existingIndexes.map((idx) => idx.name));

    for (const idx of existingIndexes) {
      if (idx.name === 'workspaceId_1_idempotencyKey_1' || idx.name === 'idempotencyKey_1') {
        try {
          await coll.dropIndex(idx.name);
          console.log(`[Index Migration] Dropped legacy index '${idx.name}'.`);
        } catch (dropErr) {
          console.warn(`[Index Migration Warning] Could not drop ${idx.name}:`, dropErr.message);
        }
      }
    }

    // 3. Create new partial compound unique index
    const partialIndexName = await coll.createIndex(
      { workspaceId: 1, idempotencyKey: 1 },
      {
        unique: true,
        partialFilterExpression: { idempotencyKey: { $type: 'string', $gt: '' } },
        name: 'idx_workspace_idempotencyKey_unique',
      }
    );
    console.log(`[Index Migration] Created robust partial unique index '${partialIndexName}'.`);

    // 4. Ensure expiresAt TTL index exists
    const ttlIndexName = await coll.createIndex(
      { expiresAt: 1 },
      {
        expireAfterSeconds: 0,
        name: 'idx_sanjayaaction_expiresAt_ttl',
        partialFilterExpression: { expiresAt: { $type: 'date' } },
      }
    );
    console.log(`[Index Migration] Configured expiresAt TTL index '${ttlIndexName}'.`);

    // 5. Verify final index inventory
    const finalIndexes = await coll.indexes();
    console.log('[Verification] Final indexes:', finalIndexes.map((idx) => idx.name));
    console.log('========================================================================');
    console.log('✅ WP-02 IDEMPOTENCY & TTL INDEX MIGRATION COMPLETED SUCCESSFULLY');
    console.log('========================================================================');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runMigration();
