import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Workspace } from '../src/models/Workspace.js';
import { User } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';
import { Lead } from '../src/models/Lead.js';

export const TEST_MONGODB_URI = process.env.TEST_MONGODB_URI?.includes('27018')
  ? process.env.TEST_MONGODB_URI
  : 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';

export const FIXTURES = {
  USER_A_ID: '6ae58c88b07f74decd648b82',
  WS_A_ID: '6ae58c87b07f74decd648b7e',
  USER_B_ID: '6ae58f12b07f74decd648c05',
  WS_B_ID: '6ae58f11b07f74decd648c01',
  PRIMARY_SUPERADMIN_ID: '6ae58c88b07f74decd648b99',
  SECONDARY_SUPERADMIN_ID: '6ae58c88b07f74decd648b9a',
  LEAD_A_ID: '6ae58c88b07f74decd648ba1',
  LEAD_B_ID: '6ae58f12b07f74decd648bb2',
};

export async function connectTestDb() {
  if (TEST_MONGODB_URI.includes('mongodb.net') || !TEST_MONGODB_URI.includes('vyuhox_test')) {
    throw new Error(
      `CRITICAL TEST ISOLATION FAILURE: TEST_MONGODB_URI cannot point to non-test or cloud database: ${TEST_MONGODB_URI.replace(/:[^:@]+@/, ':****@')}`
    );
  }

  if (mongoose.connection.readyState === 1) {
    if (mongoose.connection.name !== 'vyuhox_test') {
      throw new Error(`CRITICAL TEST ISOLATION FAILURE: Connected to '${mongoose.connection.name}' instead of 'vyuhox_test'! Aborting.`);
    }
    return mongoose.connection;
  }

  await mongoose.connect(TEST_MONGODB_URI);
  if (mongoose.connection.name !== 'vyuhox_test') {
    await mongoose.disconnect();
    throw new Error(`CRITICAL TEST ISOLATION FAILURE: Connected to '${mongoose.connection.name}' instead of 'vyuhox_test'! Aborting.`);
  }

  return mongoose.connection;
}

export async function seedTestFixtures() {
  await connectTestDb();

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('TestPassword123!', salt);

  // 1. Workspace A
  await Workspace.findByIdAndUpdate(
    FIXTURES.WS_A_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.WS_A_ID),
        name: 'Toran Invites',
        domain: 'toraninvites.test',
        slug: 'toran-invites',
        industry: 'Luxury Invitations',
        operatingMode: 'AI_COMPANY',
        ownerEmail: 'owner-a@test.com',
        ownerName: 'Toran Lead',
      },
    },
    { upsert: true }
  );

  // 2. User A
  await User.findByIdAndUpdate(
    FIXTURES.USER_A_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.USER_A_ID),
        name: 'Toran Founder',
        email: 'owner-a@test.com',
        passwordHash,
        role: 'workspace_owner',
        workspaceId: new mongoose.Types.ObjectId(FIXTURES.WS_A_ID),
        isActive: true,
        tokenVersion: 0,
        isPrimarySuperAdmin: false,
      },
    },
    { upsert: true }
  );

  // 3. Workspace B
  await Workspace.findByIdAndUpdate(
    FIXTURES.WS_B_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.WS_B_ID),
        name: 'Alaya Katha',
        domain: 'alayakatha.test',
        slug: 'alaya-katha',
        industry: 'D2C Apparel',
        operatingMode: 'TOOL',
        ownerEmail: 'owner-b@test.com',
        ownerName: 'Alaya Lead',
      },
    },
    { upsert: true }
  );

  // 4. User B
  await User.findByIdAndUpdate(
    FIXTURES.USER_B_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.USER_B_ID),
        name: 'Alaya Founder',
        email: 'owner-b@test.com',
        passwordHash,
        role: 'workspace_owner',
        workspaceId: new mongoose.Types.ObjectId(FIXTURES.WS_B_ID),
        isActive: true,
        tokenVersion: 0,
        isPrimarySuperAdmin: false,
      },
    },
    { upsert: true }
  );

  // 5. Primary Super Admin (sole active primary superadmin)
  await User.findByIdAndUpdate(
    FIXTURES.PRIMARY_SUPERADMIN_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.PRIMARY_SUPERADMIN_ID),
        name: 'Super Admin',
        email: 'admin@vyuhox.ai',
        passwordHash,
        role: 'superadmin',
        workspaceId: new mongoose.Types.ObjectId(FIXTURES.WS_A_ID),
        isActive: true,
        tokenVersion: 0,
        isPrimarySuperAdmin: true,
      },
    },
    { upsert: true }
  );

  // 6. Secondary Super Admin (ordinary superadmin, NOT primary)
  await User.findByIdAndUpdate(
    FIXTURES.SECONDARY_SUPERADMIN_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.SECONDARY_SUPERADMIN_ID),
        name: 'Secondary Admin',
        email: 'secondary-admin@test.vyuhox.ai',
        passwordHash,
        role: 'superadmin',
        workspaceId: new mongoose.Types.ObjectId(FIXTURES.WS_A_ID),
        isActive: true,
        tokenVersion: 0,
        isPrimarySuperAdmin: false,
      },
    },
    { upsert: true }
  );

  // 7. Wallets
  await Wallet.findOneAndUpdate(
    { workspaceId: FIXTURES.WS_A_ID },
    { $set: { workspaceId: FIXTURES.WS_A_ID, balanceUSD: 500.0, transactions: [] } },
    { upsert: true }
  );
  await Wallet.findOneAndUpdate(
    { workspaceId: FIXTURES.WS_B_ID },
    { $set: { workspaceId: FIXTURES.WS_B_ID, balanceUSD: 500.0, transactions: [] } },
    { upsert: true }
  );

  // 8. Leads
  await Lead.findByIdAndUpdate(
    FIXTURES.LEAD_A_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.LEAD_A_ID),
        workspaceId: new mongoose.Types.ObjectId(FIXTURES.WS_A_ID),
        name: 'Lead A User',
        email: 'leada@test.com',
        phone: '+14155550101',
        stage: 'Identified',
        score: 10,
      },
    },
    { upsert: true }
  );
  await Lead.findByIdAndUpdate(
    FIXTURES.LEAD_B_ID,
    {
      $set: {
        _id: new mongoose.Types.ObjectId(FIXTURES.LEAD_B_ID),
        workspaceId: new mongoose.Types.ObjectId(FIXTURES.WS_B_ID),
        name: 'Lead B User',
        email: 'leadb@test.com',
        phone: '+14155550102',
        stage: 'Identified',
        score: 10,
      },
    },
    { upsert: true }
  );

  // Ensure schema indexes (including partial unique index on isPrimarySuperAdmin) are built on test db
  await User.createIndexes();
}
