import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ArrowRight } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function RegisterPage() {
  const [form, setForm] = useState({
    displayName: '',
    username: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);
  const navigate = useNavigate();

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create account.'));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <BrandLogo />
        <h1 className="mt-6 font-display text-2xl font-bold text-white">Join SonicSpace</h1>
        <p className="mt-1 text-sm text-slate-400">
          Listen together. Connect through music.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="displayName" className="block text-xs font-medium text-slate-300">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                required
                value={form.displayName}
                onChange={update('displayName')}
                placeholder="Alex Rivera"
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
              />
            </div>
            <div>
              <label htmlFor="username" className="block text-xs font-medium text-slate-300">
                Username
              </label>
              <input
                id="username"
                type="text"
                required
                value={form.username}
                onChange={update('username')}
                placeholder="alex_music"
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              placeholder="alex@example.com"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={update('password')}
              placeholder="At least 8 characters with letters & numbers"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>Create Account</span>
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-violet-300 hover:text-violet-200">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
