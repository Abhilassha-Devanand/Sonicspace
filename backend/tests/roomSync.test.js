import { describe, it, expect } from 'vitest';
import {
  applyPlaybackTransition,
  canControlPlayback,
  computeExpectedPositionMs,
  selectNextHost,
} from '../services/roomSync.service.js';

const HOST_ID = '507f1f77bcf86cd799439011';
const COHOST_ID = '507f1f77bcf86cd799439012';
const GUEST_ID = '507f1f77bcf86cd799439013';
const SONG_A = '507f1f77bcf86cd799439021';
const SONG_B = '507f1f77bcf86cd799439022';
const SONG_C = '507f1f77bcf86cd799439023';

function createRoom(overrides = {}) {
  return {
    host: HOST_ID,
    settings: {
      allowParticipantQueueAdd: true,
      requireApprovalForQueue: false,
      allowCoHostControl: true,
      repeatMode: 'off',
      ...(overrides.settings || {}),
    },
    participants: [
      { user: HOST_ID, role: 'host', joinedAt: new Date(1000), isConnected: true },
      { user: COHOST_ID, role: 'cohost', joinedAt: new Date(2000), isConnected: true },
      { user: GUEST_ID, role: 'listener', joinedAt: new Date(3000), isConnected: true },
    ],
    playbackState: {
      currentSong: SONG_A,
      status: 'paused',
      positionMs: 30000,
      lastSyncAt: new Date(100000),
      version: 2,
      updatedBy: HOST_ID,
    },
    queue: [
      { song: SONG_B, addedBy: GUEST_ID, status: 'approved' },
      { song: SONG_C, addedBy: GUEST_ID, status: 'suggested' },
    ],
    history: [],
    ...overrides,
  };
}

describe('Room Sync Engine — Server-Authoritative Playback', () => {
  it('computes expected position accurately for playing vs paused state', () => {
    const playingState = { status: 'playing', positionMs: 12000, lastSyncAt: new Date(10000) };
    expect(computeExpectedPositionMs(playingState, 15500)).toBe(17500);
    expect(computeExpectedPositionMs(playingState, 15500, 14000)).toBe(14000);

    const pausedState = { status: 'paused', positionMs: 12000, lastSyncAt: new Date(10000) };
    expect(computeExpectedPositionMs(pausedState, 50000)).toBe(12000);
  });

  it('enforces host and cohost playback permissions', () => {
    const room = createRoom();
    expect(canControlPlayback(room, HOST_ID)).toBe(true);
    expect(canControlPlayback(room, COHOST_ID)).toBe(true);
    expect(canControlPlayback(room, GUEST_ID)).toBe(false);

    const restricted = createRoom({ settings: { allowCoHostControl: false } });
    expect(canControlPlayback(restricted, COHOST_ID)).toBe(false);
    expect(canControlPlayback(restricted, HOST_ID)).toBe(true);
  });

  it('rejects unauthorized listener playback commands', () => {
    const room = createRoom();
    expect(() =>
      applyPlaybackTransition(room, GUEST_ID, { action: 'play' }, { nowMs: 105000 })
    ).toThrow(/host|co-host/i);
  });

  it('rejects stale version commands for optimistic concurrency safety', () => {
    const room = createRoom();
    expect(() =>
      applyPlaybackTransition(
        room,
        HOST_ID,
        { action: 'seek', positionMs: 5000, expectedVersion: 1 },
        { nowMs: 105000 }
      )
    ).toThrow(/updated by another command/i);
  });

  it('advances playback state cleanly on play, pause, seek, and version increment', () => {
    const room = createRoom();
    const played = applyPlaybackTransition(
      room,
      HOST_ID,
      { action: 'play', expectedVersion: 2 },
      { nowMs: 105000 }
    );
    expect(played.playbackState.status).toBe('playing');
    expect(played.playbackState.positionMs).toBe(30000);
    expect(played.playbackState.version).toBe(3);

    room.playbackState = played.playbackState;
    const paused = applyPlaybackTransition(
      room,
      COHOST_ID,
      { action: 'pause', expectedVersion: 3 },
      { nowMs: 112500 }
    );
    expect(paused.playbackState.status).toBe('paused');
    expect(paused.playbackState.positionMs).toBe(37500);
    expect(paused.playbackState.version).toBe(4);

    room.playbackState = paused.playbackState;
    const seeked = applyPlaybackTransition(
      room,
      HOST_ID,
      { action: 'seek', positionMs: 999999, expectedVersion: 4 },
      { nowMs: 113000, songDurationMs: 180000 }
    );
    expect(seeked.playbackState.positionMs).toBe(180000);
  });

  it('skips suggested queue items on next track and records history', () => {
    const room = createRoom();
    const result = applyPlaybackTransition(
      room,
      HOST_ID,
      { action: 'next', expectedVersion: 2 },
      { nowMs: 105000 }
    );
    expect(result.playbackState.currentSong).toBe(SONG_B);
    expect(result.playbackState.positionMs).toBe(0);
    expect(result.playbackState.status).toBe('playing');
    expect(result.history).toEqual([SONG_A]);
    // Suggested track SONG_C remains untouched until approved
    expect(result.queue).toHaveLength(1);
    expect(result.queue[0].song).toBe(SONG_C);
  });

  it('handles repeatMode=one and repeatMode=all accurately', () => {
    const repeatOne = createRoom({ settings: { repeatMode: 'one' } });
    const resOne = applyPlaybackTransition(
      repeatOne,
      HOST_ID,
      { action: 'next', fromTrackEnd: true },
      { nowMs: 105000 }
    );
    expect(resOne.playbackState.currentSong).toBe(SONG_A);
    expect(resOne.playbackState.positionMs).toBe(0);

    const repeatAll = createRoom({ settings: { repeatMode: 'all' } });
    const resAll = applyPlaybackTransition(repeatAll, HOST_ID, { action: 'next' }, { nowMs: 105000 });
    expect(resAll.playbackState.currentSong).toBe(SONG_B);
    expect(resAll.queue.some((q) => q.song === SONG_A)).toBe(true);
  });

  it('handles previous track: restarts after 5s, pops history within 5s', () => {
    const roomAfter5s = createRoom();
    const restart = applyPlaybackTransition(roomAfter5s, HOST_ID, { action: 'previous' }, { nowMs: 105000 });
    expect(restart.playbackState.currentSong).toBe(SONG_A);
    expect(restart.playbackState.positionMs).toBe(0);

    const roomAtStart = createRoom({
      history: [SONG_C],
      playbackState: {
        currentSong: SONG_A,
        status: 'playing',
        positionMs: 1000,
        lastSyncAt: new Date(100000),
        version: 1,
      },
    });
    const back = applyPlaybackTransition(roomAtStart, HOST_ID, { action: 'previous' }, { nowMs: 101500 });
    expect(back.playbackState.currentSong).toBe(SONG_C);
    expect(back.queue[0].song).toBe(SONG_A);
  });

  it('selects next host deterministically prioritizing connected cohosts', () => {
    const room = createRoom();
    expect(selectNextHost(room, HOST_ID)?.user).toBe(COHOST_ID);

    room.participants[1].isConnected = false;
    expect(selectNextHost(room, HOST_ID)?.user).toBe(GUEST_ID);

    room.participants[2].isConnected = false;
    expect(selectNextHost(room, HOST_ID)).toBeNull();
  });
});
