/**
 * Native Bilingual DTO Localization Helpers
 *
 * Selects native Arabic (*Ar) or English (*En) fields returned directly by the
 * FCAI BSU backend based on the active UI language, with graceful fallback.
 */

import { getActiveLanguage, type Language } from './languageStore';

export function pickLocalized(
  en?: string | null,
  ar?: string | null,
  lang: Language = getActiveLanguage(),
  fallback: string = '—'
): string {
  const cleanEn = en?.trim() || '';
  const cleanAr = ar?.trim() || '';
  if (lang === 'ar') {
    return cleanAr || cleanEn || fallback;
  }
  return cleanEn || cleanAr || fallback;
}

export function formatDateTimeLocalized(
  iso?: string | null,
  lang: Language = getActiveLanguage()
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toISOString();
  }
}
