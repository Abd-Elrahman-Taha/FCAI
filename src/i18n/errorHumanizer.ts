/**
 * User-Friendly Bilingual Error Humanizer (English & Arabic)
 *
 * Translates raw HTTP statuses, network errors, ASP.NET Core / FluentValidation
 * messages, and technical backend responses into clear, polite, everyday messages
 * written for normal students, doctors, and admins — never programmer jargon.
 */

import { getActiveLanguage, type Language } from './languageStore';

interface BilingualMessage {
  en: string;
  ar: string;
}

const pick = (msg: BilingualMessage, lang: Language): string => (lang === 'ar' ? msg.ar : msg.en);

/** Patterns that indicate raw technical/developer text which should NEVER be shown verbatim */
const TECHNICAL_JARGON_PATTERN =
  /\b(exception|stack\s*trace|nullreference|sqlexception|dbupdate|inner exception|serialization|deserialize|json|dto|bearer|jwt|cors|econnrefused|enotfound|typeerror|syntaxerror|undefined|status code|http \d{3}|request failed|failed to fetch|load failed|networkerror|aborterror|modelstate|system\.|microsoft\.)\b/i;

/** Known entity names for friendly 404/409 messages */
const ENTITY_MAP: { pattern: RegExp; en: string; ar: string }[] = [
  { pattern: /lecture\s*hall/i, en: 'lecture hall', ar: 'مدرج المحاضرات' },
  { pattern: /section\s*room/i, en: 'section room', ar: 'قاعة السكشن' },
  { pattern: /exam\s*schedule/i, en: 'exam schedule', ar: 'جدول الامتحان' },
  { pattern: /committee/i, en: 'exam committee', ar: 'لجنة الامتحان' },
  { pattern: /timetable/i, en: 'timetable entry', ar: 'حصة الجدول الدراسي' },
  { pattern: /preference/i, en: 'availability preferences', ar: 'رغبات المواعيد' },
  { pattern: /academic\s*year/i, en: 'academic year', ar: 'العام الدراسي' },
  { pattern: /academic\s*level/i, en: 'academic levels', ar: 'المستويات الدراسية' },
  { pattern: /semester/i, en: 'semester', ar: 'الفصل الدراسي' },
  { pattern: /department/i, en: 'department', ar: 'القسم' },
  { pattern: /curriculum/i, en: 'curriculum version', ar: 'الخطة الدراسية' },
  { pattern: /requirement\s*group/i, en: 'requirement group', ar: 'مجموعة المتطلبات' },
  { pattern: /prerequisite/i, en: 'prerequisite', ar: 'المتطلب السابق' },
  { pattern: /course/i, en: 'course', ar: 'المقرر الدراسي' },
  { pattern: /credit\s*load/i, en: 'credit load rules', ar: 'قواعد العبء الدراسي' },
  { pattern: /grade\s*scale/i, en: 'grade scale', ar: 'سلم التقديرات' },
  { pattern: /policy/i, en: 'academic bylaw (policy)', ar: 'اللائحة الأكاديمية' },
  { pattern: /secondary\s*track|track/i, en: 'secondary track requirements', ar: 'متطلبات الشعبة الثانوية' },
  { pattern: /transfer\s*credit/i, en: 'transfer credits', ar: 'الساعات المحولة' },
  { pattern: /teaching\s*assistant|\bta\b/i, en: 'teaching assistant', ar: 'المعيد' },
  { pattern: /doctor/i, en: 'doctor', ar: 'عضو هيئة التدريس' },
  { pattern: /employee/i, en: 'employee', ar: 'الموظف' },
  { pattern: /student/i, en: 'student', ar: 'الطالب' },
  { pattern: /admin/i, en: 'administrator', ar: 'المسؤول' },
  { pattern: /account|user|profile/i, en: 'account', ar: 'الحساب' },
];

