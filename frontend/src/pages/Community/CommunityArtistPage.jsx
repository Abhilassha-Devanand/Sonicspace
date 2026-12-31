import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Play, BadgeCheck, Flag } from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';
import ReportTrackModal from '../../components/community/ReportTrackModal.jsx';

export default function CommunityArtistPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [data, setData] = useState(null);
  const [shareItem, setShareItem] = useState(null);
  const [reportTrack, setReportTrack] = useState(null);

  useEffect(() => {
    communityService.getArtist(id).then(setData).catch(() => {});
  }, [id]);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading artist profile…</div>;
  }

  const { artist, tracks, albums } = data;

  return (
    <div className="space-y-8 pb-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <section className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-center">
        <img
          src={artist.profileImage}
          alt={artist.artistName}
          className="h-36 w-36 shrink-0 rounded-full object-cover ring-4 ring-violet-500/30"
        />
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
            Community Artist
          </span>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="font-display text-3xl font-bold text-white">{artist.artistName}</h1>
            {artist.isVerified && <BadgeCheck className="h-6 w-6 text-violet-400" />}
          </div>
          {artist.biography && <p className="mt-2 max-w-xl text-sm text-slate-300">{artist.biography}</p>}
          <p className="mt-2 text-xs text-slate-400">
            {artist.totalTracks} published tracks · {artist.totalPlays} total plays · Joined{' '}
            {new Date(artist.createdAt).toLocaleDateString()}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(artist.genres || []).map((g) => (
              <span
                key={g}
                className="rounded-full bg-violet-500/15 px-3 py-0.5 text-[11px] capitalize text-violet-200"
              >
                {g}
              </span>
            ))}
          </div>
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={() => playTrack(tracks[0], tracks)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow"
            >
              <Play className="h-4 w-4" /> Play Tracks
            </button>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-white">Published Tracks</h2>
        <div className="glass-card rounded-2xl p-3">
          {tracks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No published tracks.</p>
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
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                }
              />
            ))
          )}
        </div>
      </section>

      {albums.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-white">Releases</h2>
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
                <p className="text-xs text-slate-400">{album.tracks?.length || 0} tracks</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
      {reportTrack && <ReportTrackModal track={reportTrack} onClose={() => setReportTrack(null)} />}
    </div>
  );
}
