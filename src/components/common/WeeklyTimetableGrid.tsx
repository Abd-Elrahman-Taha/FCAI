/**
 * Shared Personal Weekly Timetable Component — Phase 4 Module D
 *
 * Strictly consumes the backend `WeeklyTimetableDto` contract used by:
 * - GET /api/students/me/timetable
 * - GET /api/doctors/me/timetable
 * - GET /api/teaching-assistants/me/timetable
 *
 * Contract Guarantees:
 * - Uses `data.days`, `data.timeSlots`, and `data.entries` in the exact order returned by the API.
 * - Displays Friday ONLY when included in `data.days`.
 * - Preserves `timetableEntryId` on every session record & DOM attribute (`data-timetable-entry-id`)
 *   for Phase 5 attendance integration (without implementing Phase 5 QR attendance).
 * - Full Arabic & English localization via backend bilingual DTO fields.
 */

import React, { useMemo, useState } from 'react';
import {
  formatTimeRange,
  getDayLabel,
  type PersonalTimetableItemDto,
  type WeeklyTimetableDto,
} from '../../types/api/phase4.types';
import { Icon } from '../icons/Icon';
import { Modal } from './Modal';
import { useAuth } from '../../context/AuthContext';
import { pickLocalized } from '../../i18n/localize';

interface WeeklyTimetableGridProps {
  data: WeeklyTimetableDto;
  role: 'student' | 'doctor' | 'ta';
}

