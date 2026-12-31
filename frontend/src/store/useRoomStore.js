import { create } from 'zustand';
import { getSocket } from '../services/socket.js';
import { audioEngine } from '../services/audioEngine.js';
import { roomService } from '../services/domain.services.js';
import { usePlayerStore } from './usePlayerStore.js';

let pingIntervalId = null;
let driftIntervalId = null;
let offsetSamples = [];

function computeMedian(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function calculateServerExpectedMs(playbackState, clockOffsetMs) {
  if (!playbackState) return 0;
  const basePos = Number(playbackState.positionMs) || 0;
  if (playbackState.status !== 'playing') return basePos;
  const lastSyncMs = new Date(playbackState.lastSyncAt).getTime();
  const estimatedServerNow = Date.now() + clockOffsetMs;
  const maxMs = playbackState.currentSong?.durationSec
    ? playbackState.currentSong.durationSec * 1000
    : Infinity;
  return Math.min(maxMs, Math.max(0, basePos + (estimatedServerNow - lastSyncMs)));
}

export const useRoomStore = create((set, get) => ({
  activeRoom: null,
  playbackState: null,
  queue: [],
  participants: [],
  messages: [],
  clockOffsetMs: 0,
  rttMs: 0,
  driftMs: 0,
  syncStatus: 'idle', // 'idle' | 'syncing' | 'synced' | 'adjusting'
  liveNotice: null,
  error: null,
  loading: false,

  measureClockOffset: () => {
    const socket = getSocket();
    if (!socket?.connected) return;
    const t0 = Date.now();
    socket.emit('room:ping', { t0 }, ({ serverTime } = {}) => {
      if (!serverTime) return;
      const t1 = Date.now();
      const rtt = t1 - t0;
      const offset = serverTime - (t0 + t1) / 2;
      offsetSamples = [...offsetSamples.slice(-4), offset];
      set({
        rttMs: Math.round(rtt),
        clockOffsetMs: Math.round(computeMedian(offsetSamples)),
      });
    });
  },

  startSyncLoops: () => {
    get().stopSyncLoops();
    get().measureClockOffset();
    pingIntervalId = setInterval(() => get().measureClockOffset(), 15000);

    // Tiered client drift correction every 1s
    driftIntervalId = setInterval(() => {
      const { playbackState, clockOffsetMs, activeRoom } = get();
      if (!activeRoom || !playbackState?.currentSong) return;

      const expectedMs = calculateServerExpectedMs(playbackState, clockOffsetMs);
      if (playbackState.status !== 'playing') {
        audioEngine.setPlaybackRate(1);
        set({ driftMs: 0, syncStatus: 'synced' });
        return;
      }

      if (audioEngine.isPaused()) return;

      const actualMs = audioEngine.getCurrentTimeMs();
      const drift = expectedMs - actualMs; // > 0 means client is behind server
      const absDrift = Math.abs(drift);

      set({ driftMs: Math.round(drift) });

      if (absDrift < 150) {
        audioEngine.setPlaybackRate(1);
        set({ syncStatus: 'synced' });
      } else if (absDrift <= 1000) {
        // Gentle rate nudge to smoothly converge without audible skipping
        audioEngine.setPlaybackRate(drift > 0 ? 1.04 : 0.96);
        set({ syncStatus: 'adjusting' });
      } else {
        // Hard seek when drift exceeds 1 second
        audioEngine.setPlaybackRate(1);
        audioEngine.seek(expectedMs / 1000);
        set({ syncStatus: 'syncing' });
      }
    }, 1000);
  },

  stopSyncLoops: () => {
    if (pingIntervalId) {
      clearInterval(pingIntervalId);
      pingIntervalId = null;
    }
    if (driftIntervalId) {
      clearInterval(driftIntervalId);
      driftIntervalId = null;
    }
    offsetSamples = [];
  },

  joinRoomSession: async ({ roomId, roomCode, joinedVia }) => {
    set({ loading: true, error: null });
    const socket = getSocket();

    // Load message history in parallel if roomId is known
    const applySnapshot = async (snapshot) => {
      const room = snapshot.room;
      set({
        activeRoom: room,
        playbackState: room.playbackState,
        queue: room.queue || [],
        participants: room.participants || [],
        loading: false,
        syncStatus: 'synced',
      });

      const expectedMs = calculateServerExpectedMs(room.playbackState, get().clockOffsetMs);
      await usePlayerStore.getState().applyRoomTrackState({
        song: room.playbackState?.currentSong,
        status: room.playbackState?.status,
        expectedPositionMs: expectedMs,
      });

      usePlayerStore.getState().setOnRoomTrackEnded(() => {
        const s = getSocket();
        const active = get().activeRoom;
        const ps = get().playbackState;
        if (s && active && ps) {
          s.emit('room:track_ended', { roomId: active._id, version: ps.version });
        }
      });

      get().startSyncLoops();

      const msgData = await roomService.getMessages(room._id, { limit: 40 }).catch(() => ({
        messages: [],
      }));
      set({ messages: msgData.messages || [] });
    };

    if (socket?.connected) {
      return new Promise((resolve, reject) => {
        socket.emit('room:join', { roomId, roomCode, joinedVia }, async (ack) => {
          if (!ack?.ok) {
            set({ loading: false, error: ack?.message || 'Unable to join room.' });
            return reject(new Error(ack?.message || 'Unable to join room.'));
          }
          await applySnapshot(ack);
          resolve(ack.room);
        });
      });
    }

    // REST fallback if socket is momentarily reconnecting
    const joined = await roomService.join({ roomId, roomCode });
    const snap = await roomService.getSnapshot(joined.room._id);
    await applySnapshot(snap);
    return joined.room;
  },

  leaveRoomSession: async () => {
    const room = get().activeRoom;
    get().stopSyncLoops();
    usePlayerStore.getState().setOnRoomTrackEnded(null);
    usePlayerStore.getState().releaseRoomControl();
    if (room) {
      getSocket()?.emit('room:leave', { roomId: room._id });
    }
    set({
      activeRoom: null,
      playbackState: null,
      queue: [],
      participants: [],
      messages: [],
      syncStatus: 'idle',
      driftMs: 0,
      error: null,
    });
  },

  sendPlaybackCommand: (action, extra = {}) =>
    new Promise((resolve, reject) => {
      const socket = getSocket();
      const { activeRoom, playbackState } = get();
      if (!socket?.connected || !activeRoom) {
        return reject(new Error('Not connected to room.'));
      }
      socket.emit(
        'room:playback_command',
        {
          roomId: activeRoom._id,
          action,
          expectedVersion: playbackState?.version,
          ...extra,
        },
        (ack) => {
          if (ack?.ok) resolve(ack);
          else reject(new Error(ack?.message || 'Command rejected.'));
        }
      );
    }),

  addTrackToQueue: (songId) =>
    new Promise((resolve, reject) => {
      const socket = getSocket();
      const room = get().activeRoom;
      if (!socket?.connected || !room) return reject(new Error('Not connected to room.'));
      socket.emit('room:queue_add', { roomId: room._id, songId }, (ack) => {
        if (ack?.ok) resolve(ack);
        else reject(new Error(ack?.message || 'Could not add track.'));
      });
    }),

  removeQueueItem: (queueItemId) => {
    const room = get().activeRoom;
    if (room) getSocket()?.emit('room:queue_remove', { roomId: room._id, queueItemId });
  },

  approveQueueItem: (queueItemId) => {
    const room = get().activeRoom;
    if (room) getSocket()?.emit('room:queue_approve', { roomId: room._id, queueItemId });
  },

  sendRoomChat: (content, type = 'text', sharedSongId = null) =>
    new Promise((resolve, reject) => {
      const socket = getSocket();
      const room = get().activeRoom;
      if (!socket?.connected || !room) return reject(new Error('Not connected to room.'));
      const clientMessageId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      socket.emit(
        'room:chat_send',
        { roomId: room._id, clientMessageId, content, type, sharedSongId },
        (ack) => {
          if (ack?.ok) resolve(ack.message);
          else reject(new Error(ack?.message || 'Failed to send message.'));
        }
      );
    }),

  handleRoomSync: async ({ playbackState, queue }) => {
    if (!playbackState) return;
    set((state) => ({
      playbackState,
      queue: queue || state.queue,
      syncStatus: 'synced',
    }));
    const expectedMs = calculateServerExpectedMs(playbackState, get().clockOffsetMs);
    await usePlayerStore.getState().applyRoomTrackState({
      song: playbackState.currentSong,
      status: playbackState.status,
      expectedPositionMs: expectedMs,
    });
  },

  handleQueueUpdated: async ({ queue, playbackState }) => {
    set((state) => ({
      queue: queue || state.queue,
      playbackState: playbackState || state.playbackState,
    }));
    if (playbackState?.currentSong) {
      const expectedMs = calculateServerExpectedMs(playbackState, get().clockOffsetMs);
      await usePlayerStore.getState().applyRoomTrackState({
        song: playbackState.currentSong,
        status: playbackState.status,
        expectedPositionMs: expectedMs,
      });
    }
  },

  handleParticipantsUpdated: (participants, joinInfo = null) => {
    if (!Array.isArray(participants)) return;
    set((state) => ({
      participants,
      activeRoom: state.activeRoom ? { ...state.activeRoom, participants } : state.activeRoom,
      liveNotice: joinInfo?.user
        ? {
            id: Date.now(),
            text: `${joinInfo.user.displayName} joined ${
              joinInfo.joinedVia === 'code' ? 'via room code' : 'from Live Rooms'
            }`,
          }
        : state.liveNotice,
    }));
  },

  clearLiveNotice: () => set({ liveNotice: null }),

  handleHostChanged: ({ newHostId, participants }) => {
    set((state) => ({
      participants: participants || state.participants,
      activeRoom: state.activeRoom
        ? { ...state.activeRoom, host: { _id: newHostId }, participants: participants || state.participants }
        : state.activeRoom,
    }));
  },

  handleChatMessage: ({ message }) => {
    set((state) => {
      if (state.messages.some((m) => m._id === message._id)) return state;
      return { messages: [...state.messages, message] };
    });
  },

  handleRoomClosed: (reason) => {
    get().stopSyncLoops();
    usePlayerStore.getState().releaseRoomControl();
    set({
      error: reason || 'This listening room was ended by the host.',
      activeRoom: null,
      playbackState: null,
      queue: [],
      participants: [],
    });
  },
}));
