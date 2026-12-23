import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LANGUAGE_MAP } from '../i18n/languages';

function applyHtmlLang(code) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = LANGUAGE_MAP[code] ? code : 'en';
  }
}

export const useLanguageStore = create(
  persist(
    (set) => ({
      lang: 'en',
      setLang: (code) => {
        const valid = LANGUAGE_MAP[code] ? code : 'en';
        applyHtmlLang(valid);
        set({ lang: valid });
      },
    }),
    {
      name: 'carepulse-language',
      onRehydrateStorage: () => (state) => {
        if (state?.lang) applyHtmlLang(state.lang);
      },
    }
  )
);
