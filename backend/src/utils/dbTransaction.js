import mongoose from 'mongoose';
import logger from './logger.js';

let supportsTransactions = null;

/**
 * Runs an operation inside a MongoDB ACID transaction when supported (replica set / mongos).
 * On standalone MongoDB instances where multi-document transactions are unsupported,
 * executes `work(null, registerCompensation)` and automatically runs LIFO compensations on failure.
 */
export async function runWithTransaction(work) {
  const compensations = [];
  const registerCompensation = (fn) => {
    if (typeof fn === 'function') {
      compensations.push(fn);
    }
  };

  if (supportsTransactions === false) {
    try {
      return await work(null, registerCompensation);
    } catch (err) {
      await runCompensations(compensations);
      throw err;
    }
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session, () => {});
    });
    supportsTransactions = true;
    return result;
  } catch (err) {
    const msg = err?.message || '';
    const isStandaloneUnsupported =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('Sessions are not supported') ||
      msg.includes('replica set');

    if (isStandaloneUnsupported) {
      supportsTransactions = false;
      logger.warn('[DB] Standalone MongoDB detected; falling back to atomic conditional writes with compensation.');
      try {
        return await work(null, registerCompensation);
      } catch (innerErr) {
        await runCompensations(compensations);
        throw innerErr;
      }
    }

    throw err;
  } finally {
    await session.endSession();
  }
}

async function runCompensations(compensations) {
  for (let i = compensations.length - 1; i >= 0; i--) {
    try {
      await compensations[i]();
    } catch (compErr) {
      logger.error(`[DB] Compensation rollback failed: ${compErr.message}`);
    }
  }
}

export default {
  runWithTransaction
};
