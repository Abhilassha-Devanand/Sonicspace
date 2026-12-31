import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus, Check } from 'lucide-react';
import { musicService, socialService } from '../../services/domain.services.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import Avatar from '../../components/common/Avatar.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [results, setResults] = useState({ songs: [], artists: [], albums: [], playlists: [], users: [] });
  const [loading, setLoading] = useState(false);
  const [requestedIds, setRequestedIds] = useState(new Set());
  const [shareItem, setShareItem] = useState(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ songs: [], artists: [], albums: [], playlists: [], users: [] });
      return undefined;
    }
    const timer = setTimeout(() => {
      setLoading(true);
      musicService
        .search(trimmed, tab)
        .then(setResults)
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, tab]);

  const handleSendFriendRequest = async (userId) => {
    await socialService.sendRequest(userId).catch(() => {});
    setRequestedIds((prev) => new Set([...prev, userId]));
  };

  return (
    <div className="space-y-6 pb-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Search</h1>
        <p className="mt-1 text-sm text-slate-400">
          Find songs, artists, albums, public playlists, and friends.
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search SonicSpace…"
          className="w-full rounded-2xl border border-violet-400/25 bg-elevated/80 py-3.5 pl-12 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'songs', 'artists', 'albums', 'playlists', 'users'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-3.5 py-1 text-xs font-medium capitalize transition ${
              tab === t
                ? 'bg-sonic-gradient text-white'
                : 'border border-border bg-elevated/60 text-slate-300 hover:border-violet-400/40'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {!query.trim() ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Start typing to search across SonicSpace.
        </div>
      ) : loading ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">Searching…</div>
      ) : (
        <div className="space-y-6">
          {results.songs?.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-base font-semibold text-white">Songs</h2>
              <div className="glass-card rounded-2xl p-2.5">
                {results.songs.map((track, idx) => (
                  <TrackRow
                    key={track._id}
                    track={track}
                    index={idx}
                    listContext={results.songs}
                    onAddToPlaylist={(t) => setShareItem(t)}
                    onShare={(t) => setShareItem(t)}
                  />
                ))}
              </div>
            </section>
          )}

          {results.artists?.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-base font-semibold text-white">Artists</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {results.artists.map((artist) => (
                  <Link key={artist._id} to={`/artists/${artist._id}`} className="glass-card flex items-center gap-3 rounded-2xl p-3">
                    <img src={artist.imageUrl} alt={artist.name} className="h-12 w-12 rounded-full object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{artist.name}</p>
                      <p className="truncate text-xs capitalize text-slate-400">{artist.genres?.[0]}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.albums?.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-base font-semibold text-white">Albums</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {results.albums.map((album) => (
                  <Link key={album._id} to={`/albums/${album._id}`} className="glass-card flex items-center gap-3 rounded-2xl p-3">
                    <img src={album.coverImageUrl} alt={album.title} className="h-12 w-12 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{album.title}</p>
                      <p className="truncate text-xs text-slate-400">{album.artist?.name}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.playlists?.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-base font-semibold text-white">Playlists</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.playlists.map((pl) => (
                  <Link key={pl._id} to={`/playlists/${pl._id}`} className="glass-card rounded-2xl p-4">
                    <p className="truncate text-sm font-semibold text-white">{pl.name}</p>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      by {pl.owner?.displayName} · {pl.tracks?.length || 0} tracks
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.users?.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-base font-semibold text-white">Users</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.users.map((u) => {
                  const sent = requestedIds.has(u._id);
                  return (
                    <div key={u._id} className="glass-card flex items-center justify-between gap-3 rounded-2xl p-3.5">
                      <Link to={`/profile/${u._id}`} className="flex min-w-0 items-center gap-3">
                        <Avatar user={u} size="sm" showStatus />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{u.displayName}</p>
                          <p className="truncate text-xs text-slate-400">@{u.username}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => handleSendFriendRequest(u._id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-violet-500/20 px-2.5 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/35 disabled:opacity-60"
                      >
                        {sent ? <Check className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                        {sent ? 'Sent' : 'Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {results.songs?.length === 0 &&
            results.artists?.length === 0 &&
            results.albums?.length === 0 &&
            results.playlists?.length === 0 &&
            results.users?.length === 0 && (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
                No matches found for &ldquo;{query}&rdquo;.
              </div>
            )}
        </div>
      )}

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
    </div>
  );
}
