import 'dotenv/config';
import app from '../src/app.js';
import connectDB from '../src/config/db.js';
import { autoSeedIfEmpty } from '../src/scripts/seed.js';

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

async function ensureReady() {
  await connectDB();
  if (process.env.AUTO_SEED_ON_BOOT !== 'false') {
    await autoSeedIfEmpty();
  }
}

export default async function handler(req, res) {
  try {
    normalizeApiUrl(req);
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[Vercel Backend Handler] Initialization failure:', err?.message || err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: false,
        error: {
          message: 'Backend service unavailable. Verify MONGODB_URI and required environment variables.',
          code: 'SERVER_INIT_ERROR'
        }
      })
    );
  }
}
