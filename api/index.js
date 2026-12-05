import app from '../backend/src/app.js';
import connectDB from '../backend/src/config/db.js';
import { autoSeedIfEmpty } from '../backend/src/scripts/seed.js';
import { releaseExpiredReservations } from '../backend/src/services/reservationService.js';

let bootPromise = null;
let lastSweepAt = 0;

async function ensureInitialized() {
  if (!bootPromise) {
    bootPromise = (async () => {
      await connectDB();
      await autoSeedIfEmpty();
    })().catch((err) => {
      bootPromise = null;
      throw err;
    });
  }
  await bootPromise;

  const now = Date.now();
  if (now - lastSweepAt > 30000) {
    lastSweepAt = now;
    releaseExpiredReservations().catch(() => {});
  }
}

function normalizeApiUrl(req) {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://localhost');

  let targetPath = parsed.searchParams.get('__path');
  if (targetPath) {
    parsed.searchParams.delete('__path');
  } else {
    targetPath = parsed.pathname;
  }

  if (!targetPath.startsWith('/')) {
    targetPath = `/${targetPath}`;
  }
  if (targetPath === '/api/index' && req.headers['x-vercel-original-url']) {
    const orig = new URL(String(req.headers['x-vercel-original-url']), 'http://localhost');
    targetPath = orig.pathname;
  }
  if (targetPath !== '/api' && !targetPath.startsWith('/api/')) {
    targetPath = `/api${targetPath}`;
  }

  const remainingQs = parsed.searchParams.toString();
  req.url = remainingQs ? `${targetPath}?${remainingQs}` : targetPath;
}

export default async function handler(req, res) {
  try {
    normalizeApiUrl(req);
    await ensureInitialized();
    return app(req, res);
  } catch (err) {
    console.error('[Vercel API Handler] Request initialization failed:', err?.message || err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: false,
        error: {
          message: 'Backend initialization failed. Verify MONGODB_URI and environment variables in Vercel.',
          code: 'SERVER_INIT_ERROR'
        }
      })
    );
  }
}
