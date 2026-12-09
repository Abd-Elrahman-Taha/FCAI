/**
 * Student Personal Official Exam Schedule — Phase 4 Module E
 *
 * 100% Live Backend Integration (Zero fakeApi / zero static data):
 * - GET /api/students/me/exam-schedule?ExamType={Midterm|Final}
 *
 * Contract Guarantees:
 * - Only published exams for active (non-withdrawn) enrollments are returned by the backend.
 * - Uses backend-provided `examStatus`, `examStatusLabelEn/Ar`, and `daysRemaining`
 *   (never computes countdown or status from the user's device clock).
 * - Displays committee, place, room/sector, seat order, and chair number for Offline exams;
 *   hides physical committee & chair info for Online exams.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import {
  formatTimeRange,
  getDayLabel,
  type OfficialExamType,
  type StudentExamScheduleDto,
  type StudentExamScheduleItemDto,
} from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { pickLocalized } from '../../i18n/localize';

type ExamFilterTab = 'ALL' | OfficialExamType;

function statusBadgeClass(status: string | null | undefined): string {
  const s = (status || '').toLowerCase();
  if (s.includes('today') || s.includes('progress') || s.includes('ongoing')) return 'badge-warning';
  if (s.includes('complet') || s.includes('past') || s.includes('finished')) return 'badge-neutral';
  return 'badge-primary';
}

export const StudentExamSchedule: React.FC = () => {
  const { language } = useAuth();
  const isAr = language === 'ar';

  const [tab, setTab] = useState<ExamFilterTab>('ALL');
  const [data, setData] = useState<StudentExamScheduleDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadExams = useCallback(async (selectedTab: ExamFilterTab) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.examSchedules.student.getMine(
        selectedTab === 'ALL' ? undefined : { ExamType: selectedTab }
      );
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load your official exam schedule.');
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

  const exams: StudentExamScheduleItemDto[] = data?.exams ?? [];
  const midtermCount = exams.filter(e => e.examType === 'Midterm').length;
  const finalCount = exams.filter(e => e.examType === 'Final').length;

  return (
    <div className="space-y-5">
      <PageHead
        title="My Official Exam Schedule"
        subtitle="Published Midterm and Final exams, dates, committees, and assigned seating numbers from the FCAI BSU backend."
        breadcrumbs={[
          { label: 'Student Portal', href: '#/student/dashboard' },
          { label: 'Exam Schedule' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/student/timetable" className="btn btn-secondary btn-sm">
              <Icon name="calendar" size="sm" /> {isAr ? 'الجدول الأسبوعي' : 'Weekly Timetable'}
            </a>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => window.print()}
              title={isAr ? 'طباعة جدول الامتحانات' : 'Print Exam Schedule'}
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

      {/* Student & Semester Banner */}
      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'الفصل الدراسي' : 'Semester'}</span>
              <span className="kpi-ico primary"><Icon name="calendar" size="sm" /></span>
            </div>
            <div className="text-base font-bold mt-1">{data.semesterName || '—'}</div>
            <div className="kpi-meta">
              {pickLocalized(data.studentNameEn, data.studentNameAr, language)}
              {data.studentCode ? ` · ${data.studentCode}` : ''}
            </div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'الامتحانات المنشورة' : 'Published Exams'}</span>
              <span className="kpi-ico info"><Icon name="fileText" size="sm" /></span>
            </div>
            <div className="kpi-value">{exams.length}</div>
            <div className="kpi-meta">
              {tab === 'ALL'
                ? isAr
                  ? `${midtermCount} ميدتيرم · ${finalCount} نهائي`
                  : `${midtermCount} Midterm · ${finalCount} Final`
                : tab === 'Midterm'
                ? isAr
                  ? 'امتحانات الميدتيرم'
                  : 'Midterm exams'
                : isAr
                ? 'الامتحانات النهائية'
                : 'Final exams'}
            </div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'حالة النشر' : 'Visibility Policy'}</span>
              <span className="kpi-ico success"><Icon name="shieldCheck" size="sm" /></span>
            </div>
            <div className="text-sm font-semibold mt-1">
              {isAr ? 'الامتحانات المنشورة فقط' : 'Published Exams Only'}
            </div>
            <div className="kpi-meta">
              {isAr ? 'المقررات المنسحب منها مستبعدة تلقائياً' : 'Withdrawn enrollments are excluded'}
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs: All / Midterm / Final */}
      <div className="tabs no-print">
        <button
          type="button"
          className={`tab ${tab === 'ALL' ? 'active' : ''}`}
          onClick={() => setTab('ALL')}
        >
          {isAr ? 'جميع الامتحانات' : 'All Exams'}
        </button>
        <button
          type="button"
          className={`tab ${tab === 'Midterm' ? 'active' : ''}`}
          onClick={() => setTab('Midterm')}
        >
          {isAr ? 'امتحانات منتصف الفصل (Midterm)' : 'Midterm'}
        </button>
        <button
          type="button"
          className={`tab ${tab === 'Final' ? 'active' : ''}`}
          onClick={() => setTab('Final')}
        >
          {isAr ? 'الامتحانات النهائية (Final)' : 'Final'}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <CardSkeleton count={3} />
      ) : error ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>{isAr ? 'تعذر تحميل جدول الامتحانات' : 'Could Not Load Exam Schedule'}</h3>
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
          <h3>{isAr ? 'لا توجد امتحانات منشورة حالياً' : 'No Published Exams Yet'}</h3>
          <p className="text-sm muted">
            {isAr
              ? 'ستظهر مواعيد الامتحانات الرسمية ولجانك هنا فور نشرها من قبل إدارة الكلية.'
              : 'Official Midterm and Final exam schedules will appear here once published by college administration.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {exams.map(exam => {
            const isOffline = exam.deliveryMode === 'Offline';
            const examTypeLabel =
              pickLocalized(exam.examTypeLabelEn, exam.examTypeLabelAr, language) || exam.examType;
            const deliveryLabel =
              pickLocalized(exam.deliveryModeLabelEn, exam.deliveryModeLabelAr, language) || exam.deliveryMode;
            const statusLabel =
              pickLocalized(exam.examStatusLabelEn, exam.examStatusLabelAr, language) || exam.examStatus || '—';
            const placeLabel = pickLocalized(exam.placeEn, exam.placeAr, language);
            const roomLabel = pickLocalized(exam.roomName, exam.roomNameAr, language);
            const floorLabel = pickLocalized(exam.roomFloor, exam.roomFloorAr, language);
            const committeeLabel = pickLocalized(exam.committeeLabelEn, exam.committeeLabelAr, language);

            return (
              <div key={exam.examScheduleId} className="card card-pad flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="badge badge-primary font-mono">{exam.courseCode}</span>
                      <span className="badge badge-info">{examTypeLabel}</span>
                      <span className={`badge ${isOffline ? 'badge-neutral' : 'badge-success'}`}>
                        {deliveryLabel}
                      </span>
                    </div>
                    <span className={`badge ${statusBadgeClass(exam.examStatus)}`}>{statusLabel}</span>
                  </div>

                  {/* Course Name & Doctor */}
                  <div>
                    <h3 className="font-bold text-base leading-snug">
                      {pickLocalized(exam.courseName, exam.courseNameAr, language)}
                    </h3>
                    <p className="text-xs muted mt-0.5">
                      {isAr ? 'دكتور المقرر: ' : 'Doctor: '}
                      {pickLocalized(exam.doctorNameEn, exam.doctorNameAr, language) || '—'}
                    </p>
                  </div>

                  {/* Date, Time & Backend-Provided Days Remaining */}
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="muted">{isAr ? 'التاريخ واليوم' : 'Date & Day'}</span>
                      <strong className="font-mono">
                        {exam.examDate} · {getDayLabel(exam.dayOfWeek, language, exam.dayOfWeekAr)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="muted">{isAr ? 'الوقت والمدة' : 'Time & Duration'}</span>
                      <strong className="font-mono">
                        {formatTimeRange(exam.startTime, exam.endTime, language)} ({exam.durationMinutes}{' '}
                        {isAr ? 'د' : 'm'})
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="muted">{isAr ? 'الأيام المتبقية' : 'Days Remaining'}</span>
                      <strong>
                        {exam.daysRemaining > 0
                          ? isAr
                            ? `${exam.daysRemaining} يوم`
                            : `${exam.daysRemaining} day(s)`
                          : exam.daysRemaining === 0
                          ? isAr
                            ? 'اليوم'
                            : 'Today'
                          : isAr
                          ? 'انتهى'
                          : 'Passed'}
                      </strong>
                    </div>
                  </div>

                  {/* Physical Committee & Chair Info (ONLY for Offline exams) */}
                  {isOffline ? (
                    <div className="p-3 rounded-lg border border-indigo-200/70 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-1.5 text-xs">
                      <div className="font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                        <Icon name="building" size="sm" />
                        {isAr ? 'بيانات اللجنة والمقعد' : 'Committee & Seating Assignment'}
                      </div>
                      {exam.committeeNumber != null ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="muted">{isAr ? 'اللجنة' : 'Committee'}</span>
                            <strong>{committeeLabel || `#${exam.committeeNumber}`}</strong>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="muted">{isAr ? 'المكان / القاعة' : 'Place / Room'}</span>
                            <strong className="text-right">
                              {placeLabel || roomLabel || '—'}
                              {floorLabel ? ` (${floorLabel})` : ''}
                            </strong>
                          </div>
                          {exam.sectorNumber != null && (exam.totalSectors ?? 0) > 1 && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="muted">{isAr ? 'القطاع' : 'Sector'}</span>
                              <strong>
                                {exam.sectorNumber} / {exam.totalSectors}
                              </strong>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-indigo-200/60 dark:border-indigo-800/60">
                            <span className="muted">{isAr ? 'رقم المقعد / الكرسي' : 'Chair Number'}</span>
                            <span className="badge badge-primary font-mono text-xs">
                              {exam.chairNumber || (exam.seatOrder != null ? `#${exam.seatOrder}` : '—')}
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="muted">
                          {isAr
                            ? 'لم يتم توزيعك على لجنة بعد. راجع شؤون الطلاب إذا استمرت الحالة.'
                            : 'Committee seating assignment is pending distribution.'}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="alert alert-info text-xs">
                      <Icon name="globe" size="sm" />
                      <div>
                        <strong>{isAr ? 'امتحان إلكتروني (أونلاين)' : 'Online Exam Delivery'}</strong>
                        <p className="mt-0.5">
                          {isAr
                            ? 'لا يتطلب هذا الامتحان لجنة حضورية أو رقم مقعد في المدرج.'
                            : 'This exam is conducted online; no physical committee or chair number applies.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Optional Admin Notes */}
                  {exam.notes && (
                    <div className="text-xs muted border-t border-slate-200 dark:border-slate-700 pt-2">
                      <strong>{isAr ? 'ملاحظات:' : 'Notes:'}</strong> {exam.notes}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
