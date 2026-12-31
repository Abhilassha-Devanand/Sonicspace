import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Clock, Disc3, Users } from 'lucide-react';
import { musicService } from '../../services/domain.services.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';

export default function LibraryPage() {
  const [library, setLibrary] = useState({
    favoriteSongs: [],
    recentlyPlayed: [],
    savedAlbums: [],
    followedArtists: [],
  });
  const [tab, setTab] = useState('favorites');
  const [loading, setLoading] = useState(true);
  const [shareItem, setShareItem] = useState(null);

  useEffect(() => {
    musicService
      .getLibrary()
      .then(setLibrary)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const tabs = [
    { key: 'favorites', label: `Favourites (${library.favoriteSongs.length})`, icon: Heart },
    { key: 'recent', label: `Recently Played (${library.recentlyPlayed.length})`, icon: Clock },
    { key: 'albums', label: `Saved Albums (${library.savedAlbums.length})`, icon: Disc3 },
    { key: 'artists', label: `Following (${library.followedArtists.length})`, icon: Users },
  ];

  return (
    <div className="space-y-6 pb-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Your Library</h1>
        <p className="mt-1 text-sm text-slate-400">Your liked tracks, history, saved albums, and followed artists.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
              tab === key
                ? 'bg-sonic-gradient text-white shadow-glow'
                : 'border border-border bg-elevated/60 text-slate-300 hover:border-violet-400/40'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">Loading library…</div>
      ) : tab === 'favorites' ? (
        <div className="glass-card rounded-2xl p-3">
          {library.favoriteSongs.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">Like songs to build your collection.</p>
          ) : (
            library.favoriteSongs.map((track, idx) => (
              <TrackRow
                key={track._id}
                track={track}
                index={idx}
                listContext={library.favoriteSongs}
                onAddToPlaylist={(t) => setShareItem(t)}
                onShare={(t) => setShareItem(t)}
              />
            ))
          )}
        </div>
      ) : tab === 'recent' ? (
        <div className="glass-card rounded-2xl p-3">
          {library.recentlyPlayed.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No listening history yet.</p>
          ) : (
            library.recentlyPlayed.map((track, idx) => (
              <TrackRow
                key={`${track._id}-${idx}`}
                track={track}
                index={idx}
                listContext={library.recentlyPlayed}
                onAddToPlaylist={(t) => setShareItem(t)}
                onShare={(t) => setShareItem(t)}
              />
            ))
          )}
        </div>
      ) : tab === 'albums' ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          {library.savedAlbums.length === 0 ? (
            <p className="col-span-full py-10 text-center text-sm text-slate-400">No saved albums yet.</p>
          ) : (
            library.savedAlbums.map((album) => (
              <Link key={album._id} to={`/albums/${album._id}`} className="glass-card rounded-2xl p-3">
                <img src={album.coverImageUrl} alt={album.title} className="aspect-square w-full rounded-xl object-cover" />
                <p className="mt-3 truncate text-sm font-semibold text-white">{album.title}</p>
                <p className="truncate text-xs text-slate-400">{album.artist?.name}</p>
              </Link>
            ))
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          {library.followedArtists.length === 0 ? (
            <p className="col-span-full py-10 text-center text-sm text-slate-400">You are not following any artists yet.</p>
          ) : (
            library.followedArtists.map((artist) => (
              <Link key={artist._id} to={`/artists/${artist._id}`} className="glass-card rounded-2xl p-4 text-center">
                <img src={artist.imageUrl} alt={artist.name} className="mx-auto h-20 w-20 rounded-full object-cover" />
                <p className="mt-3 truncate text-sm font-semibold text-white">{artist.name}</p>
              </Link>
            ))
          )}
        </div>
      )}

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
    </div>
  );
}
