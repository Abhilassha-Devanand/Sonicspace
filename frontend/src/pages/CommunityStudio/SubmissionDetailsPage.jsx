import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Send, ShieldCheck, FileAudio, Clock } from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import SubmissionStatusBadge from '../../components/community/SubmissionStatusBadge.jsx';
import { formatDuration } from '../../utils/formatTime.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function SubmissionDetailsPage() {
  const { id } = useParams();
  const [submission, setSubmission] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    communityService
      .getSubmission(id)
      .then((sub) => {
        setSubmission(sub);
        setEditForm({
          songTitle: sub.songTitle,
          artistName: sub.artistName,
          albumName: sub.albumName || '',
          genre: sub.genre,
          description: sub.description || '',
          artistBio: sub.artistBio || '',
          confirmedOriginalOrLicensed: Boolean(
            sub.licensingDeclaration?.confirmedOriginalOrLicensed
          ),
        });
      })
      .catch((err) => setError(getErrorMessage(err)));
  };

  useEffect(() => {
    load();
  }, [id]);

  if (!submission) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        {error || 'Loading submission…'}
      </div>
    );
  }

  const canEdit = ['draft', 'changes_requested'].includes(submission.submissionStatus);

  const handleUpdate = async (action) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await communityService.updateSubmission(submission._id, {
        ...editForm,
        action,
      });
      setSubmission(updated);
      setMessage(
        action === 'submit'
          ? 'Submission sent for administrator review.'
          : 'Submission details saved.'
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <Link
        to="/studio/submissions"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Submissions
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

      {/* Header & Preview */}
      <section className="glass-panel rounded-3xl p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          {submission.artworkUrl ? (
            <img
              src={submission.artworkUrl}
              alt={submission.songTitle}
              className="h-36 w-36 shrink-0 rounded-2xl object-cover shadow-xl"
            />
          ) : (
            <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl bg-elevated">
              <FileAudio className="h-12 w-12 text-violet-300" />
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
            <p className="mt-1 text-xs capitalize text-slate-400">
              {submission.genre}
              {submission.duration ? ` · ${formatDuration(submission.duration)}` : ''}
            </p>

            {submission.audioUrl && (
              <audio controls src={submission.audioUrl} className="mt-4 w-full" preload="metadata" />
            )}
          </div>
        </div>

        {submission.reviewReason && (
          <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-100">
            <p className="font-semibold text-amber-200">Administrator Note</p>
            <p className="mt-1">{submission.reviewReason}</p>
          </div>
        )}
      </section>

      {/* Editable Form (only for draft / changes_requested) */}
      {canEdit && editForm && (
        <section className="glass-card space-y-4 rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-white">
            Edit &amp; Resubmit
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              value={editForm.songTitle}
              onChange={(e) => setEditForm((p) => ({ ...p, songTitle: e.target.value }))}
              placeholder="Song title"
              className="rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none"
            />
            <input
              type="text"
              value={editForm.artistName}
              onChange={(e) => setEditForm((p) => ({ ...p, artistName: e.target.value }))}
              placeholder="Artist name"
              className="rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none"
            />
          </div>
          <textarea
            rows={3}
            value={editForm.description}
            onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Description"
            className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none"
          />
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={editForm.confirmedOriginalOrLicensed}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, confirmedOriginalOrLicensed: e.target.checked }))
              }
              className="accent-violet-500"
            />
            I confirm ownership or licensing permission to distribute this track.
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdate('save')}
              className="rounded-xl border border-border bg-white/5 px-4 py-2 text-xs font-medium text-white"
            >
              Save Changes
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdate('submit')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white"
            >
              <Send className="h-3.5 w-3.5" /> Submit for Review
            </button>
          </div>
        </section>
      )}

      {/* Licensing Declaration */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-violet-300" />
          <h2 className="font-display text-base font-semibold text-white">Licensing Declaration</h2>
        </div>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-400">Confirmed Rights</dt>
            <dd className="mt-0.5 font-medium text-white">
              {submission.licensingDeclaration?.confirmedOriginalOrLicensed ? 'Yes' : 'No'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">License Type</dt>
            <dd className="mt-0.5 font-medium capitalize text-white">
              {(submission.licensingDeclaration?.licenseType || '').replace(/_/g, ' ')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Rights Holder</dt>
            <dd className="mt-0.5 font-medium text-white">
              {submission.licensingDeclaration?.rightsHolder || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">Attribution</dt>
            <dd className="mt-0.5 font-medium text-white">
              {submission.licensingDeclaration?.attribution || '—'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Submission Timeline History */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-violet-300" />
          <h2 className="font-display text-base font-semibold text-white">Status History</h2>
        </div>
        <div className="mt-4 space-y-3">
          {(submission.statusHistory || []).map((entry, idx) => (
            <div
              key={`${entry.status}-${idx}`}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-white/[0.03] px-4 py-3 text-xs"
            >
              <div>
                <SubmissionStatusBadge status={entry.status} />
                {entry.reason && <p className="mt-1.5 text-slate-300">{entry.reason}</p>}
              </div>
              <span className="text-slate-500">
                {new Date(entry.changedAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
