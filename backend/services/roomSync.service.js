import { ApiError } from '../utils/ApiError.js';

/**
 * Pure server-authoritative position calculator.
 * Given a room's playbackState and the current server timestamp, computes the
 * exact expected playback position in milliseconds.
 */
export function computeExpectedPositionMs(playbackState, nowMs = Date.now(), maxDurationMs = null) {
  if (!playbackState) return 0;
  const basePos = Math.max(0, Number(playbackState.positionMs) || 0);
  if (playbackState.status !== 'playing') {
    return maxDurationMs !== null ? Math.min(basePos, maxDurationMs) : basePos;
  }

  const lastSyncMs = playbackState.lastSyncAt
    ? new Date(playbackState.lastSyncAt).getTime()
    : nowMs;
  const elapsedMs = Math.max(0, nowMs - lastSyncMs);
  const computed = basePos + elapsedMs;
  return maxDurationMs !== null ? Math.min(computed, maxDurationMs) : computed;
}

/**
 * Checks whether a user holds playback control permissions in a room.
 */
export function canControlPlayback(room, userId) {
  const uid = String(userId);
  if (String(room.host?._id || room.host) === uid) return true;
  if (!room.settings?.allowCoHostControl) return false;

  const participant = (room.participants || []).find(
    (p) => String(p.user?._id || p.user) === uid
  );
  return participant?.role === 'host' || participant?.role === 'cohost';
}

/**
 * Selects the deterministic next host when the current host leaves or exceeds grace window.
 * Priority: earliest-joined connected cohost -> earliest-joined connected listener -> null.
 */
export function selectNextHost(room, excludedUserId) {
  const excluded = String(excludedUserId);
  const candidates = (room.participants || []).filter(
    (p) => p.isConnected && String(p.user?._id || p.user) !== excluded
  );

  if (candidates.length === 0) return null;

  const cohosts = candidates
    .filter((p) => p.role === 'cohost')
    .sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt));

  if (cohosts.length > 0) return cohosts[0];

  const listeners = candidates.sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt));
  return listeners[0];
}

/**
 * Pure state transition function for server-authoritative playback commands.
 * Throws ApiError on permission denial or stale version conflict.
 *
 * Returns { playbackState, queue, history, reason } ready to persist on ListeningRoom.
 */
