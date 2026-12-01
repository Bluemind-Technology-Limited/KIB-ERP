import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, X } from 'lucide-react';
import { API_BASE } from '../../../lib/axiosClient';

type Step = 'email' | 'reset' | 'done';

interface ForgotPasswordModalProps {
  open: boolean;
  initialEmail?: string;
  onClose: () => void;
}

/** Pull the backend's user-safe message (these routes bypass the global toast). */
function apiMessage(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

export function ForgotPasswordModal({ open, initialEmail = '', onClose }: ForgotPasswordModalProps) {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  // Reset the flow each time it opens.
  useEffect(() => {
    if (!open) return;
    setStep('email');
    setEmail(initialEmail);
    setOtp('');
    setPassword('');
    setConfirm('');
    setError('');
    setBusy(false);
    setResending(false);
  }, [open, initialEmail]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError('Enter your email address');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await axios.post(`${API_BASE}/auth/forgot-password`, { email: email.trim() }, { timeout: 15000 });
      setStep('reset');
    } catch (err) {
      setError(apiMessage(err, 'Could not send the reset code. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError('');
    try {
      await axios.post(`${API_BASE}/auth/forgot-password`, { email: email.trim() }, { timeout: 15000 });
    } catch (err) {
      setError(apiMessage(err, 'Could not resend the code. Please try again.'));
    } finally {
      setResending(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code from your email');
      return;
    }
    if (password.length < 8) {
      setError('New password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await axios.post(
        `${API_BASE}/auth/reset-password`,
        { email: email.trim(), otp, newPassword: password },
        { timeout: 20000 }
      );
      setStep('done');
    } catch (err) {
      setError(apiMessage(err, 'Could not reset your password. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Forgot password"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#EA4335]">Account recovery</p>
            <h2 className="mt-1 text-lg font-bold text-ink">
              {step === 'done' ? 'Password updated' : 'Forgot password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#EA4335] px-3 py-2.5 text-white">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p className="text-[11px] font-medium leading-4">{error}</p>
          </div>
        )}

        {step === 'email' && (
          <form onSubmit={sendCode} className="mt-5 space-y-4">
            <p className="text-xs leading-5 text-ink-muted">
              Enter the email on your KIB ERP account. We&apos;ll send a 6-digit code that expires in 30 minutes.
            </p>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="name@company.com"
                  autoFocus
                  required
                  className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink focus:border-[#EA4335] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-lg bg-[#EA4335] text-sm font-bold text-white transition-colors hover:bg-[#d62f22] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center justify-center gap-2">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? 'Sending…' : 'Send code'}
              </span>
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={reset} className="mt-5 space-y-4">
            <p className="text-xs leading-5 text-ink-muted">
              We sent a code to <span className="font-semibold text-ink">{email.trim()}</span>. Enter it below and
              choose a new password.
            </p>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">6-digit code</label>
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                autoFocus
                className="h-12 w-full rounded-lg border border-line bg-surface text-center text-xl font-bold tracking-[0.5em] text-ink focus:border-[#EA4335] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">New password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="At least 8 characters"
                minLength={8}
                required
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-[#EA4335] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-ink-faint">Confirm password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError('');
                }}
                placeholder="Repeat the password"
                required
                className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-[#EA4335] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-lg bg-[#EA4335] text-sm font-bold text-white transition-colors hover:bg-[#d62f22] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center justify-center gap-2">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? 'Updating…' : 'Reset password'}
              </span>
            </button>
            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setError('');
                }}
                className="inline-flex items-center gap-1 font-semibold text-ink-muted transition-colors hover:text-ink"
              >
                <ArrowLeft className="h-3 w-3" /> Change email
              </button>
              <button
                type="button"
                onClick={() => void resend()}
                disabled={resending}
                className="font-semibold text-[#EA4335] hover:underline disabled:opacity-60"
              >
                {resending ? 'Resending…' : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EA4335]">
              <CheckCircle2 className="h-6 w-6 text-white" />
            </div>
            <p className="text-sm font-semibold text-ink">Your password has been changed.</p>
            <p className="text-xs leading-5 text-ink-muted">Sign in with your new password to continue.</p>
            <button
              type="button"
              onClick={onClose}
              className="h-10 w-full rounded-lg bg-[#EA4335] text-sm font-bold text-white transition-colors hover:bg-[#d62f22]"
            >
              Back to sign in
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
