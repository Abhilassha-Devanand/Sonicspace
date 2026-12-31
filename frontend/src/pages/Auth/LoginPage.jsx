import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, ArrowRight } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const login = useAuthStore((s) => s.login);
  const loading = useAuthStore((s) => s.loading);
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const result = await login({ identifier, password });
      if (result.mfaRequired) {
        navigate('/admin/login', { replace: true });
        return;
      }
      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      } else if (['admin', 'super_admin'].includes(result.user.role)) {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/home', { replace: true });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid credentials.'));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <BrandLogo />
        <h1 className="mt-6 font-display text-2xl font-bold text-white">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-400">
          Sign in to jump back into your rooms and playlists.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="identifier" className="block text-xs font-medium text-slate-300">
              Email or Username
            </label>
            <input
              id="identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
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
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400/60"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>Sign In</span>
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          New to SonicSpace?{' '}
          <Link to="/register" className="font-semibold text-violet-300 hover:text-violet-200">
            Create an account
          </Link>
        </p>
        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
          <Link to="/forgot-password" className="hover:text-violet-300">Forgot password?</Link>
          <Link to="/admin/login" className="hover:text-violet-300">Staff / Admin Login</Link>
        </div>
      </div>
    </div>
  );
}
