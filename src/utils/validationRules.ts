/**
 * Centralized Live Validation Rules (Bilingual EN / AR)
 *
 * Mirrors the real backend validation constraints (ASP.NET Core Identity +
 * FluentValidation + Swagger DTO schemas) for every backend-connected form.
 * Every rule evaluates to `{ en, ar, met }` so UI renders red while unmet
 * and glowing emerald green the instant it is satisfied.
 */

export interface ValidationRule {
  en: string;
  ar: string;
  met: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_REGEX = /^(\+?\d{10,15}|01[0125]\d{8})$/;
const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-+=[\]\\/~`;']/;
const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const ENGLISH_LETTER_REGEX = /[A-Za-z]/;
const USERNAME_REGEX = /^[A-Za-z0-9._@-]{3,50}$/;
const CODE_REGEX = /^[A-Za-z0-9_-]{2,20}$/;

const cleanStr = (v: string | number | null | undefined): string =>
  v === null || v === undefined ? '' : String(v).trim();

/** Strong Password Rules (ASP.NET Core Identity: 8+, A-Z, a-z, 0-9, special) */
export function passwordRules(
  password: string,
  options?: { confirmPassword?: string; currentPassword?: string; isOptional?: boolean }
): ValidationRule[] {
  const pw = password || '';
  const rules: ValidationRule[] = [
    {
      en: 'At least 8 characters',
      ar: '8 أحرف على الأقل',
      met: pw.length >= 8,
    },
    {
      en: '1 uppercase letter (A–Z)',
      ar: 'حرف إنجليزي كبير (A–Z)',
      met: /[A-Z]/.test(pw),
    },
    {
      en: '1 lowercase letter (a–z)',
      ar: 'حرف إنجليزي صغير (a–z)',
      met: /[a-z]/.test(pw),
    },
    {
      en: '1 number (0–9)',
      ar: 'رقم واحد على الأقل (0–9)',
      met: /[0-9]/.test(pw),
    },
    {
      en: '1 special symbol (!@#$%^&*)',
      ar: 'رمز خاص واحد على الأقل (!@#$%^&*)',
      met: SPECIAL_CHAR_REGEX.test(pw),
    },
  ];

  if (options?.currentPassword !== undefined) {
    rules.push({
      en: 'Different from current password',
      ar: 'مختلفة عن كلمة المرور الحالية',
      met: pw.length > 0 && pw !== options.currentPassword,
    });
  }

  if (options?.confirmPassword !== undefined) {
    rules.push({
      en: 'Matches confirmation password',
      ar: 'مطابقة مع تأكيد كلمة المرور',
      met: pw.length > 0 && pw === options.confirmPassword,
    });
  }

  return rules;
}

export function isPasswordStrong(password: string): boolean {
  return passwordRules(password).every(r => r.met);
}

/** Confirm password field live check */
export function confirmPasswordRules(newPassword: string, confirmPassword: string): ValidationRule[] {
  const c = confirmPassword || '';
  return [
    {
      en: 'Required — re-enter password',
      ar: 'مطلوب — أعد كتابة كلمة المرور',
      met: c.length > 0,
    },
    {
      en: 'Matches new password',
      ar: 'تطابق كلمة المرور الجديدة',
      met: c.length > 0 && c === newPassword,
    },
  ];
}

/** Login password (non-empty) */
export function nonEmptyPasswordRules(password: string): ValidationRule[] {
  return [
    {
      en: 'Password is required',
      ar: 'كلمة المرور مطلوبة',
      met: (password || '').length > 0,
    },
  ];
}

/** Egyptian National ID (14 digits, starts with 2 or 3) */
export function nationalIdRules(value: string): ValidationRule[] {
  const s = cleanStr(value);
  return [
    {
      en: 'Digits only (0–9)',
      ar: 'أرقام فقط (0–9)',
      met: s.length > 0 && /^\d+$/.test(s),
    },
    {
      en: 'Exactly 14 digits',
      ar: '14 رقماً بالضبط',
      met: /^\d{14}$/.test(s),
    },
    {
      en: 'Valid Egyptian century digit (starts with 2 or 3)',
      ar: 'يبدأ برقم قرن مصري صحيح (2 أو 3)',
      met: /^[23]\d{13}$/.test(s),
    },
  ];
}

/** Student Code */
export function studentCodeRules(value: string): ValidationRule[] {
  const s = cleanStr(value);
  return [
    {
      en: 'Student code is required',
      ar: 'كود الطالب مطلوب',
      met: s.length > 0,
    },
    {
      en: 'Valid format (3+ chars, no spaces)',
      ar: 'صيغة صحيحة (3 أحرف/أرقام فأكثر بدون مسافات)',
      met: /^[A-Za-z0-9_-]{3,24}$/.test(s),
    },
  ];
}

/** Email */
export function emailRules(value: string, required = true): ValidationRule[] {
  const s = cleanStr(value);
  if (!required) {
    return [
      {
        en: s.length === 0 ? 'Optional — valid email format if entered' : 'Valid email format (name@domain.com)',
        ar: s.length === 0 ? 'اختياري — صيغة بريد صحيحة عند الإدخال' : 'صيغة بريد إلكتروني صحيحة (name@domain.com)',
        met: s.length === 0 || EMAIL_REGEX.test(s),
      },
    ];
  }
  return [
    {
      en: 'Email is required',
      ar: 'البريد الإلكتروني مطلوب',
      met: s.length > 0,
    },
    {
      en: 'Valid email format (e.g. name@fcai.bsu.edu.eg)',
      ar: 'صيغة بريد صحيحة (مثل name@fcai.bsu.edu.eg)',
      met: EMAIL_REGEX.test(s),
    },
  ];
}

/** Phone number */
export function phoneRules(value: string, required = false): ValidationRule[] {
  const s = cleanStr(value).replace(/[\s\-()]/g, '');
  if (!required) {
    return [
      {
        en: s.length === 0 ? 'Optional — 11-digit mobile if entered (01xxxxxxxxx)' : 'Valid phone number (10–15 digits, e.g. 010xxxxxxxx)',
        ar: s.length === 0 ? 'اختياري — رقم هاتف صحيح عند الإدخال (01xxxxxxxxx)' : 'رقم هاتف صحيح (10–15 رقماً مثل 010xxxxxxxx)',
        met: s.length === 0 || PHONE_DIGITS_REGEX.test(s),
      },
    ];
  }
  return [
    {
      en: 'Phone number is required',
      ar: 'رقم الهاتف مطلوب',
      met: s.length > 0,
    },
    {
      en: 'Valid phone number (10–15 digits, e.g. 010xxxxxxxx)',
      ar: 'رقم هاتف صحيح (10–15 رقماً مثل 010xxxxxxxx)',
      met: PHONE_DIGITS_REGEX.test(s),
    },
  ];
}

/** English Full Name */
export function englishNameRules(value: string, required = true): ValidationRule[] {
  const s = cleanStr(value);
  if (!required && s.length === 0) {
    return [
      {
        en: 'Optional — English letters (3+ chars)',
        ar: 'اختياري — أحرف إنجليزية (3 أحرف فأكثر)',
        met: true,
      },
    ];
  }
  return [
    {
      en: 'Required (at least 3 characters)',
      ar: 'مطلوب (3 أحرف على الأقل)',
      met: s.length >= 3,
    },
    {
      en: 'Contains English letters',
      ar: 'يحتوي على أحرف إنجليزية',
      met: ENGLISH_LETTER_REGEX.test(s),
    },
  ];
}

/** Arabic Full Name */
export function arabicNameRules(value: string, required = false): ValidationRule[] {
  const s = cleanStr(value);
  if (!required) {
    return [
      {
        en: s.length === 0 ? 'Optional — Arabic letters recommended' : 'Contains Arabic letters (3+ chars)',
        ar: s.length === 0 ? 'اختياري — يُفضل كتابته بالأحرف العربية' : 'يحتوي على أحرف عربية (3 أحرف فأكثر)',
        met: s.length === 0 || (s.length >= 3 && ARABIC_CHAR_REGEX.test(s)),
      },
    ];
  }
  return [
    {
      en: 'Required (at least 3 characters)',
      ar: 'مطلوب (3 أحرف على الأقل)',
      met: s.length >= 3,
    },
    {
      en: 'Contains Arabic letters',
      ar: 'يحتوي على أحرف عربية',
      met: ARABIC_CHAR_REGEX.test(s),
    },
  ];
}

/** Quadruple English Full Name (Backend Student rule: at least 4 parts) */
export function quadrupleEnglishNameRules(value: string): ValidationRule[] {
  const s = cleanStr(value);
  const words = s ? s.split(/\s+/).filter(Boolean) : [];
  return [
    {
      en: 'Required — English letters only',
      ar: 'مطلوب — أحرف إنجليزية فقط',
      met: s.length > 0 && /^[A-Za-z\s'-]+$/.test(s),
    },
    {
      en: `At least 4 parts / quadruple name (${words.length}/4)`,
      ar: `اسم رباعي (4 مقاطع على الأقل) (${words.length}/4)`,
      met: words.length >= 4 && words.every(w => ENGLISH_LETTER_REGEX.test(w)),
    },
  ];
}

/** Quadruple Arabic Full Name (Backend Student rule: at least 4 words) */
export function quadrupleArabicNameRules(value: string): ValidationRule[] {
  const s = cleanStr(value);
  const words = s ? s.split(/\s+/).filter(Boolean) : [];
  return [
    {
      en: 'Required — Arabic letters only',
      ar: 'مطلوب — أحرف عربية فقط',
      met: s.length > 0 && /^[\u0600-\u06FF\s]+$/.test(s),
    },
    {
      en: `At least 4 Arabic words / quadruple name (${words.length}/4)`,
      ar: `اسم رباعي بالعربية (4 كلمات على الأقل) (${words.length}/4)`,
      met: words.length >= 4 && words.every(w => ARABIC_CHAR_REGEX.test(w)),
    },
  ];
}

/** Generic Required Text */
export function requiredTextRules(
  value: string,
  minLen = 1,
  maxLen?: number
): ValidationRule[] {
  const s = cleanStr(value);
  const rules: ValidationRule[] = [
    {
      en: minLen > 1 ? `Required (at least ${minLen} characters)` : 'Required field',
      ar: minLen > 1 ? `مطلوب (${minLen} أحرف على الأقل)` : 'حقل مطلوب',
      met: s.length >= minLen,
    },
  ];
  if (maxLen !== undefined) {
    rules.push({
      en: `Maximum ${maxLen} characters`,
      ar: `الحد الأقصى ${maxLen} حرفاً`,
      met: s.length > 0 && s.length <= maxLen,
    });
  }
  return rules;
}

/** Optional text with max length / clean hint */
export function optionalTextRules(value: string, maxLen = 200): ValidationRule[] {
  const s = cleanStr(value);
  return [
    {
      en: s.length === 0 ? `Optional (up to ${maxLen} chars)` : `Within ${maxLen} characters (${s.length}/${maxLen})`,
      ar: s.length === 0 ? `اختياري (حتى ${maxLen} حرفاً)` : `ضمن الحد المسموح (${s.length}/${maxLen})`,
      met: s.length <= maxLen,
    },
  ];
}

/** Username */
export function usernameRules(value: string, required = true): ValidationRule[] {
  const s = cleanStr(value);
  if (!required && s.length === 0) {
    return [
      {
        en: 'Optional — 3+ chars, no spaces',
        ar: 'اختياري — 3 أحرف فأكثر بدون مسافات',
        met: true,
      },
    ];
  }
  return [
    {
      en: 'At least 3 characters',
      ar: '3 أحرف على الأقل',
      met: s.length >= 3,
    },
    {
      en: 'Letters, numbers, or . _ - only (no spaces)',
      ar: 'أحرف إنجليزية أو أرقام أو (._-) بدون مسافات',
      met: USERNAME_REGEX.test(s),
    },
  ];
}

/** Code (Department / Course / Requirement Group) */
export function codeRules(value: string, minLen = 2, maxLen = 15): ValidationRule[] {
  const s = cleanStr(value);
  return [
    {
      en: `${minLen}–${maxLen} characters`,
      ar: `من ${minLen} إلى ${maxLen} حرفاً/رقماً`,
      met: s.length >= minLen && s.length <= maxLen,
    },
    {
      en: 'English letters/numbers only (no spaces)',
      ar: 'أحرف إنجليزية وأرقام فقط بدون مسافات',
      met: CODE_REGEX.test(s),
    },
  ];
}

/** Select dropdown required */
export function selectRequiredRules(value: string | number | null | undefined, enLabel = 'Selection', arLabel = 'الاختيار'): ValidationRule[] {
  const s = cleanStr(value);
  return [
    {
      en: `${enLabel} is required`,
      ar: `يجب تحديد ${arLabel}`,
      met: s.length > 0 && s !== '0',
    },
  ];
}

/** Numeric range */
export function numberRangeRules(
  value: string | number | null | undefined,
  min: number,
  max: number,
  options?: { required?: boolean; integer?: boolean }
): ValidationRule[] {
  const required = options?.required ?? true;
  const integer = options?.integer ?? false;
  const s = cleanStr(value);
  const num = Number(s);
  const validNum = s.length > 0 && Number.isFinite(num);

  if (!required && s.length === 0) {
    return [
      {
        en: `Optional — between ${min} and ${max}`,
        ar: `اختياري — بين ${min} و ${max}`,
        met: true,
      },
    ];
  }

  const rules: ValidationRule[] = [
    {
      en: `Required number (${min} – ${max})`,
      ar: `رقم مطلوب بين ${min} و ${max}`,
      met: validNum && num >= min && num <= max,
    },
  ];

  if (integer) {
    rules.push({
      en: 'Whole integer only',
      ar: 'عدد صحيح بدون كسور',
      met: validNum && Number.isInteger(num),
    });
  }

  return rules;
}

/** Year field */
export function yearRules(
  value: string | number | null | undefined,
  minYear: number,
  maxYear: number,
  required = true
): ValidationRule[] {
  const s = cleanStr(value);
  const num = Number(s);
  const isFourDigit = /^\d{4}$/.test(s);
  if (!required && s.length === 0) {
    return [
      {
        en: `Optional — 4-digit year (${minYear}–${maxYear})`,
        ar: `اختياري — سنة من 4 أرقام (${minYear}–${maxYear})`,
        met: true,
      },
    ];
  }
  return [
    {
      en: `4-digit year between ${minYear} and ${maxYear}`,
      ar: `سنة من 4 أرقام بين ${minYear} و ${maxYear}`,
      met: isFourDigit && num >= minYear && num <= maxYear,
    },
  ];
}

/** Date required */
export function dateRequiredRules(value: string, options?: { mustBePast?: boolean; required?: boolean }): ValidationRule[] {
  const required = options?.required ?? true;
  const s = cleanStr(value);
  const parsed = s ? new Date(s) : null;
  const validDate = Boolean(parsed && !Number.isNaN(parsed.getTime()));

  if (!required && s.length === 0) {
    return [
      {
        en: options?.mustBePast ? 'Optional — past date (YYYY-MM-DD)' : 'Optional — valid date',
        ar: options?.mustBePast ? 'اختياري — تاريخ سابق صحيح' : 'اختياري — تاريخ صحيح',
        met: true,
      },
    ];
  }

  const rules: ValidationRule[] = [
    {
      en: 'Valid date is required',
      ar: 'يجب إدخال تاريخ صحيح',
      met: validDate,
    },
  ];

  if (options?.mustBePast) {
    const now = new Date();
    rules.push({
      en: 'Date must be in the past',
      ar: 'يجب أن يكون التاريخ في الماضي',
      met: validDate && parsed !== null && parsed < now,
    });
  }

  return rules;
}

/** End Date after Start Date */
export function endDateAfterStartRules(startDate: string, endDate: string): ValidationRule[] {
  const s = cleanStr(startDate);
  const e = cleanStr(endDate);
  const validBoth = Boolean(s && e);
  return [
    {
      en: 'End date is required',
      ar: 'تاريخ النهاية مطلوب',
      met: e.length > 0,
    },
    {
      en: 'Must be strictly after start date',
      ar: 'يجب أن يكون بعد تاريخ البداية',
      met: validBoth && e > s,
    },
  ];
}

/** End Time after Start Time (HH:mm or HH:mm:ss) */
export function endTimeAfterStartRules(startTime: string, endTime: string): ValidationRule[] {
  const s = cleanStr(startTime).slice(0, 5);
  const e = cleanStr(endTime).slice(0, 5);
  return [
    {
      en: 'End time is required',
      ar: 'وقت النهاية مطلوب',
      met: e.length >= 4,
    },
    {
      en: 'End time must be after start time',
      ar: 'وقت النهاية يجب أن يكون بعد وقت البداية',
      met: s.length >= 4 && e.length >= 4 && e > s,
    },
  ];
}

/** Academic Year format (e.g. 2025-2026) */
export function academicYearNameRules(value: string): ValidationRule[] {
  const s = cleanStr(value);
  return [
    {
      en: 'Required name (e.g. 2025/2026)',
      ar: 'الاسم مطلوب (مثال: 2025/2026)',
      met: s.length >= 4,
    },
    {
      en: 'Format YYYY/YYYY or YYYY-YYYY (e.g. 2026/2027)',
      ar: 'صيغة مثل 2026/2027 أو 2026-2027',
      met: /^\d{4}\s*[-/]\s*\d{4}$/.test(s),
    },
  ];
}
