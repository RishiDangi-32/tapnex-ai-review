import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { TapnexLogo } from './TapnexLogo';

interface AdminAuthScreenProps {
  initialized: boolean;
  envManaged: boolean;
  setupEnabled: boolean;
  setupTokenRequired: boolean;
  onAuthenticated: (token: string, admin: { email: string; role: string }) => void;
}

export function AdminAuthScreen({
  initialized,
  envManaged,
  setupEnabled,
  setupTokenRequired,
  onAuthenticated,
}: AdminAuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isUninitialized = !initialized && !envManaged;
  const isSetupLocked = isUninitialized && !setupEnabled;
  const isSetupMode = isUninitialized && setupEnabled;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (isSetupLocked) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter both your administrator email and password.');
      return;
    }

    if (isSetupMode) {
      if (setupTokenRequired && !setupToken.trim()) {
        setError('Enter the one-time server setup authorization token.');
        return;
      }
      if (password.length < 8) {
        setError('Choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = isSetupMode
        ? await api.setupAdmin(trimmedEmail, password, setupTokenRequired ? setupToken.trim() : undefined)
        : await api.loginAdmin(trimmedEmail, password);
      onAuthenticated(res.token, res.admin);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to authenticate right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col lg:flex-row">
      {/* Left Brand Panel (Midnight Navy) */}
      <aside className="bg-[#101827] text-[#F5F7FA] lg:w-[46%] xl:w-[44%] px-6 py-10 sm:px-12 lg:py-16 flex flex-col justify-between">
        <div>
          <TapnexLogo variant="light" showProduct />
        </div>

        <div className="my-10 lg:my-0 max-w-md space-y-6">
          <p className="text-sm font-medium text-[#35C6D9]">
            One Tap. Endless Possibilities.
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.15]">
            Central control for every business review link.
          </h1>
          <p className="text-sm sm:text-base text-[#8793A5] leading-relaxed">
            Create permanent QR and NFC links, update Google Review destinations anytime, and give
            every local shop a clean, honest customer review workflow without shop-owner accounts.
          </p>

          <div className="pt-4 border-t border-white/10 grid grid-cols-3 gap-4 text-left">
            <div>
              <p className="text-sm font-semibold text-white">Single Admin</p>
              <p className="text-xs text-[#8793A5] mt-1">Central operator control</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Permanent URLs</p>
              <p className="text-xs text-[#8793A5] mt-1">One link for QR & NFC</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Honest AI</p>
              <p className="text-xs text-[#8793A5] mt-1">Customer words only</p>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#8793A5]">
          TAPNEXX Smart Digital Business Solutions
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex-1 flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-9 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0E8A9B]">
                {isSetupMode ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    First-Time Platform Setup
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    {isSetupLocked ? 'Setup Authorization Required' : 'Authorized Administrator Access'}
                  </>
                )}
              </div>
              <h2 className="text-2xl font-bold text-[#101827] tracking-tight">
                {isSetupLocked
                  ? 'Administrator Setup Locked'
                  : isSetupMode
                    ? 'Create Administrator Account'
                    : 'Admin Sign In'}
              </h2>
              <p className="text-sm text-[#4C586B] leading-relaxed">
                {isSetupLocked
                  ? 'Initial administrator setup is protected in production so unauthorized visitors cannot claim this workspace.'
                  : isSetupMode
                    ? 'Set up the sole platform administrator account for TAPNEXX. Once initialized, public registration is permanently closed.'
                    : 'Sign in with your platform administrator credentials to manage businesses, QR codes, and NFC links.'}
              </p>
            </div>

            {isSetupLocked ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-sm text-[#4C586B]">
                <p className="font-medium text-[#101827]">
                  To initialize the platform administrator, configure one of the following in your server environment variables and restart the server:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed">
                  <li>
                    Set <code className="font-mono text-[#101827]">ADMIN_EMAIL</code> and{' '}
                    <code className="font-mono text-[#101827]">ADMIN_PASSWORD</code> for environment-managed sign-in, or
                  </li>
                  <li>
                    Set a strong one-time{' '}
                    <code className="font-mono text-[#101827]">ADMIN_SETUP_TOKEN</code> (minimum 24 random characters) to unlock first-time account creation, then remove it after setup completes.
                  </li>
                </ul>
              </div>
            ) : (
              <>
                {error && (
                  <div
                    role="alert"
                    className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {isSetupMode && setupTokenRequired && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-setup-token"
                        className="block text-sm font-medium text-[#101827]"
                      >
                        One-Time Setup Authorization Token
                      </label>
                      <input
                        id="admin-setup-token"
                        type="password"
                        autoComplete="off"
                        required
                        value={setupToken}
                        onChange={(e) => setSetupToken(e.target.value)}
                        placeholder="Enter server ADMIN_SETUP_TOKEN"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 transition"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="admin-email" className="block text-sm font-medium text-[#101827]">
                      Administrator Email
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@yourdomain.com"
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 transition"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-password"
                      className="block text-sm font-medium text-[#101827]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="admin-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                        required
                        minLength={isSetupMode ? 8 : 1}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isSetupMode ? 'Minimum 8 characters' : 'Enter your password'}
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#8793A5] hover:text-[#101827] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isSetupMode && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="admin-password-confirm"
                        className="block text-sm font-medium text-[#101827]"
                      >
                        Confirm Password
                      </label>
                      <input
                        id="admin-password-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101827] placeholder:text-[#8793A5] focus:outline-none focus:border-[#35C6D9] focus:ring-2 focus:ring-[#35C6D9]/25 transition"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] mt-2 rounded-lg bg-[#101827] hover:bg-[#1A253A] active:scale-[0.99] text-white font-semibold text-sm transition-all disabled:opacity-60 cursor-pointer"
                  >
                    {submitting
                      ? isSetupMode
                        ? 'Initializing Administrator...'
                        : 'Signing In...'
                      : isSetupMode
                        ? 'Initialize Admin Account'
                        : 'Sign In to Dashboard'}
                  </button>
                </form>
              </>
            )}

            <div className="pt-4 border-t border-slate-100 text-xs text-[#4C586B] leading-relaxed">
              {envManaged ? (
                <p>
                  Credentials are enforced via server environment variables (
                  <code className="font-mono text-[#101827]">ADMIN_EMAIL</code> &{' '}
                  <code className="font-mono text-[#101827]">ADMIN_PASSWORD</code>).
                </p>
              ) : isSetupLocked ? (
                <p>
                  Public customer review pages (<code className="font-mono">/r/business-link</code>)
                  continue working normally while administrator setup is locked.
                </p>
              ) : isSetupMode ? (
                <p>
                  Passwords are hashed server-side using <code className="font-mono">scrypt</code>.
                  After completing setup, remove{' '}
                  <code className="font-mono text-[#101827]">ADMIN_SETUP_TOKEN</code> from server
                  environment variables if configured.
                </p>
              ) : (
                <p>
                  Public customer review pages (<code className="font-mono">/r/business-link</code>)
                  open directly without login. This portal is restricted to the platform
                  administrator.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
