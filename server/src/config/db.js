import mongoose from 'mongoose';
import env from './env.js';

let memoryServer = null;

/**
 * Connect to MongoDB using MONGODB_URI, or an in-memory MongoDB server when
 * USE_MEMORY_DB=true (useful for local evaluation without a local mongod service).
 */
export async function connectDB(uriOverride) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = uriOverride || env.mongodbUri;

  if (!uriOverride && env.useMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('Connected to in-memory MongoDB instance for development.');
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

/**
 * Close Mongoose connection and stop in-memory server if running.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
