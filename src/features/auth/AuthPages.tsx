import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, Sparkles, Lock } from 'lucide-react';
import { useApp } from '@/shared/lib/AppContext';
import { useAuth } from '@/features/auth/AuthContext';
import { Logo } from '@/shared/ui/Logo';
import { LangSwitcher, ThemeToggle } from '@/shared/ui/Controls';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useApp();
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as { from?: string } | null;
  const redirectFrom = state?.from;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = isRegister
        ? await register(name, email, password)
        : await login(email, password);
      const target =
        loggedUser.role === 'admin' ? '/admin' : redirectFrom || '/builder';
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-archival-mesh flex flex-col justify-between p-5 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <Logo size="sm" />
        <div className="flex items-center gap-2">
          <LangSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main className="w-full max-w-md mx-auto my-8">
        <div className="glass-panel rounded-3xl p-7 sm:p-8">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-emerald)] border border-[var(--border-strong)] mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              {isRegister ? '1-bosqichli tez kirish' : 'Shajara kabineti'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isRegister ? t.auth.registerTitle : t.auth.loginTitle}
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {isRegister ? t.auth.registerSubtitle : t.auth.loginSubtitle}
            </p>
          </div>

          {redirectFrom && !error && (
            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-300">
              <Lock className="h-4 w-4 shrink-0" />
              Shajara daraxti sahifasini ochish uchun avval tizimga kiring.
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  {t.auth.nameLabel}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masalan: Sardor Otaboyev"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/25"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                {t.auth.emailLabel}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/25"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                {t.auth.passwordLabel}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 pr-11 text-sm outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Parolni ko‘rsatish"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-600 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Kutilmoqda...' : isRegister ? t.auth.registerBtn : t.auth.loginBtn}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-2 text-sm">
            <p className="text-[var(--text-secondary)]">
              {isRegister ? t.auth.hasAccount : t.auth.noAccount}{' '}
              <Link
                to={isRegister ? '/login' : '/register'}
                state={state}
                className="font-bold text-[var(--accent-emerald)] hover:underline"
              >
                {isRegister ? t.nav.login : t.nav.register}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto flex justify-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.auth.backHome}
        </Link>
      </footer>
    </div>
  );
}
