import { create } from 'zustand';
import { socialService } from '../services/domain.services.js';

export const useSocialStore = create((set, get) => ({
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  loading: false,

  fetchFriends: async () => {
    set({ loading: true });
    try {
      const friends = await socialService.getFriends();
      set({ friends, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchRequests: async () => {
    try {
      const { incoming, outgoing } = await socialService.getRequests();
      set({ incomingRequests: incoming, outgoingRequests: outgoing });
    } catch {
      // Ignore transient errors
    }
  },

  updateFriendPresence: (payload) => {
    set((state) => ({
      friends: state.friends
        .map((friend) =>
          String(friend._id) === String(payload.userId)
            ? {
                ...friend,
                presence: {
                  ...friend.presence,
                  isOnline: payload.isOnline,
                  lastActiveAt: payload.lastActiveAt,
                  currentSong: payload.currentSong,
                  currentRoom: payload.currentRoom,
                },
              }
            : friend
        )
        .sort((a, b) => Number(Boolean(b.presence?.isOnline)) - Number(Boolean(a.presence?.isOnline))),
    }));
  },

  addIncomingRequest: (req) => {
    set((state) => {
      if (state.incomingRequests.some((r) => r._id === req._id)) return state;
      return { incomingRequests: [req, ...state.incomingRequests] };
    });
  },

  acceptRequest: async (requestId) => {
    await socialService.acceptRequest(requestId);
    await Promise.all([get().fetchFriends(), get().fetchRequests()]);
  },

  rejectRequest: async (requestId) => {
    await socialService.rejectRequest(requestId);
    set((state) => ({
      incomingRequests: state.incomingRequests.filter((r) => r._id !== requestId),
    }));
  },

  cancelRequest: async (requestId) => {
    await socialService.cancelRequest(requestId);
    set((state) => ({
      outgoingRequests: state.outgoingRequests.filter((r) => r._id !== requestId),
    }));
  },

  removeFriend: async (friendId) => {
    await socialService.removeFriend(friendId);
    set((state) => ({
      friends: state.friends.filter((f) => f._id !== friendId),
    }));
  },
}));
