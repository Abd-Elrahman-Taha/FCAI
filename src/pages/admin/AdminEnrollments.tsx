/**
 * Admin Student Enrollments Management (Phase 3)
 *
 * 100% Live Backend Integration — All 5 AdminEnrollments Swagger endpoints:
 * - GET    /api/admin/enrollments
 * - POST   /api/admin/enrollments (enroll student on their behalf)
 * - DELETE /api/admin/enrollments/{id} (drop enrollment row)
 * - POST   /api/admin/enrollments/{id}/withdraw (withdraw with grade symbol "W")
 * - PUT    /api/admin/enrollments/{id}/section (assign / move / unassign section)
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import type { SemesterOptionItem } from '../../services/semesterService';
import type {
  AdminEnrollmentListItemDto,
  CourseOfferingListItemDto,
  DepartmentLookupDto,
  PaginationMetadata,
  SectionListItemDto,
  StudentListItemDto,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { Modal } from '../../components/common/Modal';
import { FieldRules } from '../../components/common/FieldRules';
import { selectRequiredRules } from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

export const AdminEnrollments: React.FC = () => {
  const { showToast, language } = useAuth();

  // Lookups
  const [semesters, setSemesters] = useState<SemesterOptionItem[]>([]);
  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [departments, setDepartments] = useState<DepartmentLookupDto[]>([]);
  const [students, setStudents] = useState<StudentListItemDto[]>([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [searchingStudents, setSearchingStudents] = useState(false);

  // Filters
  const [filterSemesterId, setFilterSemesterId] = useState('');
  const [filterOfferingId, setFilterOfferingId] = useState('');
  const [filterDeptId, setFilterDeptId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // List state
  const [enrollments, setEnrollments] = useState<AdminEnrollmentListItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Admin Enroll Modal
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollStudentId, setEnrollStudentId] = useState('');
  const [enrollOfferingId, setEnrollOfferingId] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrollApiError, setEnrollApiError] = useState<ApiError | null>(null);

  // Move / Assign Section Modal
  const [sectionTarget, setSectionTarget] = useState<AdminEnrollmentListItemDto | null>(null);
  const [offeringSections, setOfferingSections] = useState<SectionListItemDto[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [savingSection, setSavingSection] = useState(false);
  const [sectionError, setSectionError] = useState<string | null>(null);

  // Drop or Withdraw Confirmation Modal
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'drop' | 'withdraw';
    item: AdminEnrollmentListItemDto;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadEnrollments = useCallback(
    async (
      targetPage = page,
      q = search,
      sId = filterSemesterId,
      oId = filterOfferingId,
      dId = filterDeptId
    ) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.enrollments.admin.list({
          SemesterId: sId ? Number(sId) : undefined,
          CourseOfferingId: oId ? Number(oId) : undefined,
          DepartmentId: dId ? Number(dId) : undefined,
          Search: q.trim() || undefined,
          Page: targetPage,
          PageSize: 15,
        });
        setEnrollments(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load enrollments.');
      } finally {
        setLoading(false);
      }
    },
    [page, search, filterSemesterId, filterOfferingId, filterDeptId]
  );

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      api.semesters.getAllAcrossYears(),
      api.courseOfferings.admin.listAllOptions(),
      api.departments.getLookup(),
      api.people.students.list({ PageIndex: 1, PageSize: 50 }),
      api.enrollments.admin.list({ Page: 1, PageSize: 15 }),
    ]).then(([semBundle, offRes, deptsRes, stuRes, enrRes]) => {
      if (cancelled) return;
      if (semBundle.status === 'fulfilled') setSemesters(semBundle.value.semesters);
      if (offRes.status === 'fulfilled') setOfferings(offRes.value);
      if (deptsRes.status === 'fulfilled') setDepartments(deptsRes.value);
      if (stuRes.status === 'fulfilled') setStudents(stuRes.value.items ?? []);
      if (enrRes.status === 'fulfilled') {
        setEnrollments(enrRes.value.items ?? []);
        setMeta(enrRes.value.meta ?? null);
        setLoadError(null);
      } else {
        setLoadError(enrRes.reason instanceof Error ? enrRes.reason.message : 'Failed to load enrollments.');
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearchStudentsForEnroll = async () => {
    setSearchingStudents(true);
    try {
      const res = await api.people.students.list({
        SearchTerm: studentSearchQuery.trim() || undefined,
        PageIndex: 1,
        PageSize: 50,
      });
      setStudents(res.items ?? []);
    } catch {
      // keep existing list
    } finally {
      setSearchingStudents(false);
    }
  };

  const { filteredItems: visibleEnrollments, triggerImmediateSearch } = useSmartSearch({
    items: enrollments,
    query: search,
    clientFilter: (e, q) =>
      (e.studentCode ?? '').toLowerCase().includes(q) ||
      (e.studentNameEn ?? '').toLowerCase().includes(q) ||
      (e.studentNameAr ?? '').toLowerCase().includes(q) ||
      (e.courseCode ?? '').toLowerCase().includes(q) ||
      (e.courseName ?? '').toLowerCase().includes(q) ||
      (e.courseNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      void loadEnrollments(1, q);
    },
  });

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError(null);
    setEnrollApiError(null);
    if (!enrollStudentId || !enrollOfferingId) {
      setEnrollError('Please select both a student and a course offering.');
      return;
    }
    setEnrolling(true);
    try {
      const res = await api.enrollments.admin.enroll({
        studentId: Number(enrollStudentId),
        courseOfferingId: Number(enrollOfferingId),
      });
      showToast('Student Enrolled', res.message, 'success');
      setEnrollOpen(false);
      await loadEnrollments(page);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setEnrollApiError(err);
        setEnrollError(err.message);
      } else {
        setEnrollError(err instanceof Error ? err.message : 'Enrollment failed.');
      }
    } finally {
      setEnrolling(false);
    }
  };

  const openSectionModal = async (item: AdminEnrollmentListItemDto) => {
    setSectionTarget(item);
    setSelectedSectionId(item.sectionId ? String(item.sectionId) : '');
    setSectionError(null);
    setOfferingSections([]);
    try {
      const res = await api.sections.admin.list({
        CourseOfferingId: item.courseOfferingId,
        Page: 1,
        PageSize: 100,
      });
      setOfferingSections(res.items ?? []);
    } catch {
      setOfferingSections([]);
    }
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionTarget) return;
    setSectionError(null);
    setSavingSection(true);
    try {
      const res = await api.enrollments.admin.changeSection(sectionTarget.enrollmentId, {
        sectionId: selectedSectionId ? Number(selectedSectionId) : null,
      });
      showToast('Section Updated', res.message, 'success');
      setSectionTarget(null);
      await loadEnrollments(page);
    } catch (err: unknown) {
      setSectionError(err instanceof Error ? err.message : 'Failed to update section.');
    } finally {
      setSavingSection(false);
    }
  };

  const handleConfirmDropOrWithdraw = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction.kind === 'drop') {
        const res = await api.enrollments.admin.drop(confirmAction.item.enrollmentId);
        showToast('Enrollment Dropped', res.message, 'success');
      } else {
        const res = await api.enrollments.admin.withdraw(confirmAction.item.enrollmentId);
        showToast('Enrollment Withdrawn (W)', res.message, 'success');
      }
      setConfirmAction(null);
      await loadEnrollments(page);
    } catch (err: unknown) {
      showToast(
        confirmAction.kind === 'drop' ? 'Drop Failed' : 'Withdrawal Failed',
        err instanceof Error ? err.message : 'Operation failed.',
        'error'
      );
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Student Enrollments & Registration Oversight"
        subtitle="Inspect active and withdrawn enrollments across semesters, enroll students administratively, move sections, or process drops and W withdrawals."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          { label: 'Enrollments' },
        ]}
        actions={
          <div className="flex gap-2 flex-wrap">
            <a href="#/admin/course-offerings" className="btn btn-secondary btn-sm">
              <Icon name="bookOpen" size="sm" /> Course Offerings
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEnrollStudentId('');
                setEnrollOfferingId(filterOfferingId || '');
                setEnrollError(null);
                setEnrollApiError(null);
                setEnrollOpen(true);
              }}
            >
              <Icon name="plus" size="sm" /> Enroll Student
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="card card-pad">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="field">
            <label className="label">Search</label>
            <input
              type="text"
              className="input"
              placeholder="Student code, name, or course..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') triggerImmediateSearch();
              }}
            />
          </div>
          <div className="field">
            <label className="label">Semester</label>
            <select
              className="select"
              value={filterSemesterId}
              onChange={e => setFilterSemesterId(e.target.value)}
            >
              <option value="">All Semesters</option>
              {semesters.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isActive ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Course Offering</label>
            <select
              className="select"
              value={filterOfferingId}
              onChange={e => setFilterOfferingId(e.target.value)}
            >
              <option value="">All Offerings</option>
              {offerings.map(o => (
                <option key={o.id} value={o.id}>
                  {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} ({o.semesterName})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Student Department</label>
            <select
              className="select"
              value={filterDeptId}
              onChange={e => setFilterDeptId(e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {pickLocalized(d.nameEn, d.nameAr, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setFilterSemesterId('');
                setFilterOfferingId('');
                setFilterDeptId('');
                setSearch('');
                setPage(1);
                void loadEnrollments(1, '', '', '', '');
              }}
            >
              Reset
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setPage(1);
                void loadEnrollments(1, search, filterSemesterId, filterOfferingId, filterDeptId);
              }}
            >
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Enrollments Table */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>Could not load enrollments</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadEnrollments(page)}>
            Retry
          </button>
        </div>
      ) : visibleEnrollments.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="users" size="lg" />
          </div>
          <h3>No Enrollments Found</h3>
          <p className="text-sm muted">No student enrollment records match your current filters.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="card-head">
            <h3>
              Enrollments{' '}
              <span className="text-xs muted font-normal">
                ({meta?.totalCount ?? visibleEnrollments.length} total)
              </span>
            </h3>
          </div>
          <div className="table-responsive">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course Offering</th>
                  <th>Section</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleEnrollments.map(item => (
                  <tr key={item.enrollmentId}>
                    <td>
                      <div className="mono text-xs">{item.studentCode}</div>
                      <div className="font-semibold">
                        {pickLocalized(item.studentNameEn, item.studentNameAr, language)}
                      </div>
                      <div className="text-xs muted">
                        {pickLocalized(item.studentDepartmentNameEn, item.studentDepartmentNameAr, language)}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span className="badge badge-primary">{item.courseCode}</span>
                        <span className="text-xs muted">{item.creditHours} CH</span>
                      </div>
                      <div className="font-medium text-sm mt-1">
                        {pickLocalized(item.courseName, item.courseNameAr, language)}
                      </div>
                      <div className="text-xs muted">{item.semesterName}</div>
                    </td>
                    <td>
                      {item.sectionName ? (
                        <span className="chip chip-primary text-xs">{item.sectionName}</span>
                      ) : (
                        <span className="chip text-xs">Unassigned</span>
                      )}
                    </td>
                    <td>
                      {item.isWithdrawn ? (
                        <span className="chip chip-danger text-xs">
                          Withdrawn ({item.gradeSymbol || 'W'})
                        </span>
                      ) : (
                        <span className="chip chip-primary text-xs">Active</span>
                      )}
                    </td>
                    <td className="text-xs muted">
                      {formatDateTimeLocalized(item.enrollmentDate, language)}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {!item.isWithdrawn && (
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => void openSectionModal(item)}
                          >
                            Section
                          </button>
                        )}
                        {!item.isWithdrawn && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => setConfirmAction({ kind: 'withdraw', item })}
                          >
                            Withdraw (W)
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => setConfirmAction({ kind: 'drop', item })}
                        >
                          Drop
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
              <span className="text-xs muted">
                Page {meta.pageIndex} of {meta.totalPages} ({meta.totalCount} records)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={meta.pageIndex <= 1}
                  onClick={() => {
                    const prev = Math.max(1, page - 1);
                    setPage(prev);
                    void loadEnrollments(prev);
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
                    void loadEnrollments(next);
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Admin Enroll Student Modal */}
      <Modal
        open={enrollOpen}
        onClose={() => !enrolling && setEnrollOpen(false)}
        title="Enroll Student in Course Offering"
        subtitle="Bypasses the registration window while keeping all academic eligibility checks and semester-not-ended guards active."
        icon="plusSquare"
        size="md"
        busy={enrolling}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={enrolling}
              onClick={() => setEnrollOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-enroll-form"
              className="btn btn-primary btn-sm"
              disabled={enrolling || !enrollStudentId || !enrollOfferingId}
            >
              {enrolling ? 'Enrolling…' : 'Confirm Enrollment'}
            </button>
          </div>
        }
      >
        <form id="admin-enroll-form" onSubmit={handleEnrollSubmit} className="space-y-4">
          {enrollError && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div>
                <p>{enrollError}</p>
                {enrollApiError?.getAllValidationMessages().map((m, i) => (
                  <p key={i} className="text-xs mt-1">
                    • {m}
                  </p>
                ))}
              </div>
            </div>
          )}
          <div className="field">
            <label className="label">Student *</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                className="input flex-1"
                placeholder="Search student code or name..."
                value={studentSearchQuery}
                onChange={e => setStudentSearchQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSearchStudentsForEnroll();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={searchingStudents}
                onClick={() => void handleSearchStudentsForEnroll()}
              >
                {searchingStudents ? 'Loading…' : 'Search'}
              </button>
            </div>
            <select
              className="select"
              value={enrollStudentId}
              onChange={e => setEnrollStudentId(e.target.value)}
              required
            >
              <option value="">Select student…</option>
              {students.map(st => (
                <option key={st.id} value={st.id}>
                  {st.studentCode} · {pickLocalized(st.fullNameEn, st.fullNameAr, language)} (
                  {pickLocalized(st.departmentName, st.departmentNameAr, language)})
                </option>
              ))}
            </select>
            <FieldRules rules={selectRequiredRules(enrollStudentId, 'Student', 'الطالب')} compact />
          </div>
          <div className="field">
            <label className="label">Course Offering *</label>
            <select
              className="select"
              value={enrollOfferingId}
              onChange={e => setEnrollOfferingId(e.target.value)}
              required
            >
              <option value="">Select offering…</option>
              {offerings.map(o => (
                <option key={o.id} value={o.id}>
                  {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} ({o.semesterName})
                </option>
              ))}
            </select>
            <FieldRules rules={selectRequiredRules(enrollOfferingId, 'Course Offering', 'المقرر المطروح')} compact />
          </div>
        </form>
      </Modal>

      {/* Change / Unassign Section Modal */}
      <Modal
        open={sectionTarget !== null}
        onClose={() => !savingSection && setSectionTarget(null)}
        title="Assign / Move Student Section"
        subtitle={
          sectionTarget
            ? `${sectionTarget.studentCode} · ${pickLocalized(sectionTarget.studentNameEn, sectionTarget.studentNameAr, language)} (${sectionTarget.courseCode})`
            : undefined
        }
        icon="grid"
        size="sm"
        busy={savingSection}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingSection}
              onClick={() => setSectionTarget(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="move-section-form"
              className="btn btn-primary btn-sm"
              disabled={savingSection}
            >
              {savingSection ? 'Saving…' : 'Update Section'}
            </button>
          </div>
        }
      >
        <form id="move-section-form" onSubmit={handleSaveSection} className="space-y-3">
          {sectionError && (
            <div className="alert alert-danger">
              <Icon name="alertCircle" size="sm" />
              <p>{sectionError}</p>
            </div>
          )}
          <div className="field">
            <label className="label">Target Section</label>
            <select
              className="select"
              value={selectedSectionId}
              onChange={e => setSelectedSectionId(e.target.value)}
            >
              <option value="">Unassign from section (set null)</option>
              {offeringSections.map(sec => (
                <option key={sec.id} value={sec.id}>
                  {sec.name} ({sec.studentsCount}/{sec.maxCapacity} seats · {sec.freeSeats} free)
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      {/* Drop vs Withdraw Confirmation Modal */}
      <Modal
        open={confirmAction !== null}
        onClose={() => !actionBusy && setConfirmAction(null)}
        title={confirmAction?.kind === 'drop' ? 'Drop Student Enrollment' : 'Withdraw Student Enrollment (Grade W)'}
        subtitle={
          confirmAction?.kind === 'drop'
            ? 'Dropping permanently removes the enrollment row without recording a W grade.'
            : 'Withdrawing retains the enrollment record with grade symbol "W" (does not affect GPA).'
        }
        icon="alertCircle"
        tone={confirmAction?.kind === 'drop' ? 'danger' : 'warning'}
        size="sm"
        busy={actionBusy}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={actionBusy}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`btn btn-sm ${confirmAction?.kind === 'drop' ? 'btn-danger' : 'btn-primary'}`}
              disabled={actionBusy}
              onClick={() => void handleConfirmDropOrWithdraw()}
            >
              {actionBusy
                ? 'Processing…'
                : confirmAction?.kind === 'drop'
                ? 'Confirm Drop'
                : 'Confirm Withdraw (W)'}
            </button>
          </div>
        }
      >
        {confirmAction && (
          <p className="text-sm">
            {confirmAction.kind === 'drop' ? 'Drop' : 'Withdraw'}{' '}
            <strong>
              {confirmAction.item.studentCode} —{' '}
              {pickLocalized(confirmAction.item.studentNameEn, confirmAction.item.studentNameAr, language)}
            </strong>{' '}
            from{' '}
            <strong>
              {confirmAction.item.courseCode} (
              {pickLocalized(confirmAction.item.courseName, confirmAction.item.courseNameAr, language)})
            </strong>
            ?
          </p>
        )}
      </Modal>
    </div>
  );
};