export function applyPlaybackTransition(room, userId, command, { nowMs = Date.now(), songDurationMs = null } = {}) {
  const { action, positionMs, songId, expectedVersion } = command;

  if (!canControlPlayback(room, userId)) {
    throw ApiError.forbidden(
      'Only the room host or an authorized co-host can control playback.',
      'PLAYBACK_FORBIDDEN'
    );
  }

  const currentState = room.playbackState || {
    currentSong: null,
    status: 'stopped',
    positionMs: 0,
    lastSyncAt: new Date(nowMs),
    version: 0,
    updatedBy: null,
  };

  if (
    expectedVersion !== undefined &&
    expectedVersion !== null &&
    Number(expectedVersion) !== Number(currentState.version)
  ) {
    throw ApiError.conflict(
      'Playback state was updated by another command. Resynchronizing.',
      'STALE_VERSION'
    );
  }

  const queue = [...(room.queue || [])];
  const history = [...(room.history || [])];
  const repeatMode = room.settings?.repeatMode || 'off';
  const currentSongId = currentState.currentSong?._id || currentState.currentSong || null;

  const nextState = {
    currentSong: currentSongId,
    status: currentState.status,
    positionMs: computeExpectedPositionMs(currentState, nowMs, songDurationMs),
    lastSyncAt: new Date(nowMs),
    version: Number(currentState.version || 0) + 1,
    updatedBy: userId,
  };

  switch (action) {
    case 'play': {
      if (!nextState.currentSong) {
        const nextIdx = queue.findIndex((item) => item.status === 'approved');
        if (nextIdx === -1) {
          throw ApiError.badRequest('Add a track to the queue before playing.', 'QUEUE_EMPTY');
        }
        const [picked] = queue.splice(nextIdx, 1);
        nextState.currentSong = picked.song?._id || picked.song;
        nextState.positionMs = 0;
      }
      nextState.status = 'playing';
      break;
    }

    case 'pause': {
      nextState.status = 'paused';
      if (positionMs !== undefined && Number.isFinite(Number(positionMs))) {
        nextState.positionMs = Math.max(0, Number(positionMs));
      }
      break;
    }

    case 'seek': {
      if (positionMs === undefined || !Number.isFinite(Number(positionMs)) || Number(positionMs) < 0) {
        throw ApiError.badRequest('Seek requires a non-negative positionMs.', 'INVALID_SEEK');
      }
      const clamped =
        songDurationMs !== null ? Math.min(Number(positionMs), songDurationMs) : Number(positionMs);
      nextState.positionMs = clamped;
      break;
    }

    case 'change_track': {
      if (!songId) {
        throw ApiError.badRequest('songId is required to change track.', 'SONG_REQUIRED');
      }
      if (currentSongId) {
        history.push(currentSongId);
        if (history.length > 20) history.shift();
      }
      nextState.currentSong = songId;
      nextState.positionMs = 0;
      nextState.status = 'playing';
      break;
    }

    case 'next': {
      if (repeatMode === 'one' && currentSongId && command.fromTrackEnd) {
        nextState.positionMs = 0;
        nextState.status = 'playing';
        break;
      }

      if (currentSongId) {
        history.push(currentSongId);
        if (history.length > 20) history.shift();
      }

      const approvedIdx = queue.findIndex((item) => item.status === 'approved');
      if (approvedIdx !== -1) {
        const [nextItem] = queue.splice(approvedIdx, 1);
        if (repeatMode === 'all' && currentSongId) {
          queue.push({
            song: currentSongId,
            addedBy: userId,
            status: 'approved',
            addedAt: new Date(nowMs),
          });
        }
        nextState.currentSong = nextItem.song?._id || nextItem.song;
        nextState.positionMs = 0;
        nextState.status = 'playing';
      } else if (repeatMode === 'all' && currentSongId) {
        nextState.positionMs = 0;
        nextState.status = 'playing';
      } else {
        nextState.status = 'stopped';
        nextState.positionMs = 0;
      }
      break;
    }

    case 'previous': {
      const currentPos = computeExpectedPositionMs(currentState, nowMs, songDurationMs);
      // If more than 5 seconds in, restart current song (standard player UX)
      if (currentPos > 5000 || history.length === 0) {
        nextState.positionMs = 0;
      } else {
        const prevSongId = history.pop();
        if (currentSongId) {
          queue.unshift({
            song: currentSongId,
            addedBy: userId,
            status: 'approved',
            addedAt: new Date(nowMs),
          });
        }
        nextState.currentSong = prevSongId;
        nextState.positionMs = 0;
        nextState.status = 'playing';
      }
      break;
    }

    default:
      throw ApiError.badRequest(`Unsupported playback action "${action}".`, 'INVALID_ACTION');
  }

  return { playbackState: nextState, queue, history, reason: action };
}

/**
 * In-memory registry of pending host handoff grace timers keyed by roomId.
 */
const hostGraceTimers = new Map();

export function scheduleHostHandoff(roomId, graceMs, callback) {
  const key = String(roomId);
  cancelHostHandoff(key);
  const timer = setTimeout(async () => {
    hostGraceTimers.delete(key);
    try {
      await callback();
    } catch (err) {
      console.error(`[RoomSync] Host handoff error for room ${key}:`, err.message);
    }
  }, graceMs);
  hostGraceTimers.set(key, timer);
}

export function cancelHostHandoff(roomId) {
  const key = String(roomId);
  const existing = hostGraceTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    hostGraceTimers.delete(key);
  }
}

export function clearAllHostTimers() {
  for (const timer of hostGraceTimers.values()) {
    clearTimeout(timer);
  }
  hostGraceTimers.clear();
}
