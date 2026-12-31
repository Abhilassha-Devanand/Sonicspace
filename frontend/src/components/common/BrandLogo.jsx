export default function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sonic-gradient shadow-glow">
        <svg viewBox="0 0 64 64" className="h-6 w-6" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="20" stroke="rgba(255,255,255,0.42)" strokeWidth="3" />
          <path
            d="M21 37v-10M26.5 43V21M32 46V18M37.5 41V23M43 36v-8"
            stroke="#ffffff"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <span className="block font-display text-lg font-bold tracking-tight text-white">
            Sonic<span className="sonic-text-gradient">Space</span>
          </span>
          <span className="block truncate text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
            Listen Together
          </span>
        </div>
      )}
    </div>
  );
}
