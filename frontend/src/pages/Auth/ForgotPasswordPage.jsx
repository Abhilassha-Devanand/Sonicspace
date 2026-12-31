import { useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import { authService } from '../../services/domain.services.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await authService.forgotPassword(email).catch(() => {});
    setDone(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <BrandLogo />
        <h1 className="mt-6 font-display text-2xl font-bold text-white">Reset Password</h1>
        {done ? (
          <p className="mt-3 text-xs leading-relaxed text-emerald-300">
            If an account matches that email, password reset instructions have been prepared.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your account email"
              className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white"
            >
              Send Reset Link
            </button>
          </form>
        )}
        <Link to="/login" className="mt-6 block text-center text-xs text-violet-300">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
