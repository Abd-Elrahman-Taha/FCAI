/**
 * Phase 4 Machine-Readable Error, Conflict & Warning Helpers
 *
 * Extracts structured conflicts, warnings, and machine error codes from `ApiError`
 * without relying on localized message strings.
 */

import { ApiError } from './apiClient';
import type {
  ExamWarningDto,
  TimetableConflictDto,
  TimetableWarningDto,
} from '../types/api/phase4.types';

export const PHASE4_ERROR_CODES = {
  ROOM_CONFLICT: 'ROOM_CONFLICT',
  DOCTOR_CONFLICT: 'DOCTOR_CONFLICT',
  TA_CONFLICT: 'TA_CONFLICT',
  STUDENT_CONFLICT: 'STUDENT_CONFLICT',
  SCHEDULE_CONFLICT: 'SCHEDULE_CONFLICT',
  NO_PREFERENCES_SUBMITTED: 'NO_PREFERENCES_SUBMITTED',
  OUTSIDE_PREFERRED_DAYS: 'OUTSIDE_PREFERRED_DAYS',
  OUTSIDE_PREFERRED_HOURS: 'OUTSIDE_PREFERRED_HOURS',
  SAME_LEVEL_CONFLICT_WARNING: 'SAME_LEVEL_CONFLICT_WARNING',
  EXAM_ROOM_CONFLICT: 'EXAM_ROOM_CONFLICT',
  EXAM_STUDENT_CONFLICT: 'EXAM_STUDENT_CONFLICT',
  SAME_DAY_EXAM_WARNING: 'SAME_DAY_EXAM_WARNING',
  UNASSIGNED_EXAM_STUDENTS_WARNING: 'UNASSIGNED_EXAM_STUDENTS_WARNING',
  CONFIRMATION_REQUIRED: 'CONFIRMATION_REQUIRED',
  PREFERENCE_WINDOW_CLOSED: 'PREFERENCE_WINDOW_CLOSED',
  MEMBER_NOT_FACULTY: 'MEMBER_NOT_FACULTY',
  ROOM_IN_USE: 'ROOM_IN_USE',
  ROOM_INACTIVE: 'ROOM_INACTIVE',
  TIMETABLE_ENTRY_HAS_ATTENDANCE: 'TIMETABLE_ENTRY_HAS_ATTENDANCE',
  COMMITTEE_CAPACITY_FULL: 'COMMITTEE_CAPACITY_FULL',
} as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Collects all machine-readable error codes attached anywhere on an ApiError payload */
export function getErrorCodes(err: unknown): string[] {
  if (!(err instanceof ApiError)) return [];
  const codes = new Set<string>();

  if (err.errorCode) codes.add(err.errorCode.toUpperCase());

  if (err.errors) {
    for (const key of Object.keys(err.errors)) {
      if (/^[A-Z][A-Z0-9_]{2,}$/.test(key)) {
        codes.add(key);
      }
    }
  }

  const envelope = isRecord(err.data) ? err.data : null;
  const inner = envelope && isRecord(envelope.data) ? envelope.data : envelope;

  if (envelope) {
    if (typeof envelope.code === 'string') codes.add(envelope.code.toUpperCase());
    if (typeof envelope.errorCode === 'string') codes.add(envelope.errorCode.toUpperCase());
  }
  if (inner) {
    if (typeof inner.code === 'string') codes.add(inner.code.toUpperCase());
    if (typeof inner.errorCode === 'string') codes.add(inner.errorCode.toUpperCase());
    if (Array.isArray(inner.conflicts)) {
      for (const c of inner.conflicts) {
        if (isRecord(c) && typeof c.code === 'string') codes.add(c.code.toUpperCase());
      }
    }
    if (Array.isArray(inner.warnings)) {
      for (const w of inner.warnings) {
        if (isRecord(w) && typeof w.code === 'string') codes.add(w.code.toUpperCase());
      }
    }
  }

  return [...codes];
}

export function hasErrorCode(err: unknown, code: string): boolean {
  const target = code.toUpperCase();
  return getErrorCodes(err).includes(target);
}

export function isConfirmationRequiredError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.status !== 400) return false;
  if (hasErrorCode(err, PHASE4_ERROR_CODES.CONFIRMATION_REQUIRED)) return true;

  // Also check explicit boolean requiresConfirmation in envelope.data or warnings keys
  const envelope = isRecord(err.data) ? err.data : null;
  const inner = envelope && isRecord(envelope.data) ? envelope.data : envelope;
  if (inner && inner.requiresConfirmation === true) return true;

  // If 400 returned advisory warnings alongside no hard conflicts
  const warnings = extractTimetableWarnings(err);
  const examWarnings = extractExamWarnings(err);
  const conflicts = extractTimetableConflicts(err);
  return conflicts.length === 0 && (warnings.length > 0 || examWarnings.length > 0);
}

