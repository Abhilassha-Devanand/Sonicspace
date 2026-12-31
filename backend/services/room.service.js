import ListeningRoom from '../models/ListeningRoom.js';
import Song from '../models/Song.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateRoomCode } from '../utils/roomCode.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import {
  applyPlaybackTransition,
  canControlPlayback,
  computeExpectedPositionMs,
  selectNextHost,
} from './roomSync.service.js';
import { MESSAGE_POPULATE } from './chat.service.js';

const ROOM_POPULATE = [
  { path: 'host', select: '_id username displayName avatarUrl' },
  { path: 'participants.user', select: '_id username displayName avatarUrl presence.isOnline' },
  {
    path: 'playbackState.currentSong',
    populate: [
      { path: 'artist', select: 'name slug imageUrl' },
      { path: 'album', select: 'title slug coverImageUrl' },
    ],
  },
  {
    path: 'queue.song',
    populate: [
      { path: 'artist', select: 'name slug imageUrl' },
      { path: 'album', select: 'title slug coverImageUrl' },
    ],
  },
  { path: 'queue.addedBy', select: '_id username displayName avatarUrl' },
];

async function generateUniqueRoomCode() {
  for (let i = 0; i < 8; i += 1) {
    const code = generateRoomCode(6);
    const exists = await ListeningRoom.exists({ roomCode: code });
    if (!exists) return code;
  }
  return generateRoomCode(8);
}

export async function listPublicRooms(query) {
  const { page, limit, skip } = parsePagination(query, { page: 1, limit: 18, maxLimit: 50 });
  const filter = { status: 'active', isPrivate: false };

  const [rooms, total] = await Promise.all([
    ListeningRoom.find(filter)
      .populate('host', '_id username displayName avatarUrl')
      .populate({
        path: 'playbackState.currentSong',
        select: 'title coverImageUrl artist durationSec',
        populate: { path: 'artist', select: 'name' },
      })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ListeningRoom.countDocuments(filter),
  ]);

  const enriched = rooms.map((room) => ({
    ...room,
    activeParticipantsCount: (room.participants || []).filter((p) => p.isConnected).length,
    totalParticipantsCount: (room.participants || []).length,
    queueLength: (room.queue || []).filter((q) => q.status === 'approved').length,
  }));

  return { rooms: enriched, meta: buildPaginationMeta({ page, limit, total }) };
}

export async function createRoom(userId, payload) {
  const roomCode = await generateUniqueRoomCode();
  const playbackState = {
    currentSong: null,
    status: 'stopped',
    positionMs: 0,
    lastSyncAt: new Date(),
    version: 0,
    updatedBy: userId,
  };

  if (payload.initialSongId) {
    const song = await Song.findById(payload.initialSongId).select('_id').lean();
    if (!song) throw ApiError.notFound('Initial song not found.', 'SONG_NOT_FOUND');
    playbackState.currentSong = song._id;
  }

  const created = await ListeningRoom.create({
    name: payload.name,
    description: payload.description || '',
    roomCode,
    host: userId,
    isPrivate: Boolean(payload.isPrivate),
    inviteOnly: Boolean(payload.inviteOnly),
    maxParticipants: payload.maxParticipants || 25,
    settings: {
      allowParticipantQueueAdd: payload.settings?.allowParticipantQueueAdd ?? true,
      requireApprovalForQueue: payload.settings?.requireApprovalForQueue ?? false,
      allowCoHostControl: payload.settings?.allowCoHostControl ?? true,
      repeatMode: payload.settings?.repeatMode ?? 'off',
    },
    participants: [
      {
        user: userId,
        role: 'host',
        joinedVia: 'host',
        joinedAt: new Date(),
        isConnected: true,
        lastSeenAt: new Date(),
      },
    ],
    playbackState,
    queue: [],
    history: [],
  });

  await User.updateOne(
    { _id: userId },
    { $set: { 'presence.currentRoom': created._id, 'presence.activityUpdatedAt': new Date() } }
  );

  return ListeningRoom.findById(created._id).populate(ROOM_POPULATE).lean();
}

export async function getRoomByCode(roomCode) {
  const room = await ListeningRoom.findOne({
    roomCode: roomCode.toUpperCase(),
    status: 'active',
  })
    .populate('host', '_id username displayName avatarUrl')
    .populate({
      path: 'playbackState.currentSong',
      select: 'title coverImageUrl artist durationSec',
      populate: { path: 'artist', select: 'name' },
    })
    .lean();

  if (!room) {
    throw ApiError.notFound('No active listening room found with that code.', 'ROOM_NOT_FOUND');
  }
  return {
    _id: room._id,
    name: room.name,
    description: room.description,
    roomCode: room.roomCode,
    host: room.host,
    isPrivate: room.isPrivate,
    maxParticipants: room.maxParticipants,
    activeParticipantsCount: (room.participants || []).filter((p) => p.isConnected).length,
    currentSong: room.playbackState?.currentSong || null,
  };
}

