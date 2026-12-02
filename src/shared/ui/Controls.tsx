import { Sun, Moon } from 'lucide-react';
import { useApp } from '@/shared/lib/AppContext';
import type { LangCode } from '@/shared/types/shajara';

const LANG_OPTIONS: Array<{ code: LangCode; label: string }> = [
  { code: 'uz', label: 'UZ' },
  { code: 'uz_cyr', label: 'ЎЗ' },
  { code: 'ru', label: 'РУ' },
  { code: 'en', label: 'EN' },
];

export function LangSwitcher() {
  const { lang, setLang } = useApp();

  return (
    <div
      className="glass-pill inline-flex items-center rounded-full p-1 text-xs font-bold"
      role="group"
      aria-label="Language"
    >
      {LANG_OPTIONS.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              active
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Kunduzgi arxiv rejimi' : 'Tungi zamonaviy rejim'}
      className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--accent-emerald)] transition-colors cursor-pointer"
    >
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
