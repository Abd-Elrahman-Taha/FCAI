/**
 * Doctor Personal Weekly Teaching Timetable — Phase 4 Module D
 *
 * 100% Live Backend Integration (Zero fakeApi / zero static data):
 * - GET /api/doctors/me/timetable
 *
 * Displays the doctor's scheduled lectures using `WeeklyTimetableDto` (`days`, `timeSlots`, `entries`).
 * Preserves `timetableEntryId` in data flow for Phase 5 readiness (no Phase 5 QR actions here).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { WeeklyTimetableDto } from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { WeeklyTimetableGrid } from '../../components/common/WeeklyTimetableGrid';
import { useAuth } from '../../context/AuthContext';

export const DoctorSchedule: React.FC = () => {
  const { language } = useAuth();
  const isAr = language === 'ar';

  const [timetable, setTimetable] = useState<WeeklyTimetableDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.timetable.doctor.getMine();
      setTimetable(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load your teaching timetable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.timetable.doctor
      .getMine()
      .then(data => {
        if (!active) return;
        setTimetable(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load your teaching timetable.');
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
        title="My Teaching Timetable"
        subtitle="Your scheduled weekly lectures, lecture halls, and time slots from the FCAI BSU backend."
        breadcrumbs={[
          { label: 'Doctor Portal', href: '#/doctor/dashboard' },
          { label: 'My Timetable' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/doctor/preferences" className="btn btn-secondary btn-sm">
              <Icon name="sliders" size="sm" /> {isAr ? 'رغبات المواعيد' : 'Availability Preferences'}
            </a>
            <a href="#/doctor/exam-schedule" className="btn btn-secondary btn-sm">
              <Icon name="calendar" size="sm" /> {isAr ? 'امتحانات مقرراتي' : 'Course Exams'}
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
          <h3>{isAr ? 'تعذر تحميل الجدول التدريسي' : 'Could Not Load Teaching Timetable'}</h3>
          <p className="text-sm muted">{error}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadTimetable()}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : timetable ? (
        <WeeklyTimetableGrid data={timetable} role="doctor" />
      ) : null}
    </div>
  );
};
