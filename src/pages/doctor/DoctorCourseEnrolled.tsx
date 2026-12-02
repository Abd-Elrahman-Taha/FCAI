/**
 * Screen 44: Doctor Enrolled Students Roster (Phase 3)
 *
 * 100% Live Backend Integration:
 * - GET /api/doctor/course-offerings
 * - GET /api/doctor/course-offerings/{id}
 * - GET /api/doctor/course-offerings/{id}/students
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type {
  CourseOfferingListItemDto,
  DoctorOfferingDto,
  OfferingStudentDto,
  PaginationMetadata,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

export interface DoctorCourseEnrolledProps {
  offeringId?: number;
}

export const DoctorCourseEnrolled: React.FC<DoctorCourseEnrolledProps> = ({ offeringId }) => {
  const { language } = useAuth();

  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [selectedOfferingId, setSelectedOfferingId] = useState<number | null>(offeringId ?? null);
  const [offeringDetail, setOfferingDetail] = useState<DoctorOfferingDto | null>(null);

  const [students, setStudents] = useState<OfferingStudentDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [sectionFilter, setSectionFilter] = useState('');
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (offeringId) setSelectedOfferingId(offeringId);
  }, [offeringId]);

  const loadRoster = useCallback(
    async (
      offId: number,
      p = 1,
      secId = '',
      unassigned = false,
      q = ''
    ) => {
      setLoadingRoster(true);
      setError(null);
      try {
        const res = await api.courseOfferings.doctor.getStudents(offId, {
          SectionId: secId ? Number(secId) : undefined,
          UnassignedOnly: unassigned || undefined,
          Search: q.trim() || undefined,
          Page: p,
          PageSize: 20,
        });
        setStudents(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load enrolled students.');
      } finally {
        setLoadingRoster(false);
      }
    },
    []
  );

  // Load doctor's offerings list first
  useEffect(() => {
    let cancelled = false;
    api.courseOfferings.doctor
      .list({ Page: 1, PageSize: 100 })
      .then(res => {
        if (cancelled) return;
        const list = res.items ?? [];
        setOfferings(list);
        if (!offeringId && list.length > 0) {
          setSelectedOfferingId(prev => prev ?? list[0].id);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load offerings.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [offeringId]);

  // Whenever selectedOfferingId changes, load offering detail (for sections) + student roster
  useEffect(() => {
    if (!selectedOfferingId) return;
    let cancelled = false;
    setSectionFilter('');
    setUnassignedOnly(false);
    setSearch('');
    setPage(1);

    api.courseOfferings.doctor
      .getById(selectedOfferingId)
      .then(d => {
        if (!cancelled) setOfferingDetail(d);
      })
      .catch(() => {
        if (!cancelled) setOfferingDetail(null);
      });

    void loadRoster(selectedOfferingId, 1, '', false, '');

    return () => {
      cancelled = true;
    };
  }, [selectedOfferingId, loadRoster]);

  const { filteredItems: visibleStudents, triggerImmediateSearch } = useSmartSearch({
    items: students,
    query: search,
    clientFilter: (s, q) =>
      (s.studentCode ?? '').toLowerCase().includes(q) ||
      (s.fullNameEn ?? '').toLowerCase().includes(q) ||
      (s.fullNameAr ?? '').toLowerCase().includes(q) ||
      (s.sectionName ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      if (!selectedOfferingId) return;
      setPage(1);
      void loadRoster(selectedOfferingId, 1, sectionFilter, unassignedOnly, q);
    },
  });

  if (loadingInit) return <CardSkeleton count={4} />;

  return (
    <div className="space-y-6">
      <PageHead
        title={
          offeringDetail
            ? `Enrolled Students · ${offeringDetail.courseCode}`
            : 'Enrolled Students Roster'
        }
        subtitle={
          offeringDetail
            ? `${pickLocalized(offeringDetail.courseName, offeringDetail.courseNameAr, language)} · ${offeringDetail.semesterName} · ${offeringDetail.enrolledCount} enrolled`
            : 'Inspect live enrolled students across your assigned course offerings and filter by lab section.'
        }
        breadcrumbs={[
          { label: 'Doctor Portal', href: '#/doctor/dashboard' },
          { label: 'Course Offerings', href: '#/doctor/offerings' },
          { label: 'Enrolled Students' },
        ]}
      />

      {offerings.length === 0 && !selectedOfferingId ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="users" size="lg" />
          </div>
          <h3>No Course Offerings Assigned</h3>
          <p className="text-sm muted">Once you are assigned to a course offering, its student roster will appear here.</p>
        </div>
      ) : (
        <>
          <div className="card card-pad">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div className="field">
                <label className="label">Course Offering</label>
                <select
                  className="select"
                  value={selectedOfferingId ?? ''}
                  onChange={e => setSelectedOfferingId(e.target.value ? Number(e.target.value) : null)}
                >
                  {offerings.map(o => (
                    <option key={o.id} value={o.id}>
                      {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} ({o.enrolledCount})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label">Section Filter</label>
                <select
                  className="select"
                  value={sectionFilter}
                  disabled={unassignedOnly}
                  onChange={e => {
                    const nextSec = e.target.value;
                    setSectionFilter(nextSec);
                    setPage(1);
                    if (selectedOfferingId) void loadRoster(selectedOfferingId, 1, nextSec, unassignedOnly, search);
                  }}
                >
                  <option value="">All Sections</option>
                  {(offeringDetail?.sections ?? []).map(sec => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} ({sec.studentsCount}/{sec.maxCapacity})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label">Search Student</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Student code or name..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') triggerImmediateSearch();
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={unassignedOnly}
                    onChange={e => {
                      const checked = e.target.checked;
                      setUnassignedOnly(checked);
                      if (checked) setSectionFilter('');
                      setPage(1);
                      if (selectedOfferingId) {
                        void loadRoster(selectedOfferingId, 1, checked ? '' : sectionFilter, checked, search);
                      }
                    }}
                  />
                  Unassigned only
                </label>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => triggerImmediateSearch()}>
                  Search
                </button>
              </div>
            </div>
          </div>

          {loadingRoster ? (
            <CardSkeleton count={3} />
          ) : error ? (
            <div className="card card-pad state">
              <div className="state-art danger">
                <Icon name="alertCircle" size="lg" />
              </div>
              <h3>Could not load roster</h3>
              <p className="text-sm muted">{error}</p>
            </div>
          ) : visibleStudents.length === 0 ? (
            <div className="card card-pad state">
              <div className="state-art">
                <Icon name="users" size="lg" />
              </div>
              <h3>No Enrolled Students Found</h3>
              <p className="text-sm muted">No students match the selected filters for this offering.</p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="card-head">
                <h3>
                  Enrolled Students{' '}
                  <span className="text-xs muted font-normal">
                    ({meta?.totalCount ?? visibleStudents.length} total)
                  </span>
                </h3>
              </div>
              <div className="table-responsive">
                <table className="table w-full">
                  <thead>
                    <tr>
                      <th>Student Code</th>
                      <th>Student Name</th>
                      <th>Assigned Section</th>
                      <th>Enrollment Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleStudents.map(st => (
                      <tr key={st.enrollmentId}>
                        <td className="mono font-medium">{st.studentCode}</td>
                        <td className="font-semibold">
                          {pickLocalized(st.fullNameEn, st.fullNameAr, language)}
                        </td>
                        <td>
                          {st.sectionName ? (
                            <span className="chip chip-primary text-xs">{st.sectionName}</span>
                          ) : (
                            <span className="chip chip-warning text-xs">Unassigned</span>
                          )}
                        </td>
                        <td className="text-xs muted">
                          {formatDateTimeLocalized(st.enrollmentDate, language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {meta && meta.totalPages > 1 && selectedOfferingId && (
                <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs muted">
                    Page {meta.pageIndex} of {meta.totalPages} ({meta.totalCount} students)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      disabled={meta.pageIndex <= 1}
                      onClick={() => {
                        const prev = Math.max(1, page - 1);
                        setPage(prev);
                        void loadRoster(selectedOfferingId, prev, sectionFilter, unassignedOnly, search);
                      }}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      disabled={meta.pageIndex >= meta.totalPages}
                      onClick={() => {
                        const next = page + 1;
                        setPage(next);
                        void loadRoster(selectedOfferingId, next, sectionFilter, unassignedOnly, search);
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
