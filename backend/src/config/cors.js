const devOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:3002',
  'http://127.0.0.1:3002',
  'http://localhost:5000',
  'http://127.0.0.1:5000'
];

const envOriginSources = [process.env.CLIENT_URL, process.env.ALLOWED_ORIGINS].filter(Boolean);
const configuredOrigins = envOriginSources
  .flatMap((entry) => entry.split(','))
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const isProd = process.env.NODE_ENV === 'production';

// Strictly anchored pattern matching only this project's Vercel production & hash/git preview deployments
const projectVercelPattern = /^https:\/\/jana-seva(-[a-z0-9]+)*-prabhu30-bgm\.vercel\.app$/;

const projectProdOrigins = ['https://jana-seva-dwl2.vercel.app'];

// Preserve localhost origins for local dev; in production allow configured origins + project's Vercel deploys
const allowedOrigins = Array.from(
  new Set(isProd ? [...projectProdOrigins, ...configuredOrigins] : [...devOrigins, ...projectProdOrigins, ...configuredOrigins])
);

export const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without Origin header (server-to-server, Vercel Cron, curl, mobile clients)
    if (!origin) return callback(null, true);
    const normalizedOrigin = origin.replace(/\/+$/, '');
    const isLocalDevOrigin =
      !isProd &&
      (normalizedOrigin.startsWith('http://localhost:') ||
        normalizedOrigin.startsWith('http://127.0.0.1:'));

    if (
      allowedOrigins.includes(normalizedOrigin) ||
      projectVercelPattern.test(normalizedOrigin) ||
      isLocalDevOrigin
    ) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked for origin: ${origin}`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'Idempotency-Key',
    'X-Requested-With',
    'Accept'
  ],
  exposedHeaders: ['Idempotency-Key']
};

export default corsOptions;

