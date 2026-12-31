import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';

export default function ModuleStatusPage({ title, phase, description }) {
  return (
    <div className="flex min-h-[55vh] items-center justify-center">
      <div className="glass-card max-w-lg rounded-3xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300">
          <Layers className="h-6 w-6" />
        </div>
        <span className="mt-4 inline-block rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-0.5 text-[11px] font-semibold text-violet-200">
          Scheduled for Phase {phase}
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-white">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-violet-400/30 bg-white/5 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}
