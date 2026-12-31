import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel max-w-md rounded-3xl p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold text-white">Access Denied</h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Your account does not have permission to access this protected area. If you are a
          SonicSpace staff member, sign in via the Admin Portal.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/home"
            className="rounded-xl border border-border bg-white/5 px-4 py-2 text-xs font-medium text-white"
          >
            Go Home
          </Link>
          <Link
            to="/admin/login"
            className="rounded-xl bg-sonic-gradient px-4 py-2 text-xs font-semibold text-white"
          >
            Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}