const FIELD_LABELS: Record<string, BilingualMessage> = {
  email: { en: 'Email address', ar: 'البريد الإلكتروني' },
  password: { en: 'Password', ar: 'كلمة المرور' },
  currentpassword: { en: 'Current password', ar: 'كلمة المرور الحالية' },
  newpassword: { en: 'New password', ar: 'كلمة المرور الجديدة' },
  confirmpassword: { en: 'Confirm password', ar: 'تأكيد كلمة المرور' },
  nationalid: { en: 'National ID', ar: 'الرقم القومي' },
  studentcode: { en: 'Student code', ar: 'كود الطالب' },
  username: { en: 'Username', ar: 'اسم المستخدم' },
  fullnameen: { en: 'English full name', ar: 'الاسم الكامل بالإنجليزية' },
  fullnamear: { en: 'Arabic full name', ar: 'الاسم الكامل بالعربية' },
  name: { en: 'Name', ar: 'الاسم' },
  nameen: { en: 'English name', ar: 'الاسم بالإنجليزية' },
  namear: { en: 'Arabic name', ar: 'الاسم بالعربية' },
  code: { en: 'Code', ar: 'الكود' },
  phone: { en: 'Phone number', ar: 'رقم الهاتف' },
  phonenumber: { en: 'Phone number', ar: 'رقم الهاتف' },
  startdate: { en: 'Start date', ar: 'تاريخ البداية' },
  enddate: { en: 'End date', ar: 'تاريخ النهاية' },
  start: { en: 'Start date & time', ar: 'تاريخ ووقت البداية' },
  end: { en: 'End date & time', ar: 'تاريخ ووقت النهاية' },
  dropend: { en: 'Drop period end date', ar: 'تاريخ نهاية فترة الحذف' },
  departmentid: { en: 'Department', ar: 'القسم' },
  academicyearid: { en: 'Academic year', ar: 'العام الدراسي' },
  semestertype: { en: 'Semester type', ar: 'نوع الفصل الدراسي' },
  semesterid: { en: 'Semester', ar: 'الفصل الدراسي' },
  credithours: { en: 'Credit hours', ar: 'عدد الساعات المعتمدة' },
  fromcredits: { en: 'Starting credits', ar: 'بداية الساعات' },
  tocredits: { en: 'Ending credits', ar: 'نهاية الساعات' },
  mincredits: { en: 'Minimum credits', ar: 'الحد الأدنى للساعات' },
  maxcredits: { en: 'Maximum credits', ar: 'الحد الأقصى للساعات' },
  maxcredithours: { en: 'Maximum credit hours', ar: 'الحد الأقصى للساعات المعتمدة' },
  effectivefrom: { en: 'Effective from date', ar: 'تاريخ بدء السريان' },
  effectivecohortfrom: { en: 'Starting cohort year', ar: 'دفعة البداية' },
  effectivecohortto: { en: 'Ending cohort year', ar: 'دفعة النهاية' },
  hiredate: { en: 'Hire date', ar: 'تاريخ التعيين' },
  secondaryscore: { en: 'Secondary score', ar: 'مجموع الثانوية' },
  admissionyear: { en: 'Admission year', ar: 'سنة الالتحاق' },
  cgpa: { en: 'Cumulative GPA', ar: 'المعدل التراكمي' },
  token: { en: 'Verification code', ar: 'رمز التحقق' },
};

function detectEntity(text: string): { en: string; ar: string } | null {
  for (const item of ENTITY_MAP) {
    if (item.pattern.test(text)) return { en: item.en, ar: item.ar };
  }
  return null;
}

function getFriendlyFieldLabel(fieldName: string | undefined, lang: Language): string | null {
  if (!fieldName) return null;
  const clean = fieldName
    .replace(/^\$\./, '')
    .replace(/\[\d+\]/g, '')
    .split('.')
    .pop()
    ?.toLowerCase()
    .trim();
  if (!clean) return null;
  const found = FIELD_LABELS[clean];
  return found ? pick(found, lang) : null;
}

