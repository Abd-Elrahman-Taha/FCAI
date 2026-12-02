/**
 * Screen 68: TA Section Enrolled Students Roster (Phase 3)
 *
 * 100% Live Backend Integration:
 * - GET    /api/teaching-assistants/me/sections
 * - GET    /api/teaching-assistants/me/sections/{id}/students
 * - DELETE /api/admin/sections/{id}/students/{enrollmentId} (TA-permitted for assigned section)
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type {
  PaginationMetadata,
  SectionStudentDto,
  TaSectionDto,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

export interface TaSectionEnrolledProps {
  sectionId?: number;
}

export const TaSectionEnrolled: React.FC<TaSectionEnrolledProps> = ({ sectionId }) => {
  const { showToast, language } = useAuth();

  const [sections, setSections] = useState<TaSectionDto[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<number | null>(sectionId ?? null);

  const [students, setStudents] = useState<SectionStudentDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyEnrollmentId, setBusyEnrollmentId] = useState<number | null>(null);

  useEffect(() => {
    if (sectionId) setSelectedSectionId(sectionId);
  }, [sectionId]);

  const loadRoster = useCallback(async (secId: number, p = 1, q = '') => {
    setLoadingRoster(true);
    setError(null);
    try {
      const res = await api.sections.ta.getMySectionStudents(secId, {
        Search: q.trim() || undefined,
        Page: p,
        PageSize: 20,
      });
      setStudents(res.items ?? []);
      setMeta(res.meta ?? null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load section students.');
    } finally {
      setLoadingRoster(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.sections.ta
      .listMine({ Page: 1, PageSize: 100 })
      .then(res => {
        if (cancelled) return;
        const list = res.items ?? [];
        setSections(list);
        if (!sectionId && list.length > 0) {
          setSelectedSectionId(prev => prev ?? list[0].id);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load your sections.');
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sectionId]);

  useEffect(() => {
    if (!selectedSectionId) return;
    setSearch('');
    setPage(1);
    void loadRoster(selectedSectionId, 1, '');
  }, [selectedSectionId, loadRoster]);

  const { filteredItems: visibleStudents, triggerImmediateSearch } = useSmartSearch({
    items: students,
    query: search,
    clientFilter: (s, q) =>
      (s.studentCode ?? '').toLowerCase().includes(q) ||
      (s.studentNameEn ?? '').toLowerCase().includes(q) ||
      (s.studentNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      if (!selectedSectionId) return;
      setPage(1);
      void loadRoster(selectedSectionId, 1, q);
    },
  });

  const handleRemoveFromSection = async (enrollmentId: number) => {
    if (!selectedSectionId) return;
    setBusyEnrollmentId(enrollmentId);
    try {
      const res = await api.sections.admin.removeStudent(selectedSectionId, enrollmentId);
      showToast('Student Unassigned', res.message, 'success');
      await loadRoster(selectedSectionId, page, search);
    } catch (err: unknown) {
      showToast('Action Failed', err instanceof Error ? err.message : 'Could not remove student.', 'error');
    } finally {
      setBusyEnrollmentId(null);
    }
  };

  if (loadingInit) return <CardSkeleton count={4} />;

  const activeSection = sections.find(s => s.id === selectedSectionId) ?? null;

  return (
    <div className="space-y-6">
      <PageHead
        title={activeSection ? `Section Roster · ${activeSection.name}` : 'Section Enrolled Students'}
        subtitle={
          activeSection
            ? `${activeSection.courseCode} · ${pickLocalized(activeSection.courseName, activeSection.courseNameAr, language)} · ${activeSection.semesterName}`
            : 'Inspect and manage students assigned to your practical lab sections.'
        }
        breadcrumbs={[
          { label: 'TA Portal', href: '#/ta/dashboard' },
          { label: 'Assigned Sections', href: '#/ta/sections' },
          { label: 'Section Roster' },
        ]}
      />

      {sections.length === 0 && !selectedSectionId ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="users" size="lg" />
          </div>
          <h3>No Assigned Sections</h3>
          <p className="text-sm muted">You do not have any sections assigned yet for this semester.</p>
        </div>
      ) : (
        <>
          <div className="card card-pad">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="field">
                <label className="label">Assigned Section</label>
                <select
                  className="select"
                  value={selectedSectionId ?? ''}
                  onChange={e => setSelectedSectionId(e.target.value ? Number(e.target.value) : null)}
                >
                  {sections.map(sec => (
                    <option key={sec.id} value={sec.id}>
                      {sec.courseCode} · {sec.name} ({sec.studentsCount}/{sec.maxCapacity})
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
              <div className="flex justify-end">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => triggerImmediateSearch()}>
                  <Icon name="search" size="sm" /> Search
                </button>
              </div>
            </div>
          </div>

          {activeSection && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card card-pad">
                <div className="text-xs muted font-semibold">Students Assigned</div>
                <div className="text-2xl font-bold mt-1">
                  {activeSection.studentsCount} / {activeSection.maxCapacity}
                </div>
              </div>
              <div className="card card-pad">
                <div className="text-xs muted font-semibold">Free Seats</div>
                <div className="text-2xl font-bold mt-1">{activeSection.freeSeats}</div>
              </div>
              <div className="card card-pad">
                <div className="text-xs muted font-semibold">Lead Doctor</div>
                <div className="text-lg font-bold mt-1">
                  {pickLocalized(activeSection.doctorNameEn, activeSection.doctorNameAr, language)}
                </div>
              </div>
            </div>
          )}

          {loadingRoster ? (
            <CardSkeleton count={3} />
          ) : error ? (
            <div className="card card-pad state">
              <div className="state-art danger">
                <Icon name="alertCircle" size="lg" />
              </div>
              <h3>Could not load section roster</h3>
              <p className="text-sm muted">{error}</p>
            </div>
          ) : visibleStudents.length === 0 ? (
            <div className="card card-pad state">
              <div className="state-art">
                <Icon name="users" size="lg" />
              </div>
              <h3>No Students in This Section</h3>
              <p className="text-sm muted">No students match the current filter.</p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="card-head">
                <h3>
                  Section Roster{' '}
                  <span className="text-xs muted font-normal">
                    ({meta?.totalCount ?? visibleStudents.length} students)
                  </span>
                </h3>
              </div>
              <div className="table-responsive">
                <table className="table w-full">
                  <thead>
                    <tr>
                      <th>Student Code</th>
                      <th>Student Name</th>
                      <th>Enrolled At</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleStudents.map(st => (
                      <tr key={st.enrollmentId}>
                        <td className="mono font-medium">{st.studentCode}</td>
                        <td className="font-semibold">
                          {pickLocalized(st.studentNameEn, st.studentNameAr, language)}
                        </td>
                        <td className="text-xs muted">
                          {formatDateTimeLocalized(st.enrollmentDate, language)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            disabled={busyEnrollmentId === st.enrollmentId}
                            onClick={() => void handleRemoveFromSection(st.enrollmentId)}
                          >
                            {busyEnrollmentId === st.enrollmentId ? 'Removing…' : 'Unassign Section'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {meta && meta.totalPages > 1 && selectedSectionId && (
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
                        void loadRoster(selectedSectionId, prev, search);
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
                        void loadRoster(selectedSectionId, next, search);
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
