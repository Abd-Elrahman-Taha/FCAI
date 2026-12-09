/**
 * Phase 4 — Academic Scheduling & Official Exam Management API Contracts
 *
 * Strictly aligned with live Swagger https://fcaibsu.runasp.net/swagger/v1/swagger.json
 * (36 confirmed Phase 4 endpoints across 5 modules).
 */

import type { PaginationMetadata } from './common.types';
import type { CourseOfferingTargetDto } from './swagger.types';

// ============================================================
// Enums & Shared Constants
// ============================================================

export type SessionType = 'Lecture' | 'Section';
export type OfficialExamType = 'Midterm' | 'Final';
export type ExamDeliveryMode = 'Offline' | 'Online';

export type DayOfWeekName =
  | 'Saturday'
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday';

export type PreferenceSubmissionStatus = 'Submitted' | 'EnteredByAdmin' | 'NotSubmitted';

export const DAYS_OF_WEEK: readonly { value: DayOfWeekName; en: string; ar: string }[] = [
  { value: 'Saturday', en: 'Saturday', ar: 'السبت' },
  { value: 'Sunday', en: 'Sunday', ar: 'الأحد' },
  { value: 'Monday', en: 'Monday', ar: 'الإثنين' },
  { value: 'Tuesday', en: 'Tuesday', ar: 'الثلاثاء' },
  { value: 'Wednesday', en: 'Wednesday', ar: 'الأربعاء' },
  { value: 'Thursday', en: 'Thursday', ar: 'الخميس' },
  { value: 'Friday', en: 'Friday', ar: 'الجمعة' },
] as const;

export function getDayLabel(day: string | null | undefined, lang: 'en' | 'ar', dayAr?: string | null): string {
  if (!day) return '—';
  if (lang === 'ar') {
    if (dayAr && dayAr.trim()) return dayAr.trim();
    const found = DAYS_OF_WEEK.find(d => d.value.toLowerCase() === day.trim().toLowerCase());
    return found ? found.ar : day;
  }
  const found = DAYS_OF_WEEK.find(d => d.value.toLowerCase() === day.trim().toLowerCase());
  return found ? found.en : day;
}

/** Converts HTML <input type="time"> "HH:mm" to ASP.NET TimeOnly "HH:mm:ss" */
export function toApiTime(val: string): string {
  const clean = (val || '').trim();
  if (!clean) return '09:00:00';
  if (/^\d{2}:\d{2}:\d{2}$/.test(clean)) return clean;
  if (/^\d{2}:\d{2}$/.test(clean)) return `${clean}:00`;
  return clean;
}

/** Converts ASP.NET TimeOnly "HH:mm:ss" to HTML <input type="time"> "HH:mm" */
export function toInputTime(val: string | null | undefined): string {
  if (!val) return '';
  const m = val.match(/^(\d{2}:\d{2})/);
  return m ? m[1] : val;
}