/** Extracts structured TimetableConflictDto[] from a 409/400 ApiError */
export function extractTimetableConflicts(err: unknown): TimetableConflictDto[] {
  if (!(err instanceof ApiError)) return [];
  const out: TimetableConflictDto[] = [];
  const envelope = isRecord(err.data) ? err.data : null;
  const inner = envelope && isRecord(envelope.data) ? envelope.data : envelope;

  if (inner && Array.isArray(inner.conflicts)) {
    for (const item of inner.conflicts) {
      if (isRecord(item)) {
        out.push({
          code: typeof item.code === 'string' ? item.code : null,
          message: typeof item.message === 'string' ? item.message : null,
          conflictingEntryId: typeof item.conflictingEntryId === 'number' ? item.conflictingEntryId : 0,
          conflictingCourseCode: typeof item.conflictingCourseCode === 'string' ? item.conflictingCourseCode : null,
          conflictingCourseName: typeof item.conflictingCourseName === 'string' ? item.conflictingCourseName : null,
          conflictingCourseNameAr: typeof item.conflictingCourseNameAr === 'string' ? item.conflictingCourseNameAr : null,
          dayOfWeek: typeof item.dayOfWeek === 'string' ? item.dayOfWeek : null,
          startTime: typeof item.startTime === 'string' ? item.startTime : '',
          endTime: typeof item.endTime === 'string' ? item.endTime : '',
          affectedStudentsCount: typeof item.affectedStudentsCount === 'number' ? item.affectedStudentsCount : null,
          sampleStudentCodes: Array.isArray(item.sampleStudentCodes)
            ? item.sampleStudentCodes.filter((s): s is string => typeof s === 'string')
            : null,
        });
      }
    }
  }

  // Fallback: extract hard conflict codes from err.errors dictionary if structured array wasn't attached
  if (out.length === 0 && err.errors) {
    const hardCodes = new Set<string>([
      PHASE4_ERROR_CODES.ROOM_CONFLICT,
      PHASE4_ERROR_CODES.DOCTOR_CONFLICT,
      PHASE4_ERROR_CODES.TA_CONFLICT,
      PHASE4_ERROR_CODES.STUDENT_CONFLICT,
      PHASE4_ERROR_CODES.EXAM_ROOM_CONFLICT,
      PHASE4_ERROR_CODES.EXAM_STUDENT_CONFLICT,
    ]);
    for (const [key, messages] of Object.entries(err.errors)) {
      if (hardCodes.has(key.toUpperCase())) {
        for (const msg of messages) {
          out.push({
            code: key.toUpperCase(),
            message: msg,
            conflictingEntryId: 0,
            conflictingCourseCode: null,
            conflictingCourseName: null,
            conflictingCourseNameAr: null,
            dayOfWeek: null,
            startTime: '',
            endTime: '',
            affectedStudentsCount: null,
            sampleStudentCodes: null,
          });
        }
      }
    }
  }

  return out;
}

/** Extracts structured TimetableWarningDto[] from a 400 CONFIRMATION_REQUIRED ApiError */
export function extractTimetableWarnings(err: unknown): TimetableWarningDto[] {
  if (!(err instanceof ApiError)) return [];
  const out: TimetableWarningDto[] = [];
  const envelope = isRecord(err.data) ? err.data : null;
  const inner = envelope && isRecord(envelope.data) ? envelope.data : envelope;

  if (inner && Array.isArray(inner.warnings)) {
    for (const item of inner.warnings) {
      if (isRecord(item)) {
        out.push({
          code: typeof item.code === 'string' ? item.code : null,
          message: typeof item.message === 'string' ? item.message : null,
        });
      }
    }
  }

  if (out.length === 0 && err.errors) {
    const warnKeys = new Set<string>([
      PHASE4_ERROR_CODES.CONFIRMATION_REQUIRED,
      PHASE4_ERROR_CODES.NO_PREFERENCES_SUBMITTED,
      PHASE4_ERROR_CODES.OUTSIDE_PREFERRED_DAYS,
      PHASE4_ERROR_CODES.OUTSIDE_PREFERRED_HOURS,
      PHASE4_ERROR_CODES.SAME_LEVEL_CONFLICT_WARNING,
    ]);
    for (const [key, messages] of Object.entries(err.errors)) {
      const upper = key.toUpperCase();
      if (warnKeys.has(upper) || upper.endsWith('_WARNING')) {
        for (const msg of messages) {
          out.push({ code: upper, message: msg });
        }
      }
    }
  }

  return out;
}

