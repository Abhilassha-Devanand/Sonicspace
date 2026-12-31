import { Navigate } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';

export default function StaffRoute({ children, permission = null }) {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const hasPermission = useAuthStore((s) => s.hasPermission);

  if (!initialized) {
    return (
      <div className="flex h-screen items-center justify-center bg-void text-slate-300">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!['admin', 'super_admin'].includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (permission && !hasPermission(permission)) {
    return (
      <div className="glass-card mx-auto mt-16 max-w-md rounded-3xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-white">Insufficient Permissions</h1>
        <p className="mt-2 text-xs text-slate-400">
          Your role (<span className="font-semibold text-violet-300">{user.role}</span>) does not
          include <code className="font-mono">{permission}</code>.
        </p>
      </div>
    );
  }

  return children;
}