/** Formats TimeOnly "HH:mm:ss" into clean readable "HH:mm" or localized 12h time */
export function formatTimeShort(val: string | null | undefined, lang: 'en' | 'ar' = 'en'): string {
  if (!val) return '—';
  const m = val.match(/^(\d{2}):(\d{2})/);
  if (!m) return val;
  const h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? (lang === 'ar' ? 'م' : 'PM') : (lang === 'ar' ? 'ص' : 'AM');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${min} ${suffix}`;
}

export function formatTimeRange(
  start: string | null | undefined,
  end: string | null | undefined,
  lang: 'en' | 'ar' = 'en'
): string {
  if (!start && !end) return '—';
  return `${formatTimeShort(start, lang)} – ${formatTimeShort(end, lang)}`;
}

// ============================================================
// Module A — Physical Rooms (Lecture Halls & Section Rooms)
// ============================================================

export interface LectureHallListItemDto {
  id: number;
  name: string | null;
  nameAr: string | null;
  floor: string | null;
  floorAr: string | null;
  sectorsCount: number;
  capacity: number;
  isActive: boolean;
  activeSemesterSessionsCount: number;
}

export interface LectureHallListItemDtoPagedResult {
  items: LectureHallListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface LectureHallDto {
  id: number;
  name: string | null;
  nameAr: string | null;
  floor: string | null;
  floorAr: string | null;
  sectorsCount: number;
  capacity: number;
  isActive: boolean;
  activeSemesterSessionsCount: number;
  totalTimetableEntriesCount: number;
  totalExamCommitteesCount: number;
}

export interface CreateLectureHallRequest {
  name: string;
  nameAr: string;
  capacity: number;
  sectorsCount: number;
  floor?: string | null;
  floorAr?: string | null;
  isActive: boolean;
}

export interface UpdateLectureHallRequest {
  name: string;
  nameAr: string;
  capacity: number;
  sectorsCount: number;
  floor?: string | null;
  floorAr?: string | null;
  isActive: boolean;
}

export interface SectionRoomListItemDto {
  id: number;
  name: string | null;
  nameAr: string | null;
  floor: string | null;
  floorAr: string | null;
  capacity: number;
  isActive: boolean;
  activeSemesterSessionsCount: number;
}

export interface SectionRoomListItemDtoPagedResult {
  items: SectionRoomListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface SectionRoomDto {
  id: number;
  name: string | null;
  nameAr: string | null;
  floor: string | null;
  floorAr: string | null;
  capacity: number;
  isActive: boolean;
  activeSemesterSessionsCount: number;
  totalTimetableEntriesCount: number;
  totalExamCommitteesCount: number;
}

export interface CreateSectionRoomRequest {
  name: string;
  nameAr: string;
  capacity: number;
  floor?: string | null;
  floorAr?: string | null;
  isActive: boolean;
}

export interface UpdateSectionRoomRequest {
  name: string;
  nameAr: string;
  capacity: number;
  floor?: string | null;
  floorAr?: string | null;
  isActive: boolean;
}

// ============================================================
// Module B — Faculty Availability Preferences
// ============================================================

export interface PreferenceDayInputDto {
  dayOfWeek: DayOfWeekName | string;
  startTime: string;
  endTime: string;
}

export interface PreferenceDaySlotDto {
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  submittedAt: string;
}

export interface MyPreferencesDto {
  semesterId: number;
  semesterName: string | null;
  preferenceStart: string | null;
  preferenceEnd: string | null;
  windowStatus: string | null;
  canEdit: boolean;
  hasSubmitted: boolean;
  enteredByAdmin: boolean;
  days: PreferenceDaySlotDto[] | null;
}

export interface SubmitMyPreferencesRequest {
  days: PreferenceDayInputDto[];
  semesterId?: number | null;
}

export interface AdminUpsertPreferencesRequest {
  days: PreferenceDayInputDto[];
  semesterId?: number | null;
}

export interface AdminMemberPreferencesListItemDto {
  userId: number;
  role: string | null;
  facultyMemberId: number;
  fullNameEn: string | null;
  fullNameAr: string | null;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  submissionStatus: string | null;
  enteredByAdmin: boolean;
  daysCount: number;
  lastSubmittedAt: string | null;
  days: PreferenceDaySlotDto[] | null;
}

export interface AdminMemberPreferencesListItemDtoPagedResult {
  items: AdminMemberPreferencesListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface AdminMemberPreferenceStatusItemDto {
  userId: number;
  role: string | null;
  facultyMemberId: number;
  fullNameEn: string | null;
  fullNameAr: string | null;
  email: string | null;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  submissionStatus: string | null;
  daysCount: number;
  lastSubmittedAt: string | null;
}

export interface AdminMemberPreferenceStatusItemDtoPagedResult {
  items: AdminMemberPreferenceStatusItemDto[] | null;
  meta: PaginationMetadata;
}

export interface PreferenceStatusSummaryDto {
  semesterId: number;
  semesterName: string | null;
  preferenceStart: string | null;
  preferenceEnd: string | null;
  windowStatus: string | null;
  totalActiveFaculty: number;
  submittedCount: number;
  enteredByAdminCount: number;
  notSubmittedCount: number;
  members: AdminMemberPreferenceStatusItemDtoPagedResult;
}

export interface AdminMemberPreferencesDetailDto {
  userId: number;
  role: string | null;
  facultyMemberId: number;
  fullNameEn: string | null;
  fullNameAr: string | null;
  email: string | null;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  submissionStatus: string | null;
  enteredByAdminUserId: number | null;
  days: PreferenceDaySlotDto[] | null;
}

// ============================================================
// Module C & D — Weekly Timetable Builder & Personal Timetables
// ============================================================

export interface TimetableSectionTagDto {
  sectionId: number;
  sectionName: string | null;
}

export interface TimetableSlotSummaryDto {
  timetableEntryId: number;
  sessionType: SessionType;
  sessionTypeLabelEn: string | null;
  sessionTypeLabelAr: string | null;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  roomName: string | null;
  roomNameAr: string | null;
}

export interface TimetableEntryDto {
  id: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  sessionType: SessionType;
  sectionId: number | null;
  sectionName: string | null;
  sections: TimetableSectionTagDto[] | null;
  targets: CourseOfferingTargetDto[] | null;
  lectureHallId: number | null;
  lectureHallName: string | null;
  lectureHallNameAr: string | null;
  sectionRoomId: number | null;
  sectionRoomName: string | null;
  sectionRoomNameAr: string | null;
  roomFloor: string | null;
  roomFloorAr: string | null;
  roomCapacity: number;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  teachingAssistantId: number | null;
  teachingAssistantNameEn: string | null;
  teachingAssistantNameAr: string | null;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface TimetableEntryDtoPagedResult {
  items: TimetableEntryDto[] | null;
  meta: PaginationMetadata;
}

export interface TimetableConflictDto {
  code: string | null;
  message: string | null;
  conflictingEntryId: number;
  conflictingCourseCode: string | null;
  conflictingCourseName: string | null;
  conflictingCourseNameAr: string | null;
  dayOfWeek: string | null;
  startTime: string;
  endTime: string;
  affectedStudentsCount: number | null;
  sampleStudentCodes: string[] | null;
}

export interface TimetableWarningDto {
  code: string | null;
  message: string | null;
}

export interface TimetableValidationResultDto {
  isValid: boolean;
  hasHardConflicts: boolean;
  hasWarnings: boolean;
  requiresConfirmation: boolean;
  conflicts: TimetableConflictDto[] | null;
  warnings: TimetableWarningDto[] | null;
}

export interface ValidateTimetableEntryRequest {
  courseOfferingId: number;
  sessionType: SessionType;
  sectionIds?: number[] | null;
  lectureHallId?: number | null;
  sectionRoomId?: number | null;
  dayOfWeek: DayOfWeekName | string;
  startTime: string;
  endTime: string;
  excludeTimetableEntryId?: number | null;
}

export interface CreateTimetableEntryRequest {
  courseOfferingId: number;
  sessionType: SessionType;
  sectionIds?: number[] | null;
  lectureHallId?: number | null;
  sectionRoomId?: number | null;
  dayOfWeek: DayOfWeekName | string;
  startTime: string;
  endTime: string;
  confirmWarnings: boolean;
}

export interface UpdateTimetableEntryRequest {
  sessionType: SessionType;
  sectionIds?: number[] | null;
  lectureHallId?: number | null;
  sectionRoomId?: number | null;
  dayOfWeek: DayOfWeekName | string;
  startTime: string;
  endTime: string;
  confirmWarnings: boolean;
}

export interface SaveTimetableEntryResultDto {
  entry: TimetableEntryDto;
  warnings: TimetableWarningDto[] | null;
}

export interface TimetableTimeSlotDto {
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface PersonalTimetableItemDto {
  timetableEntryId: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  targetLevelNameEn: string | null;
  targetLevelNameAr: string | null;
  sessionType: SessionType;
  sessionTypeLabelEn: string | null;
  sessionTypeLabelAr: string | null;
  sectionId: number | null;
  sectionName: string | null;
  sections: TimetableSectionTagDto[] | null;
  roomId: number;
  roomType: string | null;
  roomName: string | null;
  roomNameAr: string | null;
  roomFloor: string | null;
  roomFloorAr: string | null;
  instructorRole: string | null;
  instructorNameEn: string | null;
  instructorNameAr: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  teachingAssistantId: number | null;
  teachingAssistantNameEn: string | null;
  teachingAssistantNameAr: string | null;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export interface WeeklyTimetableDto {
  semesterId: number;
  semesterName: string | null;
  isSemesterActive: boolean;
  ownerNameEn: string | null;
  ownerNameAr: string | null;
  ownerLevelNameEn: string | null;
  ownerLevelNameAr: string | null;
  totalWeeklySessions: number;
  totalWeeklyHours: number;
  days: string[] | null;
  timeSlots: TimetableTimeSlotDto[] | null;
  entries: PersonalTimetableItemDto[] | null;
}

// ============================================================
// Module E — Official Exam Schedules & Committees
// ============================================================

export interface ExamCommitteeInputDto {
  committeeNumber: number;
  hallCommitteeNumber?: number | null;
  lectureHallId?: number | null;
  sectionRoomId?: number | null;
  sectorNumber: number;
  maxCapacity: number;
  startRowLetter?: string | null;
  seatsPerRow: number;
}

export interface ExamCommitteeDto {
  id: number;
  committeeNumber: number;
  hallCommitteeNumber: number;
  lectureHallId: number | null;
  lectureHallName: string | null;
  lectureHallNameAr: string | null;
  sectionRoomId: number | null;
  sectionRoomName: string | null;
  sectionRoomNameAr: string | null;
  roomFloor: string | null;
  roomFloorAr: string | null;
  sectorNumber: number;
  totalSectors: number;
  placeEn: string | null;
  placeAr: string | null;
  maxCapacity: number;
  startRowLetter: string | null;
  seatsPerRow: number;
  assignedStudentsCount: number;
  freeSeats: number;
}

export interface ExamWarningDto {
  code: string | null;
  message: string | null;
  affectedStudentsCount: number | null;
  sampleStudentCodes: string[] | null;
}

export interface OfficialExamScheduleListItemDto {
  id: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  examType: OfficialExamType;
  examTypeLabelEn: string | null;
  examTypeLabelAr: string | null;
  deliveryMode: ExamDeliveryMode;
  deliveryModeLabelEn: string | null;
  deliveryModeLabelAr: string | null;
  examDate: string;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isPublished: boolean;
  committeesCount: number;
  totalEnrolledCount: number;
  assignedStudentsCount: number;
  unassignedStudentsCount: number;
}

export interface OfficialExamScheduleListItemDtoPagedResult {
  items: OfficialExamScheduleListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface OfficialExamScheduleDto {
  id: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  examType: OfficialExamType;
  examTypeLabelEn: string | null;
  examTypeLabelAr: string | null;
  deliveryMode: ExamDeliveryMode;
  deliveryModeLabelEn: string | null;
  deliveryModeLabelAr: string | null;
  examDate: string;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isPublished: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
  committeesCount: number;
  totalEnrolledCount: number;
  assignedStudentsCount: number;
  unassignedStudentsCount: number;
  committees: ExamCommitteeDto[] | null;
}

export interface CreateOfficialExamRequest {
  courseOfferingId: number;
  examType: OfficialExamType;
  deliveryMode: ExamDeliveryMode;
  examDate: string;
  startTime: string;
  endTime: string;
  committees?: ExamCommitteeInputDto[] | null;
  notes?: string | null;
  confirmSameDayWarning: boolean;
}

export interface UpdateOfficialExamRequest {
  deliveryMode: ExamDeliveryMode;
  examDate: string;
  startTime: string;
  endTime: string;
  committees?: ExamCommitteeInputDto[] | null;
  notes?: string | null;
  confirmSameDayWarning: boolean;
  redistributeStudents: boolean;
}

export interface SaveOfficialExamResultDto {
  examSchedule: OfficialExamScheduleDto;
  studentsAssigned: number;
  remainingUnassigned: number;
  warnings: ExamWarningDto[] | null;
}

export interface DistributeExamCommitteesRequest {
  resetExisting: boolean;
}

export interface DistributeExamCommitteesResultDto {
  examScheduleId: number;
  studentsAssigned: number;
  remainingUnassigned: number;
  committees: ExamCommitteeDto[] | null;
  warnings: ExamWarningDto[] | null;
}

export interface ExamCommitteeStudentDto {
  assignmentId: number;
  enrollmentId: number;
  studentId: number;
  studentCode: string | null;
  studentNameEn: string | null;
  studentNameAr: string | null;
  committeeId: number;
  committeeNumber: number;
  seatOrder: number;
  chairNumber: string | null;
}

export interface ExamCommitteeStudentDtoPagedResult {
  items: ExamCommitteeStudentDto[] | null;
  meta: PaginationMetadata;
}

export interface ExamCommitteePrintSheetDto {
  examScheduleId: number;
  semesterId: number;
  semesterName: string | null;
  courseOfferingId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  examType: OfficialExamType;
  examTypeLabelEn: string | null;
  examTypeLabelAr: string | null;
  examDate: string;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  committeeId: number;
  committeeNumber: number;
  hallCommitteeNumber: number;
  placeEn: string | null;
  placeAr: string | null;
  roomName: string | null;
  roomNameAr: string | null;
  roomFloor: string | null;
  roomFloorAr: string | null;
  sectorNumber: number;
  totalSectors: number;
  maxCapacity: number;
  assignedStudentsCount: number;
  printedAtUtc: string;
  students: ExamCommitteeStudentDto[] | null;
}

export interface MoveExamStudentCommitteeRequest {
  targetCommitteeId: number;
  chairNumber?: string | null;
}

export interface MoveExamStudentCommitteeResponseDto {
  examScheduleId: number;
  enrollmentId: number;
  studentId: number;
  newCommitteeId: number;
  newCommitteeNumber: number;
  newPlaceEn: string | null;
  newPlaceAr: string | null;
  newSeatOrder: number;
  newChairNumber: string | null;
  message: string | null;
}

export interface PublishExamSchedulesRequest {
  examType: OfficialExamType;
  publish: boolean;
}

export interface PublishExamSchedulesResponseDto {
  semesterId: number;
  examType: OfficialExamType;
  examTypeLabelEn: string | null;
  examTypeLabelAr: string | null;
  isPublished: boolean;
  affectedSchedulesCount: number;
  message: string | null;
}

export interface StudentExamScheduleItemDto {
  examScheduleId: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  examType: OfficialExamType;
  examTypeLabelEn: string | null;
  examTypeLabelAr: string | null;
  deliveryMode: ExamDeliveryMode;
  deliveryModeLabelEn: string | null;
  deliveryModeLabelAr: string | null;
  examDate: string;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  daysRemaining: number;
  examStatus: string | null;
  examStatusLabelEn: string | null;
  examStatusLabelAr: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  committeeNumber: number | null;
  committeeLabelEn: string | null;
  committeeLabelAr: string | null;
  hallCommitteeNumber: number | null;
  roomName: string | null;
  roomNameAr: string | null;
  roomFloor: string | null;
  roomFloorAr: string | null;
  sectorNumber: number | null;
  totalSectors: number | null;
  placeEn: string | null;
  placeAr: string | null;
  seatOrder: number | null;
  chairNumber: string | null;
  notes: string | null;
}

export interface StudentExamScheduleDto {
  semesterId: number;
  semesterName: string | null;
  isSemesterActive: boolean;
  studentCode: string | null;
  studentNameEn: string | null;
  studentNameAr: string | null;
  exams: StudentExamScheduleItemDto[] | null;
}

export interface DoctorExamScheduleItemDto {
  examScheduleId: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  examType: OfficialExamType;
  examTypeLabelEn: string | null;
  examTypeLabelAr: string | null;
  deliveryMode: ExamDeliveryMode;
  deliveryModeLabelEn: string | null;
  deliveryModeLabelAr: string | null;
  examDate: string;
  dayOfWeek: string | null;
  dayOfWeekAr: string | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isPublished: boolean;
  totalEnrolledCount: number;
  assignedStudentsCount: number;
  notes: string | null;
  committees: ExamCommitteeDto[] | null;
}

export interface DoctorExamScheduleDto {
  semesterId: number;
  semesterName: string | null;
  isSemesterActive: boolean;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  exams: DoctorExamScheduleItemDto[] | null;
}
