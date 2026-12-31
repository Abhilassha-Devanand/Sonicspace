import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  FileAudio,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  Cloud,
} from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import SubmissionStatusBadge from '../../components/community/SubmissionStatusBadge.jsx';

export default function CommunityStudioPage() {
  const [data, setData] = useState({ submissions: [], counts: {}, storage: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    communityService
      .listMySubmissions({ limit: 5 })
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const counts = data.counts || {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const pending = (counts.pending_review || 0) + (counts.under_review || 0);
  const approved = counts.approved || 0;
  const actionNeeded = counts.changes_requested || 0;

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-indigo-950/90 via-[#151030]/95 to-fuchsia-950/60 p-6 shadow-glass sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200">
              <Sparkles className="h-3.5 w-3.5" />
              SonicSpace Community Studio
            </span>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Share your <span className="sonic-text-gradient">original music</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Submit your original or properly licensed tracks. After moderator review, approved
              music streams across Discover, playlists, chat sharing, and collaborative listening rooms.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/studio/submit"
              className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
            >
              <UploadCloud className="h-4 w-4" />
              Submit Music
            </Link>
            <Link
              to="/studio/submissions"
              className="inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10"
            >
              My Submissions
            </Link>
          </div>
        </div>
      </section>

      {/* Storage Status Notice */}
      {data.storage && !data.storage.configured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <p className="font-semibold">Cloud Media Storage Not Configured Yet</p>
            <p className="mt-1 text-amber-100/80">
              Direct audio/artwork uploads use provider <code className="font-mono">{data.storage.provider}</code>.
              Add <code className="font-mono">CLOUDINARY_CLOUD_NAME</code>,{' '}
              <code className="font-mono">CLOUDINARY_API_KEY</code>, and{' '}
              <code className="font-mono">CLOUDINARY_API_SECRET</code> to{' '}
              <code className="font-mono">backend/.env</code> to enable file uploads, or save drafts
              with metadata in MongoDB Atlas.
            </p>
          </div>
        </div>
      )}

      {/* Creator KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <FileAudio className="h-5 w-5 text-violet-300" />
          <p className="mt-3 font-display text-2xl font-bold text-white">{total}</p>
          <p className="text-xs text-slate-400">Total submissions</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <Clock className="h-5 w-5 text-amber-300" />
          <p className="mt-3 font-display text-2xl font-bold text-white">{pending}</p>
          <p className="text-xs text-slate-400">Pending / Under review</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <CheckCircle2 className="h-5 w-5 text-emerald-300" />
          <p className="mt-3 font-display text-2xl font-bold text-white">{approved}</p>
          <p className="text-xs text-slate-400">Published tracks</p>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <AlertTriangle className="h-5 w-5 text-orange-300" />
          <p className="mt-3 font-display text-2xl font-bold text-white">{actionNeeded}</p>
          <p className="text-xs text-slate-400">Corrections requested</p>
        </div>
      </section>

      {/* Recent Submissions */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between pb-4">
          <h2 className="font-display text-lg font-semibold text-white">Recent Submissions</h2>
          <Link
            to="/studio/submissions"
            className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">Loading your studio…</p>
        ) : data.submissions.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <UploadCloud className="h-9 w-9 text-violet-300/60" />
            <p className="mt-3 text-sm font-semibold text-white">No submissions yet</p>
            <p className="mt-1 max-w-sm text-xs text-slate-400">
              Upload your first MP3, WAV, or FLAC track with cover artwork and submit it for moderation.
            </p>
            <Link
              to="/studio/submit"
              className="mt-4 rounded-xl bg-sonic-gradient px-4 py-2 text-xs font-semibold text-white"
            >
              Submit Your First Track
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {data.submissions.map((sub) => (
              <Link
                key={sub._id}
                to={`/studio/submissions/${sub._id}`}
                className="flex flex-wrap items-center gap-3 py-3 transition hover:bg-white/[0.02]"
              >
                {sub.artworkUrl ? (
                  <img
                    src={sub.artworkUrl}
                    alt={sub.songTitle}
                    className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-elevated">
                    <FileAudio className="h-5 w-5 text-violet-300" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{sub.songTitle}</p>
                  <p className="truncate text-xs text-slate-400">
                    {sub.artistName} · <span className="capitalize">{sub.genre}</span>
                  </p>
                </div>
                <SubmissionStatusBadge status={sub.submissionStatus} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
