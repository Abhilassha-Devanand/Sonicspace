import { useState } from 'react';
import { Camera, LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore.js';
import { userService } from '../../services/domain.services.js';
import Avatar from '../../components/common/Avatar.jsx';
import { getErrorMessage } from '../../utils/errors.js';

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const uploadAvatar = useAuthStore((s) => s.uploadAvatar);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    displayName: user?.displayName || '',
    username: user?.username || '',
    bio: user?.bio || '',
    showActivity: user?.privacy?.showActivity ?? true,
    allowFriendRequests: user?.privacy?.allowFriendRequests ?? true,
    showAnalytics: user?.privacy?.showAnalytics ?? true,
  });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await updateProfile({
        displayName: form.displayName,
        username: form.username,
        bio: form.bio,
        privacy: {
          showActivity: form.showActivity,
          allowFriendRequests: form.allowFriendRequests,
          showAnalytics: form.showAnalytics,
        },
      });
      setMessage('Profile settings saved.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage('');
    setError('');
    try {
      await uploadAvatar(file);
      setMessage('Profile picture updated.');
    } catch (err) {
      setError(getErrorMessage(err, 'Avatar upload requires Cloudinary credentials in backend/.env.'));
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await userService.changePassword(passwords);
      await logoutAll();
      navigate('/login');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="max-w-2xl space-y-6 pb-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">Manage your identity, privacy, and active sessions.</p>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Avatar */}
      <section className="glass-card flex items-center gap-5 rounded-2xl p-5">
        <Avatar user={user} size="lg" />
        <div>
          <p className="text-sm font-semibold text-white">Profile Picture</p>
          <p className="text-xs text-slate-400">JPEG, PNG, WebP, or GIF up to 5 MB (stored in Cloudinary).</p>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25">
            <Camera className="h-3.5 w-3.5" /> Upload Image
            <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
          </label>
        </div>
      </section>

      {/* Profile & Privacy */}
      <form onSubmit={handleSaveProfile} className="glass-card space-y-4 rounded-2xl p-5">
        <h2 className="font-display text-base font-semibold text-white">Profile &amp; Privacy</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-slate-300">Display Name</label>
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300">Username</label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-slate-300">Bio</label>
          <textarea
            rows={2}
            value={form.bio}
            onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none focus:border-violet-400/60"
          />
        </div>
        <div className="space-y-2 text-xs text-slate-300">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.showActivity}
              onChange={(e) => setForm((p) => ({ ...p, showActivity: e.target.checked }))}
              className="accent-violet-500"
            />
            Share my current listening activity with friends
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.allowFriendRequests}
              onChange={(e) => setForm((p) => ({ ...p, allowFriendRequests: e.target.checked }))}
              className="accent-violet-500"
            />
            Allow incoming friend requests
          </label>
        </div>
        <button
          type="submit"
          className="rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white shadow-glow"
        >
          Save Changes
        </button>
      </form>

      {/* Password & Security */}
      <form onSubmit={handlePasswordChange} className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-violet-300" />
          <h2 className="font-display text-base font-semibold text-white">Change Password</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="password"
            required
            placeholder="Current password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
            className="rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none focus:border-violet-400/60"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
            className="rounded-xl border border-border bg-elevated px-3.5 py-2 text-sm text-white outline-none focus:border-violet-400/60"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl border border-violet-400/35 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/25"
        >
          Update Password
        </button>
      </form>

      {/* Active Sessions */}
      <section className="glass-card flex items-center justify-between rounded-2xl p-5">
        <div>
          <p className="text-sm font-semibold text-white">Sign Out Everywhere</p>
          <p className="text-xs text-slate-400">Revokes all rotating refresh token sessions in MongoDB Atlas.</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logoutAll();
            navigate('/login');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
        >
          <LogOut className="h-3.5 w-3.5" /> Logout All
        </button>
      </section>
    </div>
  );
}
