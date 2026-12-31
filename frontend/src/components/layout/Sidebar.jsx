import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  Search,
  Library,
  ListMusic,
  MessageSquare,
  Radio,
  User,
  Settings,
  X,
  LogOut,
  Sparkles,
  UploadCloud,
  ShieldCheck,
} from 'lucide-react';
import BrandLogo from '../common/BrandLogo.jsx';
import Avatar from '../common/Avatar.jsx';
import { NAV_ITEMS } from '../../utils/constants.js';
import { useUIStore } from '../../store/useUIStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useChatStore } from '../../store/useChatStore.js';
import { useSocialStore } from '../../store/useSocialStore.js';

const ICONS = {
  Home,
  Compass,
  Search,
  Library,
  ListMusic,
  MessageSquare,
  Radio,
  User,
  Settings,
  Sparkles,
  UploadCloud,
  ShieldCheck,
};

function SidebarContent({ onNavigate }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const totalUnread = useChatStore((s) => s.totalUnread);
  const incomingCount = useSocialStore((s) => s.incomingRequests.length);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onNavigate();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <BrandLogo />
        <button
          type="button"
          onClick={onNavigate}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.icon];
          const badge =
            item.path === '/messages'
              ? totalUnread
              : item.path === '/profile'
              ? incomingCount
              : 0;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                [
                  'group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                  isActive
                    ? 'border border-violet-400/25 bg-gradient-to-r from-indigo-500/25 via-violet-500/20 to-fuchsia-500/10 text-white shadow-sm'
                    : 'border border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-[18px] w-[18px] transition-colors ${
                        isActive
                          ? 'text-violet-300'
                          : item.highlight
                          ? 'text-violet-400 group-hover:text-violet-300'
                          : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {badge > 0 ? (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-fuchsia-500 px-1.5 text-[10px] font-bold text-white">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  ) : item.highlight ? (
                    <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-300">
                      Live
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          );
        })}

        {['admin', 'super_admin'].includes(user?.role) && (
          <NavLink
            to="/admin/dashboard"
            onClick={onNavigate}
            className={({ isActive }) =>
              [
                'mt-2 flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                isActive
                  ? 'border border-amber-400/35 bg-amber-500/15 text-amber-100'
                  : 'border border-amber-500/20 text-amber-300/90 hover:bg-amber-500/10',
              ].join(' ')
            }
          >
            <span className="flex items-center gap-3">
              <ShieldCheck className="h-[18px] w-[18px]" />
              <span>Admin Portal</span>
            </span>
          </NavLink>
        )}
      </nav>

      {user && (
        <div className="border-t border-border p-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.03] p-2.5">
            <NavLink
              to="/profile"
              onClick={onNavigate}
              className="flex min-w-0 flex-1 items-center gap-2.5"
            >
              <Avatar user={user} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user.displayName}</p>
                <p className="truncate text-[11px] text-slate-400">@{user.username}</p>
              </div>
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Sidebar() {
  const { mobileSidebarOpen, closeMobileSidebar } = useUIStore();

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface/80 backdrop-blur-xl lg:block">
        <SidebarContent onNavigate={() => {}} />
      </aside>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={closeMobileSidebar}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-border bg-surface shadow-2xl">
            <SidebarContent onNavigate={closeMobileSidebar} />
          </aside>
        </div>
      )}
    </>
  );
}
