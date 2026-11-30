/**
 * Centralized Language Store ('en' | 'ar')
 *
 * Kept outside React so both UI components (via UIContext) and the shared
 * HTTP apiClient / error humanizer always read the exact active language.
 */

export type Language = 'en' | 'ar';

const STORAGE_KEY = 'fcai_lang';

type Listener = () => void;
const listeners = new Set<Listener>();

function readInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

let currentLanguage: Language = readInitialLanguage();

export const languageStore = {
  getLanguage(): Language {
    return currentLanguage;
  },

  setLanguage(lang: Language): void {
    if (currentLanguage === lang) return;
    currentLanguage = lang;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // Ignore storage access errors
      }
    }
    listeners.forEach(fn => fn());
  },

  toggleLanguage(): Language {
    const next: Language = currentLanguage === 'en' ? 'ar' : 'en';
    this.setLanguage(next);
    return next;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function getActiveLanguage(): Language {
  return languageStore.getLanguage();
}
