import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, UploadCloud, BadgeCheck, Flag } from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';
import ReportTrackModal from '../../components/community/ReportTrackModal.jsx';

export default function CommunityDiscoverPage() {
  const [tracks, setTracks] = useState([]);
  const [genres, setGenres] = useState([]);
  const [artists, setArtists] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('');
  const [sort, setSort] = useState('recent');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [shareItem, setShareItem] = useState(null);
  const [reportTrack, setReportTrack] = useState(null);

  useEffect(() => {
    Promise.all([
      communityService.listArtists({ limit: 8 }).then((r) => r.data.artists).catch(() => []),
      communityService.listAlbums({ limit: 8 }).then((r) => r.data.albums).catch(() => []),
    ]).then(([ar, al]) => {
      setArtists(ar);
      setAlbums(al);
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      communityService
        .listTracks({
          genre: selectedGenre || undefined,
          sort,
          q: query.trim() || undefined,
          limit: 30,
        })
        .then((res) => {
          setTracks(res.data.tracks || []);
          setGenres(res.data.genres || []);
        })
        .catch(() => setTracks([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [selectedGenre, sort, query]);

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-500/15 px-3 py-1 text-[11px] font-semibold text-fuchsia-200">
            <Sparkles className="h-3.5 w-3.5" /> Independent Artists
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold text-white">Community Discover</h1>
          <p className="mt-1 text-sm text-slate-400">
            Approved original music uploaded by the SonicSpace community. Stream, share, and play in Listening Rooms.
          </p>
        </div>
        <Link
          to="/studio/submit"
          className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-glow"
        >
          <UploadCloud className="h-4 w-4" /> Submit Your Track
        </Link>
      </div>

      {/* Search & Sort */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search approved community tracks…"
            className="w-full rounded-xl border border-border bg-elevated py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
          />
        </div>
        <div className="flex gap-2">
          {[
            { value: 'recent', label: 'Recent' },
            { value: 'trending', label: 'Trending' },
            { value: 'title', label: 'A–Z' },
          ].map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setSort(s.value)}
              className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
                sort === s.value
                  ? 'bg-violet-500/25 text-white ring-1 ring-violet-400/40'
                  : 'border border-border bg-elevated/60 text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Genre Pills */}
      {genres.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedGenre('')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium ${
              !selectedGenre
                ? 'bg-sonic-gradient text-white'
                : 'border border-border bg-elevated/60 text-slate-300'
            }`}
          >
            All Genres
          </button>
          {genres.map((g) => (
            <button
              key={g.genre}
              type="button"
              onClick={() => setSelectedGenre(g.genre)}
              className={`rounded-full px-3.5 py-1 text-xs font-medium capitalize ${
                selectedGenre === g.genre
                  ? 'bg-sonic-gradient text-white'
                  : 'border border-border bg-elevated/60 text-slate-300'
              }`}
            >
              {g.genre} ({g.count})
            </button>
          ))}
        </div>
      )}

      {/* Independent Artists */}
      {artists.length > 0 && !selectedGenre && !query && (
        <section>
          <h2 className="mb-4 font-display text-lg font-semibold text-white">
            Independent Artists
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {artists.map((artist) => (
              <Link
                key={artist._id}
                to={`/community/artists/${artist._id}`}
                className="glass-card rounded-2xl p-4 text-center"
              >
                <img
                  src={artist.profileImage}
                  alt={artist.artistName}
                  className="mx-auto h-20 w-20 rounded-full object-cover ring-2 ring-violet-400/25"
                />
                <div className="mt-3 flex items-center justify-center gap-1">
                  <p className="truncate text-sm font-semibold text-white">{artist.artistName}</p>
                  {artist.isVerified && <BadgeCheck className="h-4 w-4 text-violet-400" />}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {artist.totalTracks} tracks · {artist.totalPlays} plays
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Community Albums */}
      {albums.length > 0 && !selectedGenre && !query && (
        <section>
          <h2 className="mb-4 font-display text-lg font-semibold text-white">
            Community Releases
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {albums.map((album) => (
              <Link
                key={album._id}
                to={`/community/albums/${album._id}`}
                className="glass-card rounded-2xl p-3"
              >
                <img
                  src={album.artworkUrl}
                  alt={album.albumTitle}
                  className="aspect-square w-full rounded-xl object-cover"
                />
                <p className="mt-3 truncate text-sm font-semibold text-white">{album.albumTitle}</p>
                <p className="truncate text-xs text-slate-400">{album.artistId?.artistName}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Tracks List */}
      <section>
        <h2 className="mb-4 font-display text-lg font-semibold text-white">
          Approved Community Tracks
        </h2>
        <div className="glass-card rounded-2xl p-3">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">Loading community tracks…</p>
          ) : tracks.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <Sparkles className="h-9 w-9 text-violet-300/60" />
              <p className="mt-3 text-sm font-semibold text-white">No approved community tracks yet</p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Be the first independent creator to publish original music on SonicSpace.
              </p>
              <Link
                to="/studio/submit"
                className="mt-4 rounded-xl bg-sonic-gradient px-4 py-2 text-xs font-semibold text-white"
              >
                Open Community Studio
              </Link>
            </div>
          ) : (
            tracks.map((track, idx) => (
              <TrackRow
                key={track._id}
                track={track}
                index={idx}
                listContext={tracks}
                onAddToPlaylist={(t) => setShareItem(t)}
                onShare={(t) => setShareItem(t)}
                trailing={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReportTrack(track);
                    }}
                    title="Report track"
                    aria-label="Report track"
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                }
              />
            ))
          )}
        </div>
      </section>

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
      {reportTrack && <ReportTrackModal track={reportTrack} onClose={() => setReportTrack(null)} />}
    </div>
  );
}
