import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as roomService from '../services/room.service.js';

export const list = asyncHandler(async (req, res) => {
  const { rooms, meta } = await roomService.listPublicRooms(req.query);
  return sendResponse(res, { message: 'Listening rooms retrieved', data: { rooms }, meta });
});

export const create = asyncHandler(async (req, res) => {
  const room = await roomService.createRoom(req.user._id, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: 'Listening room created',
    data: { room },
  });
});

export const getByCode = asyncHandler(async (req, res) => {
  const room = await roomService.getRoomByCode(req.params.roomCode);
  return sendResponse(res, { message: 'Room preview retrieved', data: { room } });
});

export const join = asyncHandler(async (req, res) => {
  const joinedVia = req.body.roomCode ? 'code' : 'lobby';
  const room = await roomService.joinRoom(req.user._id, { ...req.body, joinedVia });
  const joinMeta = room._joinMeta || { isNewJoin: false, joinedVia };
  delete room._joinMeta;

  const io = req.app.get('io');
  io?.to(`room:${room._id}`).emit('room:participant_joined', {
    user: {
      _id: req.user._id,
      username: req.user.username,
      displayName: req.user.displayName,
      avatarUrl: req.user.avatarUrl,
    },
    joinedVia: joinMeta.joinedVia,
    isNewJoin: joinMeta.isNewJoin,
    participants: room.participants,
  });

  if (joinMeta.isNewJoin && joinMeta.joinedVia !== 'host') {
    const how = joinMeta.joinedVia === 'code' ? 'via room code' : 'from Live Rooms';
    const { message } = await roomService.createRoomMessage({
      roomId: room._id,
      senderId: req.user._id,
      type: 'system',
      content: `${req.user.displayName} joined the room ${how}.`,
    });
    io?.to(`room:${room._id}`).emit('room:chat_message', { message, roomId: String(room._id) });
  }

  return sendResponse(res, {
    message: 'Joined listening room',
    data: { room, joinedVia: joinMeta.joinedVia, serverTime: Date.now() },
  });
});

export const getSnapshot = asyncHandler(async (req, res) => {
  const snapshot = await roomService.getRoomSnapshot(req.user._id, req.params.roomId);
  return sendResponse(res, { message: 'Room snapshot retrieved', data: snapshot });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const room = await roomService.updateRoomSettings(req.user._id, req.params.roomId, req.body);
  const io = req.app.get('io');
  io?.to(`room:${room._id}`).emit('room:settings_updated', { room });
  return sendResponse(res, { message: 'Room settings updated', data: { room } });
});

export const leave = asyncHandler(async (req, res) => {
  const { room, hostChanged } = await roomService.leaveRoom(req.user._id, req.params.roomId);
  const io = req.app.get('io');
  if (room) {
    io?.to(`room:${room._id}`).emit('room:participant_left', {
      userId: String(req.user._id),
      participants: room.participants,
    });
    if (hostChanged) {
      io?.to(`room:${room._id}`).emit('room:host_changed', {
        ...hostChanged,
        participants: room.participants,
      });
    }
  }
  return sendResponse(res, { message: 'Left listening room' });
});

export const remove = asyncHandler(async (req, res) => {
  await roomService.closeRoom(req.user._id, req.params.roomId);
  const io = req.app.get('io');
  io?.to(`room:${req.params.roomId}`).emit('room:closed', {
    roomId: req.params.roomId,
    reason: 'Host ended the listening room.',
  });
  return sendResponse(res, { message: 'Listening room closed' });
});

export const getMessages = asyncHandler(async (req, res) => {
  const data = await roomService.getRoomMessages(req.user._id, req.params.roomId, req.query);
  return sendResponse(res, { message: 'Room messages retrieved', data });
});

export const addToQueue = asyncHandler(async (req, res) => {
  const { room, status } = await roomService.addTrackToQueue(
    req.user._id,
    req.params.roomId,
    req.body.songId
  );
  const io = req.app.get('io');
  io?.to(`room:${room._id}`).emit('room:queue_updated', {
    queue: room.queue,
    playbackState: room.playbackState,
    serverTime: Date.now(),
  });
  return sendResponse(res, {
    statusCode: 201,
    message: status === 'suggested' ? 'Track suggested for host approval' : 'Track added to queue',
    data: { room, status },
  });
});

export const removeFromQueue = asyncHandler(async (req, res) => {
  const room = await roomService.removeQueueItem(
    req.user._id,
    req.params.roomId,
    req.params.queueItemId
  );
  const io = req.app.get('io');
  io?.to(`room:${room._id}`).emit('room:queue_updated', {
    queue: room.queue,
    playbackState: room.playbackState,
    serverTime: Date.now(),
  });
  return sendResponse(res, { message: 'Track removed from queue', data: { room } });
});

export const approveQueue = asyncHandler(async (req, res) => {
  const room = await roomService.approveQueueItem(
    req.user._id,
    req.params.roomId,
    req.params.queueItemId
  );
  const io = req.app.get('io');
  io?.to(`room:${room._id}`).emit('room:queue_updated', {
    queue: room.queue,
    playbackState: room.playbackState,
    serverTime: Date.now(),
  });
  return sendResponse(res, { message: 'Track approved', data: { room } });
});

export const updateRole = asyncHandler(async (req, res) => {
  const room = await roomService.updateParticipantRole(
    req.user._id,
    req.params.roomId,
    req.params.userId,
    req.body.role
  );
  const io = req.app.get('io');
  io?.to(`room:${room._id}`).emit('room:participants_updated', {
    participants: room.participants,
  });
  return sendResponse(res, { message: 'Participant role updated', data: { room } });
});
