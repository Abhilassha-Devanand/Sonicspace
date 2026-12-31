import { create } from 'zustand';
import { fetchHealthStatus } from '../services/api.js';

export const useUIStore = create((set) => ({
  mobileSidebarOpen: false,
  friendPanelOpen: true,
  health: null,
  healthLoading: false,

  toggleMobileSidebar: () =>
    set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),
  closeMobileSidebar: () => set({ mobileSidebarOpen: false }),
  toggleFriendPanel: () =>
    set((state) => ({ friendPanelOpen: !state.friendPanelOpen })),

  checkHealth: async () => {
    set({ healthLoading: true });
    const result = await fetchHealthStatus();
    set({ health: result, healthLoading: false });
    return result;
  },
}));
