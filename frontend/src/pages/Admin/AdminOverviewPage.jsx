import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Music,
  Disc3,
  Mic2,
  Clock,
  CheckCircle2,
  XCircle,
  Flag,
  History,
  ArrowRight,
} from 'lucide-react';
import { adminService } from '../../services/domain.services.js';
import SubmissionStatusBadge from '../../components/community/SubmissionStatusBadge.jsx';
import { formatRelativeTime } from '../../utils/formatTime.js';

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    adminService.getDashboard().then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading admin dashboard…</div>;
  }

  const cards = [
    { label: 'Registered Users', value: data.totalUsers, sub: `${data.activeUsers} active · ${data.suspendedUsers} suspended`, icon: Users, color: 'text-indigo-300' },
    { label: 'Published Songs', value: data.totalSongs, sub: `${data.publishedCommunityTracks} community`, icon: Music, color: 'text-violet-300' },
    { label: 'Albums & Artists', value: `${data.totalAlbums} / ${data.totalArtists}`, sub: 'MongoDB Atlas catalogue', icon: Disc3, color: 'text-cyan-300' },
    { label: 'Pending Review', value: data.pendingSubmissions, sub: `${data.pendingReviewCount} pending · ${data.underReviewCount} reviewing`, icon: Clock, color: 'text-amber-300' },
    { label: 'Approved Tracks', value: data.approvedSubmissions, sub: 'Live in Community Discover', icon: CheckCircle2, color: 'text-emerald-300' },
    { label: 'Rejected Submissions', value: data.rejectedSubmissions, sub: `${data.removedSubmissions} removed`, icon: XCircle, color: 'text-rose-300' },
    { label: 'Open Reports', value: data.openReports, sub: 'Copyright & policy queue', icon: Flag, color: 'text-fuchsia-300' },
    { label: 'Admin Accounts', value: data.adminsCount, sub: 'Platform administrators', icon: Mic2, color: 'text-sky-300' },
  ];

  return (
    <div className="space-y-8 pb-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Administration Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Live SonicSpace platform metrics powered by MongoDB Atlas aggregations.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <Icon className={`h-5 w-5 ${color}`} />
            <p className="mt-3 font-display text-2xl font-bold text-white">{value}</p>
            <p className="text-xs font-medium text-slate-200">{label}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="font-display text-base font-semibold text-white">Recent Submissions</h2>
            <Link to="/admin/submissions" className="inline-flex items-center gap-1 text-xs text-violet-300">
              Review all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {data.recentSubmissions?.length ? (
              data.recentSubmissions.map((sub) => (
                <Link
                  key={sub._id}
                  to={`/admin/submissions/${sub._id}`}
                  className="flex items-center justify-between gap-3 py-3 hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{sub.songTitle}</p>
                    <p className="truncate text-xs text-slate-400">
                      {sub.artistName} · {formatRelativeTime(sub.submittedAt || sub.createdAt)}
                    </p>
                  </div>
                  <SubmissionStatusBadge status={sub.submissionStatus} />
                </Link>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-slate-500">No submissions yet.</p>
            )}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <History className="h-4 w-4 text-violet-300" /> Recent Audit Activity
            </h2>
            <Link to="/admin/audit-logs" className="inline-flex items-center gap-1 text-xs text-violet-300">
              Full log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {data.recentAuditLogs?.length ? (
              data.recentAuditLogs.map((log) => (
                <div key={log._id} className="py-2.5 text-xs">
                  <p className="text-slate-200">
                    <span className="font-semibold text-violet-300">@{log.actor?.username || 'staff'}</span>{' '}
                    ({log.actorRole}) · <span className="capitalize">{log.action.replace(/_/g, ' ')}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {log.targetResource} · {formatRelativeTime(log.createdAt)}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-slate-500">No audit entries yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
