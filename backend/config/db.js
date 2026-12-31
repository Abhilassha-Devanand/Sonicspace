import dns from 'node:dns';
import mongoose from 'mongoose';
import { env, validateAtlasUri } from './env.js';

// On some Windows networks, Node's c-ares resolver defaults to loopback (127.0.0.1),
// which refuses _mongodb._tcp SRV lookups for Atlas URIs. Fall back to public DNS
// only when every configured resolver is a loopback address.
function ensureSrvDnsResolver() {
  const servers = dns.getServers();
  const onlyLoopback =
    servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1');
  if (onlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

mongoose.set('strictQuery', true);

const STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    const { host, name } = mongoose.connection;
    console.log(`[Atlas] Connected to MongoDB Atlas database "${name}" (${host})`);
  });

  mongoose.connection.on('error', (err) => {
    console.error('[Atlas] MongoDB Atlas connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[Atlas] Disconnected from MongoDB Atlas.');
  });
}

/**
 * Establishes a TLS connection exclusively to MongoDB Atlas Cloud Cluster.
 * Throws immediately if URI is missing, local, malformed, or unreachable.
 */
export async function connectDB(uriOverride) {
  const targetUri = uriOverride ?? env.MONGODB_URI;
  const validatedUri = validateAtlasUri(targetUri, uriOverride ? 'MONGODB_TEST_URI' : 'MONGODB_URI');

  if (validatedUri.startsWith('mongodb+srv://')) {
    ensureSrvDnsResolver();
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(validatedUri, {
      dbName: env.IS_TEST ? undefined : 'sonicspace',
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      maxPoolSize: 20,
      minPoolSize: 2,
      retryWrites: true,
      w: 'majority',
    });

    // Verify cluster responds to ping command before declaring ready
    await mongoose.connection.db.admin().ping();
    return mongoose.connection;
  } catch (err) {
    // Ensure failed connections never leave partial sockets open
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect().catch(() => {});
    }
    throw new Error(`Failed to connect to MongoDB Atlas: ${err.message}`);
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseHealth() {
  const readyState = mongoose.connection.readyState;
  return {
    status: STATE_LABELS[readyState] ?? 'unknown',
    isConnected: readyState === 1,
    database: readyState === 1 ? mongoose.connection.name : null,
  };
}
