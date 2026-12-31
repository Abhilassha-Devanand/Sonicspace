import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ListMusic, Globe, Lock } from 'lucide-react';
import { playlistService } from '../../services/domain.services.js';
import { formatDuration } from '../../utils/formatTime.js';

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', isPublic: true });
  const [creating, setCreating] = useState(false);

  const load = () => playlistService.getMine().then(setPlaylists).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreating(true);
    try {
      await playlistService.create(form);
      setForm({ name: '', description: '', isPublic: true });
      setShowCreate(false);
      await load();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Playlists</h1>
          <p className="mt-1 text-sm text-slate-400">Create, organize, and share custom collections.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          New Playlist
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="glass-panel rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Create Playlist</h2>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="Playlist name (e.g., Late Night Focus)"
            className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Short description (optional)"
            rows={2}
            className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((p) => ({ ...p, isPublic: e.target.checked }))}
                className="accent-violet-500"
              />
              Make playlist public
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-sonic-gradient px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {creating ? 'Creating…' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      )}

      {playlists.length === 0 ? (
        <div className="glass-card flex flex-col items-center rounded-2xl p-12 text-center">
          <ListMusic className="h-10 w-10 text-violet-300/70" />
          <p className="mt-3 text-sm font-semibold text-white">No playlists yet</p>
          <p className="mt-1 text-xs text-slate-400">Create your first playlist to organize your favourite tracks.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((pl) => {
            const cover = pl.coverImageUrl || pl.tracks?.[0]?.song?.coverImageUrl;
            return (
              <Link key={pl._id} to={`/playlists/${pl._id}`} className="glass-card rounded-2xl p-4">
                <div className="flex items-start gap-4">
                  {cover ? (
                    <img src={cover} alt={pl.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/30 to-fuchsia-500/30">
                      <ListMusic className="h-7 w-7 text-violet-200" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-base font-semibold text-white">{pl.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {pl.description || 'Personal playlist'}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                      {pl.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      <span>{pl.tracks?.length || 0} tracks</span>
                      <span>·</span>
                      <span>{formatDuration(pl.totalDurationSec)}</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
