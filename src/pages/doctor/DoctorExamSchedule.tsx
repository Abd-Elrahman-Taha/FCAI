/**
 * Doctor My Course Exams Page — Phase 4 Module E
 *
 * 100% Live Backend Integration (Zero static/fakeApi):
 * - GET /api/doctors/me/exam-schedule?ExamType={Midterm|Final}
 *
 * Unlike the Student endpoint, returns BOTH Draft and Published exam schedules
 * for the doctor's courses, along with full committee breakdowns and student counts.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  formatTimeRange,
  getDayLabel,
  type DoctorExamScheduleDto,
  type DoctorExamScheduleItemDto,
  type OfficialExamType,
} from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { pickLocalized } from '../../i18n/localize';

type ExamFilterTab = 'ALL' | OfficialExamType;

export const DoctorExamSchedule: React.FC = () => {
  const { language } = useAuth();
  const isAr = language === 'ar';

  const [tab, setTab] = useState<ExamFilterTab>('ALL');
  const [data, setData] = useState<DoctorExamScheduleDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadExams = useCallback(async (selectedTab: ExamFilterTab) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.examSchedules.doctor.getMine(
        selectedTab === 'ALL' ? undefined : { ExamType: selectedTab }
      );
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load your course exam schedules.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadExams(tab);
    });
    return () => {
      active = false;
    };
  }, [tab, loadExams]);

  const exams: DoctorExamScheduleItemDto[] = data?.exams ?? [];
  const publishedCount = exams.filter(e => e.isPublished).length;
  const draftCount = exams.filter(e => !e.isPublished).length;

  return (
    <div className="space-y-5">
      <PageHead
        title="My Course Exam Schedules"
        subtitle="Inspect Draft and Published official Midterm and Final exams, committee distributions, and assigned student counts for your courses."
        breadcrumbs={[
          { label: 'Doctor Portal', href: '#/doctor/dashboard' },
          { label: 'My Course Exams' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/doctor/schedule" className="btn btn-secondary btn-sm">
              <Icon name="calendar" size="sm" /> {isAr ? 'الجدول التدريسي' : 'Teaching Timetable'}
            </a>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => window.print()}
            >
              <Icon name="printer" size="sm" /> {isAr ? 'طباعة' : 'Print'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={loading}
              onClick={() => void loadExams(tab)}
            >
              <Icon name="refresh" size="sm" /> {isAr ? 'تحديث' : 'Refresh'}
            </button>
          </div>
        }
      />

      {/* Summary KPIs */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'الفصل الدراسي' : 'Semester'}</span>
              <span className="kpi-ico primary"><Icon name="calendar" size="sm" /></span>
            </div>
            <div className="text-base font-bold mt-1">{data.semesterName || '—'}</div>
            <div className="kpi-meta">{pickLocalized(data.doctorNameEn, data.doctorNameAr, language)}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'امتحانات منشورة' : 'Published Exams'}</span>
              <span className="kpi-ico success"><Icon name="checkCircle" size="sm" /></span>
            </div>
            <div className="kpi-value">{publishedCount}</div>
            <div className="kpi-meta">{isAr ? 'مرئية للطلاب الآن' : 'Visible to enrolled students'}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'امتحانات مسودة (Draft)' : 'Draft Schedules'}</span>
              <span className="kpi-ico warn"><Icon name="clock" size="sm" /></span>
            </div>
            <div className="kpi-value">{draftCount}</div>
            <div className="kpi-meta">{isAr ? 'غير منشورة للطلاب بعد' : 'Not yet published to students'}</div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="tabs no-print">
        <button type="button" className={`tab ${tab === 'ALL' ? 'active' : ''}`} onClick={() => setTab('ALL')}>
          {isAr ? 'الكل' : 'All'}
        </button>
        <button
          type="button"
          className={`tab ${tab === 'Midterm' ? 'active' : ''}`}
          onClick={() => setTab('Midterm')}
        >
          {isAr ? 'الميدتيرم (Midterm)' : 'Midterm'}
        </button>
        <button
          type="button"
          className={`tab ${tab === 'Final' ? 'active' : ''}`}
          onClick={() => setTab('Final')}
        >
          {isAr ? 'النهائي (Final)' : 'Final'}
        </button>
      </div>

      {/* Exam Cards */}
      {loading ? (
        <CardSkeleton count={3} />
      ) : error ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>{isAr ? 'تعذر تحميل جداول الامتحانات' : 'Could Not Load Course Exams'}</h3>
          <p className="text-sm muted">{error}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadExams(tab)}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : exams.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="calendar" size="lg" />
          </div>
          <h3>{isAr ? 'لا توجد امتحانات مسجلة لمقرراتك' : 'No Course Exam Schedules Found'}</h3>
          <p className="text-sm muted">
            {isAr
              ? 'لم تقم الإدارة بجدولة امتحانات رسمية لمقرراتك المطروحة في هذا الفصل بعد.'
              : 'No official Midterm or Final exam schedules have been created for your offerings yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {exams.map(exam => {
            const isOffline = exam.deliveryMode === 'Offline';
            const committees = exam.committees ?? [];
            const unassignedCount = Math.max(0, exam.totalEnrolledCount - exam.assignedStudentsCount);
            const examTypeLabel =
              pickLocalized(exam.examTypeLabelEn, exam.examTypeLabelAr, language) || exam.examType;
            const deliveryLabel =
              pickLocalized(exam.deliveryModeLabelEn, exam.deliveryModeLabelAr, language) || exam.deliveryMode;

            return (
              <div key={exam.examScheduleId} className="card card-pad space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="badge badge-primary font-mono">{exam.courseCode}</span>
                      <span className="badge badge-info">{examTypeLabel}</span>
                      <span className={`badge ${isOffline ? 'badge-neutral' : 'badge-success'}`}>
                        {deliveryLabel}
                      </span>
                      <span className={`badge ${exam.isPublished ? 'badge-success' : 'badge-warning'}`}>
                        {exam.isPublished
                          ? isAr
                            ? 'منشور'
                            : 'Published'
                          : isAr
                          ? 'مسودة (Draft)'
                          : 'Draft'}
                      </span>
                    </div>
                    <h3 className="font-bold text-base">
                      {pickLocalized(exam.courseName, exam.courseNameAr, language)}
                    </h3>
                  </div>

                  <div className="text-right text-xs font-mono space-y-0.5">
                    <div className="font-semibold">
                      {exam.examDate} · {getDayLabel(exam.dayOfWeek, language, exam.dayOfWeekAr)}
                    </div>
                    <div className="muted">
                      {formatTimeRange(exam.startTime, exam.endTime, language)} ({exam.durationMinutes}{' '}
                      {isAr ? 'دقيقة' : 'min'})
                    </div>
                  </div>
                </div>

                {/* Enrolled & Assigned Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="muted">{isAr ? 'إجمالي المسجلين' : 'Enrolled Students'}</div>
                    <div className="font-bold text-sm mt-0.5">{exam.totalEnrolledCount}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="muted">{isAr ? 'الموزعون على لجان' : 'Assigned to Committees'}</div>
                    <div className="font-bold text-sm mt-0.5">{isOffline ? exam.assignedStudentsCount : '—'}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="muted">{isAr ? 'غير موزعين' : 'Unassigned'}</div>
                    <div className={`font-bold text-sm mt-0.5 ${isOffline && unassignedCount > 0 ? 'text-amber-600' : ''}`}>
                      {isOffline ? unassignedCount : '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="muted">{isAr ? 'عدد اللجان' : 'Committees'}</div>
                    <div className="font-bold text-sm mt-0.5">{isOffline ? committees.length : 'Online'}</div>
                  </div>
                </div>

                {/* Committee Breakdown (Offline Only) */}
                {isOffline ? (
                  committees.length > 0 ? (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide muted">
                        {isAr ? 'تفاصيل اللجان والأماكن' : 'Committee Breakdown & Locations'}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {committees.map(c => (
                          <div
                            key={c.id}
                            className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-sm">
                                {isAr ? `لجنة #${c.committeeNumber}` : `Committee #${c.committeeNumber}`}
                              </strong>
                              <span className="badge badge-info font-mono text-[10px]">
                                {c.assignedStudentsCount} / {c.maxCapacity}
                              </span>
                            </div>
                            <div className="font-medium">
                              {pickLocalized(c.placeEn, c.placeAr, language) ||
                                pickLocalized(c.lectureHallName || c.sectionRoomName, c.lectureHallNameAr || c.sectionRoomNameAr, language) ||
                                '—'}
                            </div>
                            <div className="muted flex items-center justify-between">
                              <span>
                                {pickLocalized(c.roomFloor, c.roomFloorAr, language) || '—'}
                                {c.totalSectors > 1 ? ` · ${isAr ? `قطاع ${c.sectorNumber}` : `Sector ${c.sectorNumber}`}` : ''}
                              </span>
                              <span>
                                {isAr ? `متاح: ${c.freeSeats}` : `Free: ${c.freeSeats}`}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs muted">
                      {isAr ? 'لم يتم تعريف لجان لهذا الامتحان بعد.' : 'No physical committees configured yet.'}
                    </p>
                  )
                ) : (
                  <div className="alert alert-info text-xs">
                    <Icon name="globe" size="sm" />
                    <span>
                      {isAr
                        ? 'امتحان إلكتروني — لا توجد لجان حضورية.'
                        : 'Online exam delivery — no physical examination committees apply.'}
                    </span>
                  </div>
                )}

                {exam.notes && (
                  <div className="text-xs muted border-t border-slate-200 dark:border-slate-700 pt-2">
                    <strong>{isAr ? 'ملاحظات الإدارة:' : 'Notes:'}</strong> {exam.notes}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
