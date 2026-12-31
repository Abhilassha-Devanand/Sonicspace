import { create } from 'zustand';
import { notificationService } from '../services/domain.services.js';

export const useNotificationStore = create((set) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,

  fetchNotifications: async () => {
    set({ loading: true });
    try {
      const res = await notificationService.list({ limit: 25 });
      set({
        notifications: res.data.notifications || [],
        unreadCount: res.data.unreadCount || 0,
        loading: false,
      });
    } catch {
      set({ loading: false });
    }
  },

  fetchUnreadCount: async () => {
    try {
      const unreadCount = await notificationService.getUnreadCount();
      set({ unreadCount });
    } catch {
      // ignore transient errors
    }
  },

  addIncomingNotification: (notification) => {
    set((state) => {
      if (state.notifications.some((n) => n._id === notification._id)) return state;
      return {
        notifications: [notification, ...state.notifications].slice(0, 40),
        unreadCount: state.unreadCount + 1,
      };
    });
  },

  markRead: async (id) => {
    await notificationService.markRead(id).catch(() => {});
    set((state) => {
      const target = state.notifications.find((n) => n._id === id);
      const wasUnread = target && !target.read;
      return {
        notifications: state.notifications.map((n) =>
          n._id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n
        ),
        unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      };
    });
  },

  markAllRead: async () => {
    await notificationService.markAllRead().catch(() => {});
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    }));
  },
}));
