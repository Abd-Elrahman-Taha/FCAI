import type React from 'react';

export interface DepartmentColorTheme {
  key: string;
  neon: string;
  rgb: string;
  inkLight: string;
  inkLightRgb: string;
  onNeon: string;
}

export type DepartmentColorInput =
  | string
  | null
  | undefined
  | {
      code?: string | null;
      name?: string | null;
      nameEn?: string | null;
      nameAr?: string | null;
      departmentCode?: string | null;
      departmentName?: string | null;
      departmentNameEn?: string | null;
      departmentNameAr?: string | null;
    };

/**
 * Canonical neon color palette per department.
 * Core 5 FCAI departments:
 * - CS: Neon Green
 * - IS: Neon Purple
 * - MM: Neon Orange
 * - IT: Neon Red
 * - AI: Neon Blue
 */
export const DEPARTMENT_NEON_THEMES: Record<string, DepartmentColorTheme> = {
  CS: {
    key: 'CS',
    neon: '#00ff66',
    rgb: '0, 255, 102',
    inkLight: '#009940',
    inkLightRgb: '0, 153, 64',
    onNeon: '#021024',
  },
  IS: {
    key: 'IS',
    neon: '#bf40ff',
    rgb: '191, 64, 255',
    inkLight: '#8816d4',
    inkLightRgb: '136, 22, 212',
    onNeon: '#ffffff',
  },
  MM: {
    key: 'MM',
    neon: '#ff7b00',
    rgb: '255, 123, 0',
    inkLight: '#d45500',
    inkLightRgb: '212, 85, 0',
    onNeon: '#021024',
  },
  IT: {
    key: 'IT',
    neon: '#ff2942',
    rgb: '255, 41, 66',
    inkLight: '#d40e29',
    inkLightRgb: '212, 14, 41',
    onNeon: '#ffffff',
  },
  AI: {
    key: 'AI',
    neon: '#00bfff',
    rgb: '0, 191, 255',
    inkLight: '#0077cc',
    inkLightRgb: '0, 119, 204',
    onNeon: '#021024',
  },
  GEN: {
    key: 'GEN',
    neon: '#00f5d4',
    rgb: '0, 245, 212',
    inkLight: '#009480',
    inkLightRgb: '0, 148, 128',
    onNeon: '#021024',
  },
  SE: {
    key: 'SE',
    neon: '#aaff00',
    rgb: '170, 255, 0',
    inkLight: '#568500',
    inkLightRgb: '86, 133, 0',
    onNeon: '#021024',
  },
  DS: {
    key: 'DS',
    neon: '#ff2ec4',
    rgb: '255, 46, 196',
    inkLight: '#bd008a',
    inkLightRgb: '189, 0, 138',
    onNeon: '#ffffff',
  },
  CYB: {
    key: 'CYB',
    neon: '#ffe600',
    rgb: '255, 230, 0',
    inkLight: '#9e8400',
    inkLightRgb: '158, 132, 0',
    onNeon: '#021024',
  },
  BIO: {
    key: 'BIO',
    neon: '#00ffb3',
    rgb: '0, 255, 179',
    inkLight: '#008f64',
    inkLightRgb: '0, 143, 100',
    onNeon: '#021024',
  },
  SA: {
    key: 'SA',
    neon: '#00e5ff',
    rgb: '0, 229, 255',
    inkLight: '#008299',
    inkLightRgb: '0, 130, 153',
    onNeon: '#021024',
  },
  FIN: {
    key: 'FIN',
    neon: '#ffc400',
    rgb: '255, 196, 0',
    inkLight: '#9e7300',
    inkLightRgb: '158, 115, 0',
    onNeon: '#021024',
  },
  ADMIN: {
    key: 'ADMIN',
    neon: '#a78bfa',
    rgb: '167, 139, 250',
    inkLight: '#5b21b6',
    inkLightRgb: '91, 33, 182',
    onNeon: '#021024',
  },
};

