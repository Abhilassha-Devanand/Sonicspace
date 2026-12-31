import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Radio, Users, Disc3, ArrowRight } from 'lucide-react';
import { musicService, roomService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { usePlayerStore } from '../../store/usePlayerStore.js';
import TrackRow from '../../components/music/TrackRow.jsx';
import ShareModal from '../../components/social/ShareModal.jsx';

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const [trending, setTrending] = useState([]);
  const [recent, setRecent] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shareItem, setShareItem] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      musicService.getTrending(6).catch(() => []),
      musicService.getRecentlyPlayed({ limit: 4 }).then((r) => r.data.songs).catch(() => []),
      roomService.list({ limit: 4 }).then((r) => r.data.rooms).catch(() => []),
    ]).then(([t, rec, rm]) => {
      if (!active) return;
      setTrending(t);
      setRecent(rec);
      setRooms(rm);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8 pb-6">
      <section className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-indigo-950/90 via-[#151030]/95 to-fuchsia-950/60 p-6 shadow-glass sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-500/25 blur-3xl"
        />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200">
            <Radio className="h-3.5 w-3.5" />
            Live Synchronized Rooms
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Welcome back, <span className="sonic-text-gradient">{user?.displayName || 'listener'}</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Start a collaborative listening session, share tracks in real-time chat, or stream
            something fresh from the catalogue.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
            >
              Open Listening Rooms
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/discover"
              className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-white/10"
            >
              Browse Catalogue
            </Link>
          </div>
        </div>
      </section>

      {/* Active Listening Rooms */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Active Listening Rooms</h2>
          <Link to="/rooms" className="text-xs font-medium text-violet-300 hover:text-violet-200">
            View all
          </Link>
        </div>
        {rooms.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-between gap-4 rounded-2xl p-6 sm:flex-row">
            <div>
              <p className="font-display text-base font-semibold text-white">No public rooms active right now</p>
              <p className="mt-1 text-xs text-slate-400">
                Create the first listening room and invite friends with a 6-character code.
              </p>
            </div>
            <Link
              to="/rooms"
              className="shrink-0 rounded-xl bg-violet-500/20 px-4 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/35"
            >
              Create Room
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {rooms.map((room) => (
              <Link key={room._id} to={`/rooms/${room._id}`} className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    LIVE
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-400">
                    <Users className="h-3 w-3" /> {room.activeParticipantsCount || 0}
                  </span>
                </div>
                <h3 className="mt-3 truncate font-display text-sm font-semibold text-white">
                  {room.name}
                </h3>
                <p className="mt-1 truncate text-xs text-slate-400">
                  {room.playbackState?.currentSong?.title || 'Waiting for next track'}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recently Played */}
      {recent.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-lg font-semibold text-white">Jump Back In</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((song) => (
              <button
                key={song._id}
                type="button"
                onClick={() => playTrack(song, recent, 'solo')}
                className="glass-card group flex items-center gap-3 rounded-2xl p-2.5 text-left"
              >
                <img
                  src={song.coverImageUrl}
                  alt={song.title}
                  className="h-12 w-12 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{song.title}</p>
                  <p className="truncate text-xs text-slate-400">{song.artist?.name}</p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sonic-gradient text-white opacity-0 transition group-hover:opacity-100">
                  <Play className="ml-0.5 h-3.5 w-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Trending Tracks */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">Trending Tracks</h2>
          <Link to="/discover" className="text-xs font-medium text-violet-300 hover:text-violet-200">
            Explore more
          </Link>
        </div>
        <div className="glass-card rounded-2xl p-3">
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Loading tracks from Atlas…</p>
          ) : trending.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center">
              <Disc3 className="h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm text-slate-300">No songs in the catalogue yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Run <code className="text-violet-300">npm --prefix backend run seed</code> to populate Atlas with royalty-free tracks.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {trending.map((track, i) => (
                <TrackRow
                  key={track._id}
                  track={track}
                  index={i}
                  listContext={trending}
                  onAddToPlaylist={(t) => setShareItem(t)}
                  onShare={(t) => setShareItem(t)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {shareItem && <ShareModal type="song" item={shareItem} onClose={() => setShareItem(null)} />}
    </div>
  );
}
