import { env } from './env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Shared origin checker for both Express CORS middleware and Socket.IO.
 */
export function isOriginAllowed(origin) {
  // Allow non-browser clients (curl, health checks, server-to-server) with no Origin header
  if (!origin) return true;
  return env.CORS_ORIGINS.includes(origin);
}

export const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new ApiError(403, `Origin "${origin}" is not allowed by CORS policy.`, 'CORS_FORBIDDEN'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining'],
  maxAge: 86400,
};

export const socketCorsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin "${origin}" is not allowed by Socket.IO CORS policy.`));
  },
  credentials: true,
  methods: ['GET', 'POST'],
};
