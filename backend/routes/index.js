import { Router } from 'express';
import { getDatabaseHealth } from '../config/db.js';
import { sendResponse } from '../utils/ApiResponse.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import songRoutes from './song.routes.js';
import artistRoutes from './artist.routes.js';
import albumRoutes from './album.routes.js';
import playlistRoutes from './playlist.routes.js';
import searchRoutes from './search.routes.js';
import socialRoutes from './social.routes.js';
import chatRoutes from './chat.routes.js';
import roomRoutes from './room.routes.js';
import analyticsRoutes from './analytics.routes.js';
import communityRoutes from './community.routes.js';
import adminRoutes from './admin.routes.js';
import notificationRoutes from './notification.routes.js';

const router = Router();

/**
 * GET /api/v1/health
 * Reports backend liveness and live MongoDB Atlas connection status.
 */
router.get('/health', (_req, res) => {
  const database = getDatabaseHealth();
  const isHealthy = database.isConnected;

  return sendResponse(res, {
    statusCode: isHealthy ? 200 : 503,
    message: isHealthy ? 'SonicSpace API is healthy' : 'Database unavailable',
    data: {
      service: 'sonicspace-api',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database,
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/songs', songRoutes);
router.use('/artists', artistRoutes);
router.use('/albums', albumRoutes);
router.use('/playlists', playlistRoutes);
router.use('/search', searchRoutes);
router.use('/social', socialRoutes);
router.use('/chat', chatRoutes);
router.use('/rooms', roomRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/community', communityRoutes);
router.use('/admin', adminRoutes);
router.use('/notifications', notificationRoutes);

export default router;
