import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/ApiResponse.js';
import * as chatService from '../services/chat.service.js';

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await chatService.listUserConversations(req.user._id);
  return sendResponse(res, {
    message: 'Conversations retrieved',
    data: { conversations },
  });
});

export const createConversation = asyncHandler(async (req, res) => {
  const conversation = await chatService.getOrCreateConversation(
    req.user._id,
    req.body.participantId
  );
  return sendResponse(res, {
    statusCode: 201,
    message: 'Conversation ready',
    data: { conversation },
  });
});

export const getMessages = asyncHandler(async (req, res) => {
  const data = await chatService.getConversationMessages(
    req.user._id,
    req.params.conversationId,
    req.query
  );
  return sendResponse(res, {
    message: 'Messages retrieved',
    data,
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const result = await chatService.markConversationRead(
    req.user._id,
    req.params.conversationId
  );
  const io = req.app.get('io');
  io?.to(`conv:${req.params.conversationId}`).emit('chat:read_receipt', {
    conversationId: req.params.conversationId,
    userId: String(req.user._id),
    readAt: result.readAt,
  });
  return sendResponse(res, { message: 'Conversation marked read', data: result });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const data = await chatService.getTotalUnreadCount(req.user._id);
  return sendResponse(res, { message: 'Unread count retrieved', data });
});
