import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Play, Flag } from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';
import ReportTrackModal from '../../components/community/ReportTrackModal.jsx';

export default function CommunityAlbumPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [data, setData] = useState(null);
  const [shareItem, setShareItem] = useState(null);
  const [reportTrack, setReportTrack] = useState(null);

  useEffect(() => {
    communityService.getAlbum(id).then(setData).catch(() => {});
  }, [id]);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading release…</div>;
  }

  const { album, tracks } = data;

  return (
    <div className="space-y-6 pb-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <section className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-end">
        <img
          src={album.artworkUrl}
          alt={album.albumTitle}
          className="h-44 w-44 shrink-0 rounded-2xl object-cover shadow-2xl"
        />
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
            Community Release · {album.genre}
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">{album.albumTitle}</h1>
          <p className="mt-2 text-sm text-slate-300">
            <Link
              to={`/community/artists/${album.artistId?._id}`}
              className="font-semibold hover:text-violet-300"
            >
              {album.artistId?.artistName}
            </Link>{' '}
            · {tracks.length} tracks · {new Date(album.releaseDate).toLocaleDateString()}
          </p>
          {album.description && (
            <p className="mt-2 max-w-xl text-xs text-slate-400">{album.description}</p>
          )}
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={() => playTrack(tracks[0], tracks, 'album')}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
            >
              <Play className="h-4 w-4" /> Play Release
            </button>
          )}
        </div>
      </section>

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
            trailing={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setReportTrack(track);
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Flag className="h-3.5 w-3.5" />
              </button>
            }
          />
        ))}
      </div>

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
      {reportTrack && <ReportTrackModal track={reportTrack} onClose={() => setReportTrack(null)} />}
    </div>
  );
}