export async function joinRoom(userId, { roomId, roomCode, joinedVia }) {
  const filter = roomId
    ? { _id: roomId, status: 'active' }
    : { roomCode: roomCode.toUpperCase(), status: 'active' };

  const room = await ListeningRoom.findOne(filter);
  if (!room) {
    throw ApiError.notFound('Listening room not found or has ended.', 'ROOM_NOT_FOUND');
  }

  const uid = String(userId);
  const existingIdx = room.participants.findIndex((p) => String(p.user) === uid);
  const resolvedSource =
    String(room.host) === uid
      ? 'host'
      : joinedVia || (roomCode ? 'code' : 'lobby');

  // Private rooms require joining via valid roomCode if not already a participant
  if (room.isPrivate && !roomCode && existingIdx === -1 && String(room.host) !== uid) {
    throw ApiError.forbidden(
      'This room is private. Join using its room code.',
      'PRIVATE_ROOM_CODE_REQUIRED'
    );
  }

  let isNewJoin = false;
  if (existingIdx !== -1) {
    const wasConnected = Boolean(room.participants[existingIdx].isConnected);
    room.participants[existingIdx].isConnected = true;
    room.participants[existingIdx].lastSeenAt = new Date();
    if (!wasConnected && resolvedSource !== 'host') {
      room.participants[existingIdx].joinedVia = resolvedSource;
      isNewJoin = true;
    }
  } else {
    const activeCount = room.participants.filter((p) => p.isConnected).length;
    if (activeCount >= room.maxParticipants) {
      throw ApiError.forbidden('This listening room is full.', 'ROOM_FULL');
    }
    room.participants.push({
      user: userId,
      role: String(room.host) === uid ? 'host' : 'listener',
      joinedVia: resolvedSource,
      joinedAt: new Date(),
      isConnected: true,
      lastSeenAt: new Date(),
    });
    isNewJoin = true;
  }

  room.emptySince = null;
  await Promise.all([
    room.save(),
    User.updateOne(
      { _id: userId },
      { $set: { 'presence.currentRoom': room._id, 'presence.activityUpdatedAt': new Date() } }
    ),
  ]);

  const populated = await ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
  populated._joinMeta = { isNewJoin, joinedVia: resolvedSource };
  return populated;
}

export async function getRoomSnapshot(userId, roomId) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' })
    .populate(ROOM_POPULATE)
    .lean();
  if (!room) {
    throw ApiError.notFound('Listening room not found or has ended.', 'ROOM_NOT_FOUND');
  }

  const isParticipant = (room.participants || []).some(
    (p) => String(p.user?._id || p.user) === String(userId)
  );
  if (room.isPrivate && !isParticipant && String(room.host?._id || room.host) !== String(userId)) {
    throw ApiError.forbidden('Join this private room with its room code first.', 'FORBIDDEN');
  }

  const nowMs = Date.now();
  const durationMs = room.playbackState?.currentSong?.durationSec
    ? room.playbackState.currentSong.durationSec * 1000
    : null;

  return {
    room,
    expectedPositionMs: computeExpectedPositionMs(room.playbackState, nowMs, durationMs),
    serverTime: nowMs,
    permissions: {
      canControlPlayback: canControlPlayback(room, userId),
      isHost: String(room.host?._id || room.host) === String(userId),
    },
  };
}

export async function updateRoomSettings(userId, roomId, updates) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');
  if (String(room.host) !== String(userId)) {
    throw ApiError.forbidden('Only the room host can modify room settings.', 'FORBIDDEN');
  }

  if (updates.name !== undefined) room.name = updates.name;
  if (updates.description !== undefined) room.description = updates.description;
  if (updates.isPrivate !== undefined) room.isPrivate = updates.isPrivate;
  if (updates.inviteOnly !== undefined) room.inviteOnly = updates.inviteOnly;
  if (updates.maxParticipants !== undefined) room.maxParticipants = updates.maxParticipants;
  if (updates.settings) {
    room.settings = {
      ...room.settings.toObject(),
      ...updates.settings,
    };
  }

  await room.save();
  return ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
}

