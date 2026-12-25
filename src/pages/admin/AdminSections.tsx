/**
 * Screen 90: Admin Practical Lab Sections Management (Phase 3)
 *
 * 100% Live Backend Integration — All 10 AdminSections Swagger endpoints:
 * - GET    /api/admin/sections
 * - POST   /api/admin/sections (with auto-fill count + warnings)
 * - GET    /api/admin/sections/{id}
 * - PUT    /api/admin/sections/{id}
 * - DELETE /api/admin/sections/{id}
 * - PUT    /api/admin/sections/{id}/ta
 * - GET    /api/admin/sections/{id}/students
 * - POST   /api/admin/sections/{id}/students
 * - DELETE /api/admin/sections/{id}/students/{enrollmentId}
 * - POST   /api/admin/sections/swap
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import { getErrorCodes, getPhase4CodeLabel } from '../../services/phase4Errors';
import type { SemesterOptionItem } from '../../services/semesterService';
import type {
  CourseOfferingListItemDto,
  CreateSectionResultDto,
  OfferingStudentDto,
  PaginationMetadata,
  SectionDto,
  SectionListItemDto,
  SectionStudentDto,
  TeachingAssistantListItemDto,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { Modal } from '../../components/common/Modal';
import { FieldRules } from '../../components/common/FieldRules';
import { numberRangeRules, requiredTextRules, selectRequiredRules } from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

export const AdminSections: React.FC = () => {
  const { showToast, language } = useAuth();

  // Lookups
  const [semesters, setSemesters] = useState<SemesterOptionItem[]>([]);
  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [tas, setTas] = useState<TeachingAssistantListItemDto[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);
  const [offeringsLookupError, setOfferingsLookupError] = useState<string | null>(null);

  // Filters
  const [filterSemesterId, setFilterSemesterId] = useState('');
  const [filterOfferingId, setFilterOfferingId] = useState('');
  const [filterTaId, setFilterTaId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // List state
  const [sections, setSections] = useState<SectionListItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create / Edit modal
  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOfferingId, setFormOfferingId] = useState('');
  const [formName, setFormName] = useState('');
  const [formMaxCapacity, setFormMaxCapacity] = useState('25');
  const [formTaId, setFormTaId] = useState('');
  const [savingForm, setSavingForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formApiError, setFormApiError] = useState<ApiError | null>(null);
  const [createResult, setCreateResult] = useState<CreateSectionResultDto | null>(null);

  // Detail modal
  const [detailSection, setDetailSection] = useState<SectionDto | null>(null);

  // TA Assign modal
  const [taModalSection, setTaModalSection] = useState<SectionListItemDto | null>(null);
  const [selectedTaId, setSelectedTaId] = useState('');
  const [savingTa, setSavingTa] = useState(false);
  const [taError, setTaError] = useState<string | null>(null);
  const [taErrorCodes, setTaErrorCodes] = useState<string[]>([]);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<SectionListItemDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteErrorCodes, setDeleteErrorCodes] = useState<string[]>([]);

  // Roster modal (GET/POST/DELETE students)
  const [rosterSection, setRosterSection] = useState<SectionListItemDto | null>(null);
  const [rosterStudents, setRosterStudents] = useState<SectionStudentDto[]>([]);
  const [rosterMeta, setRosterMeta] = useState<PaginationMetadata | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterPage, setRosterPage] = useState(1);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [candidateStudents, setCandidateStudents] = useState<OfferingStudentDto[]>([]);
  const [addEnrollmentId, setAddEnrollmentId] = useState('');
  const [rosterActionBusy, setRosterActionBusy] = useState(false);

  // Atomic Swap modal
  const [swapOpen, setSwapOpen] = useState(false);
  const [swapOfferingId, setSwapOfferingId] = useState('');
  const [swapCandidates, setSwapCandidates] = useState<OfferingStudentDto[]>([]);
  const [swapLoadingCandidates, setSwapLoadingCandidates] = useState(false);
  const [swapFirstEnrollmentId, setSwapFirstEnrollmentId] = useState('');
  const [swapSecondEnrollmentId, setSwapSecondEnrollmentId] = useState('');
  const [swapping, setSwapping] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);

  const loadSections = useCallback(
    async (
      targetPage = page,
      q = search,
      sId = filterSemesterId,
      oId = filterOfferingId,
      tId = filterTaId
    ) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await api.sections.admin.list({
          SemesterId: sId ? Number(sId) : undefined,
          CourseOfferingId: oId ? Number(oId) : undefined,
          TeachingAssistantId: tId ? Number(tId) : undefined,
          Search: q.trim() || undefined,
          Page: targetPage,
          PageSize: 15,
        });
        setSections(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load sections.');
      } finally {
        setLoading(false);
      }
    },
    [page, search, filterSemesterId, filterOfferingId, filterTaId]
  );

  const loadLookups = useCallback(async () => {
    setLoadingLookups(true);
    setOfferingsLookupError(null);
    try {
      const [semBundle, offRes, taRes] = await Promise.allSettled([
        api.semesters.getAllAcrossYears(),
        api.courseOfferings.admin.listAllOptions(),
        api.people.teachingAssistants.list({ PageIndex: 1, PageSize: 50 }),
      ]);
      if (semBundle.status === 'fulfilled') setSemesters(semBundle.value.semesters);
      if (taRes.status === 'fulfilled') setTas(taRes.value.items ?? []);

      let loadedOfferings: CourseOfferingListItemDto[] = [];
      if (offRes.status === 'fulfilled') {
        loadedOfferings = offRes.value;
        setOfferings(loadedOfferings);
      } else {
        setOfferingsLookupError(
          offRes.reason instanceof Error ? offRes.reason.message : 'Could not load course offerings.'
        );
      }
      return { offerings: loadedOfferings };
    } finally {
      setLoadingLookups(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadLookups(),
      api.sections.admin
        .list({ Page: 1, PageSize: 15 })
        .then(res => {
          if (cancelled) return;
          setSections(res.items ?? []);
          setMeta(res.meta ?? null);
          setLoadError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setLoadError(err instanceof Error ? err.message : 'Failed to load sections.');
        }),
    ]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [loadLookups]);

  const { filteredItems: visibleSections, triggerImmediateSearch } = useSmartSearch({
    items: sections,
    query: search,
    clientFilter: (s, q) =>
      (s.name ?? '').toLowerCase().includes(q) ||
      (s.courseCode ?? '').toLowerCase().includes(q) ||
      (s.courseName ?? '').toLowerCase().includes(q) ||
      (s.courseNameAr ?? '').toLowerCase().includes(q) ||
      (s.teachingAssistantNameEn ?? '').toLowerCase().includes(q) ||
      (s.teachingAssistantNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      void loadSections(1, q);
    },
  });

  const openCreateModal = async () => {
    setFormMode('create');
    setEditingId(null);
    setFormName('');
    setFormMaxCapacity('25');
    setFormTaId('');
    setFormError(null);
    setFormApiError(null);
    setCreateResult(null);

    let list = offerings;
    if (list.length === 0) {
      const fresh = await loadLookups();
      list = fresh.offerings;
    }
    setFormOfferingId(filterOfferingId || (list[0] ? String(list[0].id) : ''));
  };

  const openEditModal = (sec: SectionListItemDto) => {
    setFormMode('edit');
    setEditingId(sec.id);
    setFormOfferingId(String(sec.courseOfferingId));
    setFormName(sec.name ?? '');
    setFormMaxCapacity(String(sec.maxCapacity));
    setFormTaId(sec.teachingAssistantId ? String(sec.teachingAssistantId) : '');
    setFormError(null);
    setFormApiError(null);
    setCreateResult(null);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormApiError(null);

    const cap = Number(formMaxCapacity);
    if (!formName.trim() || !Number.isInteger(cap) || cap <= 0) {
      setFormError('Section name and a positive maximum capacity are required.');
      return;
    }

    setSavingForm(true);
    try {
      if (formMode === 'create') {
        if (!formOfferingId) {
          setFormError('Please select a course offering.');
          setSavingForm(false);
          return;
        }
        const res = await api.sections.admin.create({
          courseOfferingId: Number(formOfferingId),
          name: formName.trim(),
          maxCapacity: cap,
          teachingAssistantId: formTaId ? Number(formTaId) : null,
        });
        setCreateResult(res.data);
        showToast('Section Created', res.message, 'success');
        await loadSections(page);
      } else if (formMode === 'edit' && editingId !== null) {
        const res = await api.sections.admin.update(editingId, {
          name: formName.trim(),
          maxCapacity: cap,
        });
        showToast('Section Updated', res.message, 'success');
        setFormMode(null);
        await loadSections(page);
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setFormApiError(err);
        setFormError(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to save section.');
      }
    } finally {
      setSavingForm(false);
    }
  };

  const openDetailModal = async (id: number) => {
    try {
      const full = await api.sections.admin.getById(id);
      setDetailSection(full);
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Could not load section details.', 'error');
    }
  };

  const handleAssignTa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taModalSection) return;
    setTaError(null);
    setTaErrorCodes([]);
    setSavingTa(true);
    try {
      const res = await api.sections.admin.assignTa(taModalSection.id, {
        teachingAssistantId: selectedTaId ? Number(selectedTaId) : null,
      });
      showToast('Teaching Assistant Updated', res.message, 'success');
      setTaModalSection(null);
      await loadSections(page);
    } catch (err: unknown) {
      setTaError(err instanceof Error ? err.message : 'Failed to update Teaching Assistant.');
      setTaErrorCodes(getErrorCodes(err));
    } finally {
      setSavingTa(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    setDeleteErrorCodes([]);
    try {
      const msg = await api.sections.admin.remove(deleteTarget.id);
      showToast('Section Deleted', msg, 'success');
      setDeleteTarget(null);
      await loadSections(page);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Cannot delete this section.';
      setDeleteError(msg);
      setDeleteErrorCodes(getErrorCodes(err));
      showToast('Delete Failed', msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Roster modal
  const fetchRoster = useCallback(async (sectionId: number, p = 1, q = '') => {
    setRosterLoading(true);
    setRosterError(null);
    try {
      const res = await api.sections.admin.getStudents(sectionId, {
        Search: q.trim() || undefined,
        Page: p,
        PageSize: 15,
      });
      setRosterStudents(res.items ?? []);
      setRosterMeta(res.meta ?? null);
    } catch (err: unknown) {
      setRosterError(err instanceof Error ? err.message : 'Failed to load section students.');
    } finally {
      setRosterLoading(false);
    }
  }, []);

  const fetchOfferingCandidates = useCallback(async (offeringId: number) => {
    try {
      const res = await api.courseOfferings.admin.getStudents(offeringId, { Page: 1, PageSize: 50 });
      setCandidateStudents(res.items ?? []);
    } catch {
      setCandidateStudents([]);
    }
  }, []);

  const openRosterModal = (sec: SectionListItemDto) => {
    setRosterSection(sec);
    setRosterSearch('');
    setRosterPage(1);
    setAddEnrollmentId('');
    void fetchRoster(sec.id, 1, '');
    void fetchOfferingCandidates(sec.courseOfferingId);
  };

  const handleAddStudentToSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterSection || !addEnrollmentId) return;
    setRosterActionBusy(true);
    try {
      const res = await api.sections.admin.addStudent(rosterSection.id, {
        enrollmentId: Number(addEnrollmentId),
      });
      showToast('Student Added', res.message, 'success');
      setAddEnrollmentId('');
      await Promise.all([
        fetchRoster(rosterSection.id, rosterPage, rosterSearch),
        fetchOfferingCandidates(rosterSection.courseOfferingId),
        loadSections(page),
      ]);
    } catch (err: unknown) {
      showToast('Add Failed', err instanceof Error ? err.message : 'Could not add student.', 'error');
    } finally {
      setRosterActionBusy(false);
    }
  };

  const handleRemoveStudentFromSection = async (enrollmentId: number) => {
    if (!rosterSection) return;
    setRosterActionBusy(true);
    try {
      const res = await api.sections.admin.removeStudent(rosterSection.id, enrollmentId);
      showToast('Student Removed', res.message, 'success');
      await Promise.all([
        fetchRoster(rosterSection.id, rosterPage, rosterSearch),
        fetchOfferingCandidates(rosterSection.courseOfferingId),
        loadSections(page),
      ]);
    } catch (err: unknown) {
      showToast('Remove Failed', err instanceof Error ? err.message : 'Could not remove student.', 'error');
    } finally {
      setRosterActionBusy(false);
    }
  };

  // Atomic swap modal
  const openSwapModal = () => {
    const defaultOffId = filterOfferingId || (offerings[0] ? String(offerings[0].id) : '');
    setSwapOpen(true);
    setSwapOfferingId(defaultOffId);
    setSwapFirstEnrollmentId('');
    setSwapSecondEnrollmentId('');
    setSwapError(null);
    if (defaultOffId) {
      void loadSwapCandidates(Number(defaultOffId));
    }
  };

  const loadSwapCandidates = async (offeringId: number) => {
    setSwapLoadingCandidates(true);
    try {
      const res = await api.courseOfferings.admin.getStudents(offeringId, { Page: 1, PageSize: 50 });
      setSwapCandidates((res.items ?? []).filter(s => s.sectionId !== null));
    } catch {
      setSwapCandidates([]);
    } finally {
      setSwapLoadingCandidates(false);
    }
  };

  const handleSwapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSwapError(null);
    if (!swapFirstEnrollmentId || !swapSecondEnrollmentId) {
      setSwapError('Please select two enrolled students from different sections to swap.');
      return;
    }
    if (swapFirstEnrollmentId === swapSecondEnrollmentId) {
      setSwapError('Please select two different students.');
      return;
    }
    setSwapping(true);
    try {
      const res = await api.sections.admin.swapStudents({
        firstEnrollmentId: Number(swapFirstEnrollmentId),
        secondEnrollmentId: Number(swapSecondEnrollmentId),
      });
      showToast('Students Swapped', res.message, 'success');
      setSwapOpen(false);
      await loadSections(page);
    } catch (err: unknown) {
      setSwapError(err instanceof Error ? err.message : 'Swap failed.');
    } finally {
      setSwapping(false);
    }
  };

  const availableToAdd = candidateStudents.filter(c => c.sectionId !== rosterSection?.id);

  return (
    <div className="space-y-6">
      <PageHead
        title="Lab Sections & Student Allocation"
        subtitle="Create sections after registration closes (with alphabetical auto-fill), assign Teaching Assistants, manage section rosters, and swap students atomically."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          { label: 'Course Offerings', href: '#/admin/course-offerings' },
          { label: 'Sections' },
        ]}
        actions={
          <div className="flex gap-2 flex-wrap">
            <button type="button" className="btn btn-secondary btn-sm" onClick={openSwapModal}>
              <Icon name="refresh" size="sm" /> Swap Students
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Icon name="plus" size="sm" /> Create Section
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
              placeholder="Section, course, or TA..."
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
            <label className="label">Teaching Assistant</label>
            <select
              className="select"
              value={filterTaId}
              onChange={e => setFilterTaId(e.target.value)}
            >
              <option value="">All TAs</option>
              {tas.map(t => (
                <option key={t.id} value={t.id}>
                  {pickLocalized(t.fullNameEn, t.fullNameAr, language)}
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
                setFilterTaId('');
                setSearch('');
                setPage(1);
                void loadSections(1, '', '', '', '');
              }}
            >
              Reset
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setPage(1);
                void loadSections(1, search, filterSemesterId, filterOfferingId, filterTaId);
              }}
            >
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Sections Table */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>Could not load sections</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void loadSections(page)}>
            Retry
          </button>
        </div>
      ) : visibleSections.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="grid" size="lg" />
          </div>
          <h3>No Sections Found</h3>
          <p className="text-sm muted">
            Create a section for a course offering once registration closes to auto-fill unassigned enrolled students.
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={openCreateModal}>
            <Icon name="plus" size="sm" /> Create Section
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="card-head">
            <h3>
              Sections{' '}
              <span className="text-xs muted font-normal">
                ({meta?.totalCount ?? visibleSections.length} total)
              </span>
            </h3>
          </div>
          <div className="table-responsive">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Course Offering</th>
                  <th>Assigned TA</th>
                  <th>Capacity &amp; Seats</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleSections.map(sec => {
                  const pct = sec.maxCapacity > 0 ? Math.min(100, Math.round((sec.studentsCount / sec.maxCapacity) * 100)) : 0;
                  return (
                    <tr key={sec.id}>
                      <td>
                        <div className="font-semibold">{sec.name}</div>
                        <div className="text-xs muted">{sec.semesterName}</div>
                      </td>
                      <td>
                        <span className="badge badge-primary">{sec.courseCode}</span>
                        <div className="font-medium text-sm mt-1">
                          {pickLocalized(sec.courseName, sec.courseNameAr, language)}
                        </div>
                      </td>
                      <td>
                        {sec.teachingAssistantId ? (
                          <span className="font-medium text-sm">
                            {pickLocalized(sec.teachingAssistantNameEn, sec.teachingAssistantNameAr, language)}
                          </span>
                        ) : (
                          <span className="chip chip-warning text-xs">Unassigned</span>
                        )}
                      </td>
                      <td>
                        <div className="text-sm font-semibold">
                          {sec.studentsCount} / {sec.maxCapacity}{' '}
                          <span className="text-xs muted font-normal">({sec.freeSeats} free)</span>
                        </div>
                        <div className="progress-bar mt-1" style={{ width: '110px', height: '5px' }}>
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => void openDetailModal(sec.id)}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => openRosterModal(sec)}
                          >
                            Students ({sec.studentsCount})
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => {
                              setTaModalSection(sec);
                              setSelectedTaId(sec.teachingAssistantId ? String(sec.teachingAssistantId) : '');
                              setTaError(null);
                              setTaErrorCodes([]);
                            }}
                          >
                            TA
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => openEditModal(sec)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteErrorCodes([]);
                              setDeleteTarget(sec);
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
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
        </div>
      )}

      {/* Create / Edit Section Modal */}
      <Modal
        open={formMode !== null}
        onClose={() => !savingForm && setFormMode(null)}
        title={formMode === 'create' ? 'Create Section' : `Edit Section #${editingId}`}
        subtitle={
          formMode === 'create'
            ? 'New sections auto-fill alphabetically with unassigned active enrollments up to max capacity.'
            : 'Update section name and seat capacity.'
        }
        icon="grid"
        size="md"
        busy={savingForm}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingForm}
              onClick={() => setFormMode(null)}
            >
              {createResult ? 'Close' : 'Cancel'}
            </button>
            {!createResult && (
              <button
                type="submit"
                form="section-form"
                className="btn btn-primary btn-sm"
                disabled={savingForm}
              >
                {savingForm ? 'Saving…' : formMode === 'create' ? 'Create & Auto-Fill' : 'Save Changes'}
              </button>
            )}
          </div>
        }
      >
        {createResult ? (
          <div className="space-y-4">
            <div className="alert alert-success">
              <Icon name="checkCircle" size="sm" />
              <div>
                <strong>Section &ldquo;{createResult.section.name}&rdquo; Created</strong>
                <p className="text-xs mt-1">
                  Auto-assigned <b>{createResult.studentsAssigned}</b> student(s). Remaining unassigned in offering:{' '}
                  <b>{createResult.remainingUnassigned}</b>.
                </p>
              </div>
            </div>
            {createResult.warnings && createResult.warnings.length > 0 && (
              <div className="alert alert-warning">
                <Icon name="alertCircle" size="sm" />
                <div>
                  <strong>Warnings</strong>
                  {createResult.warnings.map((w, idx) => (
                    <p key={idx} className="text-xs mt-1">
                      • {w}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form id="section-form" onSubmit={handleSaveForm} className="space-y-4">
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

            {formMode === 'create' && (
              <div className="field">
                <label className="label">Course Offering *</label>
                <select
                  className="select"
                  value={formOfferingId}
                  onChange={e => setFormOfferingId(e.target.value)}
                  required
                >
                  <option value="">{loadingLookups ? 'Loading…' : 'Select offering…'}</option>
                  {offerings.map(o => (
                    <option key={o.id} value={o.id}>
                      {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} ({o.semesterName} ·{' '}
                      {o.unassignedCount} unassigned)
                    </option>
                  ))}
                </select>
                <FieldRules rules={selectRequiredRules(formOfferingId, 'Course Offering', 'المقرر المطروح')} compact />
                {offeringsLookupError && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1">{offeringsLookupError}</p>
                )}
                {!loadingLookups && !offeringsLookupError && offerings.length === 0 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                    No course offerings exist yet.{' '}
                    <a href="#/admin/offerings" className="underline font-semibold">
                      Open a course offering first
                    </a>
                    .
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="field">
                <label className="label">Section Name *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Section 1 or A"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  required
                />
                <FieldRules rules={requiredTextRules(formName, 1, 80)} compact />
              </div>
              <div className="field">
                <label className="label">Max Capacity *</label>
                <input
                  type="number"
                  min={1}
                  className="input"
                  value={formMaxCapacity}
                  onChange={e => setFormMaxCapacity(e.target.value)}
                  required
                />
                <FieldRules rules={numberRangeRules(formMaxCapacity, 1, 500, { integer: true })} compact />
              </div>
            </div>

            {formMode === 'create' && (
              <div className="field">
                <label className="label">Teaching Assistant (Optional)</label>
                <select
                  className="select"
                  value={formTaId}
                  onChange={e => setFormTaId(e.target.value)}
                >
                  <option value="">Unassigned (assign later)</option>
                  {tas.map(t => (
                    <option key={t.id} value={t.id}>
                      {pickLocalized(t.fullNameEn, t.fullNameAr, language)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form>
        )}
      </Modal>

      {/* Section Details Modal */}
      <Modal
        open={detailSection !== null}
        onClose={() => setDetailSection(null)}
        title={detailSection ? `${detailSection.name} · ${detailSection.courseCode}` : 'Section Details'}
        subtitle={
          detailSection
            ? `${pickLocalized(detailSection.courseName, detailSection.courseNameAr, language)} · ${detailSection.semesterName}`
            : undefined
        }
        icon="info"
        size="md"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDetailSection(null)}>
            Close
          </button>
        }
      >
        {detailSection && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-3">
              <div className="info-tile">
                <small>Assigned / Cap</small>
                <b>
                  {detailSection.studentsCount} / {detailSection.maxCapacity}
                </b>
              </div>
              <div className="info-tile">
                <small>Free Seats</small>
                <b>{detailSection.freeSeats}</b>
              </div>
              <div className="info-tile">
                <small>Offering Unassigned</small>
                <b>
                  {detailSection.offeringUnassignedCount} / {detailSection.offeringTotalRegistered}
                </b>
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3">
              <div className="flex justify-between">
                <span className="muted">Academic Year</span>
                <strong>{detailSection.academicYearName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="muted">Lead Doctor</span>
                <strong>{pickLocalized(detailSection.doctorNameEn, detailSection.doctorNameAr, language)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="muted">Teaching Assistant</span>
                <strong>
                  {detailSection.teachingAssistantId
                    ? pickLocalized(
                        detailSection.teachingAssistantNameEn,
                        detailSection.teachingAssistantNameAr,
                        language
                      )
                    : 'Unassigned'}
                </strong>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Assign / Unassign TA Modal */}
      <Modal
        open={taModalSection !== null}
        onClose={() => !savingTa && setTaModalSection(null)}
        title="Assign Teaching Assistant"
        subtitle={
          taModalSection ? `${taModalSection.name} · ${taModalSection.courseCode}` : undefined
        }
        icon="users"
        size="sm"
        busy={savingTa}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingTa}
              onClick={() => setTaModalSection(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="assign-ta-form"
              className="btn btn-primary btn-sm"
              disabled={savingTa}
            >
              {savingTa ? 'Saving…' : 'Save TA'}
            </button>
          </div>
        }
      >
        <form id="assign-ta-form" onSubmit={handleAssignTa} className="space-y-3">
          {taError && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1">
                {taErrorCodes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {taErrorCodes.map(c => (
                      <span key={c} className="badge badge-danger text-[10px] font-mono">
                        {c} · {getPhase4CodeLabel(c, language)}
                      </span>
                    ))}
                  </div>
                )}
                <p>{taError}</p>
              </div>
            </div>
          )}
          <div className="field">
            <label className="label">Teaching Assistant</label>
            <select
              className="select"
              value={selectedTaId}
              onChange={e => setSelectedTaId(e.target.value)}
            >
              <option value="">Unassign Teaching Assistant</option>
              {tas.map(t => (
                <option key={t.id} value={t.id}>
                  {pickLocalized(t.fullNameEn, t.fullNameAr, language)} (
                  {pickLocalized(t.departmentName, t.departmentNameAr, language)})
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Section"
        subtitle="Only empty sections with no assigned students or dependent records can be deleted."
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
              Delete section <strong>{deleteTarget.name}</strong> from <strong>{deleteTarget.courseCode}</strong>?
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

      {/* Section Roster Modal (List + Add + Remove) */}
      <Modal
        open={rosterSection !== null}
        onClose={() => setRosterSection(null)}
        title={rosterSection ? `Students · ${rosterSection.name} (${rosterSection.courseCode})` : 'Section Students'}
        subtitle={
          rosterSection
            ? `${pickLocalized(rosterSection.courseName, rosterSection.courseNameAr, language)} · Capacity ${rosterSection.maxCapacity}`
            : undefined
        }
        icon="users"
        size="xl"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setRosterSection(null)}>
            Close
          </button>
        }
      >
        {rosterSection && (
          <div className="space-y-4">
            {/* Add / Move Student Form */}
            <form
              onSubmit={handleAddStudentToSection}
              className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <div className="flex flex-wrap gap-2 items-center">
                <select
                  className="select flex-1 min-w-[240px]"
                  value={addEnrollmentId}
                  onChange={e => setAddEnrollmentId(e.target.value)}
                  disabled={rosterActionBusy}
                >
                  <option value="">Add or move an enrolled student into {rosterSection.name}…</option>
                  {availableToAdd.map(st => (
                    <option key={st.enrollmentId} value={st.enrollmentId}>
                      {st.studentCode} · {pickLocalized(st.fullNameEn, st.fullNameAr, language)} (
                      {st.sectionName ? `Currently: ${st.sectionName}` : 'Unassigned'})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={rosterActionBusy || !addEnrollmentId}
                >
                  <Icon name="plus" size="sm" /> Add to Section
                </button>
              </div>
              <FieldRules rules={selectRequiredRules(addEnrollmentId, 'Student', 'الطالب')} compact />
            </form>

            {/* Search bar */}
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                placeholder="Search student code or name in this section..."
                value={rosterSearch}
                onChange={e => setRosterSearch(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setRosterPage(1);
                  void fetchRoster(rosterSection.id, 1, rosterSearch);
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
              <p className="text-sm muted text-center py-6">No students are currently assigned to this section.</p>
            ) : (
              <div className="table-responsive">
                <table className="table w-full text-sm">
                  <thead>
                    <tr>
                      <th>Student Code</th>
                      <th>Student Name</th>
                      <th>Enrolled At</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rosterStudents.map(st => (
                      <tr key={st.enrollmentId}>
                        <td className="mono">{st.studentCode}</td>
                        <td className="font-medium">
                          {pickLocalized(st.studentNameEn, st.studentNameAr, language)}
                        </td>
                        <td className="text-xs muted">
                          {formatDateTimeLocalized(st.enrollmentDate, language)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            disabled={rosterActionBusy}
                            onClick={() => void handleRemoveStudentFromSection(st.enrollmentId)}
                          >
                            Remove from Section
                          </button>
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
                  Page {rosterMeta.pageIndex} of {rosterMeta.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    disabled={rosterMeta.pageIndex <= 1}
                    onClick={() => {
                      const prev = Math.max(1, rosterPage - 1);
                      setRosterPage(prev);
                      void fetchRoster(rosterSection.id, prev, rosterSearch);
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
                      void fetchRoster(rosterSection.id, next, rosterSearch);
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

      {/* Atomic Swap Modal */}
      <Modal
        open={swapOpen}
        onClose={() => !swapping && setSwapOpen(false)}
        title="Atomic Student Section Swap"
        subtitle="Swap two enrolled students between their sections in the same offering — works even when both sections are full."
        icon="refresh"
        size="md"
        busy={swapping}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={swapping}
              onClick={() => setSwapOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="swap-students-form"
              className="btn btn-primary btn-sm"
              disabled={swapping || !swapFirstEnrollmentId || !swapSecondEnrollmentId}
            >
              {swapping ? 'Swapping…' : 'Swap Students'}
            </button>
          </div>
        }
      >
        <form id="swap-students-form" onSubmit={handleSwapSubmit} className="space-y-4">
          {swapError && (
            <div className="alert alert-danger">
              <Icon name="alertCircle" size="sm" />
              <p>{swapError}</p>
            </div>
          )}

          <div className="field">
            <label className="label">Course Offering *</label>
            <select
              className="select"
              value={swapOfferingId}
              onChange={e => {
                setSwapOfferingId(e.target.value);
                setSwapFirstEnrollmentId('');
                setSwapSecondEnrollmentId('');
                if (e.target.value) void loadSwapCandidates(Number(e.target.value));
              }}
              required
            >
              <option value="">Select offering…</option>
              {offerings.map(o => (
                <option key={o.id} value={o.id}>
                  {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} ({o.semesterName})
                </option>
              ))}
            </select>
            <FieldRules rules={selectRequiredRules(swapOfferingId, 'Course Offering', 'المقرر المطروح')} compact />
          </div>

          {swapLoadingCandidates ? (
            <p className="text-xs muted">Loading assigned students…</p>
          ) : swapCandidates.length < 2 ? (
            <p className="text-xs muted">At least two students assigned to sections in this offering are required.</p>
          ) : (
            <>
              <div className="field">
                <label className="label">First Student *</label>
                <select
                  className="select"
                  value={swapFirstEnrollmentId}
                  onChange={e => setSwapFirstEnrollmentId(e.target.value)}
                  required
                >
                  <option value="">Choose first student…</option>
                  {swapCandidates.map(c => (
                    <option key={c.enrollmentId} value={c.enrollmentId}>
                      [{c.sectionName}] {c.studentCode} · {pickLocalized(c.fullNameEn, c.fullNameAr, language)}
                    </option>
                  ))}
                </select>
                <FieldRules rules={selectRequiredRules(swapFirstEnrollmentId, 'First Student', 'الطالب الأول')} compact />
              </div>
              <div className="field">
                <label className="label">Second Student *</label>
                <select
                  className="select"
                  value={swapSecondEnrollmentId}
                  onChange={e => setSwapSecondEnrollmentId(e.target.value)}
                  required
                >
                  <option value="">Choose second student…</option>
                  {swapCandidates.map(c => (
                    <option key={c.enrollmentId} value={c.enrollmentId}>
                      [{c.sectionName}] {c.studentCode} · {pickLocalized(c.fullNameEn, c.fullNameAr, language)}
                    </option>
                  ))}
                </select>
                <FieldRules
                  rules={[
                    ...selectRequiredRules(swapSecondEnrollmentId, 'Second Student', 'الطالب الثاني'),
                    {
                      en: 'Different student from First Student',
                      ar: 'يجب اختيار طالب مختلف عن الطالب الأول',
                      met: Boolean(swapSecondEnrollmentId) && swapSecondEnrollmentId !== swapFirstEnrollmentId,
                    },
                    {
                      en: 'Students must belong to different sections',
                      ar: 'يجب أن ينتمي الطالبان إلى سكشنين مختلفين',
                      met: (() => {
                        const first = swapCandidates.find(c => String(c.enrollmentId) === swapFirstEnrollmentId);
                        const second = swapCandidates.find(c => String(c.enrollmentId) === swapSecondEnrollmentId);
                        return Boolean(first && second && first.sectionId !== second.sectionId);
                      })(),
                    },
                  ]}
                  compact
                />
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
};
