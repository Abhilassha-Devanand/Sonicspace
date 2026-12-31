import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Trash2, RotateCcw, BadgeCheck, ShieldCheck, KeyRound } from 'lucide-react';
import { adminService, authService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getErrorMessage } from '../../utils/errors.js';

export function AdminMusicPage() {
  const [songs, setSongs] = useState([]);
  const [q, setQ] = useState('');

  const load = () => {
    adminService
      .listMusic({ q: q.trim() || undefined, limit: 50 })
      .then((res) => setSongs(res.data.songs || []))
      .catch(() => {});
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [q]);

  const toggle = async (song) => {
    const next = song.publicationStatus === 'removed' ? 'published' : 'removed';
    await adminService.updateSongStatus(song._id, {
      publicationStatus: next,
      reason: `Song marked ${next} from Music Management.`,
    });
    load();
  };

  return (
    <div className="space-y-5 pb-8">
      <h1 className="font-display text-3xl font-bold text-white">Music Management</h1>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Filter songs by title or genre…"
        className="w-full max-w-md rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
      />
      <div className="glass-card divide-y divide-white/[0.05] rounded-2xl">
        {songs.map((s) => (
          <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <img src={s.coverImageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" />
              <div>
                <p className="text-sm font-semibold text-white">{s.title}</p>
                <p className="text-xs text-slate-400">
                  {s.artist?.name} · <span className="capitalize">{s.genre}</span> · {s.playCount} plays
                  {s.isCommunity ? ' · Community' : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggle(s)}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                s.publicationStatus === 'removed'
                  ? 'bg-emerald-500/15 text-emerald-200'
                  : 'bg-rose-500/15 text-rose-200'
              }`}
            >
              {s.publicationStatus === 'removed' ? <RotateCcw className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
              {s.publicationStatus === 'removed' ? 'Restore' : 'Remove'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminAlbumsPage() {
  const [albums, setAlbums] = useState([]);
  useEffect(() => {
    adminService.listAlbums().then(setAlbums).catch(() => {});
  }, []);

  return (
    <div className="space-y-5 pb-8">
      <h1 className="font-display text-3xl font-bold text-white">Albums</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {albums.map((a) => (
          <div key={a._id} className="glass-card rounded-2xl p-3">
            <img src={a.coverImageUrl} alt="" className="aspect-square w-full rounded-xl object-cover" />
            <p className="mt-3 truncate text-sm font-semibold text-white">{a.title}</p>
            <p className="truncate text-xs text-slate-400">{a.artist?.name} · {a.totalTracks} tracks</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminArtistsPage() {
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    adminService
      .listArtists()
      .then((list) => setArtists(Array.isArray(list) ? list : []))
      .catch((err) => setError(getErrorMessage(err, 'Could not load artists.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-5 pb-8">
      <h1 className="font-display text-3xl font-bold text-white">Artists</h1>
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}
      <div className="glass-card divide-y divide-white/[0.05] rounded-2xl">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading artists…</p>
        ) : artists.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">No artists found.</p>
        ) : (
          artists.map((a) => (
            <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <img src={a.imageUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    {a.name}
                    {a.verified && <BadgeCheck className="h-4 w-4 text-violet-400" />}
                  </p>
                  <p className="text-xs text-slate-400 capitalize">
                    {a.genres?.join(', ')} {a.isCommunity ? '· Community' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  adminService
                    .verifyArtist(a._id, !a.verified)
                    .then(load)
                    .catch((err) => setError(getErrorMessage(err)))
                }
                className="rounded-lg border border-violet-400/30 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
              >
                {a.verified ? 'Remove Verification' : 'Verify Artist'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  useEffect(() => {
    adminService.getAnalytics().then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="py-12 text-center text-sm text-slate-400">Loading analytics…</div>;

  return (
    <div className="space-y-6 pb-8">
      <h1 className="font-display text-3xl font-bold text-white">Platform Analytics</h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-5">
          <h2 className="font-display text-sm font-semibold text-white">User Signups (30d)</h2>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.userSignups}>
                <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: '#0d0d1d', borderRadius: 12 }} />
                <Area type="monotone" dataKey="users" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <h2 className="font-display text-sm font-semibold text-white">Top Genres by Plays (30d)</h2>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.playsByGenre}>
                <XAxis dataKey="genre" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: '#0d0d1d', borderRadius: 12 }} />
                <Bar dataKey="plays" fill="#6366f1" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    adminService.listAuditLogs({ limit: 80 }).then((r) => setLogs(r.data.logs || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Audit Logs</h1>
        <p className="mt-1 text-sm text-slate-400">
          Immutable log of administrative, moderation, and security events.
        </p>
      </div>
      <div className="glass-card divide-y divide-white/[0.05] rounded-2xl">
        {logs.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">No audit records yet.</p>
        ) : (
          logs.map((log) => (
            <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs">
              <div>
                <p className="text-white">
                  <span className="font-semibold text-violet-300">@{log.actor?.username || 'staff'}</span>{' '}
                  ({log.actorRole}) · <span className="capitalize font-medium">{log.action.replace(/_/g, ' ')}</span>{' '}
                  → <span className="text-slate-300">{log.targetResource}</span>
                </p>
                {log.reason && <p className="mt-0.5 text-slate-400">Reason: {log.reason}</p>}
              </div>
              <span className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const refreshUser = useAuthStore((s) => s.refreshUser);
  const [settings, setSettings] = useState([]);
  const [mfaSetup, setMfaSetup] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    adminService.getSettings().then(setSettings).catch(() => {});
  }, []);

  const toggleSetting = async (item) => {
    const nextVal = typeof item.value === 'boolean' ? !item.value : item.value;
    const updated = await adminService.updateSettings({ [item.key]: nextVal });
    setSettings(updated);
    setMsg(`Updated "${item.key}".`);
  };

  const startMfa = async () => {
    setErr('');
    const data = await authService.mfaSetup();
    setMfaSetup(data);
  };

  const confirmMfa = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await authService.mfaEnable(mfaCode);
      setMfaSetup(null);
      setMfaCode('');
      setMsg('TOTP MFA is now enabled on your staff account.');
      refreshUser();
    } catch (e2) {
      setErr(getErrorMessage(e2));
    }
  };

  return (
    <div className="max-w-3xl space-y-6 pb-8">
      <h1 className="font-display text-3xl font-bold text-white">Platform &amp; Security Settings</h1>
      {msg && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">{msg}</p>}
      {err && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">{err}</p>}

      {/* TOTP MFA */}
      <section className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-violet-300" />
            <h2 className="font-display text-base font-semibold text-white">Two-Factor Authentication (TOTP MFA)</h2>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${user?.mfaEnabled ? 'bg-emerald-500/15 text-emerald-200' : 'bg-amber-500/15 text-amber-200'}`}>
            {user?.mfaEnabled ? 'Enabled' : 'Recommended'}
          </span>
        </div>
        {!user?.mfaEnabled && !mfaSetup && (
          <button
            type="button"
            onClick={startMfa}
            className="rounded-xl bg-sonic-gradient px-4 py-2 text-xs font-semibold text-white"
          >
            Set Up Authenticator App
          </button>
        )}
        {mfaSetup && (
          <form onSubmit={confirmMfa} className="space-y-3 rounded-xl bg-void/60 p-4 text-xs">
            <p className="text-slate-300">Add this secret key to Google Authenticator, Authy, or 1Password:</p>
            <code className="block break-all rounded-lg bg-elevated px-3 py-2 font-mono text-violet-200">
              {mfaSetup.secret}
            </code>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit code"
                className="flex-1 rounded-xl border border-border bg-elevated px-3 py-2 font-mono text-white outline-none"
              />
              <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white">
                Verify &amp; Enable
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Platform Settings */}
      <section className="glass-card divide-y divide-white/[0.05] rounded-2xl">
        {settings.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <ShieldCheck className="h-3.5 w-3.5 text-violet-300" />
                {item.key}
              </p>
              <p className="text-xs text-slate-400">{item.description}</p>
            </div>
            {typeof item.value === 'boolean' ? (
              <button
                type="button"
                onClick={() => toggleSetting(item)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
                  item.value ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'
                }`}
              >
                {item.value ? 'Enabled' : 'Disabled'}
              </button>
            ) : (
              <span className="font-mono text-sm text-violet-200">{String(item.value)}</span>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
