import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import { authService } from '../../services/domain.services.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await authService.resetPassword({ token, newPassword });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <BrandLogo />
        <h1 className="mt-6 font-display text-2xl font-bold text-white">Choose New Password</h1>
        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (8+ chars, letters & numbers)"
            className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white"
          >
            Update Password
          </button>
        </form>
        <Link to="/login" className="mt-6 block text-center text-xs text-violet-300">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