const FALLBACK_NEON_POOL: DepartmentColorTheme[] = [
  {
    key: 'NEON_PINK',
    neon: '#ff2ec4',
    rgb: '255, 46, 196',
    inkLight: '#bd008a',
    inkLightRgb: '189, 0, 138',
    onNeon: '#ffffff',
  },
  {
    key: 'NEON_CYAN',
    neon: '#00f5d4',
    rgb: '0, 245, 212',
    inkLight: '#009480',
    inkLightRgb: '0, 148, 128',
    onNeon: '#021024',
  },
  {
    key: 'NEON_YELLOW',
    neon: '#ffe600',
    rgb: '255, 230, 0',
    inkLight: '#9e8400',
    inkLightRgb: '158, 132, 0',
    onNeon: '#021024',
  },
  {
    key: 'NEON_LIME',
    neon: '#aaff00',
    rgb: '170, 255, 0',
    inkLight: '#568500',
    inkLightRgb: '86, 133, 0',
    onNeon: '#021024',
  },
  {
    key: 'NEON_INDIGO',
    neon: '#a78bfa',
    rgb: '167, 139, 250',
    inkLight: '#5b21b6',
    inkLightRgb: '91, 33, 182',
    onNeon: '#021024',
  },
  {
    key: 'NEON_CORAL',
    neon: '#ff5733',
    rgb: '255, 87, 51',
    inkLight: '#cc3314',
    inkLightRgb: '204, 51, 20',
    onNeon: '#ffffff',
  },
  {
    key: 'NEON_AQUA',
    neon: '#00e5ff',
    rgb: '0, 229, 255',
    inkLight: '#008299',
    inkLightRgb: '0, 130, 153',
    onNeon: '#021024',
  },
  {
    key: 'NEON_ROSE',
    neon: '#ff2a85',
    rgb: '255, 42, 133',
    inkLight: '#c20058',
    inkLightRgb: '194, 0, 88',
    onNeon: '#ffffff',
  },
];

function matchExplicitCode(rawCode?: string | null): DepartmentColorTheme | null {
  if (!rawCode) return null;
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;

  if (code === 'CS' || code.startsWith('CS-') || /^CS\d/.test(code)) return DEPARTMENT_NEON_THEMES.CS;
  if (code === 'IS' || code.startsWith('IS-') || /^IS\d/.test(code)) return DEPARTMENT_NEON_THEMES.IS;
  if (code === 'MM' || code === 'MULTI' || code.startsWith('MM-') || /^MM\d/.test(code)) {
    return DEPARTMENT_NEON_THEMES.MM;
  }
  if (code === 'IT' || code.startsWith('IT-') || /^IT\d/.test(code)) return DEPARTMENT_NEON_THEMES.IT;
  if (code === 'AI' || code.startsWith('AI-') || /^AI\d/.test(code)) return DEPARTMENT_NEON_THEMES.AI;
  if (code === 'GEN' || code === 'GENERAL') return DEPARTMENT_NEON_THEMES.GEN;
  if (code === 'SE' || code === 'SWE') return DEPARTMENT_NEON_THEMES.SE;
  if (code === 'DS' || code === 'DATA') return DEPARTMENT_NEON_THEMES.DS;
  if (code === 'CYB' || code === 'CYBER' || code === 'SEC') return DEPARTMENT_NEON_THEMES.CYB;
  if (code === 'BIO' || code === 'BI') return DEPARTMENT_NEON_THEMES.BIO;
  if (code === 'SA') return DEPARTMENT_NEON_THEMES.SA;
  if (code === 'FIN' || code === 'ACC') return DEPARTMENT_NEON_THEMES.FIN;
  if (code === 'HR' || code === 'ADM' || code === 'ADMIN' || code === 'FA') {
    return DEPARTMENT_NEON_THEMES.ADMIN;
  }
  return null;
}

