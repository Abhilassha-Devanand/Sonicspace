import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { musicService } from '../../services/domain.services.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';

export default function DiscoverPage() {
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [genres, setGenres] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('');
  const [songs, setSongs] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [artists, setArtists] = useState([]);
  const [shareItem, setShareItem] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      musicService.getGenres().catch(() => []),
      musicService.getAlbums({ limit: 8 }).then((r) => r.data.albums).catch(() => []),
      musicService.getArtists({ limit: 8 }).then((r) => r.data.artists).catch(() => []),
    ]).then(([g, al, ar]) => {
      setGenres(g);
      setAlbums(al);
      setArtists(ar);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    musicService
      .getSongs({ genre: selectedGenre || undefined, sort: 'popular', limit: 30 })
      .then((res) => setSongs(res.data.songs || []))
      .catch(() => setSongs([]))
      .finally(() => setLoading(false));
  }, [selectedGenre]);

  return (
    <div className="space-y-8 pb-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Discover</h1>
        <p className="mt-1 text-sm text-slate-400">
          Stream royalty-free music across curated genres, albums, and artists.
        </p>
      </div>

      {/* Genre Chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedGenre('')}
          className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
            !selectedGenre
              ? 'bg-sonic-gradient text-white shadow-glow'
              : 'border border-border bg-elevated/70 text-slate-300 hover:border-violet-400/40'
          }`}
        >
          All Genres
        </button>
        {genres.map((g) => (
          <button
            key={g.genre}
            type="button"
            onClick={() => setSelectedGenre(g.genre)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium capitalize transition ${
              selectedGenre === g.genre
                ? 'bg-sonic-gradient text-white shadow-glow'
                : 'border border-border bg-elevated/70 text-slate-300 hover:border-violet-400/40'
            }`}
          >
            {g.genre} <span className="opacity-60">({g.trackCount})</span>
          </button>
        ))}
      </div>

      {/* Albums */}
      {albums.length > 0 && !selectedGenre && (
        <section>
          <h2 className="mb-4 font-display text-lg font-semibold text-white">Featured Albums</h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {albums.map((album) => (
              <Link key={album._id} to={`/albums/${album._id}`} className="glass-card group rounded-2xl p-3">
                <div className="relative overflow-hidden rounded-xl">
                  <img
                    src={album.coverImageUrl}
                    alt={album.title}
                    className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-sonic-gradient text-white shadow-glow opacity-0 transition group-hover:opacity-100">
                    <Play className="ml-0.5 h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 truncate text-sm font-semibold text-white">{album.title}</p>
                <p className="truncate text-xs text-slate-400">{album.artist?.name}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Artists */}
      {artists.length > 0 && !selectedGenre && (
        <section>
          <h2 className="mb-4 font-display text-lg font-semibold text-white">Artists</h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {artists.map((artist) => (
              <Link key={artist._id} to={`/artists/${artist._id}`} className="glass-card rounded-2xl p-4 text-center">
                <img
                  src={artist.imageUrl}
                  alt={artist.name}
                  className="mx-auto h-24 w-24 rounded-full object-cover ring-2 ring-violet-400/25"
                />
                <p className="mt-3 truncate text-sm font-semibold text-white">{artist.name}</p>
                <p className="mt-0.5 truncate text-xs capitalize text-slate-400">
                  {artist.genres?.join(' · ')}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Catalogue Tracks */}
      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-white capitalize">
          {selectedGenre ? `${selectedGenre} Tracks` : 'Top Catalogue Tracks'}
        </h2>
        <div className="glass-card rounded-2xl p-3">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">Loading tracks…</p>
          ) : songs.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No tracks found.</p>
          ) : (
            songs.map((track, idx) => (
              <TrackRow
                key={track._id}
                track={track}
                index={idx}
                listContext={songs}
                onAddToPlaylist={(t) => setShareItem(t)}
                onShare={(t) => setShareItem(t)}
              />
            ))
          )}
        </div>
      </section>

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
    </div>
  );
}
