import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Shuffle,
  Repeat,
  Repeat1,
  ListMusic,
  Loader2,
  Radio,
  Disc3,
  Heart,
  X,
} from 'lucide-react';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { musicService } from '../../services/domain.services.js';
import { formatDuration } from '../../utils/formatTime.js';

export default function PlayerBar() {
  const {
    currentTrack,
    queue,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    error,
    autoplayBlocked,
    roomControlled,
    queueDrawerOpen,
    togglePlay,
    seek,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleQueueDrawer,
    playTrack,
    removeFromQueue,
    unlockAutoplay,
  } = usePlayerStore();

  const user = useAuthStore((s) => s.user);
  const toggleFavoriteLocal = useAuthStore((s) => s.toggleFavoriteLocal);
  const activeRoom = useRoomStore((s) => s.activeRoom);

  const isLiked = currentTrack
    ? (user?.favoriteSongs || []).some((id) => String(id) === String(currentTrack._id))
    : false;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleLike = async () => {
    if (!currentTrack) return;
    const res = await musicService.toggleLike(currentTrack._id);
    toggleFavoriteLocal(currentTrack._id, res.liked);
  };

  return (
    <>
      {autoplayBlocked && (
        <div className="flex items-center justify-center gap-3 border-t border-violet-400/30 bg-violet-950/90 px-4 py-2 text-xs text-violet-100">
          <Radio className="h-4 w-4 animate-pulse text-violet-300" />
          <span>Browser paused live room audio. Click to sync and listen.</span>
          <button
            type="button"
            onClick={unlockAutoplay}
            className="rounded-lg bg-sonic-gradient px-3 py-1 font-semibold text-white"
          >
            Tap to Sync &amp; Play
          </button>
        </div>
      )}

      {queueDrawerOpen && (
        <div className="fixed bottom-[84px] right-4 z-40 w-80 max-w-[92vw] rounded-2xl border border-violet-400/25 bg-surface/95 p-4 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between pb-3">
            <h3 className="font-display text-sm font-semibold text-white">
              Up Next ({queue.length})
            </h3>
            <button
              type="button"
              onClick={toggleQueueDrawer}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {queue.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Your queue is empty.</p>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {queue.map((track) => {
                const active = String(currentTrack?._id) === String(track._id);
                return (
                  <div
                    key={track._id}
                    className={`flex items-center gap-2.5 rounded-xl p-2 ${
                      active ? 'bg-violet-500/20' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => !roomControlled && playTrack(track, queue)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <img
                        src={track.coverImageUrl || track.album?.coverImageUrl}
                        alt={track.title}
                        className="h-9 w-9 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">{track.title}</p>
                        <p className="truncate text-[11px] text-slate-400">{track.artist?.name}</p>
                      </div>
                    </button>
                    {!roomControlled && (
                      <button
                        type="button"
                        onClick={() => removeFromQueue(track._id)}
                        className="rounded p-1 text-slate-500 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <footer
        aria-label="Audio player"
        className="relative z-30 flex h-[78px] shrink-0 items-center justify-between gap-3 border-t border-border bg-surface/92 px-3 backdrop-blur-2xl sm:gap-4 sm:px-6"
      >
        {/* Left: Current track */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {currentTrack?.coverImageUrl ? (
            <img
              src={currentTrack.coverImageUrl}
              alt={currentTrack.title}
              className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-violet-400/25"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-elevated">
              <Disc3 className="h-5 w-5 text-violet-300/80" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">
              {currentTrack ? currentTrack.title : 'Ready to stream'}
            </p>
            <p className="truncate text-xs text-slate-400">
              {error ? (
                <span className="text-rose-300">{error}</span>
              ) : roomControlled && activeRoom ? (
                <span className="inline-flex items-center gap-1 text-violet-300">
                  <Radio className="h-3 w-3" /> Synced to {activeRoom.name}
                </span>
              ) : currentTrack ? (
                currentTrack.artist?.name || 'SonicSpace Artist'
              ) : (
                'Pick a song from Discover or join a room'
              )}
            </p>
          </div>
          {currentTrack && (
            <button
              type="button"
              onClick={handleLike}
              aria-label="Toggle favourite"
              className={`hidden rounded-lg p-1.5 transition hover:bg-white/10 sm:inline-flex ${
                isLiked ? 'text-fuchsia-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {/* Center: Controls & Seek */}
        <div className="flex flex-col items-center gap-1.5 sm:min-w-[300px] lg:min-w-[400px]">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              disabled={roomControlled}
              title="Shuffle"
              aria-label="Shuffle"
              className={`hidden transition disabled:opacity-40 sm:inline-flex ${
                shuffle ? 'text-violet-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={prevTrack}
              disabled={!currentTrack || roomControlled}
              aria-label="Previous track"
              className="text-slate-300 transition hover:text-white disabled:opacity-35"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!currentTrack || roomControlled}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title={roomControlled ? 'Playback is controlled by the room host' : undefined}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-sonic-gradient text-white shadow-glow transition hover:brightness-110 disabled:opacity-40"
            >
              {isBuffering ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="ml-0.5 h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => nextTrack(false)}
              disabled={!currentTrack || roomControlled}
              aria-label="Next track"
              className="text-slate-300 transition hover:text-white disabled:opacity-35"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              disabled={roomControlled}
              title={`Repeat: ${repeat}`}
              aria-label="Toggle repeat mode"
              className={`hidden transition disabled:opacity-40 sm:inline-flex ${
                repeat !== 'off' ? 'text-violet-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </button>
          </div>

          <div className="hidden w-full items-center gap-2 sm:flex">
            <span className="w-9 text-right text-[10px] tabular-nums text-slate-400">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={Math.min(currentTime, duration || 100)}
              disabled={!currentTrack || roomControlled}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek track"
              className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-violet-500 disabled:cursor-not-allowed"
              style={{
                background: `linear-gradient(to right, #8b5cf6 ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
              }}
            />
            <span className="w-9 text-[10px] tabular-nums text-slate-400">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Right: Queue & Volume */}
        <div className="hidden flex-1 items-center justify-end gap-3 md:flex">
          <button
            type="button"
            onClick={toggleQueueDrawer}
            aria-label="Toggle queue"
            className={`rounded-lg p-1.5 transition hover:bg-white/10 ${
              queueDrawerOpen ? 'text-violet-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ListMusic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="text-slate-400 transition hover:text-white"
          >
            {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-white/15 accent-violet-500"
          />
        </div>
      </footer>
    </>
  );
}
