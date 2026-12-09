/**
 * Teaching Assistant Personal Weekly Timetable — Phase 4 Module D
 *
 * 100% Live Backend Integration (Zero static/mock schedule or discussions):
 * - GET /api/teaching-assistants/me/timetable
 *
 * Displays the TA's assigned section sessions (including shared multi-section sessions),
 * room locations, and lead doctor details via `WeeklyTimetableDto`.
 * Preserves `timetableEntryId` for Phase 5 attendance readiness.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { WeeklyTimetableDto } from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { WeeklyTimetableGrid } from '../../components/common/WeeklyTimetableGrid';
import { useAuth } from '../../context/AuthContext';

export const TaDiscussionsSchedule: React.FC = () => {
  const { language } = useAuth();
  const isAr = language === 'ar';

  const [timetable, setTimetable] = useState<WeeklyTimetableDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.timetable.ta.getMine();
      setTimetable(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load your section timetable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.timetable.ta
      .getMine()
      .then(data => {
        if (!active) return;
        setTimetable(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load your section timetable.');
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
        title="My Section Timetable"
        subtitle="Your assigned weekly practical sections, shared multi-section labs, rooms, and course doctors."
        breadcrumbs={[
          { label: 'TA Portal', href: '#/ta/dashboard' },
          { label: 'My Timetable' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/ta/preferences" className="btn btn-secondary btn-sm">
              <Icon name="sliders" size="sm" /> {isAr ? 'رغبات المواعيد' : 'Availability Preferences'}
            </a>
            <a href="#/ta/sections" className="btn btn-secondary btn-sm">
              <Icon name="users" size="sm" /> {isAr ? 'سكاشني المسندة' : 'Assigned Sections'}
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
          <h3>{isAr ? 'تعذر تحميل جدول السكاشن' : 'Could Not Load Section Timetable'}</h3>
          <p className="text-sm muted">{error}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadTimetable()}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : timetable ? (
        <WeeklyTimetableGrid data={timetable} role="ta" />
      ) : null}
    </div>
  );
};
