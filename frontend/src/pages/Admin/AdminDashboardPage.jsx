import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Flag,
  Search,
  FileAudio,
  History,
  Trash2,
} from 'lucide-react';
import { adminService } from '../../services/domain.services.js';
import SubmissionStatusBadge from '../../components/community/SubmissionStatusBadge.jsx';
import { formatRelativeTime } from '../../utils/formatTime.js';

const STATUS_FILTERS = [
  'all',
  'pending_review',
  'under_review',
  'changes_requested',
  'approved',
  'rejected',
  'removed',
];

export default function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'submissions';

  const [tab, setTab] = useState(initialTab);
  const [overview, setOverview] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = () => adminService.getOverview().then(setOverview).catch(() => {});

  const loadSubmissions = () => {
    setLoading(true);
    adminService
      .listSubmissions({
        status: statusFilter,
        q: query.trim() || undefined,
        limit: 50,
      })
      .then((res) => setSubmissions(res.data.submissions || []))
      .catch(() => setSubmissions([]))
      .finally(() => setLoading(false));
  };

  const loadReports = () => {
    adminService
      .listReports({ limit: 50 })
      .then((res) => setReports(res.data.reports || []))
      .catch(() => setReports([]));
  };

  const loadAuditLogs = () => {
    adminService
      .listAuditLogs({ limit: 50 })
      .then((res) => setAuditLogs(res.data.logs || []))
      .catch(() => setAuditLogs([]));
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (tab === 'submissions') loadSubmissions();
      else if (tab === 'reports') loadReports();
      else if (tab === 'audit') loadAuditLogs();
    }, 200);
    return () => clearTimeout(timer);
  }, [tab, statusFilter, query]);

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setSearchParams(nextTab === 'submissions' ? {} : { tab: nextTab });
  };

  const handleReportAction = async (reportId, status, takedownSong = false) => {
    await adminService.updateReport(reportId, {
      status,
      takedownSong,
      resolutionNote: takedownSong
        ? 'Track removed after copyright/policy review.'
        : `Report marked as ${status}.`,
    });
    loadReports();
    loadOverview();
  };

  return (
    <div className="space-y-8 pb-10">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-200">
          <ShieldCheck className="h-3.5 w-3.5" /> Administrator Console
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold text-white">Moderation Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Review community music submissions, verify licensing declarations, and resolve content reports.
        </p>
      </div>

      {/* KPI Overview */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="glass-card rounded-2xl p-4">
          <FileAudio className="h-5 w-5 text-violet-300" />
          <p className="mt-2.5 font-display text-2xl font-bold text-white">
            {overview?.totalSubmissions ?? 0}
          </p>
          <p className="text-xs text-slate-400">Total Submissions</p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <Clock className="h-5 w-5 text-amber-300" />
          <p className="mt-2.5 font-display text-2xl font-bold text-white">
            {overview?.pendingSubmissions ?? 0}
          </p>
          <p className="text-xs text-slate-400">Pending Review</p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-300" />
          <p className="mt-2.5 font-display text-2xl font-bold text-white">
            {overview?.approvedSubmissions ?? 0}
          </p>
          <p className="text-xs text-slate-400">Approved</p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <XCircle className="h-5 w-5 text-rose-300" />
          <p className="mt-2.5 font-display text-2xl font-bold text-white">
            {overview?.rejectedSubmissions ?? 0}
          </p>
          <p className="text-xs text-slate-400">Rejected</p>
        </div>
        <div className="glass-card rounded-2xl p-4">
          <Flag className="h-5 w-5 text-fuchsia-300" />
          <p className="mt-2.5 font-display text-2xl font-bold text-white">
            {overview?.openReports ?? 0}
          </p>
          <p className="text-xs text-slate-400">Open Reports</p>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {[
          { key: 'submissions', label: 'Submissions', icon: FileAudio },
          { key: 'reports', label: `Reports (${overview?.openReports ?? 0})`, icon: Flag },
          { key: 'audit', label: 'Audit Logs', icon: History },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => handleTabChange(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === key
                ? 'bg-sonic-gradient text-white shadow-glow'
                : 'border border-border bg-elevated/60 text-slate-300 hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Submissions Tab */}
      {tab === 'submissions' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by song title, artist, or genre…"
                className="w-full rounded-xl border border-border bg-elevated py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-violet-400/60"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                  statusFilter === s
                    ? 'bg-violet-500/30 text-white ring-1 ring-violet-400/40'
                    : 'border border-border bg-elevated/60 text-slate-400 hover:text-white'
                }`}
              >
                {s.replace(/_/g, ' ')}
              </button>
            ))}
          </div>

          <div className="glass-card overflow-hidden rounded-2xl">
            {loading ? (
              <p className="py-12 text-center text-sm text-slate-400">Loading submissions…</p>
            ) : submissions.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                No submissions match this filter.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {submissions.map((sub) => (
                  <Link
                    key={sub._id}
                    to={`/admin/submissions/${sub._id}`}
                    className="flex flex-wrap items-center gap-4 px-5 py-4 transition hover:bg-white/[0.03]"
                  >
                    {sub.artworkUrl ? (
                      <img
                        src={sub.artworkUrl}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-elevated">
                        <FileAudio className="h-5 w-5 text-violet-300" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{sub.songTitle}</p>
                      <p className="truncate text-xs text-slate-400">
                        {sub.artistName} · Submitted by @{sub.userId?.username || 'user'} ·{' '}
                        <span className="capitalize">{sub.genre}</span>
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {formatRelativeTime(sub.submittedAt || sub.createdAt)}
                    </span>
                    <SubmissionStatusBadge status={sub.submissionStatus} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reports Tab */}
      {tab === 'reports' && (
        <div className="glass-card divide-y divide-white/[0.05] rounded-2xl">
          {reports.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No content reports filed.</p>
          ) : (
            reports.map((rep) => (
              <div key={rep._id} className="flex flex-wrap items-start justify-between gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-white">
                      {rep.song?.title || 'Deleted Track'}
                    </p>
                    <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold capitalize text-rose-200">
                      {rep.reason.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] capitalize text-slate-300">
                      {rep.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    Reported by @{rep.reporter?.username || 'user'} ·{' '}
                    {formatRelativeTime(rep.createdAt)}
                  </p>
                  {rep.details && <p className="mt-2 text-xs text-slate-300">{rep.details}</p>}
                </div>

                {['open', 'reviewing'].includes(rep.status) && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleReportAction(rep._id, 'dismissed', false)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportAction(rep._id, 'resolved', true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Takedown Track
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Audit Logs Tab */}
      {tab === 'audit' && (
        <div className="glass-card divide-y divide-white/[0.05] rounded-2xl">
          {auditLogs.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No moderation actions logged yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                <div>
                  <p className="font-medium text-white">
                    <span className="text-violet-300">@{log.actor?.username || 'admin'}</span>{' '}
                    performed <span className="capitalize">{log.action.replace(/_/g, ' ')}</span>
                    {log.submission?.songTitle ? ` on "${log.submission.songTitle}"` : ''}
                  </p>
                  {log.reason && <p className="mt-0.5 text-slate-400">Note: {log.reason}</p>}
                </div>
                <span className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
