import { create } from 'zustand';
import { setAccessToken, setUnauthorizedHandler } from '../services/api.js';
import { connectSocket, disconnectSocket, updateSocketToken } from '../services/socket.js';
import { authService, userService } from '../services/domain.services.js';
import { usePlayerStore } from './usePlayerStore.js';
import { useRoomStore } from './useRoomStore.js';

let bootstrapPromise = null;

export const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  initialized: false,
  loading: false,
  error: null,

  setSession: ({ user, accessToken }) => {
    setAccessToken(accessToken);
    set({ user, accessToken, initialized: true, error: null });
    if (accessToken) {
      updateSocketToken(accessToken);
      connectSocket(accessToken);
    }
  },

  clearSession: () => {
    // Immediately stop active audio playback & room sync loops when a session ends
    useRoomStore.getState().stopSyncLoops();
    useRoomStore.setState({
      activeRoom: null,
      playbackState: null,
      queue: [],
      participants: [],
      messages: [],
      syncStatus: 'idle',
      driftMs: 0,
      liveNotice: null,
      error: null,
    });
    usePlayerStore.getState().resetPlayer();
    setAccessToken(null);
    disconnectSocket();
    set({ user: null, accessToken: null, initialized: true, error: null });
  },

  bootstrapSession: async () => {
    if (bootstrapPromise) return bootstrapPromise;

    setUnauthorizedHandler(() => {
      get().clearSession();
    });

    bootstrapPromise = authService
      .refresh()
      .then((data) => {
        get().setSession(data);
      })
      .catch(() => {
        set({ user: null, accessToken: null, initialized: true });
      })
      .finally(() => {
        bootstrapPromise = null;
      });

    return bootstrapPromise;
  },

  register: async (payload) => {
    set({ loading: true, error: null });
    try {
      const data = await authService.register(payload);
      get().setSession(data);
      set({ loading: false });
      return data;
    } catch (err) {
      set({ loading: false, error: err.response?.data?.message || 'Registration failed.' });
      throw err;
    }
  },

  login: async (payload) => {
    set({ loading: true, error: null });
    try {
      const data = await authService.login(payload);
      if (data.mfaRequired) {
        set({ loading: false });
        return data;
      }
      get().setSession(data);
      set({ loading: false });
      return data;
    } catch (err) {
      set({ loading: false, error: err.response?.data?.message || 'Sign in failed.' });
      throw err;
    }
  },

  verifyMfaLogin: async (payload) => {
    set({ loading: true, error: null });
    try {
      const data = await authService.verifyMfaLogin(payload);
      get().setSession(data);
      set({ loading: false });
      return data;
    } catch (err) {
      set({ loading: false, error: err.response?.data?.message || 'MFA verification failed.' });
      throw err;
    }
  },

  hasPermission: (perm) => {
    const user = get().user;
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return (user.resolvedPermissions || []).includes(perm);
  },

  isStaff: () => ['admin', 'super_admin'].includes(get().user?.role),

  logout: async () => {
    try {
      await authService.logout();
    } finally {
      get().clearSession();
    }
  },

  logoutAll: async () => {
    try {
      await authService.logoutAll();
    } finally {
      get().clearSession();
    }
  },

  refreshUser: async () => {
    const { user } = await authService.me();
    set({ user });
    return user;
  },

  updateProfile: async (payload) => {
    const user = await userService.updateProfile(payload);
    set((state) => ({ user: { ...state.user, ...user } }));
    return user;
  },

  uploadAvatar: async (file) => {
    const user = await userService.uploadAvatar(file);
    set((state) => ({ user: { ...state.user, ...user } }));
    return user;
  },

  toggleFavoriteLocal: (songId, liked) => {
    set((state) => {
      if (!state.user) return state;
      const existing = new Set((state.user.favoriteSongs || []).map(String));
      if (liked) existing.add(String(songId));
      else existing.delete(String(songId));
      return { user: { ...state.user, favoriteSongs: [...existing] } };
    });
  },
}));
