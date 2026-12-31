import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FileAudio, Trash2 } from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import SubmissionStatusBadge from '../../components/community/SubmissionStatusBadge.jsx';
import { formatDuration, formatRelativeTime } from '../../utils/formatTime.js';

const FILTERS = [
  'all',
  'draft',
  'pending_review',
  'under_review',
  'changes_requested',
  'approved',
  'rejected',
  'removed',
];

export default function MySubmissionsPage() {
  const [status, setStatus] = useState('all');
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = (selectedStatus = status) => {
    setLoading(true);
    communityService
      .listMySubmissions({ status: selectedStatus, limit: 50 })
      .then((res) => setSubmissions(res.data.submissions || []))
      .catch(() => setSubmissions([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(status);
  }, [status]);

  const handleDeleteDraft = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    await communityService.deleteDraft(id);
    load(status);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">My Submissions</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track moderation statuses, review feedback, and published community tracks.
          </p>
        </div>
        <Link
          to="/studio/submit"
          className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-glow"
        >
          <Plus className="h-4 w-4" /> New Submission
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setStatus(f)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition ${
              status === f
                ? 'bg-sonic-gradient text-white'
                : 'border border-border bg-elevated/60 text-slate-300 hover:border-violet-400/40'
            }`}
          >
            {f.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      <div className="glass-card rounded-2xl p-4">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading submissions…</p>
        ) : submissions.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <FileAudio className="h-9 w-9 text-slate-500" />
            <p className="mt-3 text-sm font-semibold text-white">No submissions in this filter</p>
            <Link
              to="/studio/submit"
              className="mt-4 rounded-xl bg-violet-500/20 px-4 py-2 text-xs font-semibold text-violet-200"
            >
              Submit a Track
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {submissions.map((sub) => (
              <Link
                key={sub._id}
                to={`/studio/submissions/${sub._id}`}
                className="flex flex-wrap items-center gap-4 py-3.5 transition hover:bg-white/[0.02]"
              >
                {sub.artworkUrl ? (
                  <img
                    src={sub.artworkUrl}
                    alt={sub.songTitle}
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
                    {sub.artistName} · <span className="capitalize">{sub.genre}</span>
                    {sub.duration ? ` · ${formatDuration(sub.duration)}` : ''}
                  </p>
                  {sub.reviewReason && (
                    <p className="mt-1 truncate text-xs text-amber-200/90">
                      Moderator note: {sub.reviewReason}
                    </p>
                  )}
                </div>

                <span className="text-[11px] text-slate-500">
                  {formatRelativeTime(sub.submittedAt || sub.updatedAt)}
                </span>

                <SubmissionStatusBadge status={sub.submissionStatus} />

                {sub.submissionStatus === 'draft' && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteDraft(e, sub._id)}
                    title="Delete draft"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
