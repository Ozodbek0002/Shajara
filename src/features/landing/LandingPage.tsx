import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  GitFork,
  Image as ImageIcon,
  Download,
  Sparkles,
  ShieldCheck,
  Zap,
  Menu,
  X,
  BookOpen,
  UserCheck,
} from 'lucide-react';
import { useApp } from '@/shared/lib/AppContext';
import { useAuth } from '@/features/auth/AuthContext';
import { Logo } from '@/shared/ui/Logo';
import { LangSwitcher, ThemeToggle } from '@/shared/ui/Controls';
import { HeroInteractiveTree } from '@/features/landing/HeroInteractiveTree';

const FEATURE_ICONS = [GitFork, ImageIcon, Sparkles, Download, Zap, ShieldCheck];
const FEATURE_ACCENTS = [
  'text-emerald-400 bg-emerald-500/15 border-emerald-400/25',
  'text-amber-400 bg-amber-500/15 border-amber-400/25',
  'text-cyan-400 bg-cyan-500/15 border-cyan-400/25',
  'text-violet-400 bg-violet-500/15 border-violet-400/25',
  'text-teal-400 bg-teal-500/15 border-teal-400/25',
  'text-sky-400 bg-sky-500/15 border-sky-400/25',
];

export function LandingPage() {
  const { t } = useApp();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-archival-mesh">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
          <Logo />

          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-[var(--text-secondary)]">
            <a href="#home" className="text-[var(--accent-emerald)] hover:opacity-80 transition">
              {t.nav.home}
            </a>
            <a href="#features" className="hover:text-[var(--text-primary)] transition">
              {t.nav.features}
            </a>
            <a href="#how" className="hover:text-[var(--text-primary)] transition">
              {t.nav.howItWorks}
            </a>
            <a href="#heritage" className="hover:text-[var(--text-primary)] transition">
              {t.nav.heritage}
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <LangSwitcher />
            <ThemeToggle />
            {user ? (
              <div className="flex items-center gap-2">
                {user.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-extrabold text-amber-400 hover:brightness-110 transition"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin
                  </Link>
                )}
                <Link
                  to="/builder"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/20 hover:brightness-105 transition"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {t.nav.openBuilder}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="glass-pill rounded-full px-3 py-2 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Chiqish
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="glass-pill rounded-full px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--border-strong)] transition"
                >
                  {t.nav.login}
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-md shadow-emerald-500/20 hover:brightness-105 transition"
                >
                  {t.nav.register}
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden glass-pill inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-primary)] cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu fallback */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <LangSwitcher />
              <ThemeToggle />
            </div>
            <div className="flex flex-col gap-2 text-sm font-semibold">
              <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[var(--accent-emerald)]">
                {t.nav.home}
              </a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                {t.nav.features}
              </a>
              <a href="#how" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                {t.nav.howItWorks}
              </a>
              <a href="#heritage" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                {t.nav.heritage}
              </a>
            </div>
            <div className="flex gap-2 pt-2">
              <Link
                to={user ? '/builder' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center glass-pill rounded-xl py-2.5 text-xs font-bold"
              >
                {user ? t.nav.openBuilder : t.nav.login}
              </Link>
              <Link
                to={user?.role === 'admin' ? '/admin' : user ? '/builder' : '/register'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950"
              >
                {user?.role === 'admin' ? 'Admin Panel' : t.nav.register}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Hero */}
      <main>
        <section id="home" className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-emerald)]">
                <Sparkles className="h-3.5 w-3.5" />
                {t.hero.badge}
              </span>

              <h1 className="mt-5 text-[clamp(2.25rem,4.6vw,3.85rem)] font-extrabold leading-[1.06] tracking-[-0.03em]">
                {t.hero.titleStart}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500 bg-clip-text text-transparent">
                  {t.hero.titleHighlight}
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]">
                {t.hero.subtitle}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  to={user ? '/builder' : '/login'}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:brightness-105"
                >
                  {t.hero.primaryCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#features"
                  className="glass-pill inline-flex items-center justify-center rounded-full px-6 py-3.5 text-sm font-bold text-[var(--text-primary)] transition hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
                >
                  {t.hero.secondaryCta}
                </a>
              </div>

              <p className="mt-4 text-xs text-[var(--text-muted)]">
                {t.hero.guestNote}{' '}
                {!user && (
                  <Link to="/register" className="font-bold text-[var(--accent-emerald)] hover:underline">
                    {t.nav.register} →
                  </Link>
                )}
              </p>

              <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {t.stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="glass-panel rounded-2xl px-3.5 py-3"
                  >
                    <div className="text-lg font-extrabold text-[var(--accent-emerald)]">{stat.value}</div>
                    <div className="text-[11px] leading-snug text-[var(--text-muted)] mt-0.5">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="animate-subtle-float">
              <HeroInteractiveTree />
            </div>
          </div>
        </section>

        {/* Features Bento Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">{t.features.heading}</h2>
            <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)]">{t.features.subheading}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.features.items.map((item, idx) => {
              const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
              const accentClass = FEATURE_ACCENTS[idx % FEATURE_ACCENTS.length];
              return (
                <article
                  key={item.title}
                  className="glass-panel rounded-3xl p-6 transition duration-200 hover:-translate-y-1 hover:border-[var(--border-strong)]"
                >
                  <div className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border ${accentClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold tracking-tight">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
          <div className="glass-panel rounded-[32px] p-7 sm:p-10">
            <div className="max-w-xl mb-8">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t.howItWorks.heading}</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">{t.howItWorks.subheading}</p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {t.howItWorks.steps.map((s) => (
                <div key={s.step} className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5">
                  <span className="text-xs font-extrabold tracking-widest text-[var(--accent-emerald)]">{s.step}</span>
                  <h3 className="mt-2 text-base font-extrabold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Heritage & Genealogy Knowledge */}
        <section id="heritage" className="mx-auto max-w-6xl px-4 sm:px-6 py-12 pb-20">
          <div className="glass-panel rounded-[32px] p-7 sm:p-10 grid gap-8 lg:grid-cols-[0.95fr_1.05fr] items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--border-strong)] px-3 py-1 text-xs font-bold text-[var(--accent-emerald)]">
                <BookOpen className="h-3.5 w-3.5" />
                {t.heritage.badge}
              </span>
              <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight">{t.heritage.heading}</h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">{t.heritage.desc}</p>
              <div className="mt-6">
                <Link
                  to={user ? '/builder' : '/login'}
                  className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--accent-emerald)] hover:underline"
                >
                  {t.hero.primaryCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {t.heritage.points.map((point) => (
                <div
                  key={point.term}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4"
                >
                  <div className="text-sm font-extrabold text-[var(--accent-emerald)]">{point.term}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{point.meaning}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <Logo size="sm" />
            <p className="mt-2 text-xs text-[var(--text-muted)]">{t.footer.tagline}</p>
          </div>
          <div className="text-xs text-[var(--text-muted)]">{t.footer.rights}</div>
        </div>
      </footer>
    </div>
  );
}
