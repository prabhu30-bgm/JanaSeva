import mongoose from 'mongoose';
import fs from 'fs';
import logger from '../utils/logger.js';

let mongodInstance = null;

function maskMongoUri(uri) {
  return String(uri || '').replace(/(:\/\/[^:]+:)([^@]+)(@)/, '$1***$3');
}

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Safety guard against connecting to live database in test mode
  if (process.env.NODE_ENV === 'test') {
    if (process.env.MONGODB_URI && !process.env.MONGODB_URI.includes('127.0.0.1') && !process.env.MONGODB_URI.includes('localhost')) {
      throw new Error(`CRITICAL GUARD: Test attempted to connect to non-local MongoDB URI: ${maskMongoUri(process.env.MONGODB_URI)}`);
    }
  }

  const primaryUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/janaseva';
  const forceInMemory = process.env.USE_IN_MEMORY_DB === 'true' || process.env.NODE_ENV === 'test';
  const isSrvAtlas = primaryUri.startsWith('mongodb+srv://');

  if (!forceInMemory) {
    try {
      logger.info(`Attempting connection to MongoDB at: ${maskMongoUri(primaryUri)}`);
      const conn = await mongoose.connect(primaryUri, {
        serverSelectionTimeoutMS: isSrvAtlas ? 15000 : 3000
      });
      logger.info(`MongoDB Connected successfully: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    } catch (err) {
      if (process.env.NODE_ENV === 'production') {
        logger.error(`Failed to connect to production MongoDB: ${err.message}`);
        throw err;
      }
      logger.warn(`Could not connect to external MongoDB: ${err.message}`);
      logger.info('Falling back to embedded in-memory MongoDB server for seamless zero-config execution...');
    }
  }

  // Fallback to MongoMemoryServer
  try {
    const defaultBinary = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';
    if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(defaultBinary)) {
      process.env.MONGOMS_SYSTEM_BINARY = defaultBinary;
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongodInstance = await MongoMemoryServer.create({
      binary: {
        systemBinary: fs.existsSync(defaultBinary) ? defaultBinary : undefined
      },
      instance: {
        storageEngine: 'wiredTiger'
      }
    });
    const inMemoryUri = mongodInstance.getUri();
    const conn = await mongoose.connect(inMemoryUri);
    logger.info(`Embedded MongoDB Memory Server connected: ${inMemoryUri}`);
    return conn;
  } catch (memErr) {
    logger.error('Failed to initialize MongoDB connection:', memErr);
    throw memErr;
  }
};

export const disconnectDB = async () => {
  try {
    if (process.env.NODE_ENV === 'test') {
      // In test mode, global test setup handles teardown
      return;
    }
    await mongoose.disconnect();
    if (mongodInstance) {
      await mongodInstance.stop();
    }
  } catch (err) {
    logger.error('Error during database disconnect:', err);
  }
};

export default connectDB;
