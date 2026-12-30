import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getContentBundle, type ContentBundle } from '../data/content';
import {
  loadLanguage,
  saveLanguage,
  UI_STRINGS,
  type Language,
  type UiStrings,
} from '../utils/i18n';

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  t: UiStrings;
  content: ContentBundle;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => loadLanguage());

  const setLang = (next: Language) => {
    setLangState(next);
  };

  const toggleLang = () => {
    setLangState((prev) => (prev === 'it' ? 'en' : 'it'));
  };

  useEffect(() => {
    saveLanguage(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title = UI_STRINGS[lang].pageTitle;
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      t: UI_STRINGS[lang],
      content: getContentBundle(lang),
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside a LanguageProvider');
  }
  return ctx;
}
