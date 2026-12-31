import { create } from 'zustand';
import { audioEngine } from '../services/audioEngine.js';
import { musicService } from '../services/domain.services.js';
import { getSocket } from '../services/socket.js';

let playSessionReported = new Set();

export const usePlayerStore = create((set, get) => ({
  currentTrack: null,
  queue: [],
  queueIndex: -1,
  isPlaying: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  volume: 0.78,
  muted: false,
  shuffle: false,
  repeat: 'off', // 'off' | 'all' | 'one'
  error: null,
  autoplayBlocked: false,
  queueDrawerOpen: false,
  source: 'solo', // 'solo' | 'playlist' | 'album' | 'room'
  roomControlled: false,

  initAudio: () => {
    audioEngine.setVolume(get().volume);
    audioEngine.bind({
      onTimeUpdate: (time) => {
        set({ currentTime: time });
        const { currentTrack, source, roomControlled } = get();
        if (currentTrack && time >= 12 && !playSessionReported.has(currentTrack._id)) {
          playSessionReported.add(currentTrack._id);
          musicService
            .recordPlay(currentTrack._id, {
              durationListenedSec: Math.round(time),
              source: roomControlled ? 'room' : source,
            })
            .catch(() => {});
        }
      },
      onDurationChange: (duration) => set({ duration }),
      onBuffering: (isBuffering) => set({ isBuffering }),
      onPlayStateChange: (isPlaying) => set({ isPlaying }),
      onError: (message) => set({ error: message, isPlaying: false, isBuffering: false }),
      onEnded: () => {
        const { roomControlled, currentTrack, source } = get();
        if (currentTrack && !playSessionReported.has(`${currentTrack._id}:end`)) {
          playSessionReported.add(`${currentTrack._id}:end`);
          musicService
            .recordPlay(currentTrack._id, {
              durationListenedSec: Math.round(currentTrack.durationSec || get().duration || 0),
              source: roomControlled ? 'room' : source,
            })
            .catch(() => {});
        }
        if (roomControlled) {
          // Delegate track advance to server-authoritative room sync handler
          get().onRoomTrackEnded?.();
        } else {
          get().nextTrack(true);
        }
      },
    });
  },

  onRoomTrackEnded: null,
  setOnRoomTrackEnded: (fn) => set({ onRoomTrackEnded: fn }),

  playTrack: async (track, list = null, source = 'solo') => {
    if (!track?.audioUrl) return;
    playSessionReported.delete(track._id);
    playSessionReported.delete(`${track._id}:end`);

    const nextQueue = list && list.length ? list : get().queue.length ? get().queue : [track];
    let idx = nextQueue.findIndex((t) => String(t._id) === String(track._id));
    if (idx === -1) {
      nextQueue.unshift(track);
      idx = 0;
    }

    set({
      currentTrack: track,
      queue: nextQueue,
      queueIndex: idx,
      source,
      roomControlled: false,
      error: null,
      autoplayBlocked: false,
      currentTime: 0,
      duration: track.durationSec || 0,
    });

    audioEngine.setPlaybackRate(1);
    audioEngine.load(track.audioUrl, 0);
    const res = await audioEngine.play();
    if (!res.ok && res.blocked) {
      set({ autoplayBlocked: true, isPlaying: false });
    }

    getSocket()?.emit('presence:update_activity', { songId: track._id });
  },

  applyRoomTrackState: async ({ song, status, expectedPositionMs }) => {
    if (!song?.audioUrl) {
      audioEngine.pause();
      set({ currentTrack: null, isPlaying: false, roomControlled: true, autoplayBlocked: false });
      return;
    }

    const prevTrackId = get().currentTrack?._id;
    const isNewTrack = String(prevTrackId) !== String(song._id);
    const targetSec = Math.max(0, (expectedPositionMs || 0) / 1000);

    if (isNewTrack) {
      playSessionReported.delete(song._id);
      playSessionReported.delete(`${song._id}:end`);
      audioEngine.load(song.audioUrl, targetSec);
    }

    set({
      currentTrack: song,
      source: 'room',
      roomControlled: true,
      error: null,
      duration: song.durationSec || get().duration,
    });

    if (status === 'playing') {
      const currentMs = audioEngine.getCurrentTimeMs();
      if (isNewTrack || Math.abs(currentMs - (expectedPositionMs || 0)) > 1000) {
        audioEngine.seek(targetSec);
      }
      if (audioEngine.isPaused()) {
        const res = await audioEngine.play();
        if (!res.ok && res.blocked) {
          set({ autoplayBlocked: true, isPlaying: false });
        } else {
          set({ autoplayBlocked: false });
        }
      }
    } else {
      audioEngine.pause();
      audioEngine.setPlaybackRate(1);
      audioEngine.seek(targetSec);
      set({ currentTime: targetSec, autoplayBlocked: false });
    }
  },

  releaseRoomControl: () => {
    audioEngine.setPlaybackRate(1);
    set({ roomControlled: false, source: 'solo', autoplayBlocked: false });
  },

  unlockAutoplay: async () => {
    const res = await audioEngine.play();
    if (res.ok) set({ autoplayBlocked: false });
  },

  togglePlay: async () => {
    const { currentTrack, isPlaying, roomControlled } = get();
    if (!currentTrack || roomControlled) return;
    if (isPlaying) {
      audioEngine.pause();
    } else {
      const res = await audioEngine.play();
      if (!res.ok && res.blocked) set({ autoplayBlocked: true });
    }
  },

  seek: (seconds) => {
    if (get().roomControlled) return;
    audioEngine.seek(seconds);
    set({ currentTime: seconds });
  },

  nextTrack: (fromEnd = false) => {
    const { queue, queueIndex, shuffle, repeat, roomControlled } = get();
    if (roomControlled || queue.length === 0) return;

    if (fromEnd && repeat === 'one') {
      audioEngine.seek(0);
      audioEngine.play();
      return;
    }

    let nextIdx;
    if (shuffle && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === queueIndex);
    } else {
      nextIdx = queueIndex + 1;
      if (nextIdx >= queue.length) {
        if (repeat === 'all') nextIdx = 0;
        else {
          audioEngine.pause();
          set({ isPlaying: false });
          return;
        }
      }
    }

    get().playTrack(queue[nextIdx], queue, get().source);
  },

  prevTrack: () => {
    const { queue, queueIndex, currentTime, roomControlled } = get();
    if (roomControlled || queue.length === 0) return;
    if (currentTime > 4) {
      audioEngine.seek(0);
      set({ currentTime: 0 });
      return;
    }
    const prevIdx = queueIndex <= 0 ? queue.length - 1 : queueIndex - 1;
    get().playTrack(queue[prevIdx], queue, get().source);
  },

  addToQueue: (track) => {
    set((state) => {
      if (!state.currentTrack) {
        return state;
      }
      if (state.queue.some((t) => String(t._id) === String(track._id))) {
        return state;
      }
      return { queue: [...state.queue, track] };
    });
    if (!get().currentTrack) {
      get().playTrack(track);
    }
  },

  removeFromQueue: (songId) => {
    set((state) => {
      const next = state.queue.filter((t) => String(t._id) !== String(songId));
      const newIdx = next.findIndex((t) => String(t._id) === String(state.currentTrack?._id));
      return { queue: next, queueIndex: newIdx };
    });
  },

  setVolume: (volume) => {
    const clamped = Math.min(1, Math.max(0, volume));
    audioEngine.setVolume(clamped);
    set({ volume: clamped, muted: clamped === 0 });
  },

  toggleMute: () => {
    const { muted, volume } = get();
    if (muted) {
      audioEngine.setVolume(volume || 0.7);
      set({ muted: false });
    } else {
      audioEngine.setVolume(0);
      set({ muted: true });
    }
  },

  toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),
  cycleRepeat: () =>
    set((state) => ({
      repeat: state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off',
    })),
  toggleQueueDrawer: () => set((state) => ({ queueDrawerOpen: !state.queueDrawerOpen })),

  resetPlayer: () => {
    playSessionReported.clear();
    audioEngine.stop();
    set({
      currentTrack: null,
      queue: [],
      queueIndex: -1,
      isPlaying: false,
      isBuffering: false,
      currentTime: 0,
      duration: 0,
      error: null,
      autoplayBlocked: false,
      queueDrawerOpen: false,
      source: 'solo',
      roomControlled: false,
      onRoomTrackEnded: null,
    });
  },
}));
