/**
 * Student Personal Weekly Timetable — Phase 4 Module D
 *
 * 100% Live Backend Integration (Zero fakeApi / zero static data):
 * - GET /api/students/me/timetable
 *
 * Displays lectures and assigned section sessions for active (non-withdrawn) enrollments,
 * driven strictly by `WeeklyTimetableDto` (`days`, `timeSlots`, `entries`).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { WeeklyTimetableDto } from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { WeeklyTimetableGrid } from '../../components/common/WeeklyTimetableGrid';
import { useAuth } from '../../context/AuthContext';

export const StudentTimetable: React.FC = () => {
  const { language } = useAuth();
  const isAr = language === 'ar';

  const [timetable, setTimetable] = useState<WeeklyTimetableDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.timetable.student.getMine();
      setTimetable(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load your weekly timetable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.timetable.student
      .getMine()
      .then(data => {
        if (!active) return;
        setTimetable(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load your weekly timetable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <PageHead
        title="My Weekly Timetable"
        subtitle="Your live lecture and assigned section schedule from the FCAI BSU backend (withdrawn courses excluded)."
        breadcrumbs={[
          { label: 'Student Portal', href: '#/student/dashboard' },
          { label: 'Weekly Timetable' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/student/registration" className="btn btn-secondary btn-sm">
              <Icon name="bookOpen" size="sm" /> {isAr ? 'تسجيل المقررات' : 'Registration'}
            </a>
            <a href="#/student/exam-schedule" className="btn btn-secondary btn-sm">
              <Icon name="calendar" size="sm" /> {isAr ? 'جدول الامتحانات' : 'Exam Schedule'}
            </a>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => void loadTimetable()}
              disabled={loading}
            >
              <Icon name="refresh" size="sm" /> {isAr ? 'تحديث' : 'Refresh'}
            </button>
          </div>
        }
      />

      {loading ? (
        <CardSkeleton count={4} />
      ) : error ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>{isAr ? 'تعذر تحميل الجدول الدراسي' : 'Could Not Load Timetable'}</h3>
          <p className="text-sm muted">{error}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadTimetable()}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : timetable ? (
        <WeeklyTimetableGrid data={timetable} role="student" />
      ) : null}
    </div>
  );
};
