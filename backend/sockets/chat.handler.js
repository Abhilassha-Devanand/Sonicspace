import {
  assertConversationMember,
  createConversationMessage,
  markConversationRead,
} from '../services/chat.service.js';

export function registerChatHandlers(io, socket) {
  const userId = socket.user._id;

  socket.on('chat:join_conversation', async ({ conversationId } = {}, ack) => {
    try {
      await assertConversationMember(conversationId, userId);
      socket.join(`conv:${conversationId}`);
      ack?.({ ok: true, conversationId });
    } catch (err) {
      ack?.({ ok: false, code: err.code || 'JOIN_FAILED', message: err.message });
      socket.emit('chat:error', { code: err.code || 'JOIN_FAILED', message: err.message });
    }
  });

  socket.on('chat:leave_conversation', ({ conversationId } = {}) => {
    if (conversationId) socket.leave(`conv:${conversationId}`);
  });

  socket.on('chat:send_message', async (payload = {}, ack) => {
    try {
      const {
        conversationId,
        clientMessageId,
        type = 'text',
        content = '',
        sharedSongId = null,
        sharedPlaylistId = null,
      } = payload;

      if (!conversationId) {
        throw new Error('conversationId is required.');
      }
      if (type === 'text' && !String(content).trim()) {
        throw new Error('Message content cannot be empty.');
      }

      const { message, conversation, deduplicated } = await createConversationMessage({
        conversationId,
        senderId: userId,
        clientMessageId,
        type,
        content,
        sharedSongId,
        sharedPlaylistId,
      });

      if (!deduplicated) {
        const unreadObj =
          conversation.unreadCounts instanceof Map
            ? Object.fromEntries(conversation.unreadCounts)
            : conversation.unreadCounts || {};

        const eventPayload = {
          conversationId: String(conversationId),
          message,
          unreadCounts: unreadObj,
        };

        io.to(`conv:${conversationId}`).emit('chat:new_message', eventPayload);

        // Also notify participants' personal channels so unread badges update even outside the thread
        for (const participantId of conversation.participants || []) {
          io.to(`user:${String(participantId)}`).emit('chat:inbox_updated', eventPayload);
        }
      }

      ack?.({ ok: true, message, deduplicated });
    } catch (err) {
      ack?.({ ok: false, code: err.code || 'SEND_FAILED', message: err.message });
      socket.emit('chat:error', { code: err.code || 'SEND_FAILED', message: err.message });
    }
  });

  socket.on('chat:typing_start', ({ conversationId } = {}) => {
    if (!conversationId) return;
    socket.to(`conv:${conversationId}`).emit('chat:typing', {
      conversationId,
      userId: String(userId),
      isTyping: true,
    });
  });

  socket.on('chat:typing_stop', ({ conversationId } = {}) => {
    if (!conversationId) return;
    socket.to(`conv:${conversationId}`).emit('chat:typing', {
      conversationId,
      userId: String(userId),
      isTyping: false,
    });
  });

  socket.on('chat:mark_read', async ({ conversationId } = {}, ack) => {
    try {
      const result = await markConversationRead(userId, conversationId);
      io.to(`conv:${conversationId}`).emit('chat:read_receipt', {
        conversationId,
        userId: String(userId),
        readAt: result.readAt,
      });
      ack?.({ ok: true, readAt: result.readAt });
    } catch (err) {
      ack?.({ ok: false, message: err.message });
    }
  });
}
