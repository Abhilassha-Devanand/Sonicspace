import { useEffect, useState } from 'react';
import { Search, Ban, CheckCircle2 } from 'lucide-react';
import { adminService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import Avatar from '../../components/common/Avatar.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function AdminUsersPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    adminService
      .listUsers({ q: query.trim() || undefined, role: roleFilter, limit: 50 })
      .then((res) => setUsers(res.data.users || []))
      .catch((err) => setError(getErrorMessage(err)));
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [query, roleFilter]);

  const executeStatusChange = async () => {
    if (!confirmTarget) return;
    setError('');
    const nextStatus = confirmTarget.accountStatus === 'suspended' ? 'active' : 'suspended';
    try {
      await adminService.updateUserStatus(confirmTarget._id, {
        accountStatus: nextStatus,
        reason: reason.trim(),
      });
      setConfirmTarget(null);
      setReason('');
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">User Management</h1>
        <p className="mt-1 text-sm text-slate-400">
          Search accounts, inspect roles, and suspend or reactivate access with full audit logging.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by username, name, or email…"
            className="w-full rounded-xl border border-border bg-elevated py-2.5 pl-10 pr-4 text-sm text-white outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
        >
          <option value="all">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
      </div>

      <div className="glass-card overflow-x-auto rounded-2xl">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-border text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">MFA</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {users.map((u) => {
              const isSelf = String(u._id) === String(currentUser?._id);
              const isSuspended = u.accountStatus === 'suspended';
              return (
                <tr key={u._id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar user={u} size="sm" />
                      <div>
                        <p className="font-semibold text-white">{u.displayName}</p>
                        <p className="text-[11px] text-slate-400">@{u.username} · {u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize text-violet-300">{u.role.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        isSuspended
                          ? 'bg-rose-500/20 text-rose-200'
                          : 'bg-emerald-500/15 text-emerald-200'
                      }`}
                    >
                      {isSuspended ? 'Suspended' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{u.mfaEnabled ? 'On' : 'Off'}</td>
                  <td className="px-4 py-3 text-slate-400">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(u)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                          isSuspended
                            ? 'bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                            : 'bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                        }`}
                      >
                        {isSuspended ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                        {isSuspended ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6">
            <h2 className="font-display text-lg font-bold text-white">
              {confirmTarget.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'} @{confirmTarget.username}?
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {confirmTarget.accountStatus === 'suspended'
                ? 'This restores sign-in and streaming access.'
                : 'Suspending immediately revokes all active tokens and staff sessions.'}
            </p>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional reason recorded in audit log…"
              className="mt-4 w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-xs text-white outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeStatusChange}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
