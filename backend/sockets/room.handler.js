import { env } from '../config/env.js';
import {
  addTrackToQueue,
  approveQueueItem,
  createRoomMessage,
  executePlaybackCommand,
  getRoomSnapshot,
  joinRoom,
  leaveRoom,
  promoteNextHostIfDisconnected,
  removeQueueItem,
} from '../services/room.service.js';
import {
  cancelHostHandoff,
  computeExpectedPositionMs,
  scheduleHostHandoff,
} from '../services/roomSync.service.js';
import { broadcastFriendPresence } from './presence.handler.js';

/**
 * Registers all real-time collaborative listening room events on an authenticated socket.
 */
export function registerRoomHandlers(io, socket) {
  const userId = String(socket.user._id);
  const joinedRooms = new Set();

  // Clock offset synchronization (NTP-style ping/pong)
  socket.on('room:ping', ({ t0 } = {}, ack) => {
    const serverTime = Date.now();
    const reply = { t0, serverTime };
    if (typeof ack === 'function') ack(reply);
    else socket.emit('room:pong', reply);
  });

  socket.on('room:join', async ({ roomId, roomCode, joinedVia } = {}, ack) => {
    try {
      const room = await joinRoom(userId, { roomId, roomCode, joinedVia });
      const joinMeta = room._joinMeta || { isNewJoin: false, joinedVia: joinedVia || 'lobby' };
      delete room._joinMeta;
      const rid = String(room._id);

      // Host reconnected within grace window -> cancel handoff timer
      if (String(room.host?._id || room.host) === userId) {
        cancelHostHandoff(rid);
      }

      socket.join(`room:${rid}`);
      joinedRooms.add(rid);

      const snapshot = await getRoomSnapshot(userId, rid);
      socket.emit('room:state', snapshot);

      socket.to(`room:${rid}`).emit('room:participant_joined', {
        user: {
          _id: socket.user._id,
          username: socket.user.username,
          displayName: socket.user.displayName,
          avatarUrl: socket.user.avatarUrl,
        },
        joinedVia: joinMeta.joinedVia,
        isNewJoin: joinMeta.isNewJoin,
        participants: room.participants,
      });

      if (joinMeta.isNewJoin && joinMeta.joinedVia !== 'host') {
        const how = joinMeta.joinedVia === 'code' ? 'via room code' : 'from Live Rooms';
        const { message } = await createRoomMessage({
          roomId: rid,
          senderId: userId,
          type: 'system',
          content: `${socket.user.displayName} joined the room ${how}.`,
        }).catch(() => ({ message: null }));
        if (message) {
          io.to(`room:${rid}`).emit('room:chat_message', { message, roomId: rid });
        }
      }

      broadcastFriendPresence(io, userId).catch(() => {});
      ack?.({ ok: true, ...snapshot });
    } catch (err) {
      const errorPayload = { code: err.code || 'ROOM_JOIN_FAILED', message: err.message };
      socket.emit('room:error', errorPayload);
      ack?.({ ok: false, ...errorPayload });
    }
  });

  socket.on('room:leave', async ({ roomId } = {}, ack) => {
    if (!roomId) return;
    try {
      const rid = String(roomId);
      socket.leave(`room:${rid}`);
      joinedRooms.delete(rid);
      cancelHostHandoff(rid);

      const { room, hostChanged } = await leaveRoom(userId, rid, { disconnectOnly: false });
      if (room) {
        io.to(`room:${rid}`).emit('room:participant_left', {
          userId,
          participants: room.participants,
        });
        if (hostChanged) {
          io.to(`room:${rid}`).emit('room:host_changed', {
            ...hostChanged,
            participants: room.participants,
          });
        }
        io.to(`room:${rid}`).emit('room:sync', {
          playbackState: room.playbackState,
          serverTime: Date.now(),
          reason: 'participant_left',
        });
      }

      broadcastFriendPresence(io, userId).catch(() => {});
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:playback_command', async (payload = {}, ack) => {
    const { roomId, action, positionMs, songId, expectedVersion } = payload;
    try {
      const result = await executePlaybackCommand(userId, roomId, {
        action,
        positionMs,
        songId,
        expectedVersion,
      });

      const durationMs = result.playbackState?.currentSong?.durationSec
        ? result.playbackState.currentSong.durationSec * 1000
        : null;

      io.to(`room:${roomId}`).emit('room:sync', {
        playbackState: result.playbackState,
        queue: result.queue,
        expectedPositionMs: computeExpectedPositionMs(result.playbackState, result.serverTime, durationMs),
        serverTime: result.serverTime,
        reason: result.reason,
      });

      ack?.({ ok: true, version: result.playbackState.version });
    } catch (err) {
      // On stale version conflict, immediately resync caller with current authoritative state
      if (err.code === 'STALE_VERSION') {
        const snapshot = await getRoomSnapshot(userId, roomId).catch(() => null);
        if (snapshot) {
          socket.emit('room:state', snapshot);
        }
      }
      const errorPayload = { code: err.code || 'PLAYBACK_ERROR', message: err.message };
      socket.emit('room:error', errorPayload);
      ack?.({ ok: false, ...errorPayload });
    }
  });

  socket.on('room:track_ended', async ({ roomId, version } = {}, ack) => {
    try {
      const result = await executePlaybackCommand(userId, roomId, {
        action: 'next',
        expectedVersion: version,
        fromTrackEnd: true,
      });
      io.to(`room:${roomId}`).emit('room:sync', {
        playbackState: result.playbackState,
        queue: result.queue,
        expectedPositionMs: 0,
        serverTime: result.serverTime,
        reason: 'track_ended',
      });
      ack?.({ ok: true });
    } catch (err) {
      // Ignore stale track_ended events triggered by multiple clients simultaneously
      ack?.({ ok: false, code: err.code || 'TRACK_END_IGNORED' });
    }
  });

  socket.on('room:queue_add', async ({ roomId, songId } = {}, ack) => {
    try {
      const { room, status } = await addTrackToQueue(userId, roomId, songId);
      io.to(`room:${roomId}`).emit('room:queue_updated', {
        queue: room.queue,
        playbackState: room.playbackState,
        serverTime: Date.now(),
      });
      ack?.({ ok: true, status });
    } catch (err) {
      socket.emit('room:error', { code: err.code || 'QUEUE_ERROR', message: err.message });
      ack?.({ ok: false, code: err.code || 'QUEUE_ERROR', message: err.message });
    }
  });

  socket.on('room:queue_remove', async ({ roomId, queueItemId } = {}, ack) => {
    try {
      const room = await removeQueueItem(userId, roomId, queueItemId);
      io.to(`room:${roomId}`).emit('room:queue_updated', {
        queue: room.queue,
        playbackState: room.playbackState,
        serverTime: Date.now(),
      });
      ack?.({ ok: true });
    } catch (err) {
      socket.emit('room:error', { code: err.code || 'QUEUE_ERROR', message: err.message });
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:queue_approve', async ({ roomId, queueItemId } = {}, ack) => {
    try {
      const room = await approveQueueItem(userId, roomId, queueItemId);
      io.to(`room:${roomId}`).emit('room:queue_updated', {
        queue: room.queue,
        playbackState: room.playbackState,
        serverTime: Date.now(),
      });
      ack?.({ ok: true });
    } catch (err) {
      socket.emit('room:error', { code: err.code || 'QUEUE_ERROR', message: err.message });
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('room:chat_send', async (payload = {}, ack) => {
    try {
      const { roomId, clientMessageId, content = '', type = 'text', sharedSongId = null } = payload;
      if (type === 'text' && !String(content).trim()) {
        throw new Error('Message cannot be empty.');
      }
      const { message, deduplicated } = await createRoomMessage({
        roomId,
        senderId: userId,
        clientMessageId,
        type,
        content,
        sharedSongId,
      });

      if (!deduplicated) {
        io.to(`room:${roomId}`).emit('room:chat_message', { message, roomId });
      }
      ack?.({ ok: true, message, deduplicated });
    } catch (err) {
      socket.emit('room:error', { code: err.code || 'ROOM_CHAT_ERROR', message: err.message });
      ack?.({ ok: false, message: err.message });
    }
  });

  socket.on('disconnect', async () => {
    for (const rid of joinedRooms) {
      try {
        const { room } = await leaveRoom(userId, rid, { disconnectOnly: true });
        if (!room) continue;

        io.to(`room:${rid}`).emit('room:participants_updated', {
          participants: room.participants,
        });

        // If the disconnected user is the host, start grace timer before auto-handoff
        if (String(room.host?._id || room.host) === userId) {
          scheduleHostHandoff(rid, env.ROOM_HOST_GRACE_MS, async () => {
            const promoted = await promoteNextHostIfDisconnected(rid, userId);
            if (promoted) {
              io.to(`room:${rid}`).emit('room:host_changed', {
                previousHostId: promoted.previousHostId,
                newHostId: promoted.newHostId,
                participants: promoted.room.participants,
              });
            }
          });
        }
      } catch {
        // Disconnect cleanup must never crash socket loop
      }
    }
    joinedRooms.clear();
  });
}
