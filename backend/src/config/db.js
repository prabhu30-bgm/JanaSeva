import mongoose from 'mongoose';
import fs from 'fs';
import logger from '../utils/logger.js';

let mongodInstance = null;

export const connectDB = async () => {
  const primaryUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/janaseva';
  const forceInMemory = process.env.USE_IN_MEMORY_DB === 'true';

  if (!forceInMemory) {
    try {
      logger.info(`Attempting connection to MongoDB at: ${primaryUri}`);
      const conn = await mongoose.connect(primaryUri, {
        serverSelectionTimeoutMS: 3000
      });
      logger.info(`MongoDB Connected successfully: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    } catch (err) {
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
    await mongoose.disconnect();
    if (mongodInstance) {
      await mongodInstance.stop();
    }
  } catch (err) {
    logger.error('Error during database disconnect:', err);
  }
};

export default connectDB;