export const WeeklyTimetableGrid: React.FC<WeeklyTimetableGridProps> = ({ data, role }) => {
  const { language } = useAuth();
  const isAr = language === 'ar';

  const [viewMode, setViewMode] = useState<'grid' | 'agenda'>('grid');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Lecture' | 'Section'>('ALL');
  const [selectedItem, setSelectedItem] = useState<PersonalTimetableItemDto | null>(null);

  const entries = useMemo(() => data.entries ?? [], [data.entries]);

  // Respect API-returned day order verbatim (never arbitrarily re-sort; Friday shown ONLY if API returned it)
  const days = useMemo(() => {
    if (data.days && data.days.length > 0) return data.days;
    const seen: string[] = [];
    for (const e of entries) {
      if (e.dayOfWeek && !seen.includes(e.dayOfWeek)) seen.push(e.dayOfWeek);
    }
    return seen;
  }, [data.days, entries]);

  // Respect API-returned timeSlots verbatim
  const timeSlots = useMemo(() => data.timeSlots ?? [], [data.timeSlots]);

  const uniqueCourses = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entries) {
      const code = e.courseCode || String(e.courseId);
      if (!map.has(code)) {
        map.set(code, `${code} · ${pickLocalized(e.courseName, e.courseNameAr, language)}`);
      }
    }
    return Array.from(map.entries());
  }, [entries, language]);

  const hasBothTypes = useMemo(() => {
    const hasLec = entries.some(e => e.sessionType === 'Lecture');
    const hasSec = entries.some(e => e.sessionType === 'Section');
    return hasLec && hasSec;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter(e => {
      if (courseFilter !== 'ALL' && (e.courseCode || String(e.courseId)) !== courseFilter) return false;
      if (typeFilter !== 'ALL' && e.sessionType !== typeFilter) return false;
      return true;
    });
  }, [entries, courseFilter, typeFilter]);

  const lectureCount = entries.filter(e => e.sessionType === 'Lecture').length;
  const sectionCount = entries.filter(e => e.sessionType === 'Section').length;

  const getRoomLabel = (item: PersonalTimetableItemDto): string => {
    const name = pickLocalized(item.roomName, item.roomNameAr, language);
    const floor = pickLocalized(item.roomFloor, item.roomFloorAr, language);
    return floor ? `${name} · ${floor}` : name || '—';
  };

  const getInstructorLabel = (item: PersonalTimetableItemDto): string => {
    if (role === 'ta') {
      const doc = pickLocalized(item.doctorNameEn, item.doctorNameAr, language);
      return doc ? `${isAr ? 'د. ' : ''}${doc}` : '—';
    }
    const inst = pickLocalized(item.instructorNameEn, item.instructorNameAr, language);
    if (inst) return inst;
    if (item.sessionType === 'Section') {
      return (
        pickLocalized(item.teachingAssistantNameEn, item.teachingAssistantNameAr, language) ||
        pickLocalized(item.doctorNameEn, item.doctorNameAr, language) ||
        '—'
      );
    }
    return pickLocalized(item.doctorNameEn, item.doctorNameAr, language) || '—';
  };

  const getSectionTags = (item: PersonalTimetableItemDto) => {
    if (item.sections && item.sections.length > 0) return item.sections;
    if (item.sectionName) return [{ sectionId: item.sectionId ?? 0, sectionName: item.sectionName }];
    return [];
  };

  const renderSessionCard = (item: PersonalTimetableItemDto, compact = false) => {
    const isLecture = item.sessionType === 'Lecture';
    const sectionTags = getSectionTags(item);
    const sessionTypeLabel =
      pickLocalized(item.sessionTypeLabelEn, item.sessionTypeLabelAr, language) ||
      (isLecture ? (isAr ? 'محاضرة' : 'Lecture') : isAr ? 'سكشن' : 'Section');

    return (
      <div
        key={item.timetableEntryId}
        data-timetable-entry-id={item.timetableEntryId}
        data-course-offering-id={item.courseOfferingId}
        onClick={() => setSelectedItem(item)}
        className={`rounded-lg border cursor-pointer transition-all hover:shadow-md ${
          compact ? 'p-2.5' : 'p-3.5'
        } ${
          isLecture
            ? 'border-l-4 border-l-sky-500 border-slate-200 dark:border-slate-700 bg-sky-50/40 dark:bg-sky-950/20'
            : 'border-l-4 border-l-indigo-500 border-slate-200 dark:border-slate-700 bg-indigo-50/40 dark:bg-indigo-950/20'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 flex-wrap mb-1">
          <span className={`badge text-[10px] ${isLecture ? 'badge-primary' : 'badge-info'}`}>
            {item.courseCode} · {sessionTypeLabel}
          </span>
          <span className="text-[11px] font-mono muted">
            {formatTimeRange(item.startTime, item.endTime, language)}
          </span>
        </div>

        <div className="font-semibold text-xs sm:text-sm leading-snug">
          {pickLocalized(item.courseName, item.courseNameAr, language)}
        </div>

        {sectionTags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {sectionTags.map(sec => (
              <span key={`${sec.sectionId}-${sec.sectionName}`} className="badge badge-info text-[10px]">
                {sec.sectionName || `#${sec.sectionId}`}
              </span>
            ))}
            {sectionTags.length > 1 && (
              <span className="badge badge-neutral text-[10px]">
                {isAr ? 'سكشن مشترك' : 'Shared'}
              </span>
            )}
          </div>
        )}

        <div className="text-[11px] muted mt-1.5 space-y-0.5">
          <div className="flex items-center gap-1">
            <Icon name="building" size="sm" />
            <span className="truncate">{getRoomLabel(item)}</span>
          </div>
          {role !== 'doctor' && (
            <div className="flex items-center gap-1">
              <Icon name="user" size="sm" />
              <span className="truncate">
                {role === 'ta' ? (isAr ? 'الدكتور: ' : 'Doctor: ') : ''}
                {getInstructorLabel(item)}
              </span>
            </div>
          )}
          {role === 'doctor' && (item.targetLevelNameEn || item.targetLevelNameAr) && (
            <div className="flex items-center gap-1">
              <Icon name="layers" size="sm" />
              <span className="truncate">{pickLocalized(item.targetLevelNameEn, item.targetLevelNameAr, language)}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* KPI Overview Strip (sourced directly from backend WeeklyTimetableDto) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'الفصل الدراسي' : 'Semester'}</span>
            <span className="kpi-ico primary"><Icon name="calendar" size="sm" /></span>
          </div>
          <div className="text-base font-bold mt-1">{data.semesterName || '—'}</div>
          <div className="kpi-meta">
            {pickLocalized(data.ownerNameEn, data.ownerNameAr, language)}
            {data.ownerLevelNameEn || data.ownerLevelNameAr
              ? ` · ${pickLocalized(data.ownerLevelNameEn, data.ownerLevelNameAr, language)}`
              : ''}
          </div>
        </div>

        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'إجمالي الحصص الأسبوعية' : 'Weekly Sessions'}</span>
            <span className="kpi-ico info"><Icon name="grid" size="sm" /></span>
          </div>
          <div className="kpi-value">{data.totalWeeklySessions}</div>
          <div className="kpi-meta">
            {role === 'student'
              ? isAr
                ? `${lectureCount} محاضرة · ${sectionCount} سكشن`
                : `${lectureCount} lectures · ${sectionCount} sections`
              : role === 'doctor'
              ? isAr
                ? 'محاضرات أسبوعية مجدولة'
                : 'Scheduled weekly lectures'
              : isAr
              ? 'سكاشن ومعامل مسندة'
              : 'Assigned section sessions'}
          </div>
        </div>

        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'إجمالي الساعات الأسبوعية' : 'Total Weekly Hours'}</span>
            <span className="kpi-ico success"><Icon name="clock" size="sm" /></span>
          </div>
          <div className="kpi-value">{Number(data.totalWeeklyHours).toFixed(1)}</div>
          <div className="kpi-meta">{isAr ? 'ساعة فعلية أسبوعياً' : 'Contact hours / week'}</div>
        </div>

        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'أيام الدراسة' : 'Active Days'}</span>
            <span className="kpi-ico warn"><Icon name="layers" size="sm" /></span>
          </div>
          <div className="kpi-value">
            {days.filter(d => entries.some(e => (e.dayOfWeek || '').toLowerCase() === d.toLowerCase())).length}
          </div>
          <div className="kpi-meta">
            {isAr ? `من أصل ${days.length} يوم في الجدول` : `Out of ${days.length} timetable days`}
          </div>
        </div>
      </div>

      {/* Filters & View Switcher */}
      <div className="card card-pad flex items-center justify-between flex-wrap gap-3 no-print">
        <div className="flex items-center gap-3 flex-wrap">
          {uniqueCourses.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs muted font-semibold">{isAr ? 'المقرر:' : 'Course:'}</span>
              <select
                className="select text-xs"
                value={courseFilter}
                onChange={e => setCourseFilter(e.target.value)}
              >
                <option value="ALL">
                  {isAr ? `كل المقررات (${entries.length})` : `All Courses (${entries.length})`}
                </option>
                {uniqueCourses.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasBothTypes && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={`btn btn-xs ${typeFilter === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTypeFilter('ALL')}
              >
                {isAr ? 'الكل' : 'All'}
              </button>
              <button
                type="button"
                className={`btn btn-xs ${typeFilter === 'Lecture' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTypeFilter('Lecture')}
              >
                {isAr ? 'محاضرات' : 'Lectures'}
              </button>
              <button
                type="button"
                className={`btn btn-xs ${typeFilter === 'Section' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTypeFilter('Section')}
              >
                {isAr ? 'سكاشن' : 'Sections'}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="tabs">
            <button
              type="button"
              className={`tab ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <Icon name="grid" size="sm" /> {isAr ? 'الشبكة الأسبوعية' : 'Weekly Grid'}
            </button>
            <button
              type="button"
              className={`tab ${viewMode === 'agenda' ? 'active' : ''}`}
              onClick={() => setViewMode('agenda')}
            >
              <Icon name="list" size="sm" /> {isAr ? 'عرض الأيام' : 'Day Agenda'}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => window.print()}
            title={isAr ? 'طباعة الجدول' : 'Print Timetable'}
          >
            <Icon name="printer" size="sm" />
          </button>
        </div>
      </div>

      {/* Empty state if zero sessions */}
      {entries.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="calendar" size="lg" />
          </div>
          <h3>{isAr ? 'لا توجد حصص مجدولة حالياً' : 'No Sessions Scheduled Yet'}</h3>
          <p className="text-sm muted">
            {role === 'student'
              ? isAr
                ? 'لم يتم نشر جدول لمقرراتك المسجلة في هذا الفصل الدراسي بعد (المقررات المنسحب منها لا تظهر هنا).'
                : 'No timetable sessions have been published for your active enrollments in this semester yet (withdrawn courses are excluded).'
              : role === 'doctor'
              ? isAr
                ? 'لا توجد محاضرات مجدولة لك في هذا الفصل الدراسي حتى الآن.'
                : 'No lectures have been scheduled for your offerings in this semester yet.'
              : isAr
              ? 'لا توجد سكاشن مجدولة لك في هذا الفصل الدراسي حتى الآن.'
              : 'No practical section sessions have been scheduled for your assigned sections yet.'}
          </p>
        </div>
      ) : viewMode === 'grid' && timeSlots.length > 0 && days.length > 0 ? (
        /* Matrix Grid driven strictly by API `timeSlots` x `days` */
        <div className="card overflow-x-auto">
          <table className="table w-full" style={{ minWidth: '760px' }}>
            <thead>
              <tr>
                <th style={{ width: '135px' }}>{isAr ? 'الفترة الزمنية' : 'Time Slot'}</th>
                {days.map(day => {
                  const sampleEntry = entries.find(e => (e.dayOfWeek || '').toLowerCase() === day.toLowerCase());
                  return (
                    <th key={day} className="text-center">
                      {getDayLabel(day, language, sampleEntry?.dayOfWeekAr)}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map((slot, slotIdx) => (
                <tr key={`${slot.startTime}-${slot.endTime}-${slotIdx}`}>
                  <td className="align-top font-mono text-xs whitespace-nowrap bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="font-semibold">{formatTimeRange(slot.startTime, slot.endTime, language)}</div>
                    <div className="text-[10px] muted mt-0.5">
                      {slot.durationMinutes} {isAr ? 'دقيقة' : 'min'}
                    </div>
                  </td>
                  {days.map(day => {
                    const matches = filteredEntries.filter(
                      e =>
                        (e.dayOfWeek || '').toLowerCase() === day.toLowerCase() &&
                        e.startTime === slot.startTime &&
                        e.endTime === slot.endTime
                    );
                    return (
                      <td key={`${day}-${slotIdx}`} className="align-top p-2" style={{ minWidth: '170px' }}>
                        {matches.length === 0 ? (
                          <div className="text-center text-[11px] muted py-4 opacity-40">—</div>
                        ) : (
                          <div className="space-y-2">{matches.map(m => renderSessionCard(m, true))}</div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Day Agenda View (respects exact API `days` order) */
        <div className="space-y-4">
          {days.map(day => {
            const dayItems = filteredEntries.filter(
              e => (e.dayOfWeek || '').toLowerCase() === day.toLowerCase()
            );
            const sampleAr = dayItems[0]?.dayOfWeekAr;
            return (
              <div key={day} className="card card-pad space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
                  <h3 className="font-bold text-sm">{getDayLabel(day, language, sampleAr)}</h3>
                  <span className="badge badge-neutral text-xs">
                    {dayItems.length} {isAr ? 'حصة' : dayItems.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                {dayItems.length === 0 ? (
                  <p className="text-xs muted py-2">{isAr ? 'لا توجد حصص مجدولة في هذا اليوم.' : 'No sessions scheduled on this day.'}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {dayItems.map(item => renderSessionCard(item, false))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Session Details Modal */}
      <Modal
        open={selectedItem !== null}
        onClose={() => setSelectedItem(null)}
        title={
          selectedItem
            ? `${selectedItem.courseCode} · ${pickLocalized(selectedItem.courseName, selectedItem.courseNameAr, language)}`
            : ''
        }
        subtitle={
          selectedItem
            ? `${pickLocalized(selectedItem.sessionTypeLabelEn, selectedItem.sessionTypeLabelAr, language) || selectedItem.sessionType} · ${getDayLabel(selectedItem.dayOfWeek, language, selectedItem.dayOfWeekAr)}`
            : undefined
        }
        icon="calendar"
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedItem(null)}>
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        }
      >
        {selectedItem && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] muted">{isAr ? 'اليوم والوقت' : 'Day & Time'}</div>
                <div className="font-semibold mt-0.5">
                  {getDayLabel(selectedItem.dayOfWeek, language, selectedItem.dayOfWeekAr)}
                </div>
                <div className="text-xs font-mono muted">
                  {formatTimeRange(selectedItem.startTime, selectedItem.endTime, language)} ({selectedItem.durationMinutes}{' '}
                  {isAr ? 'دقيقة' : 'min'})
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] muted">{isAr ? 'القاعة والمكان' : 'Room & Floor'}</div>
                <div className="font-semibold mt-0.5">
                  {pickLocalized(selectedItem.roomName, selectedItem.roomNameAr, language) || '—'}
                </div>
                <div className="text-xs muted">
                  {pickLocalized(selectedItem.roomFloor, selectedItem.roomFloorAr, language) || selectedItem.roomType || '—'}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] muted">{isAr ? 'دكتور المقرر' : 'Course Doctor'}</div>
                <div className="font-semibold mt-0.5">
                  {pickLocalized(selectedItem.doctorNameEn, selectedItem.doctorNameAr, language) || '—'}
                </div>
              </div>

              {(selectedItem.teachingAssistantNameEn || selectedItem.teachingAssistantNameAr) && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] muted">{isAr ? 'المعيد المسؤول' : 'Teaching Assistant'}</div>
                  <div className="font-semibold mt-0.5">
                    {pickLocalized(selectedItem.teachingAssistantNameEn, selectedItem.teachingAssistantNameAr, language)}
                  </div>
                </div>
              )}
            </div>

            {getSectionTags(selectedItem).length > 0 && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] muted mb-1">{isAr ? 'السكاشن المشمولة' : 'Included Section(s)'}</div>
                <div className="flex flex-wrap gap-1.5">
                  {getSectionTags(selectedItem).map(sec => (
                    <span key={`${sec.sectionId}-${sec.sectionName}`} className="badge badge-info text-xs">
                      {sec.sectionName || `#${sec.sectionId}`}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] muted pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>
                {isAr ? 'معرّف الحصة المرجعي:' : 'Timetable Entry ID:'}{' '}
                <code className="font-mono">#{selectedItem.timetableEntryId}</code>
              </span>
              {selectedItem.targetLevelNameEn || selectedItem.targetLevelNameAr ? (
                <span>{pickLocalized(selectedItem.targetLevelNameEn, selectedItem.targetLevelNameAr, language)}</span>
              ) : null}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
