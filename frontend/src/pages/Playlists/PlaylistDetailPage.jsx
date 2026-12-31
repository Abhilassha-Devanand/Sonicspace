import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Play, Trash2, Share2, ArrowLeft, ListMusic, Plus, Search, Check, X } from 'lucide-react';
import { musicService, playlistService } from '../../services/domain.services.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';
import { formatDuration } from '../../utils/formatTime.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function PlaylistDetailPage() {
  const { playlistId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [playlist, setPlaylist] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);

  // Built-in searchable "Add Songs" picker right inside the playlist page
  const [showPicker, setShowPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [availableSongs, setAvailableSongs] = useState([]);
  const [loadingSongs, setLoadingSongs] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const load = () => {
    playlistService
      .getOne(playlistId)
      .then(setPlaylist)
      .catch((err) => setActionError(getErrorMessage(err, 'Could not load playlist.')));
  };

  useEffect(() => {
    load();
  }, [playlistId]);

  // Load catalogue tracks when picker opens or search query changes
  useEffect(() => {
    if (!showPicker) return undefined;
    const timer = setTimeout(() => {
      setLoadingSongs(true);
      const q = searchQuery.trim();
      const request = q
        ? musicService.search(q, 'songs').then((res) => res.songs || [])
        : musicService.getSongs({ sort: 'popular', limit: 30 }).then((res) => res.data.songs || []);

      request
        .then(setAvailableSongs)
        .catch(() => setAvailableSongs([]))
        .finally(() => setLoadingSongs(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [showPicker, searchQuery]);

  if (!playlist) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        {actionError || 'Loading playlist…'}
      </div>
    );
  }

  const tracks = (playlist.tracks || []).map((t) => t.song).filter(Boolean);
  const existingIds = new Set(tracks.map((t) => String(t._id)));
  const isOwner = String(playlist.owner?._id) === String(user?._id);
  const isCollaborator = (playlist.collaborators || []).some(
    (id) => String(id) === String(user?._id)
  );
  const canEdit = isOwner || isCollaborator;

  const handleDelete = async () => {
    await playlistService.remove(playlist._id);
    navigate('/playlists');
  };

  const handleAddTrack = async (songId) => {
    setAddingId(songId);
    setActionError('');
    try {
      const updated = await playlistService.addTrack(playlist._id, songId);
      setPlaylist(updated);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not add song to playlist.'));
    } finally {
      setAddingId(null);
    }
  };

  const handleRemoveTrack = async (songId) => {
    setActionError('');
    try {
      const updated = await playlistService.removeTrack(playlist._id, songId);
      setPlaylist(updated);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not remove track.'));
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      {actionError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {actionError}
        </div>
      )}

      <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-end">
        {playlist.coverImageUrl || tracks[0]?.coverImageUrl ? (
          <img
            src={playlist.coverImageUrl || tracks[0].coverImageUrl}
            alt={playlist.name}
            className="h-40 w-40 shrink-0 rounded-2xl object-cover shadow-xl"
          />
        ) : (
          <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/30 to-fuchsia-500/30">
            <ListMusic className="h-14 w-14 text-violet-200" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
            {playlist.isPublic ? 'Public Playlist' : 'Private Playlist'}
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="mt-2 text-sm text-slate-300">{playlist.description}</p>
          )}
          <p className="mt-2 text-xs text-slate-400">
            by {playlist.owner?.displayName} · {tracks.length} tracks
            {playlist.totalDurationSec ? ` · ${formatDuration(playlist.totalDurationSec)}` : ''}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playTrack(tracks[0], tracks, 'playlist')}
              className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow disabled:opacity-40"
            >
              <Play className="h-4 w-4" /> Play All
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowPicker((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-400/40 bg-violet-500/20 px-4 py-2.5 text-sm font-semibold text-violet-100 transition hover:bg-violet-500/35"
              >
                {showPicker ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {showPicker ? 'Close Song Picker' : 'Add Songs'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10"
            >
              <Share2 className="h-4 w-4" /> Share
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Add Songs Picker */}
      {canEdit && showPicker && (
        <section className="glass-panel space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Add Songs to &ldquo;{playlist.name}&rdquo;
              </h2>
              <p className="text-xs text-slate-400">
                Includes main catalogue and approved Community Studio tracks.
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search songs by title or genre…"
              className="w-full rounded-xl border border-border bg-elevated py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
            />
          </div>

          <div className="max-h-80 divide-y divide-white/[0.05] overflow-y-auto rounded-xl border border-white/5 bg-void/40">
            {loadingSongs ? (
              <p className="py-8 text-center text-xs text-slate-400">Searching catalogue…</p>
            ) : availableSongs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No matching songs found.</p>
            ) : (
              availableSongs.map((song) => {
                const alreadyAdded = existingIds.has(String(song._id));
                const busy = addingId === song._id;
                return (
                  <div
                    key={song._id}
                    className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/[0.03]"
                  >
                    <img
                      src={song.coverImageUrl || song.album?.coverImageUrl}
                      alt={song.title}
                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{song.title}</p>
                      <p className="truncate text-xs text-slate-400">
                        {song.artist?.name || 'Artist'}
                        {song.album?.title ? ` · ${song.album.title}` : ''}
                      </p>
                    </div>
                    <span className="hidden text-xs tabular-nums text-slate-500 sm:inline">
                      {formatDuration(song.durationSec)}
                    </span>
                    <button
                      type="button"
                      disabled={alreadyAdded || busy}
                      onClick={() => handleAddTrack(song._id)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        alreadyAdded
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-violet-500/25 text-violet-100 hover:bg-violet-500/40'
                      } disabled:opacity-70`}
                    >
                      {alreadyAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Added
                        </>
                      ) : busy ? (
                        'Adding…'
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Add
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Playlist Tracks */}
      <div className="glass-card rounded-2xl p-3">
        {tracks.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <p className="text-sm text-slate-300">This playlist has no songs yet.</p>
            {canEdit && !showPicker && (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white shadow-glow"
              >
                <Plus className="h-4 w-4" /> Add Songs Now
              </button>
            )}
          </div>
        ) : (
          tracks.map((track, idx) => (
            <TrackRow
              key={track._id}
              track={track}
              index={idx}
              listContext={tracks}
              source="playlist"
              trailing={
                canEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveTrack(track._id);
                    }}
                    title="Remove from playlist"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )
              }
            />
          ))
        )}
      </div>

      {shareOpen && (
        <ShareModal type="playlist" item={playlist} onClose={() => setShareOpen(false)} />
      )}
    </div>
  );
}
