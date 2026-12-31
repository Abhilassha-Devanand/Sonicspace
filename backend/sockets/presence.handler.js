import User from '../models/User.js';

/**
 * Multi-tab safe presence tracking: userId -> Set<socketId>
 */
const activeUserSockets = new Map();

export function addUserSocket(userId, socketId) {
  const uid = String(userId);
  const existing = activeUserSockets.get(uid) || new Set();
  const wasOffline = existing.size === 0;
  existing.add(socketId);
  activeUserSockets.set(uid, existing);
  return wasOffline;
}

export function removeUserSocket(userId, socketId) {
  const uid = String(userId);
  const existing = activeUserSockets.get(uid);
  if (!existing) return true;
  existing.delete(socketId);
  if (existing.size === 0) {
    activeUserSockets.delete(uid);
    return true;
  }
  return false;
}

export function isUserOnline(userId) {
  return (activeUserSockets.get(String(userId))?.size || 0) > 0;
}

export async function broadcastFriendPresence(io, userId, overrides = {}) {
  const user = await User.findById(userId)
    .select('_id friends privacy presence')
    .populate({
      path: 'presence.currentSong',
      select: 'title coverImageUrl artist durationSec',
      populate: { path: 'artist', select: 'name' },
    })
    .populate('presence.currentRoom', 'name roomCode isPrivate status')
    .lean();

  if (!user || !user.friends?.length) return;

  const showActivity = user.privacy?.showActivity !== false;
  const payload = {
    userId: String(user._id),
    isOnline: overrides.isOnline ?? user.presence?.isOnline ?? false,
    lastActiveAt: overrides.lastActiveAt ?? user.presence?.lastActiveAt ?? new Date(),
    currentSong: showActivity ? overrides.currentSong ?? user.presence?.currentSong ?? null : null,
    currentRoom: showActivity ? overrides.currentRoom ?? user.presence?.currentRoom ?? null : null,
  };

  for (const friendId of user.friends) {
    io.to(`user:${String(friendId)}`).emit('presence:friend_status', payload);
  }
}

export function registerPresenceHandlers(io, socket) {
  const userId = socket.user._id;

  socket.on('presence:update_activity', async (payload = {}) => {
    try {
      const update = { 'presence.activityUpdatedAt': new Date() };
      if (payload.songId !== undefined) update['presence.currentSong'] = payload.songId || null;
      if (payload.roomId !== undefined) update['presence.currentRoom'] = payload.roomId || null;
      await User.updateOne({ _id: userId }, { $set: update });
      await broadcastFriendPresence(io, userId);
    } catch (err) {
      socket.emit('presence:error', { message: err.message });
    }
  });
}
