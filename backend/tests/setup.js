import { beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import fs from 'fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDatabase } from '../src/scripts/seed.js';

let mongod = null;

// Enforce test environment variables
process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'true';
process.env.QR_SECRET = 'janaseva_test_qr_secret_key_super_secure_32_chars';
process.env.JWT_SECRET = 'janaseva_test_jwt_secret_key_for_testing';
process.env.FOOD_EXPIRY_THRESHOLD_HOURS = '4';

const defaultBinary = 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(defaultBinary)) {
  process.env.MONGOMS_SYSTEM_BINARY = defaultBinary;
}

beforeAll(async () => {
  // Guard: Fail immediately if someone configured a real non-local database
  if (process.env.MONGODB_URI && !process.env.MONGODB_URI.includes('127.0.0.1') && !process.env.MONGODB_URI.includes('localhost')) {
    throw new Error(`SECURITY CRITICAL GUARD: Tests attempted to connect to non-local database: ${process.env.MONGODB_URI}`);
  }

  if (!mongod) {
    mongod = await MongoMemoryServer.create({
      binary: {
        systemBinary: fs.existsSync(defaultBinary) ? defaultBinary : undefined
      },
      instance: {
        storageEngine: 'wiredTiger'
      }
    });

    const uri = mongod.getUri();
    process.env.MONGODB_URI = uri;

    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
    }
  }

  // Seed baseline fixtures for hermetic test execution
  await seedDatabase();
}, 60000);

afterAll(async () => {
  // Teardown handled when process exits or test runner stops
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongod) {
    await mongod.stop();
  }
});