export async function leaveRoom(userId, roomId, { disconnectOnly = false } = {}) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) return { room: null, hostChanged: null };

  const uid = String(userId);
  const idx = room.participants.findIndex((p) => String(p.user) === uid);
  if (idx !== -1) {
    if (disconnectOnly) {
      room.participants[idx].isConnected = false;
      room.participants[idx].lastSeenAt = new Date();
    } else {
      room.participants.splice(idx, 1);
    }
  }

  let hostChanged = null;
  if (!disconnectOnly && String(room.host) === uid) {
    const nextHost = selectNextHost(room, uid);
    if (nextHost) {
      const prevHostId = String(room.host);
      room.host = nextHost.user;
      nextHost.role = 'host';
      hostChanged = { previousHostId: prevHostId, newHostId: String(nextHost.user) };
    }
  }

  const anyConnected = room.participants.some((p) => p.isConnected);
  if (!anyConnected) {
    room.emptySince = new Date();
    if (room.playbackState.status === 'playing') {
      const nowMs = Date.now();
      room.playbackState.positionMs = computeExpectedPositionMs(room.playbackState, nowMs);
      room.playbackState.status = 'paused';
      room.playbackState.lastSyncAt = new Date(nowMs);
      room.playbackState.version += 1;
    }
  }

  await Promise.all([
    room.save(),
    User.updateOne(
      { _id: userId, 'presence.currentRoom': room._id },
      { $set: { 'presence.currentRoom': null, 'presence.activityUpdatedAt': new Date() } }
    ),
  ]);

  const populated = await ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
  return { room: populated, hostChanged };
}

export async function promoteNextHostIfDisconnected(roomId, departedHostId) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) return null;
  if (String(room.host) !== String(departedHostId)) return null;

  const hostEntry = room.participants.find((p) => String(p.user) === String(departedHostId));
  if (hostEntry?.isConnected) return null; // Host reconnected during grace window

  const nextHost = selectNextHost(room, departedHostId);
  if (!nextHost) return null;

  const previousHostId = String(room.host);
  if (hostEntry) hostEntry.role = 'listener';
  room.host = nextHost.user;
  nextHost.role = 'host';
  await room.save();

  const populated = await ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
  return {
    room: populated,
    previousHostId,
    newHostId: String(nextHost.user),
  };
}

export async function closeRoom(userId, roomId) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');
  if (String(room.host) !== String(userId)) {
    throw ApiError.forbidden('Only the host can close this room.', 'FORBIDDEN');
  }
  room.status = 'ended';
  room.playbackState.status = 'stopped';
  room.participants.forEach((p) => {
    p.isConnected = false;
  });
  await Promise.all([
    room.save(),
    User.updateMany(
      { 'presence.currentRoom': room._id },
      { $set: { 'presence.currentRoom': null } }
    ),
  ]);
  return room;
}

export async function executePlaybackCommand(userId, roomId, command) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');

  let songDurationMs = null;
  if (room.playbackState?.currentSong) {
    const song = await Song.findById(room.playbackState.currentSong).select('durationSec').lean();
    if (song) songDurationMs = song.durationSec * 1000;
  }

  const nowMs = Date.now();
  const transition = applyPlaybackTransition(room, userId, command, { nowMs, songDurationMs });

  room.playbackState = transition.playbackState;
  room.queue = transition.queue;
  room.history = transition.history;
  await room.save();

  const populated = await ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
  return {
    room: populated,
    playbackState: populated.playbackState,
    queue: populated.queue,
    serverTime: nowMs,
    reason: transition.reason,
  };
}

export async function addTrackToQueue(userId, roomId, songId) {
  const [room, song] = await Promise.all([
    ListeningRoom.findOne({ _id: roomId, status: 'active' }),
    Song.findById(songId).select('_id').lean(),
  ]);
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');
  if (!song) throw ApiError.notFound('Song not found.', 'SONG_NOT_FOUND');

  const isPrivileged = canControlPlayback(room, userId);
  const participant = room.participants.find((p) => String(p.user) === String(userId));
  if (!participant && String(room.host) !== String(userId)) {
    throw ApiError.forbidden('Join the room before adding tracks.', 'NOT_IN_ROOM');
  }

  if (!isPrivileged && !room.settings?.allowParticipantQueueAdd) {
    throw ApiError.forbidden('Only the host and co-hosts can add tracks in this room.', 'FORBIDDEN');
  }

  const status = !isPrivileged && room.settings?.requireApprovalForQueue ? 'suggested' : 'approved';
  room.queue.push({
    song: song._id,
    addedBy: userId,
    status,
    addedAt: new Date(),
  });

  // Auto-load track if room has no current song
  if (!room.playbackState.currentSong && status === 'approved') {
    const item = room.queue.pop();
    room.playbackState.currentSong = item.song;
    room.playbackState.status = 'paused';
    room.playbackState.positionMs = 0;
    room.playbackState.lastSyncAt = new Date();
    room.playbackState.version += 1;
  }

  await room.save();
  const populated = await ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
  return { room: populated, status };
}

