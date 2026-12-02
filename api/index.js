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

export default async function handler(req, res) {
  try {
    // Restore original /api/... path when routed via vercel.json rewrite (?__path=...)
    if (req.url && req.url.includes('__path=')) {
      const parsed = new URL(req.url, 'http://localhost');
      const targetPath = parsed.searchParams.get('__path');
      parsed.searchParams.delete('__path');
      const remainingQs = parsed.searchParams.toString();
      if (targetPath) {
        req.url = remainingQs ? `${targetPath}?${remainingQs}` : targetPath;
      }
    }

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
