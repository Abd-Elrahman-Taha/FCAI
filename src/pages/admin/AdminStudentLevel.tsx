/**
 * Admin Student Academic Level & Standing Page (Dedicated Full Page — Not a Popup)
 *
 * Connected strictly to confirmed Swagger endpoint:
 * - GET /api/admin/students/{id}/level
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { StudentAcademicStandingDto } from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';

export const AdminStudentLevel: React.FC<{ studentId: number }> = ({ studentId }) => {
  const [standing, setStanding] = useState<StudentAcademicStandingDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStanding = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.people.students.getLevel(studentId);
      setStanding(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load student academic level.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    let cancelled = false;
    api.people.students
      .getLevel(studentId)
      .then(data => {
        if (!cancelled) {
          setStanding(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load student academic level.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  return (
    <div className="space-y-6">
      <PageHead
        crumbs={[
          { label: 'Admin', href: '#/admin/dashboard' },
          { label: 'Students Directory', href: '#/admin/students' },
          { label: standing?.studentCode || `Student #${studentId}`, href: `#/admin/students/${studentId}/profile` },
          { label: 'Academic Level & Standing' },
        ]}
        title={standing ? `${standing.studentName || 'Student'} — Academic Level` : `Student #${studentId} Academic Level`}
        subtitle={
          standing
            ? `${standing.studentCode || ''} · ${standing.department || ''} · ${standing.curriculumName || 'Assigned Curriculum'}`
            : 'Live academic level calculation, degree credit progress, and requirement group breakdown.'
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/admin/students" className="btn btn-outline btn-sm">
              Back to Students
            </a>
            <a href={`#/admin/students/${studentId}/profile`} className="btn btn-primary btn-sm">
              <Icon name="user" size="sm" /> View Full Profile
            </a>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadStanding()}>
              <Icon name="refresh" size="sm" /> Refresh
            </button>
          </div>
        }
      />

      {loading ? (
        <CardSkeleton count={3} />
      ) : error || !standing ? (
        <div className="card card-pad state">
          <div className="state-art danger"><Icon name="alert" size="lg" /></div>
          <h3>Could not load student academic level</h3>
          <p className="text-sm muted">{error || 'Academic level record not found.'}</p>
          <div className="flex gap-2 mt-3">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void loadStanding()}>
              Retry
            </button>
            <a href="#/admin/students" className="btn btn-outline btn-sm">Back to Directory</a>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card card-pad">
              <span className="text-xs muted">Current Academic Level</span>
              <div className="text-2xl font-extrabold mt-1">Level {standing.level}</div>
              <div className="text-xs muted mt-1">
                {standing.levelName || '—'} {standing.levelNameAr ? `(${standing.levelNameAr})` : ''}
              </div>
            </div>
            <div className="card card-pad">
              <span className="text-xs muted">Cumulative GPA</span>
              <div className="text-2xl font-extrabold mt-1">{standing.cgpa.toFixed(2)}</div>
              <div className="text-xs muted mt-1">{standing.department || '—'}</div>
            </div>
            <div className="card card-pad">
              <span className="text-xs muted">Earned / Required Credits</span>
              <div className="text-2xl font-extrabold mt-1">
                {standing.earnedHours} / {standing.totalRequiredCredits}
              </div>
              <div className="text-xs muted mt-1">{standing.remainingHours} credits remaining</div>
            </div>
            <div className="card card-pad">
              <span className="text-xs muted">Degree Completion</span>
              <div className="text-2xl font-extrabold mt-1">{standing.percentage.toFixed(1)}%</div>
              <div className="text-xs muted mt-1">
                {standing.nextLevelNumber
                  ? `${standing.creditsToNextLevel ?? 0} cr to Level ${standing.nextLevelNumber}`
                  : 'Final Level Reached'}
              </div>
            </div>
          </div>

          {/* Overall Progress Bar */}
          <div className="card card-pad space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">Overall Curriculum Progress</h3>
                <p className="text-xs muted">{standing.curriculumName || 'Assigned Curriculum Version'}</p>
              </div>
              <span className="chip chip-primary font-mono">
                {standing.earnedHours} / {standing.totalRequiredCredits} cr ({standing.percentage.toFixed(1)}%)
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#38bdf8] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, standing.percentage))}%` }}
              />
            </div>
          </div>

          {/* Requirement Groups Breakdown */}
          <div className="card card-pad space-y-4">
            <h3 className="text-base font-bold">Requirement Group Progress</h3>
            {(standing.groups ?? []).length === 0 ? (
              <p className="text-sm muted">No requirement groups reported for this student.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(standing.groups ?? []).map((g, idx) => {
                  const pct = g.requiredHours > 0 ? Math.min(100, (g.earnedHours / g.requiredHours) * 100) : 0;
                  return (
                    <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-sm gap-2">
                        <div>
                          <b className="font-mono">{g.groupCode}</b> · {g.groupName}
                        </div>
                        <span className="font-mono text-xs font-semibold">
                          {g.earnedHours} / {g.requiredHours} cr
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-[#38bdf8]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs muted">
                        <span dir="rtl">{g.groupNameAr || ''}</span>
                        <span>{g.remainingHours} cr remaining</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Required Non-Credit Courses */}
          {(standing.requiredNonCreditCourses ?? []).length > 0 && (
            <div className="card card-pad space-y-3">
              <h3 className="text-base font-bold">Required Non-Credit Courses</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(standing.requiredNonCreditCourses ?? []).map(nc => (
                  <div
                    key={nc.courseId}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-sm"
                  >
                    <div>
                      <b className="font-mono">{nc.courseCode}</b> · {nc.courseName}
                      {nc.courseNameAr && <div className="text-xs muted" dir="rtl">{nc.courseNameAr}</div>}
                    </div>
                    <span className="chip">{nc.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
