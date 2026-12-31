import { api } from './api.js';

export const authService = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  verifyMfaLogin: (payload) => api.post('/auth/mfa/verify', payload).then((r) => r.data.data),
  mfaSetup: () => api.post('/auth/mfa/setup').then((r) => r.data.data),
  mfaEnable: (code) => api.post('/auth/mfa/enable', { code }).then((r) => r.data.data),
  mfaDisable: (code) => api.post('/auth/mfa/disable', { code }).then((r) => r.data.data),
  refresh: () => api.post('/auth/refresh').then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  logoutAll: () => api.post('/auth/logout-all').then((r) => r.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload) => api.post('/auth/reset-password', payload).then((r) => r.data),
  previewInvitation: (token) =>
    api.get(`/auth/invitations/${token}`).then((r) => r.data.data.invitation),
  acceptInvitation: (payload) =>
    api.post('/auth/invitations/accept', payload).then((r) => r.data.data),
  acceptInvitationExisting: (token) =>
    api.post('/auth/invitations/accept-existing', { token }).then((r) => r.data.data),
  declineInvitation: (token) =>
    api.post(`/auth/invitations/${token}/decline`).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
};

export const userService = {
  search: (q, page = 1) => api.get('/users/search', { params: { q, page } }).then((r) => r.data),
  getProfile: (userId) => api.get(`/users/${userId}`).then((r) => r.data.data.user),
  updateProfile: (payload) => api.patch('/users/me', payload).then((r) => r.data.data.user),
  uploadAvatar: (file) => {
    const form = new FormData();
    form.append('avatar', file);
    return api
      .patch('/users/me/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data.user);
  },
  changePassword: (payload) => api.patch('/users/me/password', payload).then((r) => r.data),
};

export const musicService = {
  getSongs: (params) => api.get('/songs', { params }).then((r) => r.data),
  getTrending: (limit = 12) =>
    api.get('/songs/trending', { params: { limit } }).then((r) => r.data.data.songs),
  getGenres: () => api.get('/songs/genres').then((r) => r.data.data.genres),
  getFavorites: (params) => api.get('/songs/favorites', { params }).then((r) => r.data),
  getRecentlyPlayed: (params) => api.get('/songs/recently-played', { params }).then((r) => r.data),
  getLibrary: () => api.get('/songs/library').then((r) => r.data.data),
  toggleLike: (songId) => api.post(`/songs/${songId}/like`).then((r) => r.data.data),
  recordPlay: (songId, payload) =>
    api.post(`/songs/${songId}/play`, payload).then((r) => r.data.data),
  getArtists: (params) => api.get('/artists', { params }).then((r) => r.data),
  getArtist: (artistId) => api.get(`/artists/${artistId}`).then((r) => r.data.data),
  toggleFollowArtist: (artistId) =>
    api.post(`/artists/${artistId}/follow`).then((r) => r.data.data),
  getAlbums: (params) => api.get('/albums', { params }).then((r) => r.data),
  getAlbum: (albumId) => api.get(`/albums/${albumId}`).then((r) => r.data.data),
  toggleSaveAlbum: (albumId) => api.post(`/albums/${albumId}/save`).then((r) => r.data.data),
  search: (q, type = 'all') =>
    api.get('/search', { params: { q, type } }).then((r) => r.data.data),
};

export const playlistService = {
  getMine: () => api.get('/playlists/me').then((r) => r.data.data.playlists),
  discover: (params) => api.get('/playlists/discover', { params }).then((r) => r.data),
  create: (payload) => api.post('/playlists', payload).then((r) => r.data.data.playlist),
  getOne: (id) => api.get(`/playlists/${id}`).then((r) => r.data.data.playlist),
  update: (id, payload) => api.patch(`/playlists/${id}`, payload).then((r) => r.data.data.playlist),
  remove: (id) => api.delete(`/playlists/${id}`).then((r) => r.data),
  addTrack: (id, songId) =>
    api.post(`/playlists/${id}/tracks`, { songId }).then((r) => r.data.data.playlist),
  removeTrack: (id, songId) =>
    api.delete(`/playlists/${id}/tracks/${songId}`).then((r) => r.data.data.playlist),
  reorder: (id, songIds) =>
    api.patch(`/playlists/${id}/reorder`, { songIds }).then((r) => r.data.data.playlist),
};

export const socialService = {
  getFriends: () => api.get('/social/friends').then((r) => r.data.data.friends),
  getRequests: () => api.get('/social/requests').then((r) => r.data.data),
  sendRequest: (receiverId) =>
    api.post('/social/requests', { receiverId }).then((r) => r.data.data.friendRequest),
  acceptRequest: (requestId) =>
    api.post(`/social/requests/${requestId}/accept`).then((r) => r.data.data.friendRequest),
  rejectRequest: (requestId) =>
    api.post(`/social/requests/${requestId}/reject`).then((r) => r.data),
  cancelRequest: (requestId) => api.delete(`/social/requests/${requestId}`).then((r) => r.data),
  removeFriend: (friendId) => api.delete(`/social/friends/${friendId}`).then((r) => r.data),
};

export const chatService = {
  getConversations: () => api.get('/chat/conversations').then((r) => r.data.data.conversations),
  createConversation: (participantId) =>
    api.post('/chat/conversations', { participantId }).then((r) => r.data.data.conversation),
  getMessages: (conversationId, params) =>
    api.get(`/chat/conversations/${conversationId}/messages`, { params }).then((r) => r.data.data),
  markRead: (conversationId) =>
    api.post(`/chat/conversations/${conversationId}/read`).then((r) => r.data.data),
  getUnreadCount: () => api.get('/chat/unread-count').then((r) => r.data.data.totalUnread),
};

export const roomService = {
  list: (params) => api.get('/rooms', { params }).then((r) => r.data),
  create: (payload) => api.post('/rooms', payload).then((r) => r.data.data.room),
  getByCode: (roomCode) => api.get(`/rooms/code/${roomCode}`).then((r) => r.data.data.room),
  join: (payload) => api.post('/rooms/join', payload).then((r) => r.data.data),
  getSnapshot: (roomId) => api.get(`/rooms/${roomId}`).then((r) => r.data.data),
  updateSettings: (roomId, payload) =>
    api.patch(`/rooms/${roomId}/settings`, payload).then((r) => r.data.data.room),
  leave: (roomId) => api.post(`/rooms/${roomId}/leave`).then((r) => r.data),
  close: (roomId) => api.delete(`/rooms/${roomId}`).then((r) => r.data),
  getMessages: (roomId, params) =>
    api.get(`/rooms/${roomId}/messages`, { params }).then((r) => r.data.data),
  addToQueue: (roomId, songId) =>
    api.post(`/rooms/${roomId}/queue`, { songId }).then((r) => r.data.data),
  removeFromQueue: (roomId, queueItemId) =>
    api.delete(`/rooms/${roomId}/queue/${queueItemId}`).then((r) => r.data.data.room),
  approveQueue: (roomId, queueItemId) =>
    api.post(`/rooms/${roomId}/queue/${queueItemId}/approve`).then((r) => r.data.data.room),
  updateRole: (roomId, userId, role) =>
    api.post(`/rooms/${roomId}/participants/${userId}/role`, { role }).then((r) => r.data.data.room),
};

export const analyticsService = {
  overview: (range = '30d') =>
    api.get('/analytics/overview', { params: { range } }).then((r) => r.data.data.overview),
  topSongs: (range = '30d', limit = 10) =>
    api.get('/analytics/top-songs', { params: { range, limit } }).then((r) => r.data.data.songs),
  topArtists: (range = '30d', limit = 10) =>
    api.get('/analytics/top-artists', { params: { range, limit } }).then((r) => r.data.data.artists),
  genres: (range = '30d') =>
    api.get('/analytics/genres', { params: { range } }).then((r) => r.data.data.genres),
  trends: (range = '30d', granularity = 'day') =>
    api
      .get('/analytics/trends', { params: { range, granularity } })
      .then((r) => r.data.data.trends),
};

export const communityService = {
  getStorageStatus: () =>
    api.get('/community/storage-status').then((r) => r.data.data.storage),
  createSubmission: (formData, { onUploadProgress, signal } = {}) =>
    api
      .post('/community/submissions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000,
        onUploadProgress,
        signal,
      })
      .then((r) => r.data.data.submission),
  listMySubmissions: (params) =>
    api.get('/community/submissions/my', { params }).then((r) => r.data),
  getSubmission: (id) =>
    api.get(`/community/submissions/${id}`).then((r) => r.data.data.submission),
  updateSubmission: (id, payload, { onUploadProgress, signal } = {}) =>
    api
      .patch(`/community/submissions/${id}`, payload, {
        headers:
          payload instanceof FormData
            ? { 'Content-Type': 'multipart/form-data' }
            : { 'Content-Type': 'application/json' },
        timeout: 180000,
        onUploadProgress,
        signal,
      })
      .then((r) => r.data.data.submission),
  deleteDraft: (id) => api.delete(`/community/submissions/${id}`).then((r) => r.data),
  listTracks: (params) => api.get('/community/tracks', { params }).then((r) => r.data),
  listArtists: (params) => api.get('/community/artists', { params }).then((r) => r.data),
  getArtist: (id) => api.get(`/community/artists/${id}`).then((r) => r.data.data),
  listAlbums: (params) => api.get('/community/albums', { params }).then((r) => r.data),
  getAlbum: (id) => api.get(`/community/albums/${id}`).then((r) => r.data.data),
  reportTrack: (songId, payload) =>
    api.post(`/community/tracks/${songId}/report`, payload).then((r) => r.data.data.report),
};

