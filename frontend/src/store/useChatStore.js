import { create } from 'zustand';
import { chatService } from '../services/domain.services.js';
import { getSocket } from '../services/socket.js';

export const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: [],
  hasMore: false,
  nextCursor: null,
  typingUsers: {}, // conversationId -> boolean
  totalUnread: 0,
  loadingMessages: false,

  fetchConversations: async () => {
    const conversations = await chatService.getConversations();
    const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    set({ conversations, totalUnread });
  },

  fetchUnreadCount: async () => {
    try {
      const totalUnread = await chatService.getUnreadCount();
      set({ totalUnread });
    } catch {
      // ignore
    }
  },

  openConversation: async (conversationId) => {
    const prev = get().activeConversationId;
    const socket = getSocket();
    if (prev && prev !== conversationId) {
      socket?.emit('chat:leave_conversation', { conversationId: prev });
    }

    set({ activeConversationId: conversationId, loadingMessages: true, messages: [] });
    socket?.emit('chat:join_conversation', { conversationId });

    const data = await chatService.getMessages(conversationId, { limit: 30 });
    set({
      messages: data.messages,
      hasMore: data.hasMore,
      nextCursor: data.nextCursor,
      loadingMessages: false,
    });

    await chatService.markRead(conversationId);
    socket?.emit('chat:mark_read', { conversationId });
    get().fetchConversations().catch(() => {});
  },

  loadOlderMessages: async () => {
    const { activeConversationId, nextCursor, hasMore, loadingMessages } = get();
    if (!activeConversationId || !hasMore || !nextCursor || loadingMessages) return;
    set({ loadingMessages: true });
    const data = await chatService.getMessages(activeConversationId, {
      cursor: nextCursor,
      limit: 30,
    });
    set((state) => ({
      messages: [...data.messages, ...state.messages],
      hasMore: data.hasMore,
      nextCursor: data.nextCursor,
      loadingMessages: false,
    }));
  },

  sendMessage: ({ conversationId, content, type = 'text', sharedSongId = null, sharedPlaylistId = null }) =>
    new Promise((resolve, reject) => {
      const socket = getSocket();
      if (!socket?.connected) {
        return reject(new Error('Real-time connection lost. Reconnecting...'));
      }
      const clientMessageId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      socket.emit(
        'chat:send_message',
        { conversationId, clientMessageId, content, type, sharedSongId, sharedPlaylistId },
        (ack) => {
          if (ack?.ok) resolve(ack.message);
          else reject(new Error(ack?.message || 'Failed to send message'));
        }
      );
    }),

  handleIncomingMessage: ({ conversationId, message }) => {
    set((state) => {
      const isOpen = String(state.activeConversationId) === String(conversationId);
      const exists = state.messages.some((m) => m._id === message._id);
      const nextMessages = isOpen && !exists ? [...state.messages, message] : state.messages;

      return { messages: nextMessages };
    });

    if (String(get().activeConversationId) === String(conversationId)) {
      getSocket()?.emit('chat:mark_read', { conversationId });
    }
    get().fetchConversations().catch(() => {});
  },

  handleTyping: ({ conversationId, userId, isTyping }, currentUserId) => {
    if (String(userId) === String(currentUserId)) return;
    set((state) => ({
      typingUsers: { ...state.typingUsers, [conversationId]: Boolean(isTyping) },
    }));
  },

  handleReadReceipt: ({ conversationId, userId, readAt }) => {
    if (String(get().activeConversationId) !== String(conversationId)) return;
    set((state) => ({
      messages: state.messages.map((m) => {
        const already = (m.readBy || []).some((r) => String(r.user) === String(userId));
        if (already) return m;
        return { ...m, readBy: [...(m.readBy || []), { user: userId, readAt }] };
      }),
    }));
  },
}));
