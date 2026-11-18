import mongoose from 'mongoose';

export const connectDB = async () => {
  const isTest = process.env.NODE_ENV === 'test';
  let uri;
  if (isTest) {
    uri = process.env.TEST_MONGODB_URI?.includes('27018')
      ? process.env.TEST_MONGODB_URI
      : 'mongodb://127.0.0.1:27018/vyuhox_test?replicaSet=rsTest&directConnection=true';
  } else {
    uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/vyuhox';
  }

  if (isTest) {
    // Strict isolation guard: reject any URI pointing to cloud Atlas or not containing vyuhox_test
    if (uri.includes('mongodb.net') || !uri.includes('vyuhox_test')) {
      const sanitizedUri = uri.replace(/:[^:@]+@/, ':****@');
      throw new Error(
        `[CRITICAL TEST ISOLATION FAILURE] Test environment (NODE_ENV=test) cannot connect to non-test URI: ${sanitizedUri}. Must be local 'vyuhox_test'.`
      );
    }
  }

  try {
    const conn = await mongoose.connect(uri);
    if (isTest && conn.connection.name !== 'vyuhox_test') {
      await mongoose.disconnect();
      throw new Error(
        `[CRITICAL TEST ISOLATION FAILURE] Test server connected to '${conn.connection.name}' instead of 'vyuhox_test'. Disconnected immediately.`
      );
    }
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.error(`[MongoDB Error] Connection failed: ${error.message}`);
    if (isTest) {
      // Test environment MUST fail closed! Never run test server without database connection.
      throw error;
    }
    return null;
  }
};
