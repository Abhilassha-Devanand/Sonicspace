import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Play, Heart, ArrowLeft } from 'lucide-react';
import { musicService } from '../../services/domain.services.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';

export default function AlbumDetailPage() {
  const { albumId } = useParams();
  const navigate = useNavigate();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [data, setData] = useState(null);
  const [shareItem, setShareItem] = useState(null);

  useEffect(() => {
    musicService.getAlbum(albumId).then(setData).catch(() => {});
  }, [albumId]);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading album…</div>;
  }

  const { album, tracks, isSaved } = data;

  const handleToggleSave = async () => {
    const res = await musicService.toggleSaveAlbum(album._id);
    setData((prev) => ({ ...prev, isSaved: res.saved }));
  };

  return (
    <div className="space-y-6 pb-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-end">
        <img
          src={album.coverImageUrl}
          alt={album.title}
          className="h-44 w-44 shrink-0 rounded-2xl object-cover shadow-2xl"
        />
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
            {album.type} · {album.genre}
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">{album.title}</h1>
          <p className="mt-2 text-sm text-slate-300">
            <Link to={`/artists/${album.artist?._id}`} className="font-semibold hover:text-violet-300">
              {album.artist?.name}
            </Link>{' '}
            · {tracks.length} tracks
          </p>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              disabled={!tracks.length}
              onClick={() => playTrack(tracks[0], tracks, 'album')}
              className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
            >
              <Play className="h-4 w-4" /> Play Album
            </button>
            <button
              type="button"
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                isSaved
                  ? 'border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-200'
                  : 'border-border bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
              {isSaved ? 'Saved' : 'Save Album'}
            </button>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-2xl p-3">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track._id}
            track={track}
            index={idx}
            listContext={tracks}
            source="album"
            onAddToPlaylist={(t) => setShareItem(t)}
            onShare={(t) => setShareItem(t)}
          />
        ))}
      </div>

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
    </div>
  );
}
