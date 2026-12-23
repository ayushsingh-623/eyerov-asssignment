import {X} from 'lucide-react';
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
      setValidationError('Enter your name (at least 2 characters).');
      return;
    }
    if (password.length < (mode === 'register' ? 6 : 1)) {
      setValidationError(
        mode === 'register'
          ? 'Password must be at least 6 characters.'
          : 'Enter your password.'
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-md border border-gray-300 bg-white p-5 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="text-base font-semibold text-gray-900">
              {mode === 'login' ? 'Sign in' : 'Register'}
            </h2>
            {reason && <p className="mt-0.5 text-xs text-gray-500">{reason}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close sign in dialog"
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-4 border-b border-gray-200 text-sm">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setValidationError(null);
            }}
            className={`pb-2 cursor-pointer border-b-2 -mb-px ${
              mode === 'login'
                ? 'border-gray-900 font-medium text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setValidationError(null);
              setEmail('');
              setPassword('');
            }}
            className={`pb-2 cursor-pointer border-b-2 -mb-px ${
              mode === 'register'
                ? 'border-gray-900 font-medium text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-sm font-medium text-gray-700">
                Full name
              </label>
              <input
                id="auth-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Arjun Nair"
                className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-gray-700">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@eyerov.com"
              className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-gray-700">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Password'}
              className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-9 w-full rounded-md bg-gray-900 text-sm font-medium text-white hover:bg-gray-800 cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="mt-4 border-t border-gray-200 pt-3.5 text-xs text-gray-500">
          <p>
            Demo: <span className="font-mono text-gray-800">{DEMO_EMAIL}</span> /{' '}
            <span className="font-mono text-gray-800">{DEMO_PASS}</span>
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={handleQuickDemo}
            className="mt-2.5 h-8 w-full rounded-md border border-gray-300 bg-gray-50 text-xs font-medium text-gray-800 hover:bg-gray-100 cursor-pointer disabled:opacity-60"
          >
            Use demo account
          </button>
        </div>
      </div>
    </div>
  );
}