export async function removeQueueItem(userId, roomId, queueItemId) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');

  const idx = room.queue.findIndex((item) => String(item._id) === String(queueItemId));
  if (idx === -1) throw ApiError.notFound('Queue item not found.', 'QUEUE_ITEM_NOT_FOUND');

  const item = room.queue[idx];
  const isOwnerOfItem = String(item.addedBy) === String(userId);
  if (!canControlPlayback(room, userId) && !isOwnerOfItem) {
    throw ApiError.forbidden('You do not have permission to remove this track.', 'FORBIDDEN');
  }

  room.queue.splice(idx, 1);
  await room.save();
  return ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
}

export async function approveQueueItem(userId, roomId, queueItemId) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');
  if (!canControlPlayback(room, userId)) {
    throw ApiError.forbidden('Only host or co-host can approve suggestions.', 'FORBIDDEN');
  }

  const item = room.queue.find((q) => String(q._id) === String(queueItemId));
  if (!item) throw ApiError.notFound('Queue item not found.', 'QUEUE_ITEM_NOT_FOUND');
  item.status = 'approved';
  await room.save();
  return ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
}

export async function updateParticipantRole(hostId, roomId, targetUserId, role) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' });
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');
  if (String(room.host) !== String(hostId)) {
    throw ApiError.forbidden('Only the host can change participant roles.', 'FORBIDDEN');
  }
  if (String(hostId) === String(targetUserId)) {
    throw ApiError.badRequest('Host role cannot be changed directly.', 'INVALID_ROLE_CHANGE');
  }

  const participant = room.participants.find((p) => String(p.user) === String(targetUserId));
  if (!participant) throw ApiError.notFound('Participant not in room.', 'NOT_IN_ROOM');

  participant.role = role;
  await room.save();
  return ListeningRoom.findById(room._id).populate(ROOM_POPULATE).lean();
}

export async function getRoomMessages(userId, roomId, { cursor, limit = 40 }) {
  const room = await ListeningRoom.findById(roomId).select('isPrivate participants host').lean();
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');

  const isMember =
    String(room.host) === String(userId) ||
    (room.participants || []).some((p) => String(p.user) === String(userId));
  if (room.isPrivate && !isMember) {
    throw ApiError.forbidden('Join this private room to view messages.', 'FORBIDDEN');
  }

  const filter = { room: roomId };
  if (cursor) filter.createdAt = { $lt: new Date(cursor) };

  const docs = await Message.find(filter)
    .populate(MESSAGE_POPULATE)
    .sort({ createdAt: -1 })
    .limit(Number(limit) + 1)
    .lean();

  const hasMore = docs.length > limit;
  const pageDocs = hasMore ? docs.slice(0, limit) : docs;
  const nextCursor = hasMore ? pageDocs[pageDocs.length - 1].createdAt.toISOString() : null;
  return { messages: pageDocs.reverse(), nextCursor, hasMore };
}

export async function createRoomMessage({
  roomId,
  senderId,
  clientMessageId,
  type = 'text',
  content = '',
  sharedSongId = null,
}) {
  const room = await ListeningRoom.findOne({ _id: roomId, status: 'active' })
    .select('participants host')
    .lean();
  if (!room) throw ApiError.notFound('Listening room not found.', 'ROOM_NOT_FOUND');

  const isMember =
    String(room.host) === String(senderId) ||
    (room.participants || []).some((p) => String(p.user) === String(senderId));
  if (!isMember) {
    throw ApiError.forbidden('Join the room before sending messages.', 'NOT_IN_ROOM');
  }

  if (clientMessageId) {
    const existing = await Message.findOne({ sender: senderId, clientMessageId })
      .populate(MESSAGE_POPULATE)
      .lean();
    if (existing) return { message: existing, deduplicated: true };
  }

  const created = await Message.create({
    room: roomId,
    sender: senderId,
    clientMessageId: clientMessageId || undefined,
    type,
    content: content.trim(),
    sharedSong: type === 'song' ? sharedSongId : null,
  });

  const message = await Message.findById(created._id).populate(MESSAGE_POPULATE).lean();
  return { message, deduplicated: false };
}