/** Extracts structured ExamWarningDto[] from a 400 CONFIRMATION_REQUIRED ApiError */
export function extractExamWarnings(err: unknown): ExamWarningDto[] {
  if (!(err instanceof ApiError)) return [];
  const out: ExamWarningDto[] = [];
  const envelope = isRecord(err.data) ? err.data : null;
  const inner = envelope && isRecord(envelope.data) ? envelope.data : envelope;

  if (inner && Array.isArray(inner.warnings)) {
    for (const item of inner.warnings) {
      if (isRecord(item)) {
        out.push({
          code: typeof item.code === 'string' ? item.code : null,
          message: typeof item.message === 'string' ? item.message : null,
          affectedStudentsCount: typeof item.affectedStudentsCount === 'number' ? item.affectedStudentsCount : null,
          sampleStudentCodes: Array.isArray(item.sampleStudentCodes)
            ? item.sampleStudentCodes.filter((s): s is string => typeof s === 'string')
            : null,
        });
      }
    }
  }

  if (out.length === 0 && err.errors) {
    for (const [key, messages] of Object.entries(err.errors)) {
      const upper = key.toUpperCase();
      if (
        upper === PHASE4_ERROR_CODES.CONFIRMATION_REQUIRED ||
        upper === PHASE4_ERROR_CODES.SAME_DAY_EXAM_WARNING ||
        upper === PHASE4_ERROR_CODES.UNASSIGNED_EXAM_STUDENTS_WARNING ||
        upper.endsWith('_WARNING')
      ) {
        for (const msg of messages) {
          out.push({
            code: upper,
            message: msg,
            affectedStudentsCount: null,
            sampleStudentCodes: null,
          });
        }
      }
    }
  }

  return out;
}

/** Bilingual human label for machine error/warning codes (displayed alongside backend's localized message) */
export function getPhase4CodeLabel(code: string | null | undefined, lang: 'en' | 'ar'): string {
  const c = (code || '').toUpperCase();
  const map: Record<string, { en: string; ar: string }> = {
    ROOM_CONFLICT: { en: 'Room Conflict', ar: 'تعارض القاعة' },
    DOCTOR_CONFLICT: { en: 'Doctor Conflict', ar: 'تعارض الدكتور' },
    TA_CONFLICT: { en: 'TA Conflict', ar: 'تعارض المعيد' },
    STUDENT_CONFLICT: { en: 'Student Conflict', ar: 'تعارض الطلاب' },
    SCHEDULE_CONFLICT: { en: 'Schedule Conflict', ar: 'تعارض في الجدول' },
    NO_PREFERENCES_SUBMITTED: { en: 'No Preferences Submitted', ar: 'لم تُقدَّم رغبات' },
    OUTSIDE_PREFERRED_DAYS: { en: 'Outside Preferred Days', ar: 'خارج الأيام المفضلة' },
    OUTSIDE_PREFERRED_HOURS: { en: 'Outside Preferred Hours', ar: 'خارج الساعات المفضلة' },
    SAME_LEVEL_CONFLICT_WARNING: { en: 'Same-Level Overlap', ar: 'تداخل لنفس المستوى' },
    EXAM_ROOM_CONFLICT: { en: 'Exam Room Conflict', ar: 'تعارض قاعة الامتحان' },
    EXAM_STUDENT_CONFLICT: { en: 'Exam Student Conflict', ar: 'تعارض طلاب في الامتحان' },
    SAME_DAY_EXAM_WARNING: { en: 'Same-Day Exam Warning', ar: 'تحذير امتحانين في نفس اليوم' },
    UNASSIGNED_EXAM_STUDENTS_WARNING: { en: 'Unassigned Exam Students', ar: 'طلاب غير موزعين على لجان' },
    CONFIRMATION_REQUIRED: { en: 'Confirmation Required', ar: 'يتطلب تأكيداً' },
    PREFERENCE_WINDOW_CLOSED: { en: 'Preference Window Closed', ar: 'فترة الرغبات مغلقة' },
    MEMBER_NOT_FACULTY: { en: 'Not Faculty Member', ar: 'ليس عضو هيئة تدريس' },
    ROOM_IN_USE: { en: 'Room In Use', ar: 'القاعة قيد الاستخدام' },
    ROOM_INACTIVE: { en: 'Room Inactive', ar: 'القاعة غير مفعلة' },
    TIMETABLE_ENTRY_HAS_ATTENDANCE: { en: 'Attendance Linked', ar: 'مرتبط بجلسات حضور' },
    COMMITTEE_CAPACITY_FULL: { en: 'Committee Full', ar: 'اللجنة مكتملة السعة' },
  };
  const found = map[c];
  if (!found) return code || '';
  return lang === 'ar' ? found.ar : found.en;
}
