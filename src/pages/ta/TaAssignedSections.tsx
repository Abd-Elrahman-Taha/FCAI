/**
 * Teaching Assistant Assigned Sections (Phase 3)
 *
 * 100% Live Backend Integration:
 * - GET /api/teaching-assistants/me/sections
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { PaginationMetadata, TaSectionDto } from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { pickLocalized } from '../../i18n/localize';

export const TaAssignedSections: React.FC = () => {
  const { language } = useAuth();
  const { activeSemester } = useAcademic();

  const [sections, setSections] = useState<TaSectionDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadSections = useCallback(
    async (targetPage = page, q = search) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.sections.ta.listMine({
          Search: q.trim() || undefined,
          Page: targetPage,
          PageSize: 12,
        });
        setSections(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load your assigned sections.');
      } finally {
        setLoading(false);
      }
    },
    [page, search]
  );

  useEffect(() => {
    void loadSections(1, '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { filteredItems: visibleSections, triggerImmediateSearch } = useSmartSearch({
    items: sections,
    query: search,
    clientFilter: (s, q) =>
      (s.name ?? '').toLowerCase().includes(q) ||
      (s.courseCode ?? '').toLowerCase().includes(q) ||
      (s.courseName ?? '').toLowerCase().includes(q) ||
      (s.courseNameAr ?? '').toLowerCase().includes(q) ||
      (s.doctorNameEn ?? '').toLowerCase().includes(q) ||
      (s.doctorNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      void loadSections(1, q);
    },
  });

  const totalStudents = sections.reduce((sum, s) => sum + (s.studentsCount || 0), 0);

  return (
    <div className="space-y-6">
      <PageHead
        title="My Assigned Lab Sections"
        subtitle="View every practical section assigned to you for the active semester, monitor seat utilization, and open live student rosters."
        breadcrumbs={[
          { label: 'TA Portal', href: '#/ta/dashboard' },
          { label: 'Assigned Sections' },
        ]}
        actions={
          <a href="#/ta/section-enrolled" className="btn btn-primary btn-sm">
            <Icon name="users" size="sm" /> Section Rosters
          </a>
        }
      />

      {/* Summary & Search Bar */}
      <div className="card card-pad">
        <div className="row-between wrap gap-3">
          <div className="flex flex-wrap gap-2">
            <div className="chip chip-primary">
              <strong>{meta?.totalCount ?? sections.length}</strong> Assigned Sections
            </div>
            <div className="chip chip-info">
              <strong>{totalStudents}</strong> Students (This Page)
            </div>
            {activeSemester && (
              <div className="chip">
                <strong>{activeSemester.name}</strong>
              </div>
            )}
          </div>
          <div className="flex gap-2" style={{ maxWidth: '340px', width: '100%' }}>
            <input
              type="text"
              className="input flex-1"
              placeholder="Search section, course, or doctor..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') triggerImmediateSearch();
              }}
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => triggerImmediateSearch()}>
              Search
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>Could not load assigned sections</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadSections(page)}>
            Retry
          </button>
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="layers" size="lg" />
          </div>
          <h3>No Assigned Sections Found</h3>
          <p className="text-sm muted">
            No practical lab sections are currently assigned to your Teaching Assistant profile for the active semester.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleSections.map(sec => {
              const pct =
                sec.maxCapacity > 0
                  ? Math.min(100, Math.round((sec.studentsCount / sec.maxCapacity) * 100))
                  : 0;
              return (
                <div key={sec.id} className="card card-pad flex flex-col justify-between gap-4">
                  <div>
                    <div className="row-between mb-2">
                      <span className="badge badge-primary">{sec.courseCode}</span>
                      <span className="chip chip-primary text-xs">{sec.name}</span>
                    </div>
                    <h3 className="text-lg font-bold">
                      {pickLocalized(sec.courseName, sec.courseNameAr, language)}
                    </h3>
                    <p className="text-xs muted mt-1">
                      Lead Doctor: <strong>{pickLocalized(sec.doctorNameEn, sec.doctorNameAr, language)}</strong> ·{' '}
                      {sec.semesterName}
                    </p>

                    <div className="mt-4">
                      <div className="row-between text-xs mb-1">
                        <span className="muted">Capacity Utilization</span>
                        <strong>
                          {sec.studentsCount} / {sec.maxCapacity} ({sec.freeSeats} free)
                        </strong>
                      </div>
                      <div className="progress-bar" style={{ height: '6px' }}>
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                    <a href={`#/ta/sections/${sec.id}/students`} className="btn btn-primary btn-sm flex-1">
                      <Icon name="users" size="sm" /> Manage Section Roster ({sec.studentsCount})
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs muted">
                Page {meta.pageIndex} of {meta.totalPages} ({meta.totalCount} sections)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={meta.pageIndex <= 1}
                  onClick={() => {
                    const prev = Math.max(1, page - 1);
                    setPage(prev);
                    void loadSections(prev);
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
                    void loadSections(next);
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
