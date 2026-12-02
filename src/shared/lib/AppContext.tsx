import React, { createContext, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS, type TranslationPack } from '@/shared/lib/i18n';
import type { LangCode, ThemeMode } from '@/shared/types/shajara';

interface AppContextValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  t: TranslationPack;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => {
    const saved = localStorage.getItem('shajara_lang') as LangCode | null;
    return saved && saved in TRANSLATIONS ? saved : 'uz';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('shajara_theme') as ThemeMode | null;
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('shajara_theme', theme);
  }, [theme]);

  const setLang = (next: LangCode) => {
    setLangState(next);
    localStorage.setItem('shajara_lang', next);
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <AppContext.Provider value={{ lang, setLang, theme, toggleTheme, t: TRANSLATIONS[lang] }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
