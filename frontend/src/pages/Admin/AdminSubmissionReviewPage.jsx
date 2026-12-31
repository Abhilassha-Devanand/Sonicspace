import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  Trash2,
  ShieldCheck,
  FileAudio,
} from 'lucide-react';
import { adminService } from '../../services/domain.services.js';
import SubmissionStatusBadge from '../../components/community/SubmissionStatusBadge.jsx';
import { formatDuration } from '../../utils/formatTime.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function AdminSubmissionReviewPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [reason, setReason] = useState('');
  const [featuredArtist, setFeaturedArtist] = useState(false);
  const [verifyArtist, setVerifyArtist] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getSubmission(id)
      .then((res) => {
        setData(res);
        setReason(res.submission.reviewReason || '');
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  const performAction = async (action) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await adminService.reviewSubmission(id, {
        action,
        reason: reason.trim(),
        featuredArtist,
        verifyArtist,
      });
      setData(updated);
      setMessage(`Action applied: ${action.replace(/_/g, ' ')}. Submitter notified.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        {error || 'Loading submission review…'}
      </div>
    );
  }

  const { submission, auditLogs, reports } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Moderation Dashboard
      </Link>

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Submission Preview */}
      <section className="glass-panel rounded-3xl p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          {submission.artworkUrl ? (
            <img
              src={submission.artworkUrl}
              alt={submission.songTitle}
              className="h-44 w-44 shrink-0 rounded-2xl object-cover shadow-2xl"
            />
          ) : (
            <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-2xl bg-elevated">
              <FileAudio className="h-14 w-14 text-violet-300" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <SubmissionStatusBadge status={submission.submissionStatus} />
            <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              {submission.songTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {submission.artistName}
              {submission.albumName ? ` · ${submission.albumName}` : ' · Single'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Genre: <span className="capitalize">{submission.genre}</span> · Duration:{' '}
              {formatDuration(submission.duration)} · Format: {submission.audioFormat || 'unknown'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Submitter: {submission.userId?.displayName} (@{submission.userId?.username} ·{' '}
              {submission.userId?.email})
            </p>

            {submission.description && (
              <p className="mt-3 text-xs leading-relaxed text-slate-300">{submission.description}</p>
            )}

            {submission.audioUrl && (
              <div className="mt-4">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  Admin Audio Preview
                </p>
                <audio controls src={submission.audioUrl} className="w-full" preload="metadata" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Licensing Declaration */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-violet-300" />
          <h2 className="font-display text-base font-semibold text-white">
            Licensing Declaration
          </h2>
        </div>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-400">Confirmed Original / Licensed</dt>
            <dd className="mt-0.5 font-semibold text-white">
              {submission.licensingDeclaration?.confirmedOriginalOrLicensed ? 'Yes' : 'No'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">License Type</dt>
            <dd className="mt-0.5 capitalize text-white">
              {(submission.licensingDeclaration?.licenseType || '').replace(/_/g, ' ')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Rights Holder</dt>
            <dd className="mt-0.5 text-white">
              {submission.licensingDeclaration?.rightsHolder || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Attribution</dt>
            <dd className="mt-0.5 text-white">
              {submission.licensingDeclaration?.attribution || '—'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Moderation Decision Controls */}
      <section className="glass-panel space-y-4 rounded-2xl p-6">
        <h2 className="font-display text-base font-semibold text-white">Moderation Decision</h2>
        <div>
          <label className="block text-xs font-medium text-slate-300">
            Review Note / Reason (required for Reject, Request Corrections, or Remove)
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain approval notes, requested edits, or rejection/takedown reason…"
            className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
          />
        </div>

        <div className="flex flex-wrap gap-5 text-xs text-slate-300">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={featuredArtist}
              onChange={(e) => setFeaturedArtist(e.target.checked)}
              className="accent-violet-500"
            />
            Feature this independent artist
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={verifyArtist}
              onChange={(e) => setVerifyArtist(e.target.checked)}
              className="accent-violet-500"
            />
            Grant verified artist badge
          </label>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => performAction('under_review')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
          >
            <Eye className="h-3.5 w-3.5" /> Mark Under Review
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => performAction('approve')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Publish
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => performAction('changes_requested')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/35 bg-orange-500/15 px-4 py-2 text-xs font-semibold text-orange-200 hover:bg-orange-500/25 disabled:opacity-50"
          >
            <AlertTriangle className="h-3.5 w-3.5" /> Request Corrections
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => performAction('reject')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" /> Reject
          </button>
          {submission.submissionStatus === 'approved' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => performAction('remove')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/35 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove Published Track
            </button>
          )}
        </div>
      </section>

      {/* Related Reports & Audit Log */}
      {reports?.length > 0 && (
        <section className="glass-card rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold text-white">Filed Reports</h2>
          <div className="mt-3 space-y-2 text-xs">
            {reports.map((r) => (
              <div key={r._id} className="rounded-xl bg-rose-500/10 p-3">
                <p className="font-semibold capitalize text-rose-200">
                  {r.reason.replace(/_/g, ' ')} — {r.status}
                </p>
                {r.details && <p className="mt-1 text-slate-300">{r.details}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="glass-card rounded-2xl p-5">
        <h2 className="font-display text-base font-semibold text-white">Audit History</h2>
        <div className="mt-3 space-y-2 text-xs">
          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No moderator actions recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log._id}
                className="flex flex-wrap justify-between gap-2 rounded-xl bg-white/[0.03] px-3.5 py-2.5"
              >
                <p className="text-slate-200">
                  <span className="font-semibold text-violet-300">
                    @{log.actor?.username || 'admin'}
                  </span>{' '}
                  · {log.action.replace(/_/g, ' ')}
                  {log.reason ? ` — "${log.reason}"` : ''}
                </p>
                <span className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
