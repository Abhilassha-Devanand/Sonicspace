const STATUS_STYLES = {
  draft: {
    label: 'Draft',
    classes: 'border-slate-500/30 bg-slate-500/15 text-slate-300',
  },
  pending_review: {
    label: 'Pending Review',
    classes: 'border-amber-500/30 bg-amber-500/15 text-amber-200',
  },
  under_review: {
    label: 'Under Review',
    classes: 'border-sky-500/30 bg-sky-500/15 text-sky-200',
  },
  changes_requested: {
    label: 'Corrections Requested',
    classes: 'border-orange-500/30 bg-orange-500/15 text-orange-200',
  },
  approved: {
    label: 'Approved',
    classes: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    classes: 'border-rose-500/30 bg-rose-500/15 text-rose-200',
  },
  removed: {
    label: 'Removed',
    classes: 'border-rose-600/40 bg-rose-600/20 text-rose-200',
  },
};

export default function SubmissionStatusBadge({ status }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.pending_review;
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}
