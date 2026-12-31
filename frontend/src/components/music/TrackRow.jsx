import { Play, Pause, Heart, ListPlus, Share2 } from 'lucide-react';
import { formatDuration } from '../../utils/formatTime.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { musicService } from '../../services/domain.services.js';

export default function TrackRow({
  track,
  index,
  listContext = null,
  source = 'solo',
  onAddToPlaylist,
  onShare,
  trailing = null,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay, addToQueue } = usePlayerStore();
  const user = useAuthStore((s) => s.user);
  const toggleFavoriteLocal = useAuthStore((s) => s.toggleFavoriteLocal);

  const isCurrent = String(currentTrack?._id) === String(track._id);
  const isLiked = (user?.favoriteSongs || []).some((id) => String(id) === String(track._id));

  const handlePlay = () => {
    if (isCurrent) togglePlay();
    else playTrack(track, listContext, source);
  };

  const handleLike = async (e) => {
    e.stopPropagation();
    const res = await musicService.toggleLike(track._id);
    toggleFavoriteLocal(track._id, res.liked);
  };

  return (
    <div
      onClick={handlePlay}
      className={`group flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition ${
        isCurrent
          ? 'bg-violet-500/15 ring-1 ring-violet-400/25'
          : 'hover:bg-white/[0.04]'
      }`}
    >
      <div className="flex w-7 shrink-0 items-center justify-center text-xs text-slate-400">
        {isCurrent && isPlaying ? (
          <Pause className="h-4 w-4 text-violet-300" />
        ) : (
          <>
            <span className="group-hover:hidden tabular-nums">{index + 1}</span>
            <Play className="hidden h-4 w-4 text-white group-hover:block" />
          </>
        )}
      </div>

      <img
        src={track.coverImageUrl || track.album?.coverImageUrl}
        alt={track.title}
        className="h-10 w-10 shrink-0 rounded-lg object-cover"
      />

      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-medium ${isCurrent ? 'text-violet-200' : 'text-white'}`}>
          {track.title}
        </p>
        <p className="truncate text-xs text-slate-400">
          {track.artist?.name || 'Unknown Artist'}
          {track.album?.title ? ` · ${track.album.title}` : ''}
        </p>
      </div>

      <span className="hidden rounded-full bg-white/5 px-2.5 py-0.5 text-[10px] capitalize text-slate-400 md:inline">
        {track.genre}
      </span>

      <div className="flex items-center gap-1.5 opacity-75 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={handleLike}
          aria-label={isLiked ? 'Remove from favourites' : 'Add to favourites'}
          className={`rounded-lg p-1.5 transition hover:bg-white/10 ${
            isLiked ? 'text-fuchsia-400' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onAddToPlaylist) onAddToPlaylist(track);
            else addToQueue(track);
          }}
          title={onAddToPlaylist ? 'Add to playlist' : 'Add to queue'}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <ListPlus className="h-4 w-4" />
        </button>
        {onShare && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShare(track);
            }}
            title="Share track in chat"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <Share2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <span className="w-10 shrink-0 text-right text-xs tabular-nums text-slate-400">
        {formatDuration(track.durationSec)}
      </span>
      {trailing}
    </div>
  );
}
