import {Lock, X} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';

interface LoginModalProps {
  open: boolean;
  reason?: string | null;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (email: string, fullName: string, password: string) => Promise<void>;
}

const DEMO_EMAIL = 'operator@eyerov.com';
const DEMO_PASS = 'eyerov123';

export function LoginModal({
  open,
  reason,
  submitting,
  serverError,
  onClose,
  onLogin,
  onRegister,
}: LoginModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState(DEMO_PASS);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    setMode('login');
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASS);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setValidationError('Enter a valid email address.');
      return;
    }
    if (mode === 'register' && fullName.trim().length < 2) {
      setValidationError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < (mode === 'register' ? 6 : 1)) {
      setValidationError(
        mode === 'register'
          ? 'Password must be at least 6 characters.'
          : 'Password is required.'
      );
      return;
    }
    setValidationError(null);
    if (mode === 'login') {
      await onLogin(trimmedEmail, password);
    } else {
      await onRegister(trimmedEmail, fullName.trim(), password);
    }
  };

  const handleQuickDemo = async () => {
    setMode('login');
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASS);
    setValidationError(null);
    await onLogin(DEMO_EMAIL, DEMO_PASS);
  };

  const errorMessage = validationError || serverError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="animate-modal-in w-full max-w-md rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-700">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-neutral-900">
                {mode === 'login' ? 'Sign in' : 'Create account'}
              </h2>
              <p className="text-xs text-neutral-500">
                {reason || 'Use your EyeROV account to make changes.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented mode switch */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1 border border-neutral-200/80">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setValidationError(null);
            }}
            className={`h-8 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              mode === 'login'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setValidationError(null);
              setEmail('');
              setPassword('');
            }}
            className={`h-8 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
              mode === 'register'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-medium text-neutral-700"
              >
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Arjun Nair"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 text-sm text-[#0A0A0A] placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-neutral-700">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@eyerov.com"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 text-sm text-[#0A0A0A] placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-neutral-700"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 text-sm text-[#0A0A0A] placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 h-10 w-full rounded-lg bg-[#0A0A0A] text-sm font-semibold text-white transition-colors hover:bg-neutral-800 active:scale-[0.99] cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing In...'
                : 'Creating Account...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="mt-5 border-t border-[#E5E5E5] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
            <span>Demo credentials</span>
            <span className="font-mono text-[#0A0A0A]">
              {DEMO_EMAIL} · {DEMO_PASS}
            </span>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleQuickDemo}
            className="mt-3 h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 hover:border-neutral-300 cursor-pointer disabled:opacity-60"
          >
            Continue as Demo Operator (One Click)
          </button>
        </div>
      </div>
    </div>
  );
}
