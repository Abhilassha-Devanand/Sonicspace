import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getAccessSecret } from '../middleware/auth.middleware.js';
import {
  addUserSocket,
  broadcastFriendPresence,
  registerPresenceHandlers,
  removeUserSocket,
} from './presence.handler.js';
import { registerChatHandlers } from './chat.handler.js';
import { registerRoomHandlers } from './room.handler.js';

/**
 * Attaches JWT authentication middleware and mounts all real-time domain handlers.
 */
export function initializeSocketIO(io) {
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null);

      if (!token) {
        return next(new Error('AUTH_TOKEN_MISSING'));
      }

      const payload = jwt.verify(token, getAccessSecret());
      if (payload.type !== 'access' || !payload.sub) {
        return next(new Error('INVALID_TOKEN'));
      }

      const user = await User.findById(payload.sub)
        .select('_id username displayName avatarUrl role accountStatus friends privacy')
        .lean();

      if (!user) {
        return next(new Error('USER_NOT_FOUND'));
      }
      if (user.accountStatus === 'suspended') {
        return next(new Error('ACCOUNT_SUSPENDED'));
      }

      socket.user = user;
      return next();
    } catch (err) {
      return next(new Error(err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);

    // Register all event handlers synchronously BEFORE any async DB calls so events
    // emitted immediately on client "connect" (e.g. room:join, chat:join) are never missed.
    registerPresenceHandlers(io, socket);
    registerChatHandlers(io, socket);
    registerRoomHandlers(io, socket);

    const cameOnline = addUserSocket(userId, socket.id);
    if (cameOnline) {
      User.updateOne(
        { _id: userId },
        { $set: { 'presence.isOnline': true, 'presence.lastActiveAt': new Date() } }
      )
        .then(() => {
          // Guard against quick connect/disconnect races leaving stale online state
          if (socket.connected) {
            return broadcastFriendPresence(io, userId, { isOnline: true });
          }
          return null;
        })
        .catch(() => {});
    }

    socket.on('disconnect', () => {
      const wentOffline = removeUserSocket(userId, socket.id);
      if (wentOffline) {
        const now = new Date();
        User.updateOne(
          { _id: userId },
          {
            $set: {
              'presence.isOnline': false,
              'presence.lastActiveAt': now,
            },
          }
        )
          .then(() => broadcastFriendPresence(io, userId, { isOnline: false, lastActiveAt: now }))
          .catch(() => {});
      }
    });
  });
}
