import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import { authService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getErrorMessage } from '../../utils/errors.js';

export default function AcceptInvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);

  const [invite, setInvite] = useState(null);
  const [form, setForm] = useState({ username: '', displayName: '', password: '' });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    authService
      .previewInvitation(token)
      .then(setInvite)
      .catch((err) => setError(getErrorMessage(err, 'Invitation is invalid or expired.')))
      .finally(() => setLoading(false));
  }, [token]);

  const isMatchingSignedInUser =
    Boolean(currentUser?.email) &&
    Boolean(invite?.email) &&
    currentUser.email.toLowerCase() === invite.email.toLowerCase();

  const routeAfterAccept = () => {
    navigate('/admin/dashboard', { replace: true });
  };

  const handleAcceptExisting = async () => {
    setSubmitting(true);
    setError('');
    try {
      const session = await authService.acceptInvitationExisting(token);
      setSession(session);
      routeAfterAccept(session.user.role);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    setSubmitting(true);
    setError('');
    try {
      await authService.declineInvitation(token);
      setDeclined(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitNew = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const session = await authService.acceptInvitation({ token, ...form });
      setSession(session);
      routeAfterAccept(session.user.role);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-void p-4">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 shadow-2xl">
        <BrandLogo />
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">Validating invitation…</div>
        ) : declined ? (
          <div className="mt-6 text-center">
            <XCircle className="mx-auto h-10 w-10 text-slate-400" />
            <h1 className="mt-3 font-display text-xl font-bold text-white">Invitation Declined</h1>
            <p className="mt-1 text-xs text-slate-400">
              You declined this staff role invitation. Your regular SonicSpace account is unchanged.
            </p>
            <Link
              to="/home"
              className="mt-5 inline-block rounded-xl bg-sonic-gradient px-5 py-2 text-xs font-semibold text-white"
            >
              Back to SonicSpace
            </Link>
          </div>
        ) : !invite ? (
          <div className="mt-6 text-center">
            <p className="text-sm text-rose-300">{error}</p>
            <Link to="/admin/login" className="mt-4 inline-block text-xs text-violet-300">
              Return to Admin Login
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold capitalize text-violet-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Role: {invite.role.replace(/_/g, ' ')}
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold text-white">
              Staff Role Invitation
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Invited email: <span className="font-medium text-slate-200">{invite.email}</span>
              {invite.invitedBy?.displayName ? ` · by ${invite.invitedBy.displayName}` : ''}
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            {isMatchingSignedInUser ? (
              <div className="mt-6 space-y-3">
                <div className="rounded-2xl border border-violet-400/20 bg-void/50 p-4 text-xs leading-relaxed text-slate-300">
                  Signed in as <strong className="text-white">@{currentUser.username}</strong>.
                  Accepting will upgrade your existing SonicSpace account to{' '}
                  <strong className="capitalize text-violet-200">
                    {invite.role.replace(/_/g, ' ')}
                  </strong>{' '}
                  — keep your current email &amp; password.
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleAcceptExisting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white shadow-glow disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Accept &amp; Activate Role
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDecline}
                  className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-60"
                >
                  Decline Invitation
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitNew} className="mt-5 space-y-4">
                <input
                  type="text"
                  required
                  placeholder="Display Name"
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
                />
                <input
                  type="text"
                  required
                  placeholder="Username (lowercase, numbers, _)"
                  value={form.username}
                  onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
                />
                <input
                  type="password"
                  required
                  minLength={10}
                  placeholder="Create a strong password (10+ chars)"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-elevated px-4 py-2.5 text-sm text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sonic-gradient py-2.5 text-sm font-semibold text-white shadow-glow"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Activate Staff Account
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
