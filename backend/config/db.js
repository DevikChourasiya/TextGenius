const mongoose = require('mongoose');

const DEFAULT_MONGODB_URI = 'mongodb://127.0.0.1:27017/textgenius';

/**
 * Connects to MongoDB using Mongoose.
 * Uses MONGODB_URI environment variable or falls back to local MongoDB default.
 */
async function connectDB(uriOverride) {
  const mongoUri = uriOverride || process.env.MONGODB_URI || DEFAULT_MONGODB_URI;

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn.connection;
  } catch (error) {
    console.error(`[MongoDB] Connection error: ${error.message}`);
    throw error;
  }
}

/**
 * Returns true if Mongoose currently has an active connection.
 */
function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

/**
 * Gracefully disconnects from MongoDB.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  isDatabaseConnected,
};
