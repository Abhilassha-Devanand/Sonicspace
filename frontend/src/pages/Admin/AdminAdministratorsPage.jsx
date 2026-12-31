import { useEffect, useState } from 'react';
import { Crown, Copy, Check, Trash2 } from 'lucide-react';
import { adminService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import Avatar from '../../components/common/Avatar.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function AdminAdministratorsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [data, setData] = useState({ administrators: [], invitations: [] });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('admin');
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    adminService.listAdministrators().then(setData).catch((err) => setError(getErrorMessage(err)));
  };

  useEffect(() => {
    load();
  }, []);

  const handleInvite = async (e) => {
    e.preventDefault();
    setError('');
    setInviteLink('');
    try {
      const res = await adminService.inviteAdministrator({ email, role });
      setInviteLink(res.inviteUrl);
      setEmail('');
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setError('');
    try {
      await adminService.updateAdministratorRole(userId, {
        role: nextRole,
        reason: `Role updated to ${nextRole} by super_admin.`,
      });
      load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
          <Crown className="h-3.5 w-3.5" /> Super Admin Only
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold text-white">Administrator Management</h1>
        <p className="mt-1 text-sm text-slate-400">
          Invite new administrators using single-use tokens, manage roles, or revoke staff access.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleInvite} className="glass-panel flex flex-col gap-3 rounded-2xl p-5 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="new-admin@company.com"
          className="flex-1 rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none"
        >
          <option value="admin">Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-sonic-gradient px-5 py-2.5 text-sm font-semibold text-white"
        >
          Send Invite
        </button>
      </form>

      {inviteLink && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <span className="truncate font-mono">{inviteLink}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(inviteLink);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1 font-semibold"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>
      )}

      <section className="glass-card rounded-2xl p-5">
        <h2 className="font-display text-base font-semibold text-white">Staff Directory</h2>
        <div className="mt-3 divide-y divide-white/[0.05]">
          {data.administrators.map((adm) => {
            const isSelf = String(adm._id) === String(currentUser?._id);
            return (
              <div key={adm._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <Avatar user={adm} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-white">{adm.displayName}</p>
                    <p className="text-xs text-slate-400">
                      @{adm.username} · {adm.email} · MFA {adm.mfaEnabled ? 'Enabled' : 'Off'}
                    </p>
                  </div>
                </div>
                {!isSelf && (
                  <select
                    value={adm.role}
                    onChange={(e) => handleRoleChange(adm._id, e.target.value)}
                    className="rounded-xl border border-border bg-elevated px-3 py-1.5 text-xs text-white outline-none"
                  >
                    <option value="user">Demote to User</option>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {data.invitations.length > 0 && (
        <section className="glass-card rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold text-white">Pending &amp; Past Invitations</h2>
          <div className="mt-3 divide-y divide-white/[0.05] text-xs">
            {data.invitations.map((inv) => (
              <div key={inv._id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-medium text-white">
                    {inv.email} <span className="text-violet-300">({inv.role})</span>
                  </p>
                  <p className="capitalize text-slate-400">{inv.status}</p>
                </div>
                {inv.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => adminService.revokeInvitation(inv._id).then(load)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-rose-200"
                  >
                    <Trash2 className="h-3 w-3" /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
