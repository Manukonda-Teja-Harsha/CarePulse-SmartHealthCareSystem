import { useCallback } from 'react';
import { useLanguageStore } from '../store/language';
import { TRANSLATIONS } from './translations';
import { LANGUAGE_MAP, LANGUAGES } from './languages';

export function useTranslation() {
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);

  const t = useCallback(
    (key, fallback) => {
      const dict = TRANSLATIONS[lang];
      if (dict && dict[key] !== undefined) return dict[key];
      const en = TRANSLATIONS.en;
      if (en && en[key] !== undefined) return en[key];
      return fallback ?? key;
    },
    [lang]
  );

  return {
    t,
    lang,
    setLang,
    language: LANGUAGE_MAP[lang] || LANGUAGES[0],
    languages: LANGUAGES,
  };
}
