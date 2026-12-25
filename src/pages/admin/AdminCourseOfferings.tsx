/**
 * Screen 89: Admin Course Offerings Management (Phase 3)
 *
 * 100% Live Backend Integration — All 7 AdminCourseOfferings Swagger endpoints:
 * - GET    /api/admin/course-offerings
 * - POST   /api/admin/course-offerings
 * - GET    /api/admin/course-offerings/{id}
 * - PUT    /api/admin/course-offerings/{id}
 * - DELETE /api/admin/course-offerings/{id}
 * - PUT    /api/admin/course-offerings/{id}/doctor
 * - GET    /api/admin/course-offerings/{id}/students
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import { getErrorCodes, getPhase4CodeLabel } from '../../services/phase4Errors';
import type { SemesterOptionItem } from '../../services/semesterService';
import type {
  AcademicYear,
  CourseListItemDto,
  CourseOfferingDto,
  CourseOfferingListItemDto,
  CourseOfferingTargetRequest,
  DepartmentLookupDto,
  DoctorListItemDto,
  OfferingStudentDto,
  PaginationMetadata,
  SectionListItemDto,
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

interface TargetRow {
  departmentId: string;
  targetLevel: string;
}

export const AdminCourseOfferings: React.FC = () => {
  const { showToast, language } = useAuth();

  // Lookups
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<SemesterOptionItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentLookupDto[]>([]);
  const [doctors, setDoctors] = useState<DoctorListItemDto[]>([]);
  const [courses, setCourses] = useState<CourseListItemDto[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);

  // Filters
  const [filterYearId, setFilterYearId] = useState('');
  const [filterSemesterId, setFilterSemesterId] = useState('');
  const [filterDeptId, setFilterDeptId] = useState('');
  const [filterDoctorId, setFilterDoctorId] = useState('');
  const [filterTargetDeptId, setFilterTargetDeptId] = useState('');
  const [filterTargetLevel, setFilterTargetLevel] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // List state
  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create / Edit modal
  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formCourseId, setFormCourseId] = useState('');
  const [formSemesterId, setFormSemesterId] = useState('');
  const [formDoctorId, setFormDoctorId] = useState('');
  const [formTargets, setFormTargets] = useState<TargetRow[]>([]);
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formApiError, setFormApiError] = useState<ApiError | null>(null);

  // Details modal
  const [detailOffering, setDetailOffering] = useState<CourseOfferingDto | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  // Reassign doctor modal
  const [doctorModalOffering, setDoctorModalOffering] = useState<CourseOfferingListItemDto | null>(null);
  const [newDoctorId, setNewDoctorId] = useState('');
  const [savingDoctor, setSavingDoctor] = useState(false);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [doctorErrorCodes, setDoctorErrorCodes] = useState<string[]>([]);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<CourseOfferingListItemDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteErrorCodes, setDeleteErrorCodes] = useState<string[]>([]);

  // Enrolled students roster modal
  const [rosterOffering, setRosterOffering] = useState<CourseOfferingListItemDto | null>(null);
  const [rosterSections, setRosterSections] = useState<SectionListItemDto[]>([]);
  const [rosterStudents, setRosterStudents] = useState<OfferingStudentDto[]>([]);
  const [rosterMeta, setRosterMeta] = useState<PaginationMetadata | null>(null);
  const [rosterSectionId, setRosterSectionId] = useState('');
  const [rosterUnassignedOnly, setRosterUnassignedOnly] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterPage, setRosterPage] = useState(1);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  const loadOfferings = useCallback(
    async (
      targetPage = page,
      q = search,
      yId = filterYearId,
      sId = filterSemesterId,
      dId = filterDeptId,
      docId = filterDoctorId,
      tDeptId = filterTargetDeptId,
      tLevel = filterTargetLevel
    ) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.courseOfferings.admin.list({
          AcademicYearId: yId ? Number(yId) : undefined,
          SemesterId: sId ? Number(sId) : undefined,
          DepartmentId: dId ? Number(dId) : undefined,
          DoctorId: docId ? Number(docId) : undefined,
          TargetDepartmentId: tDeptId ? Number(tDeptId) : undefined,
          TargetLevel: tLevel ? Number(tLevel) : undefined,
          Search: q.trim() || undefined,
          Page: targetPage,
          PageSize: 15,
        });
        setOfferings(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load course offerings.');
      } finally {
        setLoading(false);
      }
    },
    [page, search, filterYearId, filterSemesterId, filterDeptId, filterDoctorId, filterTargetDeptId, filterTargetLevel]
  );

  const loadLookups = useCallback(async () => {
    setLoadingLookups(true);
    try {
      const [semBundle, deptsRes, docsRes, crsRes] = await Promise.allSettled([
        api.semesters.getAllAcrossYears(),
        api.departments.getLookup(),
        api.people.doctors.list({ PageIndex: 1, PageSize: 50 }),
        api.courses.adminSearch({ Page: 1, PageSize: 50 }),
      ]);
      if (semBundle.status === 'fulfilled') {
        setYears(semBundle.value.years);
        setSemesters(semBundle.value.semesters);
      }
      if (deptsRes.status === 'fulfilled') setDepartments(deptsRes.value);
      if (docsRes.status === 'fulfilled') setDoctors(docsRes.value.items ?? []);
      if (crsRes.status === 'fulfilled') setCourses(crsRes.value.items ?? []);
      return {
        semesters: semBundle.status === 'fulfilled' ? semBundle.value.semesters : [],
        doctors: docsRes.status === 'fulfilled' ? docsRes.value.items ?? [] : [],
        courses: crsRes.status === 'fulfilled' ? crsRes.value.items ?? [] : [],
      };
    } finally {
      setLoadingLookups(false);
    }
  }, []);

  // Initial lookups + offerings load
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadLookups(),
      api.courseOfferings.admin
        .list({ Page: 1, PageSize: 15 })
        .then(res => {
          if (cancelled) return;
          setOfferings(res.items ?? []);
          setMeta(res.meta ?? null);
          setLoadError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setLoadError(err instanceof Error ? err.message : 'Failed to load course offerings.');
        }),
    ]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [loadLookups]);

  const { filteredItems: visibleOfferings, triggerImmediateSearch } = useSmartSearch({
    items: offerings,
    query: search,
    clientFilter: (o, q) =>
      (o.courseCode ?? '').toLowerCase().includes(q) ||
      (o.courseName ?? '').toLowerCase().includes(q) ||
      (o.courseNameAr ?? '').toLowerCase().includes(q) ||
      (o.doctorName ?? '').toLowerCase().includes(q) ||
      (o.doctorNameAr ?? '').toLowerCase().includes(q) ||
      (o.semesterName ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      void loadOfferings(1, q);
    },
  });

  const openCreateModal = async () => {
    setFormMode('create');
    setEditingId(null);
    setFormTargets([]);
    setFormError(null);
    setFormApiError(null);

    let semsList = semesters;
    let crsList = courses;
    let docsList = doctors;

    if (semsList.length === 0 || crsList.length === 0 || docsList.length === 0) {
      const fresh = await loadLookups();
      if (fresh.semesters.length > 0) semsList = fresh.semesters;
      if (fresh.courses.length > 0) crsList = fresh.courses;
      if (fresh.doctors.length > 0) docsList = fresh.doctors;
    }

    const activeSem = semsList.find(s => s.isActive);
    setFormCourseId(crsList[0] ? String(crsList[0].id) : '');
    setFormSemesterId(activeSem ? String(activeSem.id) : semsList[0] ? String(semsList[0].id) : '');
    setFormDoctorId(docsList[0] ? String(docsList[0].id) : '');
  };

  const openEditModal = async (item: CourseOfferingListItemDto) => {
    setFormError(null);
    setFormApiError(null);
    setLoadingDetailId(item.id);
    try {
      const full = await api.courseOfferings.admin.getById(item.id);
      setFormMode('edit');
      setEditingId(full.id);
      setFormCourseId(String(full.courseId));
      setFormSemesterId(String(full.semesterId));
      setFormDoctorId(String(full.doctorId));
      setFormTargets(
        (full.targets ?? []).map(t => ({
          departmentId: t.departmentId ? String(t.departmentId) : '',
          targetLevel: t.targetLevel ? String(t.targetLevel) : '',
        }))
      );
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Could not load offering details.', 'error');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const openDetailModal = async (id: number) => {
    setLoadingDetailId(id);
    try {
      const full = await api.courseOfferings.admin.getById(id);
      setDetailOffering(full);
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Could not load offering details.', 'error');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormApiError(null);

    if (!formCourseId || !formSemesterId || !formDoctorId) {
      setFormError('Course, Semester, and Lead Doctor are all required.');
      return;
    }

    const targetsPayload: CourseOfferingTargetRequest[] = formTargets
      .filter(t => t.departmentId || t.targetLevel)
      .map(t => ({
        departmentId: t.departmentId ? Number(t.departmentId) : null,
        targetLevel: t.targetLevel ? Number(t.targetLevel) : null,
      }));

    setSavingForm(true);
    try {
      const payload = {
        courseId: Number(formCourseId),
        semesterId: Number(formSemesterId),
        doctorId: Number(formDoctorId),
        targets: targetsPayload,
      };
      if (formMode === 'create') {
        const res = await api.courseOfferings.admin.create(payload);
        showToast('Course Offering Created', res.message, 'success');
      } else if (formMode === 'edit' && editingId !== null) {
        const res = await api.courseOfferings.admin.update(editingId, payload);
        showToast('Course Offering Updated', res.message, 'success');
      }
      setFormMode(null);
      await loadOfferings(page);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setFormApiError(err);
        setFormError(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to save course offering.');
      }
    } finally {
      setSavingForm(false);
    }
  };

  const handleAssignDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorModalOffering || !newDoctorId) return;
    setDoctorError(null);
    setDoctorErrorCodes([]);
    setSavingDoctor(true);
    try {
      const res = await api.courseOfferings.admin.assignDoctor(doctorModalOffering.id, {
        doctorId: Number(newDoctorId),
      });
      showToast('Doctor Assigned', res.message, 'success');
      setDoctorModalOffering(null);
      await loadOfferings(page);
    } catch (err: unknown) {
      setDoctorError(err instanceof Error ? err.message : 'Failed to reassign doctor.');
      setDoctorErrorCodes(getErrorCodes(err));
    } finally {
      setSavingDoctor(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    setDeleteErrorCodes([]);
    try {
      const msg = await api.courseOfferings.admin.remove(deleteTarget.id);
      showToast('Course Offering Deleted', msg, 'success');
      setDeleteTarget(null);
      await loadOfferings(page);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Cannot delete this offering.';
      setDeleteError(msg);
      setDeleteErrorCodes(getErrorCodes(err));
      showToast('Delete Failed', msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Roster modal loader
  const fetchRoster = useCallback(
    async (
      offeringId: number,
      p = 1,
      secId = '',
      unassigned = false,
      q = ''
    ) => {
      setRosterLoading(true);
      setRosterError(null);
      try {
        const res = await api.courseOfferings.admin.getStudents(offeringId, {
          SectionId: secId ? Number(secId) : undefined,
          UnassignedOnly: unassigned || undefined,
          Search: q.trim() || undefined,
          Page: p,
          PageSize: 15,
        });
        setRosterStudents(res.items ?? []);
        setRosterMeta(res.meta ?? null);
      } catch (err: unknown) {
        setRosterError(err instanceof Error ? err.message : 'Failed to load enrolled students.');
      } finally {
        setRosterLoading(false);
      }
    },
    []
  );

  const openRosterModal = async (offering: CourseOfferingListItemDto) => {
    setRosterOffering(offering);
    setRosterSectionId('');
    setRosterUnassignedOnly(false);
    setRosterSearch('');
    setRosterPage(1);
    setRosterSections([]);
    void fetchRoster(offering.id, 1, '', false, '');
    api.sections.admin
      .list({ CourseOfferingId: offering.id, Page: 1, PageSize: 50 })
      .then(res => setRosterSections(res.items ?? []))
      .catch(() => setRosterSections([]));
  };

  const applyFilters = () => {
    setPage(1);
    void loadOfferings(
      1,
      search,
      filterYearId,
      filterSemesterId,
      filterDeptId,
      filterDoctorId,
      filterTargetDeptId,
      filterTargetLevel
    );
  };

  const resetFilters = () => {
    setFilterYearId('');
    setFilterSemesterId('');
    setFilterDeptId('');
    setFilterDoctorId('');
    setFilterTargetDeptId('');
    setFilterTargetLevel('');
    setSearch('');
    setPage(1);
    void loadOfferings(1, '', '', '', '', '', '', '');
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Course Offerings Management"
        subtitle="Open courses for registration per semester, assign lead doctors, configure target audiences, and inspect enrolled rosters."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          { label: 'Course Offerings' },
        ]}
        actions={
          <div className="flex gap-2 flex-wrap">
            <a href="#/admin/sections" className="btn btn-secondary btn-sm">
              <Icon name="grid" size="sm" /> Manage Sections
            </a>
            <a href="#/admin/enrollments" className="btn btn-secondary btn-sm">
              <Icon name="users" size="sm" /> Enrollments
            </a>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Icon name="plus" size="sm" /> New Course Offering
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="card card-pad space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="field">
            <label className="label">Search</label>
            <input
              type="text"
              className="input"
              placeholder="Course code, name, or doctor..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') triggerImmediateSearch();
              }}
            />
          </div>
          <div className="field">
            <label className="label">Academic Year</label>
            <select
              className="select"
              value={filterYearId}
              onChange={e => setFilterYearId(e.target.value)}
            >
              <option value="">All Academic Years</option>
              {years.map(y => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.isActive ? '(Active)' : ''}
                </option>
              ))}
            </select>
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
                  {s.name} ({s.semesterType}) {s.isActive ? '★' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Course Department</label>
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div className="field">
            <label className="label">Lead Doctor</label>
            <select
              className="select"
              value={filterDoctorId}
              onChange={e => setFilterDoctorId(e.target.value)}
            >
              <option value="">All Doctors</option>
              {doctors.map(doc => (
                <option key={doc.id} value={doc.id}>
                  {pickLocalized(doc.fullNameEn, doc.fullNameAr, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Target Department</label>
            <select
              className="select"
              value={filterTargetDeptId}
              onChange={e => setFilterTargetDeptId(e.target.value)}
            >
              <option value="">Any Target Dept</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {pickLocalized(d.nameEn, d.nameAr, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label">Target Level</label>
            <select
              className="select"
              value={filterTargetLevel}
              onChange={e => setFilterTargetLevel(e.target.value)}
            >
              <option value="">Any Target Level</option>
              {[1, 2, 3, 4].map(lvl => (
                <option key={lvl} value={lvl}>
                  Level {lvl}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
              Reset
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={applyFilters}>
              <Icon name="search" size="sm" /> Apply Filters
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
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
            <Icon name="bookOpen" size="lg" />
          </div>
          <h3>No Course Offerings Found</h3>
          <p className="text-sm muted">
            No offerings match your current filters. Open a course for the active semester to begin registration.
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={openCreateModal}>
            <Icon name="plus" size="sm" /> Create First Offering
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="card-head">
            <h3>
              Course Offerings{' '}
              <span className="text-xs muted font-normal">
                ({meta?.totalCount ?? visibleOfferings.length} total)
              </span>
            </h3>
          </div>
          <div className="table-responsive">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Semester</th>
                  <th>Lead Doctor</th>
                  <th>Enrollment &amp; Sections</th>
                  <th>Target Audience</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleOfferings.map(o => (
                  <tr key={o.id}>
                    <td>
                      <div className="flex items-center gap-2">
                        <span className="badge badge-primary">{o.courseCode}</span>
                        <span className="text-xs muted">
                          {o.creditHours} CH {!o.isCreditBearing ? '(Non-Credit)' : ''}
                        </span>
                      </div>
                      <div className="font-semibold mt-1">
                        {pickLocalized(o.courseName, o.courseNameAr, language)}
                      </div>
                      <div className="text-xs muted">
                        {pickLocalized(o.departmentName, o.departmentNameAr, language)}
                      </div>
                    </td>
                    <td>
                      <div className="font-medium text-sm">{o.semesterName}</div>
                      <div className="text-xs muted">{o.academicYearName}</div>
                    </td>
                    <td>
                      <div className="font-medium text-sm">
                        {pickLocalized(o.doctorName, o.doctorNameAr, language)}
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span className="chip chip-primary">{o.enrolledCount} Enrolled</span>
                        <span className="chip">{o.sectionsCount} Sections</span>
                        {o.unassignedCount > 0 && (
                          <span className="chip chip-warning">{o.unassignedCount} Unassigned</span>
                        )}
                      </div>
                    </td>
                    <td>
                      {!o.targets || o.targets.length === 0 ? (
                        <span className="chip chip-info text-xs">Open to All</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {o.targets.map((t, idx) => (
                            <span key={t.id || idx} className="chip text-xs">
                              {t.departmentId
                                ? pickLocalized(t.departmentNameEn || t.departmentCode, t.departmentNameAr, language)
                                : 'All Depts'}
                              {t.targetLevel ? ` · L${t.targetLevel}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          disabled={loadingDetailId === o.id}
                          onClick={() => void openDetailModal(o.id)}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => void openRosterModal(o)}
                        >
                          Roster ({o.enrolledCount})
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => {
                            setDoctorModalOffering(o);
                            setNewDoctorId(String(o.doctorId));
                            setDoctorError(null);
                          }}
                        >
                          Doctor
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          disabled={loadingDetailId === o.id}
                          onClick={() => void openEditModal(o)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteErrorCodes([]);
                            setDeleteTarget(o);
                          }}
                        >
                          Delete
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
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formMode !== null}
        onClose={() => !savingForm && setFormMode(null)}
        title={formMode === 'create' ? 'Open New Course Offering' : `Edit Course Offering #${editingId}`}
        subtitle="Select the course, semester, assigned lead doctor, and optional target audiences (leave empty to allow all eligible students)."
        icon="bookOpen"
        size="lg"
        busy={savingForm}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingForm}
              onClick={() => setFormMode(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="offering-form"
              className="btn btn-primary btn-sm"
              disabled={savingForm}
            >
              {savingForm ? 'Saving…' : formMode === 'create' ? 'Create Offering' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form id="offering-form" onSubmit={handleSaveForm} className="space-y-4">
          {formError && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div>
                <p>{formError}</p>
                {formApiError?.getAllValidationMessages().map((m, i) => (
                  <p key={i} className="text-xs mt-1">
                    • {m}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="field">
              <label className="label">Course *</label>
              <select
                className="select"
                value={formCourseId}
                onChange={e => setFormCourseId(e.target.value)}
                required
              >
                <option value="">Select course…</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {pickLocalized(c.name, c.nameAr, language)} ({c.creditHours} CH)
                  </option>
                ))}
              </select>
              <FieldRules rules={selectRequiredRules(formCourseId, 'Course', 'المقرر')} compact />
            </div>
            <div className="field">
              <label className="label">Semester *</label>
              <select
                className="select"
                value={formSemesterId}
                onChange={e => setFormSemesterId(e.target.value)}
                required
              >
                <option value="">{loadingLookups ? 'Loading…' : 'Select semester…'}</option>
                {semesters.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.academicYearName} {s.isActive ? '(Active)' : ''}
                  </option>
                ))}
              </select>
              <FieldRules rules={selectRequiredRules(formSemesterId, 'Semester', 'الفصل الدراسي')} compact />
              {!loadingLookups && semesters.length === 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                  No semesters found.{' '}
                  <a href="#/admin/semesters" className="underline font-semibold">
                    Create a semester first
                  </a>
                  .
                </p>
              )}
            </div>
          </div>

          <div className="field">
            <label className="label">Assigned Lead Doctor *</label>
            <select
              className="select"
              value={formDoctorId}
              onChange={e => setFormDoctorId(e.target.value)}
              required
            >
              <option value="">Select doctor…</option>
              {doctors.map(doc => (
                <option key={doc.id} value={doc.id}>
                  {pickLocalized(doc.fullNameEn, doc.fullNameAr, language)} —{' '}
                  {pickLocalized(doc.departmentName, doc.departmentNameAr, language)}
                </option>
              ))}
            </select>
            <FieldRules rules={selectRequiredRules(formDoctorId, 'Lead Doctor', 'أستاذ المادة')} compact />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm">Target Audience Rules (Optional)</div>
                <p className="text-xs muted">
                  Leave empty to open registration to all departments &amp; levels, or add specific Department / Level pairs.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => setFormTargets(prev => [...prev, { departmentId: '', targetLevel: '' }])}
              >
                <Icon name="plus" size="sm" /> Add Target
              </button>
            </div>

            {formTargets.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  className="select flex-1"
                  value={row.departmentId}
                  onChange={e =>
                    setFormTargets(prev =>
                      prev.map((r, i) => (i === idx ? { ...r, departmentId: e.target.value } : r))
                    )
                  }
                >
                  <option value="">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>
                      {pickLocalized(d.nameEn, d.nameAr, language)}
                    </option>
                  ))}
                </select>
                <select
                  className="select w-36"
                  value={row.targetLevel}
                  onChange={e =>
                    setFormTargets(prev =>
                      prev.map((r, i) => (i === idx ? { ...r, targetLevel: e.target.value } : r))
                    )
                  }
                >
                  <option value="">All Levels</option>
                  {[1, 2, 3, 4].map(lvl => (
                    <option key={lvl} value={lvl}>
                      Level {lvl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-danger btn-xs"
                  onClick={() => setFormTargets(prev => prev.filter((_, i) => i !== idx))}
                >
                  Remove
                </button>
              </div>
            ))}

            {formTargets.length > 0 && (
              <FieldRules
                rules={[
                  {
                    en: 'Each target specifies a department and/or level',
                    ar: 'تحديد قسم أو مستوى واحد على الأقل لكل فئة مستهدفة',
                    met: formTargets.every(t => Boolean(t.departmentId || t.targetLevel)),
                  },
                  {
                    en: 'No duplicate Department / Level target rows',
                    ar: 'عدم تكرار نفس القسم والمستوى في الفئات المستهدفة',
                    met:
                      new Set(formTargets.map(t => `${t.departmentId}:${t.targetLevel}`)).size ===
                      formTargets.length,
                  },
                ]}
                compact
              />
            )}
          </div>
        </form>
      </Modal>

      {/* Offering Details Modal */}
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
        icon="info"
        size="lg"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDetailOffering(null)}>
            Close
          </button>
        }
      >
        {detailOffering && (
          <div className="space-y-4 text-sm">
            {detailOffering.courseDescription && (
              <p className="muted leading-relaxed">{detailOffering.courseDescription}</p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="info-tile">
                <small>Enrolled Students</small>
                <b>{detailOffering.enrolledCount}</b>
              </div>
              <div className="info-tile">
                <small>Lab Sections</small>
                <b>{detailOffering.sectionsCount}</b>
              </div>
              <div className="info-tile">
                <small>Unassigned to Section</small>
                <b>{detailOffering.unassignedCount}</b>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3">
              <div className="flex justify-between">
                <span className="muted">Department</span>
                <strong>{pickLocalized(detailOffering.departmentName, detailOffering.departmentNameAr, language)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="muted">Lead Doctor</span>
                <strong>
                  {detailOffering.doctorTitle ? `${detailOffering.doctorTitle} ` : ''}
                  {pickLocalized(detailOffering.doctorName, detailOffering.doctorNameAr, language)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="muted">Doctor Email</span>
                <span className="mono text-xs">{detailOffering.doctorEmail || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="muted">Registration Window</span>
                <span className="text-xs">
                  {formatDateTimeLocalized(detailOffering.registrationStart, language)} →{' '}
                  {formatDateTimeLocalized(detailOffering.registrationEnd, language)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="muted">Drop Window</span>
                <span className="text-xs">
                  {formatDateTimeLocalized(detailOffering.dropStart, language)} →{' '}
                  {formatDateTimeLocalized(detailOffering.dropEnd, language)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="muted">Withdrawal Window</span>
                <span className="text-xs">
                  {formatDateTimeLocalized(detailOffering.withdrawalStart, language)} →{' '}
                  {formatDateTimeLocalized(detailOffering.withdrawalEnd, language)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reassign Doctor Modal */}
      <Modal
        open={doctorModalOffering !== null}
        onClose={() => !savingDoctor && setDoctorModalOffering(null)}
        title="Reassign Lead Doctor"
        subtitle={
          doctorModalOffering
            ? `${doctorModalOffering.courseCode} · ${pickLocalized(doctorModalOffering.courseName, doctorModalOffering.courseNameAr, language)}`
            : undefined
        }
        icon="briefcase"
        size="sm"
        busy={savingDoctor}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingDoctor}
              onClick={() => setDoctorModalOffering(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reassign-doctor-form"
              className="btn btn-primary btn-sm"
              disabled={savingDoctor || !newDoctorId}
            >
              {savingDoctor ? 'Updating…' : 'Assign Doctor'}
            </button>
          </div>
        }
      >
        <form id="reassign-doctor-form" onSubmit={handleAssignDoctor} className="space-y-3">
          {doctorError && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1">
                {doctorErrorCodes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {doctorErrorCodes.map(c => (
                      <span key={c} className="badge badge-danger text-[10px] font-mono">
                        {c} · {getPhase4CodeLabel(c, language)}
                      </span>
                    ))}
                  </div>
                )}
                <p>{doctorError}</p>
              </div>
            </div>
          )}
          <div className="field">
            <label className="label">Select Doctor</label>
            <select
              className="select"
              value={newDoctorId}
              onChange={e => setNewDoctorId(e.target.value)}
              required
            >
              <option value="">Choose doctor…</option>
              {doctors.map(doc => (
                <option key={doc.id} value={doc.id}>
                  {pickLocalized(doc.fullNameEn, doc.fullNameAr, language)} (
                  {pickLocalized(doc.departmentName, doc.departmentNameAr, language)})
                </option>
              ))}
            </select>
            <FieldRules rules={selectRequiredRules(newDoctorId, 'Doctor', 'الدكتور')} compact />
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Course Offering"
        subtitle="Only offerings with no blocking academic activity can be safely deleted."
        icon="alertCircle"
        tone="danger"
        size="sm"
        busy={deleting}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? 'Deleting…' : 'Confirm Delete'}
            </button>
          </div>
        }
      >
        {deleteTarget && (
          <div className="space-y-3">
            <p className="text-sm">
              Are you sure you want to delete{' '}
              <strong>
                {deleteTarget.courseCode} — {pickLocalized(deleteTarget.courseName, deleteTarget.courseNameAr, language)}
              </strong>{' '}
              for <strong>{deleteTarget.semesterName}</strong>?
            </p>
            {deleteError && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alertCircle" size="sm" />
                <div className="space-y-1 text-xs">
                  {deleteErrorCodes.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {deleteErrorCodes.map(c => (
                        <span key={c} className="badge badge-danger text-[10px] font-mono">
                          {c} · {getPhase4CodeLabel(c, language)}
                        </span>
                      ))}
                    </div>
                  )}
                  <p>{deleteError}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Enrolled Students Roster Modal */}
      <Modal
        open={rosterOffering !== null}
        onClose={() => setRosterOffering(null)}
        title={
          rosterOffering
            ? `Enrolled Roster · ${rosterOffering.courseCode}`
            : 'Enrolled Students'
        }
        subtitle={
          rosterOffering
            ? `${pickLocalized(rosterOffering.courseName, rosterOffering.courseNameAr, language)} · ${rosterOffering.semesterName}`
            : undefined
        }
        icon="users"
        size="xl"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setRosterOffering(null)}>
            Close
          </button>
        }
      >
        {rosterOffering && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="text"
                className="input flex-1 min-w-[200px]"
                placeholder="Search student code or name..."
                value={rosterSearch}
                onChange={e => setRosterSearch(e.target.value)}
              />
              <select
                className="select w-48"
                value={rosterSectionId}
                disabled={rosterUnassignedOnly}
                onChange={e => {
                  setRosterSectionId(e.target.value);
                  setRosterPage(1);
                  void fetchRoster(rosterOffering.id, 1, e.target.value, rosterUnassignedOnly, rosterSearch);
                }}
              >
                <option value="">All Sections</option>
                {rosterSections.map(sec => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name} ({sec.studentsCount}/{sec.maxCapacity})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={rosterUnassignedOnly}
                  onChange={e => {
                    const checked = e.target.checked;
                    setRosterUnassignedOnly(checked);
                    if (checked) setRosterSectionId('');
                    setRosterPage(1);
                    void fetchRoster(rosterOffering.id, 1, checked ? '' : rosterSectionId, checked, rosterSearch);
                  }}
                />
                Unassigned only
              </label>
              <button
                type="button"
                className="btn btn-primary btn-xs"
                onClick={() => {
                  setRosterPage(1);
                  void fetchRoster(rosterOffering.id, 1, rosterSectionId, rosterUnassignedOnly, rosterSearch);
                }}
              >
                Search
              </button>
            </div>

            {rosterLoading ? (
              <CardSkeleton count={2} />
            ) : rosterError ? (
              <div className="alert alert-danger">
                <Icon name="alertCircle" size="sm" />
                <p>{rosterError}</p>
              </div>
            ) : rosterStudents.length === 0 ? (
              <p className="text-sm muted text-center py-6">No students match the current roster filter.</p>
            ) : (
              <div className="table-responsive">
                <table className="table w-full text-sm">
                  <thead>
                    <tr>
                      <th>Student Code</th>
                      <th>Student Name</th>
                      <th>Section</th>
                      <th>Enrolled At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rosterStudents.map(st => (
                      <tr key={st.enrollmentId}>
                        <td className="mono">{st.studentCode}</td>
                        <td className="font-medium">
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
            )}

            {rosterMeta && rosterMeta.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs muted">
                  Page {rosterMeta.pageIndex} of {rosterMeta.totalPages} ({rosterMeta.totalCount} students)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    disabled={rosterMeta.pageIndex <= 1}
                    onClick={() => {
                      const prev = Math.max(1, rosterPage - 1);
                      setRosterPage(prev);
                      void fetchRoster(rosterOffering.id, prev, rosterSectionId, rosterUnassignedOnly, rosterSearch);
                    }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    disabled={rosterMeta.pageIndex >= rosterMeta.totalPages}
                    onClick={() => {
                      const next = rosterPage + 1;
                      setRosterPage(next);
                      void fetchRoster(rosterOffering.id, next, rosterSectionId, rosterUnassignedOnly, rosterSearch);
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
