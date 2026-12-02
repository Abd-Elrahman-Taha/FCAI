/**
 * Screen 43: Doctor Assigned Course Offerings (Phase 3)
 *
 * 100% Live Backend Integration:
 * - GET /api/doctor/course-offerings
 * - GET /api/doctor/course-offerings/{id}
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import type {
  CourseOfferingListItemDto,
  DoctorOfferingDto,
  PaginationMetadata,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { Modal } from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { pickLocalized } from '../../i18n/localize';

export const DoctorCourseOfferings: React.FC = () => {
  const { showToast, language } = useAuth();
  const { activeSemester } = useAcademic();

  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [detailOffering, setDetailOffering] = useState<DoctorOfferingDto | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  const loadOfferings = useCallback(
    async (targetPage = page, q = search) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.courseOfferings.doctor.list({
          Search: q.trim() || undefined,
          Page: targetPage,
          PageSize: 12,
        });
        setOfferings(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load your assigned offerings.');
      } finally {
        setLoading(false);
      }
    },
    [page, search]
  );

  useEffect(() => {
    void loadOfferings(1, '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { filteredItems: visibleOfferings, triggerImmediateSearch } = useSmartSearch({
    items: offerings,
    query: search,
    clientFilter: (o, q) =>
      (o.courseCode ?? '').toLowerCase().includes(q) ||
      (o.courseName ?? '').toLowerCase().includes(q) ||
      (o.courseNameAr ?? '').toLowerCase().includes(q) ||
      (o.semesterName ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      void loadOfferings(1, q);
    },
  });

  const openDetails = async (id: number) => {
    setLoadingDetailId(id);
    try {
      const data = await api.courseOfferings.doctor.getById(id);
      setDetailOffering(data);
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Could not load offering details.', 'error');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const totalEnrolled = offerings.reduce((sum, o) => sum + (o.enrolledCount || 0), 0);

  return (
    <div className="space-y-6">
      <PageHead
        title="My Course Offerings"
        subtitle="Inspect your assigned semester course offerings, lab sections, Teaching Assistants, and live enrolled student rosters."
        breadcrumbs={[
          { label: 'Doctor Portal', href: '#/doctor/dashboard' },
          { label: 'Course Offerings' },
        ]}
        actions={
          <a href="#/doctor/students" className="btn btn-primary btn-sm">
            <Icon name="users" size="sm" /> Enrolled Students
          </a>
        }
      />

      {/* Summary & Search Bar */}
      <div className="card card-pad">
        <div className="row-between wrap gap-3">
          <div className="flex flex-wrap gap-2">
            <div className="chip chip-primary">
              <strong>{meta?.totalCount ?? offerings.length}</strong> Assigned Offerings
            </div>
            <div className="chip chip-info">
              <strong>{totalEnrolled}</strong> Enrolled Students (This Page)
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
              placeholder="Search course code or name..."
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

      {/* Offerings Cards Grid */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>Could not load course offerings</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadOfferings(page)}>
            Retry
          </button>
        </div>
      ) : visibleOfferings.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="layers" size="lg" />
          </div>
          <h3>No Assigned Course Offerings</h3>
          <p className="text-sm muted">
            You do not have any course offerings assigned for the active semester yet.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleOfferings.map(o => (
              <div key={o.id} className="card card-pad flex flex-col justify-between gap-4">
                <div>
                  <div className="row-between mb-2">
                    <span className="badge badge-primary">{o.courseCode}</span>
                    <span className="chip text-xs">
                      {o.creditHours} CH {!o.isCreditBearing ? '(Non-Credit)' : ''}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold">
                    {pickLocalized(o.courseName, o.courseNameAr, language)}
                  </h3>
                  <p className="text-xs muted mt-1">
                    {pickLocalized(o.departmentName, o.departmentNameAr, language)} · {o.semesterName} (
                    {o.academicYearName})
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <div className="info-tile">
                      <small>Enrolled</small>
                      <b>{o.enrolledCount}</b>
                    </div>
                    <div className="info-tile">
                      <small>Sections</small>
                      <b>{o.sectionsCount}</b>
                    </div>
                    <div className="info-tile">
                      <small>Unassigned</small>
                      <b>{o.unassignedCount}</b>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm flex-1"
                    disabled={loadingDetailId === o.id}
                    onClick={() => void openDetails(o.id)}
                  >
                    <Icon name="info" size="sm" /> Sections &amp; Details
                  </button>
                  <a href={`#/doctor/offerings/${o.id}/students`} className="btn btn-primary btn-sm flex-1">
                    <Icon name="users" size="sm" /> View Roster ({o.enrolledCount})
                  </a>
                </div>
              </div>
            ))}
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs muted">
                Page {meta.pageIndex} of {meta.totalPages} ({meta.totalCount} offerings)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={meta.pageIndex <= 1}
                  onClick={() => {
                    const prev = Math.max(1, page - 1);
                    setPage(prev);
                    void loadOfferings(prev);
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
                    void loadOfferings(next);
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Doctor Offering Details & Sections Summary Modal */}
      <Modal
        open={detailOffering !== null}
        onClose={() => setDetailOffering(null)}
        title={
          detailOffering
            ? `${detailOffering.courseCode} · ${pickLocalized(detailOffering.courseName, detailOffering.courseNameAr, language)}`
            : 'Offering Details'
        }
        subtitle={
          detailOffering
            ? `${detailOffering.semesterName} (${detailOffering.academicYearName})`
            : undefined
        }
        icon="layers"
        size="lg"
        footer={
          detailOffering && (
            <div className="flex gap-2 justify-end">
              <a
                href={`#/doctor/offerings/${detailOffering.id}/students`}
                className="btn btn-secondary btn-sm"
                onClick={() => setDetailOffering(null)}
              >
                Open Student Roster
              </a>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setDetailOffering(null)}>
                Close
              </button>
            </div>
          )
        }
      >
        {detailOffering && (
          <div className="space-y-4 text-sm">
            {detailOffering.courseDescription && (
              <p className="muted leading-relaxed">{detailOffering.courseDescription}</p>
            )}
            <div className="grid grid-cols-3 gap-3">
              <div className="info-tile">
                <small>Enrolled Students</small>
                <b>{detailOffering.enrolledCount}</b>
              </div>
              <div className="info-tile">
                <small>Sections</small>
                <b>{detailOffering.sectionsCount}</b>
              </div>
              <div className="info-tile">
                <small>Unassigned</small>
                <b>{detailOffering.unassignedCount}</b>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-sm mb-2">Allocated Sections</h4>
              {!detailOffering.sections || detailOffering.sections.length === 0 ? (
                <p className="text-xs muted">No lab sections have been created for this offering yet.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table w-full text-sm">
                    <thead>
                      <tr>
                        <th>Section</th>
                        <th>Teaching Assistant</th>
                        <th className="text-right">Students / Cap</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOffering.sections.map(sec => (
                        <tr key={sec.id}>
                          <td className="font-semibold">{sec.name}</td>
                          <td>
                            {sec.teachingAssistantId
                              ? pickLocalized(
                                  sec.teachingAssistantNameEn,
                                  sec.teachingAssistantNameAr,
                                  language
                                )
                              : 'Unassigned'}
                          </td>
                          <td className="text-right font-semibold">
                            {sec.studentsCount} / {sec.maxCapacity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
