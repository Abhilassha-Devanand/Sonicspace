import { useState } from 'react';
import { X, Flag, Loader2, CheckCircle2 } from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import { getErrorMessage } from '../../utils/errors.js';

const REASONS = [
  { value: 'copyright', label: 'Copyright infringement' },
  { value: 'unauthorized_upload', label: 'Unauthorized upload / stolen music' },
  { value: 'inappropriate', label: 'Inappropriate or harmful content' },
  { value: 'spam', label: 'Spam or misleading metadata' },
  { value: 'other', label: 'Other policy issue' },
];

export default function ReportTrackModal({ track, onClose }) {
  const [reason, setReason] = useState('copyright');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await communityService.reportTrack(track._id, { reason, details });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not submit report.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-rose-400" />
            <h2 className="font-display text-lg font-semibold text-white">Report Track</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs text-slate-400">
          Flagging <span className="font-semibold text-white">&ldquo;{track.title}&rdquo;</span> for
          administrator copyright or policy review.
        </p>

        {done ? (
          <div className="mt-6 flex flex-col items-center py-4 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            <p className="mt-3 text-sm font-semibold text-white">Report Received</p>
            <p className="mt-1 text-xs text-slate-400">
              Our moderation team has been notified and will review this track.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
              >
                {REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Details (optional)</label>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share proof of original work or describe the concern…"
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border px-4 py-2 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
