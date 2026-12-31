import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Music,
  Disc3,
  Mic2,
  FileAudio,
  ShieldCheck,
  Flag,
  Users,
  Crown,
  BarChart3,
  History,
  Settings,
  LogOut,
  ArrowLeft,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo.jsx';
import Avatar from '../common/Avatar.jsx';
import { useAuthStore } from '../../store/useAuthStore.js';

const ADMIN_NAV = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard, perm: null },
  { label: 'Community Submissions', to: '/admin/submissions', icon: FileAudio, perm: 'submission.read' },
  { label: 'Moderation Queue', to: '/admin/moderation', icon: ShieldCheck, perm: 'submission.review' },
  { label: 'Reported Content', to: '/admin/reports', icon: Flag, perm: 'reports.read' },
  { label: 'Music Management', to: '/admin/music', icon: Music, perm: 'music.update' },
  { label: 'Albums', to: '/admin/albums', icon: Disc3, perm: 'music.update' },
  { label: 'Artists', to: '/admin/artists', icon: Mic2, perm: 'music.update' },
  { label: 'Users', to: '/admin/users', icon: Users, perm: 'users.read' },
  { label: 'Administrators', to: '/admin/administrators', icon: Crown, perm: 'admins.manage' },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, perm: 'analytics.read' },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: History, perm: 'audit.read' },
  { label: 'Settings', to: '/admin/settings', icon: Settings, perm: 'settings.manage' },
];

export default function AdminLayout() {
  const user = useAuthStore((s) => s.user);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const visibleItems = ADMIN_NAV.filter((item) => !item.perm || hasPermission(item.perm));

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="flex min-h-screen bg-void text-slate-100">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface/90 backdrop-blur-xl lg:flex">
        <div className="flex items-center justify-between px-5 py-5">
          <BrandLogo />
          <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-200">
            Admin
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {visibleItems.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'border border-violet-400/30 bg-gradient-to-r from-indigo-500/25 via-violet-500/20 to-fuchsia-500/10 text-white'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <Link
            to="/home"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to SonicSpace
          </Link>
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.03] p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar user={user} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user?.displayName}</p>
                <p className="truncate text-[10px] uppercase tracking-wide text-violet-300">
                  {user?.role?.replace(/_/g, ' ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-void/70 px-5 backdrop-blur-xl lg:hidden">
          <span className="font-display text-sm font-bold text-white">SonicSpace Admin</span>
          <div className="flex items-center gap-3 text-xs">
            <Link to="/home" className="text-slate-400">App</Link>
            <button type="button" onClick={handleLogout} className="text-rose-300">Logout</button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-6xl">
            {['admin', 'super_admin'].includes(user?.role) && !user?.mfaEnabled && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
                <span>
                  <strong>Security notice:</strong> Two-factor authentication (TOTP MFA) is not yet enabled on your administrator account.
                </span>
                <Link
                  to="/admin/settings"
                  className="shrink-0 rounded-lg bg-amber-500/20 px-3 py-1 font-semibold text-amber-100 hover:bg-amber-500/30"
                >
                  Enable MFA
                </Link>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