export const adminService = {
  getDashboard: () => api.get('/admin/dashboard').then((r) => r.data.data),
  getOverview: () => api.get('/admin/overview').then((r) => r.data.data),
  listSubmissions: (params) => api.get('/admin/submissions', { params }).then((r) => r.data),
  getSubmission: (id) => api.get(`/admin/submissions/${id}`).then((r) => r.data.data),
  reviewSubmission: (id, payload) =>
    api.patch(`/admin/submissions/${id}/review`, payload).then((r) => r.data.data),
  listReports: (params) => api.get('/admin/reports', { params }).then((r) => r.data),
  updateReport: (reportId, payload) =>
    api.patch(`/admin/reports/${reportId}`, payload).then((r) => r.data.data.report),
  listUsers: (params) => api.get('/admin/users', { params }).then((r) => r.data),
  updateUserStatus: (id, payload) =>
    api.patch(`/admin/users/${id}/status`, payload).then((r) => r.data.data.user),
  listAdministrators: () => api.get('/admin/administrators').then((r) => r.data.data),
  inviteAdministrator: (payload) =>
    api.post('/admin/administrators/invite', payload).then((r) => r.data.data),
  updateAdministratorRole: (id, payload) =>
    api.patch(`/admin/administrators/${id}/role`, payload).then((r) => r.data.data.user),
  updateAdministratorStatus: (id, payload) =>
    api.patch(`/admin/administrators/${id}/status`, payload).then((r) => r.data.data.user),
  revokeInvitation: (id) => api.delete(`/admin/invitations/${id}`).then((r) => r.data),
  listMusic: (params) => api.get('/admin/music', { params }).then((r) => r.data),
  updateSongStatus: (id, payload) =>
    api.patch(`/admin/music/${id}/status`, payload).then((r) => r.data.data.song),
  listAlbums: () => api.get('/admin/albums').then((r) => r.data.data.albums),
  listArtists: () => api.get('/admin/artists').then((r) => r.data.data.artists),
  verifyArtist: (id, verified) =>
    api.patch(`/admin/artists/${id}/verify`, { verified }).then((r) => r.data.data.artist),
  getAnalytics: () => api.get('/admin/analytics').then((r) => r.data.data),
  listAuditLogs: (params) => api.get('/admin/audit-logs', { params }).then((r) => r.data),
  getSettings: () => api.get('/admin/settings').then((r) => r.data.data.settings),
  updateSettings: (payload) =>
    api.patch('/admin/settings', payload).then((r) => r.data.data.settings),
};

export const notificationService = {
  list: (params) => api.get('/notifications', { params }).then((r) => r.data),
  getUnreadCount: () =>
    api.get('/notifications/unread-count').then((r) => r.data.data.unreadCount),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
};
