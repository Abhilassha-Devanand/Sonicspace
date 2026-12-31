import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Loader2, KeyRound, ArrowRight } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function AdminLoginPage() {
  const login = useAuthStore((s) => s.login);
  const verifyMfaLogin = useAuthStore((s) => s.verifyMfaLogin);
  const loading = useAuthStore((s) => s.loading);
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState('');

  const routeByRole = () => {
    navigate('/admin/dashboard', { replace: true });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const result = await login({ identifier, password, adminPortal: true });
      if (result.mfaRequired) {
        setMfaToken(result.mfaToken);
        return;
      }
      routeByRole(result.user.role);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid staff credentials or unauthorized role.'));
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const result = await verifyMfaLogin({ mfaToken, code: totpCode });
      routeByRole(result.user.role);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid 6-digit authenticator code.'));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <BrandLogo />
          <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-violet-200">
            <ShieldCheck className="h-3.5 w-3.5" /> Staff Portal
          </span>
        </div>

        <h1 className="mt-6 font-display text-2xl font-bold text-white">
          {mfaToken ? 'Two-Factor Verification' : 'Administration Sign In'}
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          {mfaToken
            ? 'Enter the 6-digit TOTP code from your authenticator app.'
            : 'Restricted to authorized SonicSpace Administrators and Super Admins.'}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {!mfaToken ? (
          <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">Staff Email or Username</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@sonicspace.app"
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white shadow-glow disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Sign In to Admin Portal</span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        ) : (
          <form onSubmit={handleMfaSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">Authenticator Code</label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full rounded-xl border border-border bg-elevated py-2.5 pl-10 pr-4 text-center font-mono text-lg tracking-[0.4em] text-white outline-none focus:border-violet-400/60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || totpCode.length !== 6}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white shadow-glow disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify &amp; Continue
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-between text-xs text-slate-400">
          <Link to="/forgot-password" className="hover:text-violet-300">
            Forgot password?
          </Link>
          <Link to="/login" className="hover:text-violet-300">
            User Login
          </Link>
        </div>
      </div>
    </div>
  );
}
