/**
 * UI & Presentation State Context
 *
 * Manages global application shell presentation state strictly in memory:
 * - Theme mode (light / dark)
 * - Sidebar collapse / expand state
 * - Mobile navigation drawer visibility
 * - Global toast notification queue
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { languageStore, type Language } from '../i18n/languageStore';
import { humanizeErrorMessage } from '../i18n/errorHumanizer';
import { translateTextToArabic } from '../i18n/arDictionary';

export type ThemeMode = 'light' | 'dark';
export type { Language };

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface UIContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  language: Language;
  isRtl: boolean;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  isMobileDrawerOpen: boolean;
  setIsMobileDrawerOpen: (open: boolean) => void;
  toggleMobileDrawer: () => void;
  closeMobileDrawer: () => void;
  toasts: ToastItem[];
  showToast: (arg1: string, arg2?: string, arg3?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export const UIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('fcai_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // Ignore storage access errors
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('fcai_theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setThemeState(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setTheme = useCallback((t: ThemeMode) => {
    setThemeState(t);
  }, []);

  // Bilingual Language State ('en' | 'ar') — keeps layout sides fixed (LTR) in both languages
  const language = useSyncExternalStore(languageStore.subscribe, languageStore.getLanguage);
  const isRtl = false;

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = 'ltr';
    if (document.body) {
      document.body.dir = 'ltr';
    }
    document.documentElement.setAttribute('data-lang', language);
    document.title =
      language === 'ar'
        ? 'منصة كلية الحاسبات والذكاء الاصطناعي · جامعة بني سويف'
        : 'FCAI BSU Platform · Faculty of Computers & Artificial Intelligence · Beni Suef University';
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    languageStore.setLanguage(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    languageStore.toggleLanguage();
  }, []);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('fcai_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try {
        window.localStorage.setItem('fcai_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState<boolean>(false);

  const toggleMobileDrawer = useCallback(() => {
    setIsMobileDrawerOpen(prev => !prev);
  }, []);

  const closeMobileDrawer = useCallback(() => {
    setIsMobileDrawerOpen(false);
  }, []);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback(
    (arg1: string, arg2?: string, arg3?: 'success' | 'error' | 'info') => {
      let title = arg1;
      let message = arg2 || '';
      let type: 'success' | 'error' | 'info' = 'success';

      if (arg2 === 'success' || arg2 === 'error' || arg2 === 'info') {
        type = arg2;
        title = type.charAt(0).toUpperCase() + type.slice(1);
        message = arg1;
      } else if (arg3) {
        type = arg3;
      }

      const activeLang = languageStore.getLanguage();
      if (type === 'error' && message) {
        message = humanizeErrorMessage(message, 0, false, activeLang);
      }
      if (activeLang === 'ar') {
        title = translateTextToArabic(title);
        if (message) {
          message = translateTextToArabic(message);
        }
      }

      const id = `t_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newToast: ToastItem = { id, title, message, type };
      setToasts(prev => [...prev, newToast]);
      setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  return (
    <UIContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        language,
        isRtl,
        setLanguage,
        toggleLanguage,
        isSidebarCollapsed,
        toggleSidebar,
        isMobileDrawerOpen,
        setIsMobileDrawerOpen,
        toggleMobileDrawer,
        closeMobileDrawer,
        toasts,
        showToast,
        removeToast,
      }}
    >
      {children}
    </UIContext.Provider>
  );
};

export const useUI = (): UIContextType => {
  const context = useContext(UIContext);
  if (!context) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
};