function matchDepartmentText(rawText?: string | null): DepartmentColorTheme | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Check if the whole string is a short code
  const exactCode = matchExplicitCode(trimmed);
  if (exactCode) return exactCode;

  // Case-sensitive uppercase token checks (avoids matching English word "is" or "it")
  if (/\bCS\b/.test(trimmed)) return DEPARTMENT_NEON_THEMES.CS;
  if (/\bIS\b/.test(trimmed)) return DEPARTMENT_NEON_THEMES.IS;
  if (/\bMM\b/.test(trimmed)) return DEPARTMENT_NEON_THEMES.MM;
  if (/\bIT\b/.test(trimmed)) return DEPARTMENT_NEON_THEMES.IT;
  if (/\bAI\b/.test(trimmed)) return DEPARTMENT_NEON_THEMES.AI;

  const lower = trimmed.toLowerCase();

  if (lower.includes('computer science') || lower.includes('علوم الحاسب') || lower.includes('حاسب')) {
    return DEPARTMENT_NEON_THEMES.CS;
  }
  if (lower.includes('information systems') || lower.includes('نظم المعلومات')) {
    return DEPARTMENT_NEON_THEMES.IS;
  }
  if (
    lower.includes('multimedia') ||
    lower.includes('multi-media') ||
    lower.includes('multi media') ||
    lower.includes('الوسائط المتعددة') ||
    lower.includes('وسائط متعددة') ||
    lower.includes('ملتي ميديا')
  ) {
    return DEPARTMENT_NEON_THEMES.MM;
  }
  if (
    lower.includes('information technology') ||
    lower.includes('تكنولوجيا المعلومات') ||
    lower.includes('تقنية المعلومات')
  ) {
    return DEPARTMENT_NEON_THEMES.IT;
  }
  if (
    lower.includes('artificial intelligence') ||
    lower.includes('الذكاء الاصطناعي') ||
    lower.includes('ذكاء اصطناعي')
  ) {
    return DEPARTMENT_NEON_THEMES.AI;
  }
  if (lower.includes('software engineering') || lower.includes('هندسة البرمجيات')) {
    return DEPARTMENT_NEON_THEMES.SE;
  }
  if (lower.includes('data science') || lower.includes('علوم البيانات')) {
    return DEPARTMENT_NEON_THEMES.DS;
  }
  if (lower.includes('cyber') || lower.includes('الأمن السيبراني')) {
    return DEPARTMENT_NEON_THEMES.CYB;
  }
  if (lower.includes('bioinformatics') || lower.includes('المعلوماتية الحيوية')) {
    return DEPARTMENT_NEON_THEMES.BIO;
  }
  if (lower.includes('general') || lower === 'عام' || lower.includes('القسم العام')) {
    return DEPARTMENT_NEON_THEMES.GEN;
  }
  if (lower.includes('student affairs') || lower.includes('شؤون الطلاب') || lower.includes('شئون الطلاب')) {
    return DEPARTMENT_NEON_THEMES.SA;
  }
  if (lower.includes('finance') || lower.includes('financial') || lower.includes('المالية') || lower.includes('الحسابات')) {
    return DEPARTMENT_NEON_THEMES.FIN;
  }
  if (lower.includes('administration') || lower.includes('dean') || lower.includes('إدارة') || lower.includes('عمادة')) {
    return DEPARTMENT_NEON_THEMES.ADMIN;
  }

  return null;
}

function hashToNeonTheme(seed: string): DepartmentColorTheme {
  const normalized = seed.trim().toLowerCase();
  if (!normalized) return DEPARTMENT_NEON_THEMES.AI;
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_NEON_POOL[hash % FALLBACK_NEON_POOL.length];
}

/**
 * Resolves a unique neon color theme for any department by code, English name, or Arabic name.
 */
export function getDepartmentColor(input: DepartmentColorInput): DepartmentColorTheme {
  if (!input) return DEPARTMENT_NEON_THEMES.AI;

  if (typeof input === 'string') {
    return matchDepartmentText(input) ?? hashToNeonTheme(input);
  }

  const code = input.code ?? input.departmentCode;
  const byCode = matchExplicitCode(code);
  if (byCode) return byCode;

  const candidates = [
    input.nameEn,
    input.departmentNameEn,
    input.name,
    input.departmentName,
    input.nameAr,
    input.departmentNameAr,
  ];

  for (const candidate of candidates) {
    const matched = matchDepartmentText(candidate);
    if (matched) return matched;
  }

  const seed = code || candidates.find(Boolean) || '';
  return hashToNeonTheme(seed);
}

/**
 * Returns inline CSS custom properties (`--dept-neon`, `--dept-rgb`, `--dept-ink-light`, `--dept-on-neon`)
 * so CSS rules can render vibrant neon styling in both dark mode and light mode.
 */
export function getDepartmentCssVars(input: DepartmentColorInput): React.CSSProperties {
  const theme = getDepartmentColor(input);
  return {
    '--dept-neon': theme.neon,
    '--dept-rgb': theme.rgb,
    '--dept-ink-light': theme.inkLight,
    '--dept-ink-light-rgb': theme.inkLightRgb,
    '--dept-on-neon': theme.onNeon,
  } as React.CSSProperties;
}
