import React, { useState } from 'react';
import { Loader2, MailCheck, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandLogo } from './BrandLogo';

export function AuthGate() {
  const {
    user,
    needsVerification,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    refreshVerification,
    signOutUser,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [resentNotice, setResentNotice] = useState(false);

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password, username);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setResentNotice(false);
    try {
      await resendVerification();
      setResentNotice(true);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setBusy(true);
    try {
      await refreshVerification();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#070709] text-[#f4f4f6] flex flex-col items-center justify-center px-5 py-10 relative overflow-hidden">
      {/* Subtle electric-blue horizon glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 -top-48 h-[420px] opacity-25"
        style={{
          background:
            'radial-gradient(ellipse 55% 60% at 50% 0%, rgba(0, 168, 255, 0.55), transparent 75%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[400px] flex flex-col items-center">
        <BrandLogo size="xl" className="mb-3" />
        <p className="text-xs text-[#9898a6] text-center mb-8 tracking-wide">
          Sign in to enter the beat-synced edit studio
        </p>

        <div className="w-full bg-[#0f0f13] border border-[#23232b] rounded p-6 space-y-5">
          {needsVerification && user ? (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#00a8ff]/15 border border-[#00a8ff]/40 flex items-center justify-center text-[#00a8ff]">
                <MailCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-base font-semibold text-[#f4f4f6]">Verify your email</h1>
                <p className="text-xs text-[#9898a6] leading-relaxed">
                  We sent a verification link to{' '}
                  <span className="text-[#f4f4f6] font-medium">{user.email}</span>. Click the link,
                  then hit continue below.
                </p>
              </div>
              {resentNotice && (
                <p className="text-xs text-[#00a8ff]">Verification email sent again.</p>
              )}
              {authError && (
                <p className="text-xs text-[#ff6a52] bg-[#ff4d2e]/10 border border-[#ff4d2e]/30 rounded px-3 py-2">
                  {authError}
                </p>
              )}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckVerified}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-[#00a8ff] hover:bg-[#0094e0] text-[#070709] rounded transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  I&apos;ve Verified — Enter Studio
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResend}
                    className="flex-1 py-2 text-xs font-medium text-[#c8c8d4] bg-[#16161c] hover:bg-[#1f1f28] border border-[#2c2c38] rounded transition-colors cursor-pointer"
                  >
                    Resend link
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void signOutUser()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#9898a6] hover:text-[#f4f4f6] bg-[#16161c] border border-[#2c2c38] rounded transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Instant Google Sign-In (configured out of the box) */}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 text-xs font-semibold bg-[#f4f4f6] hover:bg-white text-[#070709] rounded transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-[#686876]">
                <span className="flex-1 h-px bg-[#23232b]" />
                <span>or email</span>
                <span className="flex-1 h-px bg-[#23232b]" />
              </div>

              {/* Mode switch */}
              <div className="grid grid-cols-2 p-1 bg-[#070709] border border-[#23232b] rounded">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    clearAuthError();
                  }}
                  className={`py-1.5 text-xs font-medium rounded-[3px] transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#1b1b24] text-[#f4f4f6]'
                      : 'text-[#858594] hover:text-[#f4f4f6]'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    clearAuthError();
                  }}
                  className={`py-1.5 text-xs font-medium rounded-[3px] transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-[#1b1b24] text-[#f4f4f6]'
                      : 'text-[#858594] hover:text-[#f4f4f6]'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'signup' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-username" className="block text-[11px] font-medium text-[#9898a6]">
                      Username
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      required
                      minLength={2}
                      maxLength={32}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Your creator name"
                      className="w-full px-3 py-2 text-xs bg-[#070709] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562]"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="auth-email" className="block text-[11px] font-medium text-[#9898a6]">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 text-xs bg-[#070709] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-password" className="block text-[11px] font-medium text-[#9898a6]">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 text-xs bg-[#070709] border border-[#23232b] focus:border-[#00a8ff] focus:outline-none rounded text-[#f4f4f6] placeholder:text-[#555562]"
                  />
                </div>

                {authError && (
                  <p className="text-[11px] leading-relaxed text-[#ff816d] bg-[#ff4d2e]/10 border border-[#ff4d2e]/30 rounded px-3 py-2">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-[#00a8ff] hover:bg-[#0094e0] text-[#070709] rounded transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {mode === 'login' ? 'Log In' : 'Create Account'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
