import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Play, ArrowLeft, BadgeCheck } from 'lucide-react';
import { musicService } from '../../services/domain.services.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';

export default function ArtistDetailPage() {
  const { artistId } = useParams();
  const navigate = useNavigate();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [data, setData] = useState(null);
  const [shareItem, setShareItem] = useState(null);

  useEffect(() => {
    musicService.getArtist(artistId).then(setData).catch(() => {});
  }, [artistId]);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading artist…</div>;
  }

  const { artist, topSongs, albums, isFollowing } = data;

  const handleFollow = async () => {
    const res = await musicService.toggleFollowArtist(artist._id);
    setData((prev) => ({ ...prev, isFollowing: res.following }));
  };

  return (
    <div className="space-y-8 pb-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-center">
        <img
          src={artist.imageUrl}
          alt={artist.name}
          className="h-36 w-36 shrink-0 rounded-full object-cover ring-4 ring-violet-500/30"
        />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">{artist.name}</h1>
            {artist.verified && <BadgeCheck className="h-6 w-6 text-violet-400" />}
          </div>
          <p className="mt-2 max-w-xl text-sm text-slate-300">{artist.bio}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!topSongs.length}
              onClick={() => playTrack(topSongs[0], topSongs)}
              className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
            >
              <Play className="h-4 w-4" /> Play Top Songs
            </button>
            <button
              type="button"
              onClick={handleFollow}
              className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
                isFollowing
                  ? 'border-violet-400/40 bg-violet-500/20 text-violet-200'
                  : 'border-border bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </div>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-white">Popular Tracks</h2>
        <div className="glass-card rounded-2xl p-3">
          {topSongs.map((track, idx) => (
            <TrackRow
              key={track._id}
              track={track}
              index={idx}
              listContext={topSongs}
              onAddToPlaylist={(t) => setShareItem(t)}
              onShare={(t) => setShareItem(t)}
            />
          ))}
        </div>
      </section>

      {albums.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-white">Discography</h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {albums.map((album) => (
              <Link key={album._id} to={`/albums/${album._id}`} className="glass-card rounded-2xl p-3">
                <img src={album.coverImageUrl} alt={album.title} className="aspect-square w-full rounded-xl object-cover" />
                <p className="mt-3 truncate text-sm font-semibold text-white">{album.title}</p>
                <p className="text-xs uppercase text-slate-400">{album.type}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
    </div>
  );
}
