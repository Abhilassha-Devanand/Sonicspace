import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import app from './app.js';
import { env, assertServerEnv } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { socketCorsOptions } from './config/cors.js';
import { initializeSocketIO } from './sockets/index.js';
import { clearAllHostTimers } from './services/roomSync.service.js';

let server;
let io;

async function startServer() {
  // 1. Fail fast if required env vars or Atlas URI constraints are violated
  assertServerEnv();

  // 2. Establish MongoDB Atlas connection BEFORE binding port or accepting traffic
  await connectDB();

  // 3. Create shared HTTP + Socket.IO server
  server = http.createServer(app);
  io = new SocketIOServer(server, {
    cors: socketCorsOptions,
    pingTimeout: 25000,
    pingInterval: 10000,
  });

  // Expose io on app for REST controllers that emit real-time notifications
  app.set('io', io);

  // Mount JWT socket middleware & domain event handlers
  initializeSocketIO(io);

  server.listen(env.PORT, () => {
    console.log(`[Server] SonicSpace API listening on port ${env.PORT} (${env.NODE_ENV})`);
    console.log(`[Server] Health check: http://localhost:${env.PORT}/api/v1/health`);
  });
}

async function shutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
  clearAllHostTimers();

  const closeTasks = [];
  if (io) {
    closeTasks.push(new Promise((resolve) => io.close(() => resolve())));
  }
  if (server) {
    closeTasks.push(new Promise((resolve) => server.close(() => resolve())));
  }

  await Promise.all(closeTasks);
  await disconnectDB();
  console.log('[Server] Shutdown complete.');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[Fatal] Unhandled Promise Rejection:', reason);
  shutdown('unhandledRejection').catch(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  console.error('[Fatal] Uncaught Exception:', err);
  process.exit(1);
});

startServer().catch((err) => {
  console.error('[Startup Failed] Server will NOT start:', err.message);
  process.exit(1);
});