/**
 * Specific semantic rules ordered from most-specific to most-general.
 */
const SEMANTIC_RULES: { match: RegExp; msg: BilingualMessage }[] = [
  // ---- Network / Timeout ----
  {
    match: /timed?\s*out|aborterror/i,
    msg: {
      en: 'The server took too long to respond. Please check your connection and try again.',
      ar: 'استغرق الخادم وقتاً طويلاً للرد. يرجى التأكد من اتصالك بالإنترنت والمحاولة مرة أخرى.',
    },
  },
  {
    match: /unable to connect|failed to fetch|network\s*error|load failed|err_network|cors/i,
    msg: {
      en: "We couldn't reach the university server right now. Please check your internet connection and try again.",
      ar: 'تعذر الاتصال بخادم الجامعة حالياً. يرجى التأكد من اتصالك بالإنترنت والمحاولة مرة أخرى.',
    },
  },

  // ---- Authentication & Login ----
  {
    match: /invalid\s*(login|credentials|email|username|password|national\s*id|student\s*code)|wrong\s*password|incorrect\s*(password|credentials)/i,
    msg: {
      en: 'The login details you entered are incorrect. Please check them and try again.',
      ar: 'بيانات تسجيل الدخول غير صحيحة. يرجى التأكد من البيانات والمحاولة مرة أخرى.',
    },
  },
  {
    match: /current\s*password.*(incorrect|invalid|wrong|mismatch)/i,
    msg: {
      en: 'Your current password is incorrect. Please try again.',
      ar: 'كلمة المرور الحالية غير صحيحة. يرجى المحاولة مرة أخرى.',
    },
  },
  {
    match: /(reset\s*token|token|code).*(invalid|expired|used|incorrect)/i,
    msg: {
      en: 'This verification code is invalid or has expired. Please request a new one.',
      ar: 'رمز التحقق غير صحيح أو منتهي الصلاحية. يرجى طلب رمز جديد.',
    },
  },
  {
    match: /not\s*authenticated|bearer\s*token|unauthorized|session\s*(has\s*)?expired|refresh\s*token/i,
    msg: {
      en: 'Your session has ended. Please sign in again to continue.',
      ar: 'انتهت جلستك الحالية. يرجى تسجيل الدخول مرة أخرى للمتابعة.',
    },
  },
  {
    match: /account.*(deactivat|inactive|disabled|suspended|locked|blocked)/i,
    msg: {
      en: 'This account is currently inactive. Please contact Student Affairs or the system administrator.',
      ar: 'هذا الحساب غير مفعل حالياً. يرجى التواصل مع شؤون الطلاب أو إدارة النظام.',
    },
  },
  {
    match: /forbidden|do not have permission|not authorized|access\s*(denied|restricted)/i,
    msg: {
      en: 'You do not have permission to perform this action with your current account.',
      ar: 'ليس لديك صلاحية للقيام بهذا الإجراء باستخدام حسابك الحالي.',
    },
  },

  // ---- Password Rules ----
  {
    match: /passwords?\s*(do\s*not|don't|must)\s*match|confirm\s*password/i,
    msg: {
      en: 'The new password and confirmation password do not match.',
      ar: 'كلمة المرور الجديدة وتأكيد كلمة المرور غير متطابقتين.',
    },
  },
  {
    match: /password.*(weak|short|uppercase|lowercase|digit|number|special|character|at least)/i,
    msg: {
      en: 'Please choose a stronger password (at least 8 characters including an uppercase letter, a number, and a symbol).',
      ar: 'يرجى اختيار كلمة مرور أقوى (8 أحرف على الأقل تحتوي على حرف كبير ورقم ورمز خاص).',
    },
  },

  // ---- Dates & Overlaps ----
  {
    match: /overlap/i,
    msg: {
      en: 'These dates overlap with another existing period. Please choose non-overlapping dates.',
      ar: 'هذه التواريخ تتداخل مع فترة أخرى مسجلة بالفعل. يرجى اختيار تواريخ مختلفة.',
    },
  },
  {
    match: /outside.*(parent|year|boundar|range)|within.*academic\s*year/i,
    msg: {
      en: 'The semester dates must fall within the start and end dates of the selected academic year.',
      ar: 'يجب أن تقع تواريخ الفصل الدراسي داخل بداية ونهاية العام الدراسي المختار.',
    },
  },
  {
    match: /(end\s*date|end\s*time).*after.*(start|begin)|start\s*date.*before.*end/i,
    msg: {
      en: 'The end date must be after the start date.',
      ar: 'يجب أن يكون تاريخ النهاية بعد تاريخ البداية.',
    },
  },

  // ---- Duplicates / Conflicts ----
  {
    match: /email.*already|already.*email/i,
    msg: {
      en: 'This email address is already registered to another account.',
      ar: 'هذا البريد الإلكتروني مسجل بالفعل لحساب آخر.',
    },
  },
  {
    match: /national\s*id.*already|already.*national\s*id/i,
    msg: {
      en: 'This National ID is already registered in the system.',
      ar: 'هذا الرقم القومي مسجل بالفعل في النظام.',
    },
  },
  {
    match: /code.*already|already.*code/i,
    msg: {
      en: 'This code is already in use. Please enter a different code.',
      ar: 'هذا الكود مستخدم بالفعل. يرجى إدخال كود آخر.',
    },
  },
  {
    match: /name.*already|already.*name|name.*taken/i,
    msg: {
      en: 'This name is already used. Please choose a different name.',
      ar: 'هذا الاسم مستخدم بالفعل. يرجى اختيار اسم آخر.',
    },
  },
  {
    match: /already\s*exist|duplicate|already\s*taken|already\s*in\s*use/i,
    msg: {
      en: 'This record already exists. Please check your entries and try again.',
      ar: 'هذه البيانات مسجلة بالفعل. يرجى مراجعة المدخلات والمحاولة مرة أخرى.',
    },
  },

  // ---- Active / Locked / Draft Rules ----
  {
    match: /already\s*active|cannot\s*(edit|modify|update|delete).*active|only\s*draft|not\s*editable|locked/i,
    msg: {
      en: 'This version is already active and locked. Create a new draft version to make changes.',
      ar: 'هذا الإصدار مفعل ومغلق حالياً ولا يمكن تعديله. يرجى إنشاء مسودة جديدة لإجراء التعديلات.',
    },
  },
  {
    match: /cannot\s*(be\s*)?delete|in\s*use|referenced|associated\s*with|has\s*(students|courses|enrollments)/i,
    msg: {
      en: 'This item cannot be deleted because it is currently linked to other records.',
      ar: 'لا يمكن حذف هذا العنصر لأنه مرتبط بسجلات أخرى حالياً.',
    },
  },
  {
    match: /prerequisite.*(cycle|circular|itself|self)/i,
    msg: {
      en: 'A course cannot be a prerequisite of itself or create a circular dependency.',
      ar: 'لا يمكن أن يكون المقرر متطلباً سابقاً لنفسه أو يُكوّن حلقة دائرية مع مقررات أخرى.',
    },
  },
  {
    match: /total\s*(group\s*)?credits|policy\s*total|gap|contiguous|continuous|credit\s*range/i,
    msg: {
      en: 'Please make sure the credit ranges are continuous with no gaps and match the policy total credits.',
      ar: 'يرجى التأكد من أن نطاقات الساعات متصلة بدون فجوات ومطابقة لإجمالي ساعات اللائحة.',
    },
  },
  {
    match: /no\s*active\s*semester/i,
    msg: {
      en: 'There is no active semester right now.',
      ar: 'لا يوجد فصل دراسي مفعل حالياً.',
    },
  },
  {
    match: /no\s*active\s*policy/i,
    msg: {
      en: 'There is no active academic policy yet. Please activate a policy version first.',
      ar: 'لا توجد لائحة أكاديمية مفعلة حالياً. يرجى تفعيل لائحة أولاً.',
    },
  },

  // ---- Validation Summary ----
  {
    match: /one or more validation errors/i,
    msg: {
      en: 'Please review the highlighted fields and fix any missing or invalid information.',
      ar: 'يرجى مراجعة الحقول المطلوبة وتصحيح البيانات الناقصة أو غير الصحيحة.',
    },
  },
  {
    match: /too\s*many\s*requests|rate\s*limit/i,
    msg: {
      en: 'You made too many requests in a short time. Please wait a few seconds and try again.',
      ar: 'تم إرسال عدد كبير من الطلبات في وقت قصير. يرجى الانتظار بضع ثوانٍ ثم المحاولة مرة أخرى.',
    },
  },
];

/**
 * Humanizes a single field-level validation message (e.g. from ASP.NET ModelState).
 */
export function humanizeValidationMessage(
  rawMessage: string,
  fieldName?: string,
  lang: Language = getActiveLanguage()
): string {
  const trimmed = (rawMessage || '').trim();
  if (!trimmed) {
    return pick(
      { en: 'Please check this field.', ar: 'يرجى مراجعة هذا الحقل.' },
      lang
    );
  }

  // Already Arabic -> return as-is when in Arabic mode
  if (lang === 'ar' && /[\u0600-\u06FF]/.test(trimmed) && !TECHNICAL_JARGON_PATTERN.test(trimmed)) {
    return trimmed;
  }

  const fieldLabel = getFriendlyFieldLabel(fieldName, lang);

  // Required / empty
  if (/is\s*required|must\s*not\s*be\s*empty|cannot\s*be\s*(null|empty)|required\s*field/i.test(trimmed)) {
    if (fieldLabel) {
      return lang === 'ar' ? `حقل "${fieldLabel}" مطلوب.` : `${fieldLabel} is required.`;
    }
    return pick({ en: 'This field is required.', ar: 'هذا الحقل مطلوب ولا يمكن تركه فارغاً.' }, lang);
  }

  // Invalid email
  if (/valid\s*e-?mail|invalid\s*e-?mail/i.test(trimmed)) {
    return pick({ en: 'Please enter a valid email address.', ar: 'يرجى إدخال بريد إلكتروني صحيح.' }, lang);
  }

  // Quadruple / multi-word name rule (e.g. "must contain at least 4 words" / "at least 4 parts (quadruple name)")
  const wordsMatch = trimmed.match(/at\s*least\s*(\d+)\s*(words?|parts?)/i);
  if (wordsMatch) {
    const n = wordsMatch[1];
    if (fieldLabel) {
      return lang === 'ar'
        ? `حقل "${fieldLabel}" يجب أن يكون رباعياً (${n} كلمات/مقاطع على الأقل).`
        : `${fieldLabel} must contain at least ${n} parts (quadruple name).`;
    }
    return lang === 'ar'
      ? `يجب أن يتكون الاسم من ${n} كلمات/مقاطع على الأقل (اسم رباعي).`
      : `Must contain at least ${n} words/parts (quadruple name).`;
  }

  // Min length
  const minLenMatch = trimmed.match(/(?:minimum\s*length|at\s*least)\s*(?:of\s*)?(\d+)/i);
  if (minLenMatch) {
    const n = minLenMatch[1];
    return lang === 'ar'
      ? `يجب أن يحتوي هذا الحقل على ${n} أحرف على الأقل.`
      : `Must be at least ${n} characters long.`;
  }

  // Max length
  const maxLenMatch = trimmed.match(/(?:maximum\s*length|at\s*most|exceed)\s*(?:of\s*)?(\d+)/i);
  if (maxLenMatch) {
    const n = maxLenMatch[1];
    return lang === 'ar'
      ? `يجب ألا يتجاوز هذا الحقل ${n} حرفاً.`
      : `Must not exceed ${n} characters.`;
  }

  // Between X and Y
  const betweenMatch = trimmed.match(/between\s*([\d.]+)\s*and\s*([\d.]+)/i);
  if (betweenMatch) {
    const [, a, b] = betweenMatch;
    return lang === 'ar'
      ? `يجب أن تكون القيمة بين ${a} و ${b}.`
      : `Value must be between ${a} and ${b}.`;
  }

  // Greater than X
  const gtMatch = trimmed.match(/greater\s*than(?:\s*or\s*equal\s*to)?\s*([\d.]+)/i);
  if (gtMatch) {
    const n = gtMatch[1];
    return lang === 'ar'
      ? `يجب أن تكون القيمة أكبر من ${n}.`
      : `Value must be greater than ${n}.`;
  }

  // In English mode, preserve clean non-technical validation sentences directly from backend
  if (lang === 'en' && !TECHNICAL_JARGON_PATTERN.test(trimmed) && !/could not be converted|invalid value/i.test(trimmed)) {
    return trimmed;
  }

  // Check semantic rules (primarily for Arabic localization & technical fallbacks)
  for (const rule of SEMANTIC_RULES) {
    if (rule.match.test(trimmed)) {
      return pick(rule.msg, lang);
    }
  }

  // Hide technical JSON/conversion errors
  if (TECHNICAL_JARGON_PATTERN.test(trimmed) || /could not be converted|invalid value/i.test(trimmed)) {
    if (fieldLabel) {
      return lang === 'ar'
        ? `القيمة المدخلة في "${fieldLabel}" غير صحيحة.`
        : `Please enter a valid value for ${fieldLabel}.`;
    }
    return pick({ en: 'Please enter a valid value.', ar: 'يرجى إدخال قيمة صحيحة.' }, lang);
  }

  // Fallback for Arabic mode when backend sends an unrecognized English validation sentence
  if (lang === 'ar' && !/[\u0600-\u06FF]/.test(trimmed)) {
    if (fieldLabel) {
      return `يرجى مراجعة قيمة "${fieldLabel}" والتأكد من صحتها.`;
    }
    return 'يرجى مراجعة القيمة المدخلة والتأكد من صحتها.';
  }

  return trimmed;
}

/**
 * Main error humanizer used by apiClient and UI components.
 * Guarantees every user sees a clear, friendly, non-technical message in the active language.
 */
export function humanizeErrorMessage(
  rawMessage: string | undefined | null,
  status: number = 0,
  isNetworkError: boolean = false,
  lang: Language = getActiveLanguage()
): string {
  const trimmed = (rawMessage || '').trim();

  // 1. Network errors
  if (isNetworkError) {
    if (/timed?\s*out|abort/i.test(trimmed)) {
      return pick(
        {
          en: 'The server took too long to respond. Please check your internet connection and try again.',
          ar: 'استغرق الخادم وقتاً طويلاً للرد. يرجى التأكد من اتصالك بالإنترنت والمحاولة مرة أخرى.',
        },
        lang
      );
    }
    return pick(
      {
        en: "We couldn't reach the university server right now. Please check your internet connection and try again.",
        ar: 'تعذر الاتصال بخادم الجامعة حالياً. يرجى التأكد من اتصالك بالإنترنت والمحاولة مرة أخرى.',
      },
      lang
    );
  }

  // 2. Always shield 5xx server crashes from exposing internal details
  if (status >= 500) {
    return pick(
      {
        en: 'Something went wrong on the server while completing your request. Please try again in a moment.',
        ar: 'حدث خطأ غير متوقع في الخادم أثناء تنفيذ طلبك. يرجى المحاولة مرة أخرى بعد قليل.',
      },
      lang
    );
  }

  const isTechnical = !trimmed || TECHNICAL_JARGON_PATTERN.test(trimmed);
  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
  const needsArabicFallback = lang === 'ar' && Boolean(trimmed) && !hasArabic;

  // 3. Backend-localized Arabic message (returned via Accept-Language: ar) — preserve verbatim when non-technical
  if (lang === 'ar' && hasArabic && !isTechnical) {
    return trimmed;
  }

  // 4. In English mode, preserve clean specific backend business messages (not jargon, not generic validation summary)
  if (
    lang === 'en' &&
    Boolean(trimmed) &&
    !isTechnical &&
    !/one or more validation errors/i.test(trimmed) &&
    status > 0 &&
    status < 500
  ) {
    return trimmed;
  }

  // 5. Semantic pattern matching (translates untranslated English in Arabic mode or jargon/client messages)
  if (trimmed) {
    for (const rule of SEMANTIC_RULES) {
      if (rule.match.test(trimmed)) {
        return pick(rule.msg, lang);
      }
    }
  }

  // 6. Entity-aware 404 Not Found
  if (status === 404 || /not\s*found|does\s*not\s*exist/i.test(trimmed)) {
    const entity = detectEntity(trimmed);
    if (entity) {
      return lang === 'ar'
        ? `لم نتمكن من العثور على ${entity.ar} المطلوب.`
        : `We couldn't find the requested ${entity.en}.`;
    }
    return pick(
      {
        en: "We couldn't find what you were looking for. It may have been moved or removed.",
        ar: 'لم نتمكن من العثور على البيانات المطلوبة، ربما تم نقلها أو حذفها.',
      },
      lang
    );
  }

  // 7. Status-based clear fallbacks when message is missing, technical, or untranslated in Arabic mode
  if (status === 401) {
    return pick(
      {
        en: 'Your session has ended or your login details are invalid. Please sign in again.',
        ar: 'انتهت جلستك الحالية أو بيانات الدخول غير صحيحة. يرجى تسجيل الدخول مرة أخرى.',
      },
      lang
    );
  }

  if (status === 403) {
    return pick(
      {
        en: 'You do not have permission to perform this action.',
        ar: 'ليس لديك صلاحية للقيام بهذا الإجراء.',
      },
      lang
    );
  }

  if (status === 409) {
    return pick(
      {
        en: 'This conflicts with existing records. Please check your information and try again.',
        ar: 'توجد بيانات متعارضة أو مسجلة مسبقاً. يرجى مراجعة البيانات والمحاولة مرة أخرى.',
      },
      lang
    );
  }

  if (status === 429) {
    return pick(
      {
        en: 'Too many requests in a short time. Please wait a few seconds and try again.',
        ar: 'تم إرسال عدد كبير من الطلبات في وقت قصير. يرجى الانتظار بضع ثوانٍ ثم المحاولة مرة أخرى.',
      },
      lang
    );
  }

  if (status === 400 || status === 422) {
    if (isTechnical || needsArabicFallback) {
      return pick(
        {
          en: 'Some of the information entered is incomplete or invalid. Please review the form and try again.',
          ar: 'بعض البيانات المدخلة غير مكتملة أو غير صحيحة. يرجى مراجعة النموذج والمحاولة مرة أخرى.',
        },
        lang
      );
    }
    return trimmed;
  }

  if (isTechnical || needsArabicFallback) {
    return pick(
      {
        en: 'We could not complete your request right now. Please try again.',
        ar: 'لم نتمكن من إتمام طلبك الآن. يرجى المحاولة مرة أخرى.',
      },
      lang
    );
  }

  return trimmed;
}

/**
 * Safely converts any caught unknown error into a friendly localized string.
 */
export function humanizeUnknownError(err: unknown, lang: Language = getActiveLanguage()): string {
  if (err && typeof err === 'object') {
    const maybe = err as { message?: string; status?: number; isNetworkError?: boolean };
    return humanizeErrorMessage(maybe.message, maybe.status ?? 0, Boolean(maybe.isNetworkError), lang);
  }
  if (typeof err === 'string') {
    return humanizeErrorMessage(err, 0, false, lang);
  }
  return humanizeErrorMessage(undefined, 0, false, lang);
}
