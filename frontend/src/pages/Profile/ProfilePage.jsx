import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Clock, Disc3, Users, MessageSquare, UserPlus, Check, X, Radio } from 'lucide-react';
import { analyticsService, socialService, userService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSocialStore } from '../../store/useSocialStore.js';
import Avatar from '../../components/common/Avatar.jsx';

const PIE_COLORS = ['#8b5cf6', '#6366f1', '#c084fc', '#e879f9', '#38bdf8', '#22d3ee'];

export default function ProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const {
    friends,
    incomingRequests,
    outgoingRequests,
    acceptRequest,
    rejectRequest,
    cancelRequest,
    removeFriend,
  } = useSocialStore();

  const isSelf = !userId || String(userId) === String(currentUser?._id);
  const [profile, setProfile] = useState(null);
  const [range, setRange] = useState('30d');
  const [overview, setOverview] = useState(null);
  const [topSongs, setTopSongs] = useState([]);
  const [topArtists, setTopArtists] = useState([]);
  const [genres, setGenres] = useState([]);
  const [trends, setTrends] = useState([]);

  useEffect(() => {
    if (isSelf) {
      setProfile(currentUser);
    } else {
      userService.getProfile(userId).then(setProfile).catch(() => {});
    }
  }, [isSelf, userId, currentUser]);

  useEffect(() => {
    if (!isSelf) return;
    Promise.all([
      analyticsService.overview(range).catch(() => null),
      analyticsService.topSongs(range, 5).catch(() => []),
      analyticsService.topArtists(range, 5).catch(() => []),
      analyticsService.genres(range).catch(() => []),
      analyticsService.trends(range, range === '90d' ? 'week' : 'day').catch(() => []),
    ]).then(([ov, ts, ta, g, tr]) => {
      setOverview(ov);
      setTopSongs(ts);
      setTopArtists(ta);
      setGenres(g);
      setTrends(tr);
    });
  }, [isSelf, range]);

  const handleSendFriendRequest = async () => {
    await socialService.sendRequest(profile._id);
    const updated = await userService.getProfile(profile._id);
    setProfile(updated);
  };

  if (!profile) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading profile…</div>;
  }

  return (
    <div className="space-y-8 pb-6">
      {/* Header Card */}
      <section className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <Avatar user={profile} size="xl" showStatus />
          <div>
            <h1 className="font-display text-3xl font-bold text-white">{profile.displayName}</h1>
            <p className="text-sm text-violet-300">@{profile.username}</p>
            {profile.bio && <p className="mt-2 max-w-lg text-sm text-slate-300">{profile.bio}</p>}
            <div className="mt-3 flex flex-wrap justify-center gap-4 text-xs text-slate-400 sm:justify-start">
              <span>{isSelf ? friends.length : profile.friendsCount || 0} friends</span>
              {profile.presence?.currentRoom && !profile.presence.currentRoom.isPrivate && (
                <Link
                  to={`/rooms/${profile.presence.currentRoom._id}`}
                  className="inline-flex items-center gap-1 text-emerald-300"
                >
                  <Radio className="h-3.5 w-3.5" /> Listening in {profile.presence.currentRoom.name}
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-2">
          {isSelf ? (
            <Link
              to="/settings"
              className="rounded-xl border border-border bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
            >
              Edit Profile
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate(`/messages?userId=${profile._id}`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sonic-gradient px-4 py-2 text-xs font-semibold text-white"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Message
              </button>
              {profile.relationship === 'none' && (
                <button
                  type="button"
                  onClick={handleSendFriendRequest}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/20 px-4 py-2 text-xs font-medium text-violet-100"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Add Friend
                </button>
              )}
              {profile.relationship === 'friend' && (
                <button
                  type="button"
                  onClick={() => removeFriend(profile._id)}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300"
                >
                  Remove Friend
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {/* Friend Requests & Friends (self only) */}
      {isSelf && (incomingRequests.length > 0 || outgoingRequests.length > 0) && (
        <section className="glass-card rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold text-white">Friend Requests</h2>
          <div className="mt-3 space-y-2">
            {incomingRequests.map((req) => (
              <div key={req._id} className="flex items-center justify-between rounded-xl bg-white/[0.03] px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <Avatar user={req.sender} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-white">{req.sender?.displayName}</p>
                    <p className="text-xs text-slate-400">@{req.sender?.username}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => acceptRequest(req._id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectRequest(req._id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
            {outgoingRequests.map((req) => (
              <div key={req._id} className="flex items-center justify-between rounded-xl bg-white/[0.02] px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <Avatar user={req.receiver} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-white">{req.receiver?.displayName}</p>
                    <p className="text-xs text-slate-400">Pending response</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => cancelRequest(req._id)}
                  className="rounded-lg border border-border px-3 py-1 text-xs text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Personal Listening Analytics (MongoDB Aggregation Pipelines) */}
      {isSelf && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Listening Analytics</h2>
              <p className="text-xs text-slate-400">Computed live via MongoDB Atlas aggregation pipelines.</p>
            </div>
            <div className="flex gap-1.5">
              {['7d', '30d', '90d', 'all'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium uppercase ${
                    range === r
                      ? 'bg-sonic-gradient text-white'
                      : 'border border-border bg-elevated/60 text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-card rounded-2xl p-4">
              <Clock className="h-5 w-5 text-violet-300" />
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {overview?.totalListeningMinutes ?? 0} min
              </p>
              <p className="text-xs text-slate-400">Total listening time</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <Disc3 className="h-5 w-5 text-indigo-300" />
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {overview?.totalPlays ?? 0}
              </p>
              <p className="text-xs text-slate-400">Total plays recorded</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <Radio className="h-5 w-5 text-fuchsia-300" />
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {overview?.roomPlays ?? 0}
              </p>
              <p className="text-xs text-slate-400">Collaborative room plays</p>
            </div>
            <div className="glass-card rounded-2xl p-4">
              <Users className="h-5 w-5 text-cyan-300" />
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {overview?.uniqueArtistsCount ?? 0}
              </p>
              <p className="text-xs text-slate-400">Artists explored</p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-display text-sm font-semibold text-white">Listening Trend (Minutes)</h3>
              <div className="mt-4 h-60">
                {trends.length === 0 ? (
                  <p className="pt-20 text-center text-xs text-slate-500">
                    Stream tracks to generate listening trends.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trends}>
                      <XAxis dataKey="bucket" stroke="#64748b" fontSize={11} />
                      <YAxis stroke="#64748b" fontSize={11} />
                      <Tooltip
                        contentStyle={{ background: '#0d0d1d', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 12 }}
                      />
                      <Area type="monotone" dataKey="minutes" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.25} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-display text-sm font-semibold text-white">Favourite Genres</h3>
              <div className="mt-4 h-60">
                {genres.length === 0 ? (
                  <p className="pt-20 text-center text-xs text-slate-500">
                    Genre share appears after your first tracked plays.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={genres} dataKey="totalMinutes" nameKey="genre" innerRadius={52} outerRadius={84} paddingAngle={3}>
                        {genres.map((entry, index) => (
                          <Cell key={entry.genre} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: '#0d0d1d', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 12 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-display text-sm font-semibold text-white">Most-Played Songs</h3>
              <div className="mt-3 space-y-2.5">
                {topSongs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">No plays yet.</p>
                ) : (
                  topSongs.map((s) => (
                    <div key={s.songId} className="flex items-center gap-3">
                      <img src={s.coverImageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{s.title}</p>
                        <p className="truncate text-xs text-slate-400">{s.artistName}</p>
                      </div>
                      <span className="text-xs font-semibold text-violet-300">{s.playCount} plays</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <h3 className="font-display text-sm font-semibold text-white">Top Artists</h3>
              <div className="mt-4 h-56">
                {topArtists.length === 0 ? (
                  <p className="pt-16 text-center text-xs text-slate-500">No plays yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topArtists} layout="vertical">
                      <XAxis type="number" stroke="#64748b" fontSize={11} />
                      <YAxis dataKey="name" type="category" width={100} stroke="#cbd5e1" fontSize={11} />
                      <Tooltip
                        contentStyle={{ background: '#0d0d1d', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 12 }}
                      />
                      <Bar dataKey="totalMinutes" fill="#6366f1" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
