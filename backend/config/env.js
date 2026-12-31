import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const FORBIDDEN_DB_HOSTS = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'];

/**
 * Validates that a MongoDB URI strictly targets a remote MongoDB Atlas cluster.
 * Rejects empty values, localhost/loopback addresses, and placeholder URIs.
 */
export function validateAtlasUri(uri, label = 'MONGODB_URI') {
  if (!uri || typeof uri !== 'string' || !uri.trim()) {
    throw new Error(`${label} is required and must point to a MongoDB Atlas cloud cluster.`);
  }

  const trimmed = uri.trim();

  if (trimmed.includes('<username>') || trimmed.includes('<password>') || trimmed.includes('<cluster-url>')) {
    throw new Error(`${label} still contains template placeholders. Replace them with real Atlas credentials.`);
  }

  if (!trimmed.startsWith('mongodb+srv://') && !trimmed.startsWith('mongodb://')) {
    throw new Error(`${label} must start with "mongodb+srv://" (recommended for MongoDB Atlas).`);
  }

  const lower = trimmed.toLowerCase();
  const hasForbiddenHost = FORBIDDEN_DB_HOSTS.some((host) =>
    lower.includes(`@${host}`) || lower.includes(`//${host}:`) || lower.includes(`//${host}/`)
  );

  if (hasForbiddenHost) {
    throw new Error(
      `${label} points to a local database host. Local MongoDB is forbidden; use MongoDB Atlas Cloud Cluster exclusively.`
    );
  }

  if (!trimmed.startsWith('mongodb+srv://')) {
    // Allow standard mongodb:// only if it clearly targets Atlas *.mongodb.net hosts (e.g., non-SRV fallback)
    if (!lower.includes('.mongodb.net')) {
      throw new Error(
        `${label} must target a MongoDB Atlas cluster (*.mongodb.net) using mongodb+srv://.`
      );
    }
  }

  return trimmed;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().optional(),
  MONGODB_TEST_URI: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  ROOM_HOST_GRACE_MS: z.coerce.number().int().positive().default(30000),
  ROOM_EMPTY_PAUSE_ENABLED: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

const rawOrigins = parsed.data.ALLOWED_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (!rawOrigins.includes(parsed.data.CLIENT_URL)) {
  rawOrigins.push(parsed.data.CLIENT_URL);
}

export const env = {
  ...parsed.data,
  IS_PROD: parsed.data.NODE_ENV === 'production',
  IS_TEST: parsed.data.NODE_ENV === 'test',
  CORS_ORIGINS: [...new Set(rawOrigins)],
};

/**
 * Strict startup validation executed by server.js before opening sockets or accepting traffic.
 */
export function assertServerEnv() {
  validateAtlasUri(env.MONGODB_URI, 'MONGODB_URI');

  if (env.IS_PROD) {
    if (!env.JWT_ACCESS_SECRET || env.JWT_ACCESS_SECRET.length < 32) {
      throw new Error('JWT_ACCESS_SECRET must be at least 32 characters in production.');
    }
    if (!env.JWT_REFRESH_SECRET || env.JWT_REFRESH_SECRET.length < 32) {
      throw new Error('JWT_REFRESH_SECRET must be at least 32 characters in production.');
    }
    if (env.CLIENT_URL.includes('localhost')) {
      throw new Error('CLIENT_URL must not point to localhost in production.');
    }
  }
}
