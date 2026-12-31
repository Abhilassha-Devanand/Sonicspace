import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, PanelRight, RefreshCw, Database, Bell, CheckCheck } from 'lucide-react';
import { useUIStore } from '../../store/useUIStore.js';
import { useNotificationStore } from '../../store/useNotificationStore.js';
import { formatRelativeTime } from '../../utils/formatTime.js';

export default function TopBar() {
  const { toggleMobileSidebar, toggleFriendPanel, friendPanelOpen, health, healthLoading, checkHealth } =
    useUIStore();
  const { notifications, unreadCount, fetchNotifications, markRead, markAllRead } =
    useNotificationStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const dbConnected = Boolean(health?.data?.database?.isConnected);
  const apiReachable = Boolean(health?.apiReachable);

  let statusLabel = 'Checking Atlas…';
  let statusDot = 'bg-slate-400';
  let statusRing = 'border-slate-500/30 bg-slate-500/10 text-slate-300';

  if (!healthLoading && health) {
    if (apiReachable && dbConnected) {
      statusLabel = 'Atlas Connected';
      statusDot = 'bg-emerald-400';
      statusRing = 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
    } else if (apiReachable) {
      statusLabel = 'Atlas Disconnected';
      statusDot = 'bg-amber-400';
      statusRing = 'border-amber-500/30 bg-amber-500/10 text-amber-300';
    } else {
      statusLabel = 'API Offline';
      statusDot = 'bg-rose-400';
      statusRing = 'border-rose-500/30 bg-rose-500/10 text-rose-300';
    }
  }

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) fetchNotifications();
  };

  const handleNotificationClick = async (n) => {
    if (!n.read) await markRead(n._id);
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-void/70 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Open navigation menu"
          className="rounded-xl border border-border bg-elevated/70 p-2 text-slate-300 transition hover:border-violet-400/40 hover:text-white lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="hidden sm:block">
          <p className="text-xs font-medium text-slate-400">
            Listen together. <span className="text-violet-300">Connect through music.</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={checkHealth}
          disabled={healthLoading}
          title="Refresh backend & MongoDB Atlas status"
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:brightness-110 disabled:opacity-70 ${statusRing}`}
        >
          <span className={`h-2 w-2 rounded-full ${statusDot} ${healthLoading ? 'animate-pulse' : ''}`} />
          <Database className="hidden h-3.5 w-3.5 sm:inline" />
          <span className="hidden sm:inline">{statusLabel}</span>
          <RefreshCw className={`h-3 w-3 ${healthLoading ? 'animate-spin' : ''}`} />
        </button>

        {/* Notifications Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={handleToggleNotif}
            aria-label="Notifications"
            className="relative rounded-xl border border-border bg-elevated/70 p-2 text-slate-300 transition hover:border-violet-400/40 hover:text-white"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-fuchsia-500 px-1 text-[9px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setNotifOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 z-40 mt-2 w-80 max-w-[90vw] overflow-hidden rounded-2xl border border-violet-400/25 bg-surface/95 shadow-2xl backdrop-blur-2xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <p className="font-display text-sm font-semibold text-white">Notifications</p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-violet-200"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 divide-y divide-white/[0.05] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-slate-400">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n._id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`block w-full px-4 py-3 text-left transition hover:bg-white/[0.04] ${
                          n.read ? 'opacity-70' : 'bg-violet-500/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-white">{n.title}</p>
                          <span className="shrink-0 text-[10px] text-slate-500">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={toggleFriendPanel}
          aria-label={friendPanelOpen ? 'Hide friend activity panel' : 'Show friend activity panel'}
          aria-pressed={friendPanelOpen}
          className={`hidden items-center justify-center rounded-xl border p-2 transition xl:flex ${
            friendPanelOpen
              ? 'border-violet-400/35 bg-violet-500/15 text-violet-200'
              : 'border-border bg-elevated/70 text-slate-400 hover:text-white'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
