import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import { MEDIA_ROOT } from './config/storage.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import apiRouter from './routes/index.js';

const app = express();

// Trust Railway reverse proxy so rate limiters and secure cookies work accurately
app.set('trust proxy', 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Strict CORS allowlist
app.use(cors(corsOptions));

// Parsing & compression
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(compression());

// Request logging (silenced during automated tests)
if (!env.IS_TEST) {
  app.use(morgan(env.IS_PROD ? 'combined' : 'dev'));
}

// Serve local development media uploads with HTTP Range support (disabled in prod)
if (!env.IS_PROD) {
  app.use(
    '/media',
    express.static(MEDIA_ROOT, {
      acceptRanges: true,
      index: false,
      dotfiles: 'ignore',
      maxAge: '1h',
    })
  );
}

// Root informational endpoint
app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'SonicSpace API — Listen together. Connect through music.',
    version: 'v1',
    health: '/api/v1/health',
  });
});

// Versioned API routes with general rate limiting
app.use('/api/v1', apiLimiter, apiRouter);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
