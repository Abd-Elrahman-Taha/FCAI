/**
 * Module C — Admin Weekly Timetable Builder & Conflict Engine
 *
 * 100% Live Backend Integration (5 Confirmed Swagger Endpoints, Zero static/fakeApi):
 * - GET    /api/admin/timetable
 * - POST   /api/admin/timetable-entries/validate
 * - POST   /api/admin/timetable-entries
 * - PUT    /api/admin/timetable-entries/{id}
 * - DELETE /api/admin/timetable-entries/{id}
 *
 * Business Rules Implemented:
 * - Saturday-to-Friday ordering; adjacent time slots allowed; room capacity is non-blocking.
 * - Supports Lecture sessions (Lecture Hall) and Section sessions (one or more same-TA sections
 *   from the same offering, placed in a Section Room or Lecture Hall).
 * - Live pre-save validation showing hard conflicts distinctly from advisory warnings (passing
 *   `excludeTimetableEntryId` when editing).
 * - Save Confirmation Workflow: submits `confirmWarnings: false` first -> 409 blocks save with
 *   hard conflict details -> 400 `CONFIRMATION_REQUIRED` opens a confirmation modal -> confirming
 *   resubmits the exact payload with `confirmWarnings: true`.
 * - Delete confirmation handles `TIMETABLE_ENTRY_HAS_ATTENDANCE` guard cleanly.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../../services/api';
import {
  extractTimetableConflicts,
  extractTimetableWarnings,
  getErrorCodes,
  getPhase4CodeLabel,
  isConfirmationRequiredError,
} from '../../services/phase4Errors';
import type { SemesterOptionItem } from '../../services/semesterService';
import type {
  CourseOfferingListItemDto,
  DepartmentLookupDto,
  DoctorListItemDto,
  PaginationMetadata,
  SectionListItemDto,
  TeachingAssistantListItemDto,
} from '../../types/api';
import {
  DAYS_OF_WEEK,
  formatTimeRange,
  getDayLabel,
  toApiTime,
  toInputTime,
  type CreateTimetableEntryRequest,
  type DayOfWeekName,
  type LectureHallListItemDto,
  type SectionRoomListItemDto,
  type SessionType,
  type TimetableConflictDto,
  type TimetableEntryDto,
  type TimetableValidationResultDto,
  type TimetableWarningDto,
  type UpdateTimetableEntryRequest,
} from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { Modal } from '../../components/common/Modal';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ApiValidationList, FieldRules } from '../../components/common/FieldRules';
import { endTimeAfterStartRules, selectRequiredRules } from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { pickLocalized } from '../../i18n/localize';

type ViewMode = 'grid' | 'table';
type RoomKind = 'sectionRoom' | 'lectureHall';

interface EntryFormState {
  courseOfferingId: string;
  sessionType: SessionType;
  sectionIds: number[];
  roomKind: RoomKind;
  lectureHallId: string;
  sectionRoomId: string;
  dayOfWeek: DayOfWeekName;
  startTime: string;
  endTime: string;
}

const DEFAULT_FORM: EntryFormState = {
  courseOfferingId: '',
  sessionType: 'Lecture',
  sectionIds: [],
  roomKind: 'lectureHall',
  lectureHallId: '',
  sectionRoomId: '',
  dayOfWeek: 'Saturday',
  startTime: '09:00',
  endTime: '11:00',
};

export const AdminTimetable: React.FC = () => {
  const { showToast, language } = useAuth();
  const { activeSemester } = useAcademic();
  const isAr = language === 'ar';

  // Lookups
  const [semesters, setSemesters] = useState<SemesterOptionItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentLookupDto[]>([]);
  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [doctors, setDoctors] = useState<DoctorListItemDto[]>([]);
  const [tas, setTas] = useState<TeachingAssistantListItemDto[]>([]);
  const [lectureHalls, setLectureHalls] = useState<LectureHallListItemDto[]>([]);
  const [sectionRooms, setSectionRooms] = useState<SectionRoomListItemDto[]>([]);
  const [loadingLookups, setLoadingLookups] = useState<boolean>(false);

  // Filters & View Mode
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [filterSemesterId, setFilterSemesterId] = useState<string>('');
  const [filterDepartmentId, setFilterDepartmentId] = useState<string>('');
  const [filterTargetLevel, setFilterTargetLevel] = useState<string>('');
  const [filterOfferingId, setFilterOfferingId] = useState<string>('');
  const [filterDoctorId, setFilterDoctorId] = useState<string>('');
  const [filterTaId, setFilterTaId] = useState<string>('');
  const [filterLectureHallId, setFilterLectureHallId] = useState<string>('');
  const [filterSectionRoomId, setFilterSectionRoomId] = useState<string>('');
  const [filterSessionType, setFilterSessionType] = useState<string>('');
  const [filterDayOfWeek, setFilterDayOfWeek] = useState<string>('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);

  const [searchInput, setSearchInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = viewMode === 'grid' ? 50 : 20;

  // Entries Data
  const [entries, setEntries] = useState<TimetableEntryDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create / Edit Modal State
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingEntry, setEditingEntry] = useState<TimetableEntryDto | null>(null);
  const [form, setForm] = useState<EntryFormState>(DEFAULT_FORM);
  const [offeringSections, setOfferingSections] = useState<SectionListItemDto[]>([]);
  const [loadingSections, setLoadingSections] = useState<boolean>(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [saveApiError, setSaveApiError] = useState<ApiError | null>(null);
  const [hardConflicts, setHardConflicts] = useState<TimetableConflictDto[]>([]);
  const [validationResult, setValidationResult] = useState<TimetableValidationResultDto | null>(null);
  const [validating, setValidating] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Warning Confirmation Modal (for 400 CONFIRMATION_REQUIRED)
  const [confirmModalWarnings, setConfirmModalWarnings] = useState<TimetableWarningDto[] | null>(null);
  const [pendingCreatePayload, setPendingCreatePayload] = useState<CreateTimetableEntryRequest | null>(null);
  const [pendingUpdatePayload, setPendingUpdatePayload] = useState<{
    id: number;
    payload: UpdateTimetableEntryRequest;
  } | null>(null);

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<TimetableEntryDto | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

  const { filteredItems: visibleEntries, triggerImmediateSearch } = useSmartSearch({
    items: entries,
    query: searchInput,
    clientFilter: (e, q) =>
      (e.courseCode ?? '').toLowerCase().includes(q) ||
      (e.courseName ?? '').toLowerCase().includes(q) ||
      (e.courseNameAr ?? '').toLowerCase().includes(q) ||
      (e.doctorNameEn ?? '').toLowerCase().includes(q) ||
      (e.doctorNameAr ?? '').toLowerCase().includes(q) ||
      (e.teachingAssistantNameEn ?? '').toLowerCase().includes(q) ||
      (e.teachingAssistantNameAr ?? '').toLowerCase().includes(q) ||
      (e.lectureHallName ?? '').toLowerCase().includes(q) ||
      (e.lectureHallNameAr ?? '').toLowerCase().includes(q) ||
      (e.sectionRoomName ?? '').toLowerCase().includes(q) ||
      (e.sectionRoomNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      setSearchQuery(q);
    },
  });

  const activeSemesterId = activeSemester?.id;

  // Load initial lookups once
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setLoadingLookups(true);
    });
    Promise.allSettled([
      api.semesters.getAllAcrossYears(),
      api.departments.getLookup(),
      api.people.doctors.list({ PageIndex: 1, PageSize: 50 }),
      api.people.teachingAssistants.list({ PageIndex: 1, PageSize: 50 }),
      api.rooms.lectureHalls.listAllOptions(false),
      api.rooms.sectionRooms.listAllOptions(false),
    ])
      .then(([semRes, depRes, docRes, taRes, hallRes, roomRes]) => {
        if (cancelled) return;
        if (semRes.status === 'fulfilled') {
          setSemesters(semRes.value.semesters);
          const def = semRes.value.semesters.find(s => s.isActive) ?? semRes.value.semesters[0];
          if (def && !filterSemesterId) {
            setFilterSemesterId(String(def.id));
          }
        }
        if (depRes.status === 'fulfilled') setDepartments(depRes.value);
        if (docRes.status === 'fulfilled') setDoctors(docRes.value.items ?? []);
        if (taRes.status === 'fulfilled') setTas(taRes.value.items ?? []);
        if (hallRes.status === 'fulfilled') setLectureHalls(hallRes.value);
        if (roomRes.status === 'fulfilled') setSectionRooms(roomRes.value);
      })
      .finally(() => {
        if (!cancelled) setLoadingLookups(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load course offerings scoped to selected semester (or all if unselected)
  useEffect(() => {
    let cancelled = false;
    const semNum = filterSemesterId ? Number(filterSemesterId) : activeSemester?.id;
    api.courseOfferings.admin
      .listAllOptions(semNum)
      .then(list => {
        if (!cancelled) setOfferings(list);
      })
      .catch(() => {
        if (!cancelled) setOfferings([]);
      });
    return () => {
      cancelled = true;
    };
  }, [filterSemesterId, activeSemester?.id]);

  // Fetch timetable entries
  const fetchEntries = useCallback(
    async (targetPage = page, targetSearch = searchQuery) => {
      setLoading(true);
      setLoadError(null);
      try {
        const semNum = filterSemesterId ? Number(filterSemesterId) : activeSemesterId;
        const res = await api.timetable.admin.list({
          SemesterId: semNum,
          DepartmentId: filterDepartmentId ? Number(filterDepartmentId) : undefined,
          TargetLevel: filterTargetLevel ? Number(filterTargetLevel) : undefined,
          CourseOfferingId: filterOfferingId ? Number(filterOfferingId) : undefined,
          DoctorId: filterDoctorId ? Number(filterDoctorId) : undefined,
          TeachingAssistantId: filterTaId ? Number(filterTaId) : undefined,
          LectureHallId: filterLectureHallId ? Number(filterLectureHallId) : undefined,
          SectionRoomId: filterSectionRoomId ? Number(filterSectionRoomId) : undefined,
          SessionType: (filterSessionType as SessionType) || undefined,
          DayOfWeek: filterDayOfWeek || undefined,
          Search: targetSearch.trim() || undefined,
          Page: targetPage,
          PageSize: pageSize,
        });
        setEntries(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load weekly timetable.');
      } finally {
        setLoading(false);
      }
    },
    [
      page,
      searchQuery,
      pageSize,
      filterSemesterId,
      activeSemesterId,
      filterDepartmentId,
      filterTargetLevel,
      filterOfferingId,
      filterDoctorId,
      filterTaId,
      filterLectureHallId,
      filterSectionRoomId,
      filterSessionType,
      filterDayOfWeek,
    ]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchEntries(page, searchQuery);
    });
    return () => {
      active = false;
    };
  }, [fetchEntries, page, searchQuery]);

  // Load sections for the currently selected course offering in Create/Edit modal
  const loadOfferingSections = useCallback(async (offeringIdStr: string) => {
    if (!offeringIdStr) {
      setOfferingSections([]);
      return;
    }
    setLoadingSections(true);
    try {
      const res = await api.sections.admin.list({
        CourseOfferingId: Number(offeringIdStr),
        Page: 1,
        PageSize: 50,
      });
      setOfferingSections(res.items ?? []);
    } catch {
      setOfferingSections([]);
    } finally {
      setLoadingSections(false);
    }
  }, []);

  // Active rooms only for dropdowns in the form (keeping currently selected room if editing an inactive one)
  const activeLectureHalls = useMemo(
    () => lectureHalls.filter(h => h.isActive || String(h.id) === form.lectureHallId),
    [lectureHalls, form.lectureHallId]
  );
  const activeSectionRooms = useMemo(
    () => sectionRooms.filter(r => r.isActive || String(r.id) === form.sectionRoomId),
    [sectionRooms, form.sectionRoomId]
  );

  // Group entries by Saturday..Friday for Weekly Grid view
  const entriesByDay = useMemo(() => {
    const map = new Map<DayOfWeekName, TimetableEntryDto[]>();
    for (const d of DAYS_OF_WEEK) map.set(d.value, []);
    for (const item of visibleEntries) {
      const matched = DAYS_OF_WEEK.find(d => d.value.toLowerCase() === (item.dayOfWeek || '').toLowerCase());
      if (matched) {
        map.get(matched.value)!.push(item);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    }
    return map;
  }, [visibleEntries]);

  const resetFilters = () => {
    setFilterDepartmentId('');
    setFilterTargetLevel('');
    setFilterOfferingId('');
    setFilterDoctorId('');
    setFilterTaId('');
    setFilterLectureHallId('');
    setFilterSectionRoomId('');
    setFilterSessionType('');
    setFilterDayOfWeek('');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const openCreateModal = (presetDay?: DayOfWeekName) => {
    setEditorMode('create');
    setEditingEntry(null);
    setClientError(null);
    setSaveApiError(null);
    setHardConflicts([]);
    setValidationResult(null);

    const defaultOfferingId = filterOfferingId || (offerings[0] ? String(offerings[0].id) : '');
    const defaultHallId = activeLectureHalls[0] ? String(activeLectureHalls[0].id) : '';
    const defaultSecRoomId = activeSectionRooms[0] ? String(activeSectionRooms[0].id) : '';

    setForm({
      ...DEFAULT_FORM,
      courseOfferingId: defaultOfferingId,
      lectureHallId: defaultHallId,
      sectionRoomId: defaultSecRoomId,
      dayOfWeek: presetDay || 'Saturday',
    });
    void loadOfferingSections(defaultOfferingId);
  };

  const openEditModal = (entry: TimetableEntryDto) => {
    setEditorMode('edit');
    setEditingEntry(entry);
    setClientError(null);
    setSaveApiError(null);
    setHardConflicts([]);
    setValidationResult(null);

    const existingSectionIds =
      entry.sections && entry.sections.length > 0
        ? entry.sections.map(s => s.sectionId)
        : entry.sectionId
        ? [entry.sectionId]
        : [];
    const roomKind: RoomKind = entry.sectionRoomId ? 'sectionRoom' : 'lectureHall';
    const dayMatch = DAYS_OF_WEEK.find(d => d.value.toLowerCase() === (entry.dayOfWeek || '').toLowerCase());

    setForm({
      courseOfferingId: String(entry.courseOfferingId),
      sessionType: entry.sessionType,
      sectionIds: existingSectionIds,
      roomKind,
      lectureHallId: entry.lectureHallId ? String(entry.lectureHallId) : '',
      sectionRoomId: entry.sectionRoomId ? String(entry.sectionRoomId) : '',
      dayOfWeek: dayMatch ? dayMatch.value : 'Saturday',
      startTime: toInputTime(entry.startTime) || '09:00',
      endTime: toInputTime(entry.endTime) || '11:00',
    });
    void loadOfferingSections(String(entry.courseOfferingId));
  };

  const toggleSectionSelection = (secId: number) => {
    setValidationResult(null);
    setHardConflicts([]);
    setForm(prev => {
      const exists = prev.sectionIds.includes(secId);
      return {
        ...prev,
        sectionIds: exists ? prev.sectionIds.filter(id => id !== secId) : [...prev.sectionIds, secId],
      };
    });
  };

  const validateClientForm = (): string | null => {
    if (!form.courseOfferingId) {
      return isAr ? 'يرجى اختيار مقرر مطروح.' : 'Please select a course offering.';
    }
    if (!form.startTime || !form.endTime) {
      return isAr ? 'يرجى تحديد وقت البداية والنهاية.' : 'Please select both start and end times.';
    }
    if (toApiTime(form.endTime) <= toApiTime(form.startTime)) {
      return isAr ? 'وقت النهاية يجب أن يكون بعد وقت البداية.' : 'End time must be after start time.';
    }
    if (form.sessionType === 'Lecture') {
      if (!form.lectureHallId) {
        return isAr ? 'يرجى اختيار مدرج المحاضرات.' : 'Please select a lecture hall for the lecture session.';
      }
    } else {
      if (form.sectionIds.length === 0) {
        return isAr
          ? 'يرجى اختيار سكشن واحد على الأقل لجلسة السكشن.'
          : 'Please select at least one section for a Section session.';
      }
      if (form.roomKind === 'sectionRoom' && !form.sectionRoomId) {
        return isAr ? 'يرجى اختيار قاعة السكشن.' : 'Please select a section room.';
      }
      if (form.roomKind === 'lectureHall' && !form.lectureHallId) {
        return isAr ? 'يرجى اختيار مدرج المحاضرات.' : 'Please select a lecture hall.';
      }
    }
    return null;
  };

  const buildRoomFields = () => {
    if (form.sessionType === 'Lecture') {
      return {
        lectureHallId: Number(form.lectureHallId),
        sectionRoomId: null as number | null,
      };
    }
    if (form.roomKind === 'sectionRoom') {
      return {
        lectureHallId: null as number | null,
        sectionRoomId: Number(form.sectionRoomId),
      };
    }
    return {
      lectureHallId: Number(form.lectureHallId),
      sectionRoomId: null as number | null,
    };
  };

  const handleRunLiveValidate = async () => {
    setClientError(null);
    setSaveApiError(null);
    setHardConflicts([]);
    const err = validateClientForm();
    if (err) {
      setClientError(err);
      return;
    }

    setValidating(true);
    try {
      const rooms = buildRoomFields();
      const res = await api.timetable.admin.validate({
        courseOfferingId: Number(form.courseOfferingId),
        sessionType: form.sessionType,
        sectionIds: form.sessionType === 'Section' ? form.sectionIds : null,
        lectureHallId: rooms.lectureHallId,
        sectionRoomId: rooms.sectionRoomId,
        dayOfWeek: form.dayOfWeek,
        startTime: toApiTime(form.startTime),
        endTime: toApiTime(form.endTime),
        excludeTimetableEntryId: editorMode === 'edit' && editingEntry ? editingEntry.id : null,
      });
      setValidationResult(res);
    } catch (e: unknown) {
      if (e instanceof ApiError) {
        setSaveApiError(e);
        const conflicts = extractTimetableConflicts(e);
        if (conflicts.length > 0) setHardConflicts(conflicts);
      } else {
        setClientError(e instanceof Error ? e.message : 'Validation request failed.');
      }
    } finally {
      setValidating(false);
    }
  };

  const executeSave = async (confirmWarnings: boolean) => {
    setClientError(null);
    setSaveApiError(null);
    setHardConflicts([]);

    const err = validateClientForm();
    if (err) {
      setClientError(err);
      return;
    }

    const rooms = buildRoomFields();
    setSaving(true);
    try {
      if (editorMode === 'create') {
        const payload: CreateTimetableEntryRequest = {
          courseOfferingId: Number(form.courseOfferingId),
          sessionType: form.sessionType,
          sectionIds: form.sessionType === 'Section' ? form.sectionIds : null,
          lectureHallId: rooms.lectureHallId,
          sectionRoomId: rooms.sectionRoomId,
          dayOfWeek: form.dayOfWeek,
          startTime: toApiTime(form.startTime),
          endTime: toApiTime(form.endTime),
          confirmWarnings,
        };
        const res = await api.timetable.admin.create(payload);
        const warnCount = res.data.warnings?.length ?? 0;
        showToast(
          isAr ? 'تمت إضافة الحصة بنجاح' : 'Session Scheduled',
          warnCount > 0
            ? `${res.message} (${isAr ? `مع ${warnCount} تحذير مؤكد` : `with ${warnCount} confirmed warning(s)`})`
            : res.message,
          'success'
        );
      } else if (editorMode === 'edit' && editingEntry) {
        const payload: UpdateTimetableEntryRequest = {
          sessionType: form.sessionType,
          sectionIds: form.sessionType === 'Section' ? form.sectionIds : null,
          lectureHallId: rooms.lectureHallId,
          sectionRoomId: rooms.sectionRoomId,
          dayOfWeek: form.dayOfWeek,
          startTime: toApiTime(form.startTime),
          endTime: toApiTime(form.endTime),
          confirmWarnings,
        };
        const res = await api.timetable.admin.update(editingEntry.id, payload);
        showToast(isAr ? 'تم تحديث الحصة بنجاح' : 'Session Updated', res.message, 'success');
      }

      // Close modals and refresh timetable from backend
      setConfirmModalWarnings(null);
      setPendingCreatePayload(null);
      setPendingUpdatePayload(null);
      setEditorMode(null);
      setEditingEntry(null);
      await fetchEntries(page, searchQuery);
    } catch (e: unknown) {
      if (e instanceof ApiError) {
        // 409 -> Hard conflicts (strictly blocking, NEVER bypassable)
        if (e.status === 409) {
          setSaveApiError(e);
          setHardConflicts(extractTimetableConflicts(e));
          setConfirmModalWarnings(null);
          return;
        }
        // 400 CONFIRMATION_REQUIRED -> Advisory warnings confirmation modal
        if (!confirmWarnings && isConfirmationRequiredError(e)) {
          const warnings = extractTimetableWarnings(e);
          const fallbackWarnings: TimetableWarningDto[] =
            warnings.length > 0 ? warnings : [{ code: 'CONFIRMATION_REQUIRED', message: e.message }];
          setConfirmModalWarnings(fallbackWarnings);
          if (editorMode === 'create') {
            setPendingCreatePayload({
              courseOfferingId: Number(form.courseOfferingId),
              sessionType: form.sessionType,
              sectionIds: form.sessionType === 'Section' ? form.sectionIds : null,
              lectureHallId: rooms.lectureHallId,
              sectionRoomId: rooms.sectionRoomId,
              dayOfWeek: form.dayOfWeek,
              startTime: toApiTime(form.startTime),
              endTime: toApiTime(form.endTime),
              confirmWarnings: true,
            });
            setPendingUpdatePayload(null);
          } else if (editorMode === 'edit' && editingEntry) {
            setPendingUpdatePayload({
              id: editingEntry.id,
              payload: {
                sessionType: form.sessionType,
                sectionIds: form.sessionType === 'Section' ? form.sectionIds : null,
                lectureHallId: rooms.lectureHallId,
                sectionRoomId: rooms.sectionRoomId,
                dayOfWeek: form.dayOfWeek,
                startTime: toApiTime(form.startTime),
                endTime: toApiTime(form.endTime),
                confirmWarnings: true,
              },
            });
            setPendingCreatePayload(null);
          }
          return;
        }
        // Any other backend error
        setSaveApiError(e);
        const extracted = extractTimetableConflicts(e);
        if (extracted.length > 0) setHardConflicts(extracted);
      } else {
        setClientError(e instanceof Error ? e.message : 'Unable to save timetable entry.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmWarningsAndSave = async () => {
    setSaving(true);
    setSaveApiError(null);
    setHardConflicts([]);
    try {
      if (pendingCreatePayload) {
        const res = await api.timetable.admin.create(pendingCreatePayload);
        showToast(isAr ? 'تمت إضافة الحصة مع تأكيد التحذيرات' : 'Session Saved (Warnings Confirmed)', res.message, 'success');
      } else if (pendingUpdatePayload) {
        const res = await api.timetable.admin.update(pendingUpdatePayload.id, pendingUpdatePayload.payload);
        showToast(isAr ? 'تم تحديث الحصة مع تأكيد التحذيرات' : 'Session Updated (Warnings Confirmed)', res.message, 'success');
      }
      setConfirmModalWarnings(null);
      setPendingCreatePayload(null);
      setPendingUpdatePayload(null);
      setEditorMode(null);
      setEditingEntry(null);
      await fetchEntries(page, searchQuery);
    } catch (e: unknown) {
      setConfirmModalWarnings(null);
      if (e instanceof ApiError) {
        setSaveApiError(e);
        setHardConflicts(extractTimetableConflicts(e));
      } else {
        setClientError(e instanceof Error ? e.message : 'Save failed.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const msg = await api.timetable.admin.remove(deleteTarget.id);
      showToast(isAr ? 'تم حذف الحصة' : 'Timetable Entry Deleted', msg, 'success');
      setDeleteTarget(null);
      await fetchEntries(page, searchQuery);
    } catch (e: unknown) {
      if (e instanceof ApiError) {
        setDeleteError(e);
      } else {
        setDeleteError(new ApiError(e instanceof Error ? e.message : 'Delete failed.', 400));
      }
    } finally {
      setDeleting(false);
    }
  };

  const renderRoomName = (e: TimetableEntryDto) => {
    const room = e.lectureHallId
      ? pickLocalized(e.lectureHallName, e.lectureHallNameAr, language)
      : pickLocalized(e.sectionRoomName, e.sectionRoomNameAr, language);
    const floor = pickLocalized(e.roomFloor, e.roomFloorAr, language);
    return floor ? `${room} (${floor})` : room || '—';
  };

  const renderSectionTags = (e: TimetableEntryDto) => {
    if (e.sessionType !== 'Section') return null;
    const list = e.sections && e.sections.length > 0 ? e.sections : e.sectionName ? [{ sectionId: e.sectionId || 0, sectionName: e.sectionName }] : [];
    if (list.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {list.map(sec => (
          <span key={`${sec.sectionId}-${sec.sectionName}`} className="badge badge-info text-[10px]">
            {sec.sectionName || `#${sec.sectionId}`}
          </span>
        ))}
        {list.length > 1 && (
          <span className="badge badge-neutral text-[10px]">
            {isAr ? 'جلسة مشتركة' : 'Shared'}
          </span>
        )}
      </div>
    );
  };

  // Detect mixed TAs among selected sections in modal to give immediate visual guidance (backend remains authoritative)
  const selectedSectionsInfo = useMemo(
    () => offeringSections.filter(s => form.sectionIds.includes(s.id)),
    [offeringSections, form.sectionIds]
  );
  const selectedDistinctTAs = useMemo(() => {
    const ids = new Set(selectedSectionsInfo.map(s => s.teachingAssistantId ?? 'unassigned'));
    return ids.size;
  }, [selectedSectionsInfo]);

  const lectureCount = visibleEntries.filter(e => e.sessionType === 'Lecture').length;
  const sectionCount = visibleEntries.filter(e => e.sessionType === 'Section').length;
  const saveErrCodes = saveApiError ? getErrorCodes(saveApiError) : [];
  const deleteErrCodes = deleteError ? getErrorCodes(deleteError) : [];

  return (
    <div className="space-y-5">
      <PageHead
        title="Weekly Timetable Builder & Conflict Engine"
        subtitle="Schedule college lectures and shared/individual lab sections with live conflict detection and advisory preference warnings."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          { label: 'Weekly Timetable' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/admin/rooms" className="btn btn-secondary btn-sm">
              <Icon name="building" size="sm" /> {isAr ? 'القاعات والمدرجات' : 'Physical Rooms'}
            </a>
            <a href="#/admin/preferences" className="btn btn-secondary btn-sm">
              <Icon name="sliders" size="sm" /> {isAr ? 'رغبات أعضاء التدريس' : 'Faculty Preferences'}
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openCreateModal()}
            >
              <Icon name="plus" size="sm" /> {isAr ? 'إضافة حصة للجدول' : 'Add Timetable Entry'}
            </button>
          </div>
        }
      />

      {/* Summary Strip & View Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'إجمالي الحصص المجدولة' : 'Total Scheduled Entries'}</span>
            <span className="kpi-ico info"><Icon name="calendar" size="sm" /></span>
          </div>
          <div className="kpi-value">{meta?.totalCount ?? visibleEntries.length}</div>
          <div className="kpi-meta">
            {isAr ? `المعروض حالياً: ${visibleEntries.length}` : `Showing ${visibleEntries.length} in current page`}
          </div>
        </div>

        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'المحاضرات (مدرجات)' : 'Lecture Sessions'}</span>
            <span className="kpi-ico primary"><Icon name="bookOpen" size="sm" /></span>
          </div>
          <div className="kpi-value">{lectureCount}</div>
          <div className="kpi-meta">{isAr ? 'في الصفحة الحالية' : 'In current view'}</div>
        </div>

        <div className="card kpi">
          <div className="kpi-top">
            <span className="kpi-label">{isAr ? 'السكاشن والمعامل' : 'Section Sessions'}</span>
            <span className="kpi-ico success"><Icon name="users" size="sm" /></span>
          </div>
          <div className="kpi-value">{sectionCount}</div>
          <div className="kpi-meta">{isAr ? 'بما في ذلك الجلسات المشتركة' : 'Including shared multi-section slots'}</div>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card card-pad space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="label text-xs">{isAr ? 'الفصل الدراسي' : 'Semester'}</label>
            <select
              className="select w-full"
              value={filterSemesterId}
              onChange={e => {
                setFilterSemesterId(e.target.value);
                setFilterOfferingId('');
                setPage(1);
              }}
            >
              {semesters.length === 0 && <option value="">{isAr ? 'الفصل النشط' : 'Active Semester'}</option>}
              {semesters.map(s => (
                <option key={s.id} value={String(s.id)}>
                  {s.name} {s.isActive ? (isAr ? '(نشط)' : '(Active)') : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="label text-xs">{isAr ? 'نوع الحصة' : 'Session Type'}</label>
            <select
              className="select w-full"
              value={filterSessionType}
              onChange={e => {
                setFilterSessionType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{isAr ? 'الكل (محاضرة وسكشن)' : 'All Types'}</option>
              <option value="Lecture">{isAr ? 'محاضرة (Lecture)' : 'Lecture'}</option>
              <option value="Section">{isAr ? 'سكشن (Section)' : 'Section'}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="label text-xs">{isAr ? 'اليوم' : 'Day'}</label>
            <select
              className="select w-full"
              value={filterDayOfWeek}
              onChange={e => {
                setFilterDayOfWeek(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{isAr ? 'كل الأيام (السبت–الجمعة)' : 'All Days (Sat–Fri)'}</option>
              {DAYS_OF_WEEK.map(d => (
                <option key={d.value} value={d.value}>
                  {isAr ? d.ar : d.en}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="label text-xs">{isAr ? 'بحث بالمقرر أو المدرس أو القاعة' : 'Search'}</label>
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') triggerImmediateSearch();
                }}
                placeholder={isAr ? 'كود المقرر، الاسم، القاعة...' : 'Course, instructor, room...'}
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => triggerImmediateSearch()}>
                <Icon name="search" size="sm" />
              </button>
            </div>
          </div>

          <div className="md:col-span-2 flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowAdvancedFilters(v => !v)}
            >
              <Icon name="sliders" size="sm" /> {showAdvancedFilters ? (isAr ? 'أقل' : 'Less') : (isAr ? 'فلاتر' : 'More')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void fetchEntries(page, searchQuery)}
              title={isAr ? 'تحديث' : 'Refresh'}
            >
              <Icon name="refresh" size="sm" />
            </button>
          </div>
        </div>

        {/* Advanced Filters Row */}
        {showAdvancedFilters && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-slate-200 dark:border-slate-700 items-end">
            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'القسم' : 'Department'}</label>
              <select
                className="select w-full"
                value={filterDepartmentId}
                onChange={e => {
                  setFilterDepartmentId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل الأقسام' : 'All Departments'}</option>
                {departments.map(d => (
                  <option key={d.id} value={String(d.id)}>
                    {pickLocalized(d.nameEn, d.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'المستوى' : 'Level'}</label>
              <select
                className="select w-full"
                value={filterTargetLevel}
                onChange={e => {
                  setFilterTargetLevel(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل المستويات' : 'All Levels'}</option>
                {[1, 2, 3, 4].map(lvl => (
                  <option key={lvl} value={String(lvl)}>
                    {isAr ? `المستوى ${lvl}` : `Level ${lvl}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'المقرر المطروح' : 'Course Offering'}</label>
              <select
                className="select w-full"
                value={filterOfferingId}
                onChange={e => {
                  setFilterOfferingId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل المقررات' : 'All Offerings'}</option>
                {offerings.map(o => (
                  <option key={o.id} value={String(o.id)}>
                    {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'الدكتور' : 'Doctor'}</label>
              <select
                className="select w-full"
                value={filterDoctorId}
                onChange={e => {
                  setFilterDoctorId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل الدكاترة' : 'All Doctors'}</option>
                {doctors.map(d => (
                  <option key={d.id} value={String(d.id)}>
                    {pickLocalized(d.fullNameEn, d.fullNameAr, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'المعيد' : 'Teaching Assistant'}</label>
              <select
                className="select w-full"
                value={filterTaId}
                onChange={e => {
                  setFilterTaId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل المعيدين' : 'All TAs'}</option>
                {tas.map(t => (
                  <option key={t.id} value={String(t.id)}>
                    {pickLocalized(t.fullNameEn, t.fullNameAr, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'مدرج محاضرات' : 'Lecture Hall'}</label>
              <select
                className="select w-full"
                value={filterLectureHallId}
                onChange={e => {
                  setFilterLectureHallId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل المدرجات' : 'All Lecture Halls'}</option>
                {lectureHalls.map(h => (
                  <option key={h.id} value={String(h.id)}>
                    {pickLocalized(h.name, h.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'قاعة سكشن' : 'Section Room'}</label>
              <select
                className="select w-full"
                value={filterSectionRoomId}
                onChange={e => {
                  setFilterSectionRoomId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل القاعات' : 'All Section Rooms'}</option>
                {sectionRooms.map(r => (
                  <option key={r.id} value={String(r.id)}>
                    {pickLocalized(r.name, r.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-10 flex justify-end">
              <button type="button" className="btn btn-outline btn-xs" onClick={resetFilters}>
                {isAr ? 'إعادة ضبط الفلاتر' : 'Reset All Filters'}
              </button>
            </div>
          </div>
        )}

        {/* View Mode Switcher Bar */}
        <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
          <div className="tabs">
            <button
              type="button"
              className={`tab ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => {
                setViewMode('grid');
                setPage(1);
              }}
            >
              <Icon name="calendar" size="sm" /> {isAr ? 'العرض الأسبوعي (السبت–الجمعة)' : 'Weekly Grid (Sat–Fri)'}
            </button>
            <button
              type="button"
              className={`tab ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => {
                setViewMode('table');
                setPage(1);
              }}
            >
              <Icon name="list" size="sm" /> {isAr ? 'عرض الجدول' : 'Table View'}
            </button>
          </div>
          {loadingLookups && (
            <span className="text-xs muted">{isAr ? 'جاري تحميل القوائم...' : 'Loading lookups...'}</span>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alertCircle" size="lg" />
          </div>
          <h3>{isAr ? 'تعذر تحميل الجدول الدراسي' : 'Could not load timetable'}</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void fetchEntries(page, searchQuery)}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="calendar" size="lg" />
          </div>
          <h3>{isAr ? 'لا توجد حصص مجدولة مطابقة' : 'No timetable entries found'}</h3>
          <p className="text-sm muted">
            {isAr
              ? 'ابدأ بإضافة حصة محاضرة أو سكشن، أو قم بتعديل معايير التصفية.'
              : 'Schedule a Lecture or Section session using the Add Timetable Entry button, or adjust your filters.'}
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => openCreateModal()}>
            <Icon name="plus" size="sm" /> {isAr ? 'إضافة حصة جديدة' : 'Add Timetable Entry'}
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Weekly Grid Saturday -> Friday */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {DAYS_OF_WEEK.map(day => {
              const dayItems = entriesByDay.get(day.value) ?? [];
              // Hide Friday column only if filterDayOfWeek isn't Friday and Friday has 0 entries (keeps grid tidy while still allowing adding Friday sessions)
              if (day.value === 'Friday' && dayItems.length === 0 && filterDayOfWeek !== 'Friday') {
                return null;
              }
              return (
                <div key={day.value} className="card flex flex-col">
                  <div className="card-pad border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-sm">{isAr ? day.ar : day.en}</h3>
                      <span className="badge badge-neutral text-[11px]">{dayItems.length}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => openCreateModal(day.value)}
                      title={isAr ? `إضافة حصة يوم ${day.ar}` : `Add session on ${day.en}`}
                    >
                      <Icon name="plus" size="sm" />
                    </button>
                  </div>
                  <div className="card-pad space-y-3 flex-1">
                    {dayItems.length === 0 ? (
                      <p className="text-xs muted text-center py-6">
                        {isAr ? 'لا توجد حصص في هذا اليوم' : 'No sessions scheduled'}
                      </p>
                    ) : (
                      dayItems.map(item => (
                        <div
                          key={item.id}
                          className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`badge text-[10px] ${
                                item.sessionType === 'Lecture' ? 'badge-primary' : 'badge-info'
                              }`}
                            >
                              {item.sessionType === 'Lecture'
                                ? isAr
                                  ? 'محاضرة'
                                  : 'Lecture'
                                : isAr
                                ? 'سكشن'
                                : 'Section'}
                            </span>
                            <span className="text-xs font-mono font-medium">
                              {formatTimeRange(item.startTime, item.endTime, language)}
                            </span>
                          </div>

                          <div className="font-semibold text-sm leading-snug">
                            <span className="font-mono text-xs muted mr-1">{item.courseCode}</span>
                            {pickLocalized(item.courseName, item.courseNameAr, language)}
                          </div>

                          {renderSectionTags(item)}

                          <div className="text-xs muted space-y-0.5 pt-1">
                            <div className="flex items-center gap-1.5">
                              <Icon name="building" size="sm" />
                              <span>{renderRoomName(item)}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Icon name="user" size="sm" />
                              <span>
                                {item.sessionType === 'Lecture'
                                  ? pickLocalized(item.doctorNameEn, item.doctorNameAr, language) || '—'
                                  : pickLocalized(item.teachingAssistantNameEn, item.teachingAssistantNameAr, language) ||
                                    pickLocalized(item.doctorNameEn, item.doctorNameAr, language) ||
                                    '—'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => openEditModal(item)}
                            >
                              {isAr ? 'تعديل' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(item);
                              }}
                            >
                              {isAr ? 'حذف' : 'Delete'}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="card card-pad flex items-center justify-between">
              <span className="text-xs muted">
                {isAr
                  ? `صفحة ${meta.pageIndex} من ${meta.totalPages} (${meta.totalCount} حصة)`
                  : `Page ${meta.pageIndex} of ${meta.totalPages} (${meta.totalCount} total sessions)`}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!meta.hasPreviousPage && meta.pageIndex <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  {isAr ? 'السابق' : 'Previous'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!meta.hasNextPage && meta.pageIndex >= meta.totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Table View */
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{isAr ? 'اليوم والوقت' : 'Day & Time'}</th>
                  <th>{isAr ? 'المقرر' : 'Course'}</th>
                  <th>{isAr ? 'النوع / السكاشن' : 'Type / Sections'}</th>
                  <th>{isAr ? 'القاعة' : 'Room'}</th>
                  <th>{isAr ? 'المحاضر / المعيد' : 'Instructor / TA'}</th>
                  <th>{isAr ? 'المدة' : 'Duration'}</th>
                  <th className="text-right">{isAr ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div className="font-semibold text-sm">{getDayLabel(item.dayOfWeek, language, item.dayOfWeekAr)}</div>
                      <div className="text-xs font-mono muted">
                        {formatTimeRange(item.startTime, item.endTime, language)}
                      </div>
                    </td>
                    <td>
                      <div className="font-semibold text-sm">
                        <span className="font-mono text-xs muted mr-1">{item.courseCode}</span>
                        {pickLocalized(item.courseName, item.courseNameAr, language)}
                      </div>
                      {item.semesterName && <div className="text-xs muted">{item.semesterName}</div>}
                    </td>
                    <td>
                      <span className={`badge ${item.sessionType === 'Lecture' ? 'badge-primary' : 'badge-info'}`}>
                        {item.sessionType === 'Lecture'
                          ? isAr
                            ? 'محاضرة'
                            : 'Lecture'
                          : isAr
                          ? 'سكشن'
                          : 'Section'}
                      </span>
                      {renderSectionTags(item)}
                    </td>
                    <td>
                      <div className="text-sm font-medium">{renderRoomName(item)}</div>
                      <div className="text-xs muted">
                        {isAr ? `السعة: ${item.roomCapacity}` : `Capacity: ${item.roomCapacity}`}
                      </div>
                    </td>
                    <td>
                      <div className="text-sm">
                        {pickLocalized(item.doctorNameEn, item.doctorNameAr, language) || '—'}
                      </div>
                      {item.teachingAssistantNameEn || item.teachingAssistantNameAr ? (
                        <div className="text-xs muted">
                          {isAr ? 'المعيد: ' : 'TA: '}
                          {pickLocalized(item.teachingAssistantNameEn, item.teachingAssistantNameAr, language)}
                        </div>
                      ) : null}
                    </td>
                    <td className="text-xs font-mono">
                      {item.durationMinutes} {isAr ? 'دقيقة' : 'min'}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" className="btn btn-outline btn-xs" onClick={() => openEditModal(item)}>
                          {isAr ? 'تعديل' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(item);
                          }}
                        >
                          {isAr ? 'حذف' : 'Delete'}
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
                {isAr
                  ? `صفحة ${meta.pageIndex} من ${meta.totalPages} (${meta.totalCount} حصة)`
                  : `Page ${meta.pageIndex} of ${meta.totalPages} (${meta.totalCount} total sessions)`}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!meta.hasPreviousPage && meta.pageIndex <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  {isAr ? 'السابق' : 'Previous'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!meta.hasNextPage && meta.pageIndex >= meta.totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Timetable Entry Modal */}
      <Modal
        open={editorMode !== null}
        onClose={() => !saving && !validating && setEditorMode(null)}
        title={
          editorMode === 'create'
            ? isAr
              ? 'إضافة حصة جديدة للجدول'
              : 'Add Timetable Entry'
            : isAr
            ? `تعديل الحصة #${editingEntry?.id}`
            : `Edit Timetable Entry #${editingEntry?.id}`
        }
        subtitle={
          isAr
            ? 'اختر المقرر ونوع الجلسة والقاعة واليوم والوقت. يمكنك التحقق الفوري من التعارضات قبل الحفظ.'
            : 'Configure session details and run Live Validation to inspect hard conflicts vs advisory warnings before saving.'
        }
        icon="calendar"
        size="lg"
        busy={saving || validating}
        footer={
          <div className="flex items-center justify-between w-full flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={saving || validating}
              onClick={() => void handleRunLiveValidate()}
            >
              <Icon name="checkCircle" size="sm" />{' '}
              {validating ? (isAr ? 'جاري التحقق...' : 'Validating...') : isAr ? 'تحقق من التعارضات' : 'Validate Slot'}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={saving || validating}
                onClick={() => setEditorMode(null)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={saving || validating}
                onClick={() => void executeSave(false)}
              >
                {saving
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : editorMode === 'create'
                  ? isAr
                    ? 'حفظ الحصة'
                    : 'Save Session'
                  : isAr
                  ? 'حفظ التعديلات'
                  : 'Update Session'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Client validation error */}
          {clientError && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="text-sm">{clientError}</div>
            </div>
          )}

          {/* Backend Save Error / Hard Conflicts (409) */}
          {(saveApiError || hardConflicts.length > 0) && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-2 w-full">
                <div className="flex items-center gap-2 flex-wrap">
                  <strong className="text-sm">
                    {hardConflicts.length > 0
                      ? isAr
                        ? 'تعارض حرج يمنع الحفظ (لا يمكن تجاوزه)'
                        : 'Blocking Hard Conflicts Detected (Cannot Bypass)'
                      : isAr
                      ? 'تعذر حفظ الحصة'
                      : 'Could Not Save Entry'}
                  </strong>
                  {saveErrCodes.map(c => (
                    <span key={c} className="badge badge-danger text-[10px] font-mono">
                      {c} · {getPhase4CodeLabel(c, language)}
                    </span>
                  ))}
                </div>
                {saveApiError?.message && <p className="text-xs">{saveApiError.message}</p>}
                <ApiValidationList error={saveApiError} />
                {hardConflicts.length > 0 && (
                  <ul className="space-y-1.5 text-xs border-t border-red-200/60 dark:border-red-800/60 pt-2">
                    {hardConflicts.map((c, idx) => (
                      <li key={idx} className="space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {c.code && (
                            <span className="badge badge-danger text-[10px] font-mono">
                              {getPhase4CodeLabel(c.code, language)}
                            </span>
                          )}
                          <span>{c.message}</span>
                        </div>
                        {(c.conflictingCourseCode || c.conflictingCourseName) && (
                          <div className="muted">
                            {isAr ? 'يتعارض مع: ' : 'Conflicts with: '}
                            <strong>
                              {c.conflictingCourseCode}{' '}
                              {pickLocalized(c.conflictingCourseName, c.conflictingCourseNameAr, language)}
                            </strong>
                            {c.dayOfWeek ? ` · ${getDayLabel(c.dayOfWeek, language)} ${formatTimeRange(c.startTime, c.endTime, language)}` : ''}
                          </div>
                        )}
                        {c.affectedStudentsCount != null && c.affectedStudentsCount > 0 && (
                          <div className="muted">
                            {isAr
                              ? `عدد الطلاب المتأثرين: ${c.affectedStudentsCount}`
                              : `Affected students: ${c.affectedStudentsCount}`}
                            {c.sampleStudentCodes && c.sampleStudentCodes.length > 0
                              ? ` (${c.sampleStudentCodes.join(', ')})`
                              : ''}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Live Validation Result Banner */}
          {validationResult && (
            <div className="space-y-2">
              {!validationResult.hasHardConflicts && !validationResult.hasWarnings && (
                <div className="alert alert-success">
                  <Icon name="checkCircle" size="sm" />
                  <div className="text-xs">
                    <strong>{isAr ? 'الموعد صالح بدون أي تعارضات أو تحذيرات.' : 'Slot is valid — zero conflicts or warnings.'}</strong>
                  </div>
                </div>
              )}

              {validationResult.hasHardConflicts && validationResult.conflicts && validationResult.conflicts.length > 0 && (
                <div className="alert alert-danger">
                  <Icon name="alertCircle" size="sm" />
                  <div className="space-y-1.5 w-full">
                    <strong className="text-xs">
                      {isAr
                        ? `تم اكتشاف ${validationResult.conflicts.length} تعارض حرج (يمنع الحفظ)`
                        : `${validationResult.conflicts.length} Blocking Hard Conflict(s)`}
                    </strong>
                    {validationResult.conflicts.map((c, idx) => (
                      <div key={idx} className="text-xs border-t border-red-200/50 dark:border-red-800/50 pt-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {c.code && (
                            <span className="badge badge-danger text-[10px] font-mono">
                              {c.code} · {getPhase4CodeLabel(c.code, language)}
                            </span>
                          )}
                          <span>{c.message}</span>
                        </div>
                        {(c.conflictingCourseCode || c.conflictingCourseName) && (
                          <div className="muted mt-0.5">
                            {c.conflictingCourseCode} {pickLocalized(c.conflictingCourseName, c.conflictingCourseNameAr, language)}
                            {c.dayOfWeek ? ` · ${getDayLabel(c.dayOfWeek, language)} ${formatTimeRange(c.startTime, c.endTime, language)}` : ''}
                          </div>
                        )}
                        {c.affectedStudentsCount != null && c.affectedStudentsCount > 0 && (
                          <div className="muted">
                            {isAr ? `طلاب متأثرون: ${c.affectedStudentsCount}` : `Affected students: ${c.affectedStudentsCount}`}
                            {c.sampleStudentCodes && c.sampleStudentCodes.length > 0
                              ? ` (${c.sampleStudentCodes.join(', ')})`
                              : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {validationResult.hasWarnings && validationResult.warnings && validationResult.warnings.length > 0 && (
                <div className="alert alert-warning">
                  <Icon name="alertTriangle" size="sm" />
                  <div className="space-y-1.5 w-full">
                    <strong className="text-xs">
                      {isAr
                        ? `تحذيرات استرشادية (${validationResult.warnings.length}) — يمكن تأكيدها عند الحفظ`
                        : `Advisory Warnings (${validationResult.warnings.length}) — Can Be Confirmed on Save`}
                    </strong>
                    {validationResult.warnings.map((w, idx) => (
                      <div key={idx} className="text-xs flex items-center gap-1.5 flex-wrap">
                        {w.code && (
                          <span className="badge badge-warning text-[10px] font-mono">
                            {w.code} · {getPhase4CodeLabel(w.code, language)}
                          </span>
                        )}
                        <span>{w.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Course Offering & Session Type */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label className="label text-xs">{isAr ? 'المقرر المطروح *' : 'Course Offering *'}</label>
              <select
                className="select w-full"
                disabled={editorMode === 'edit'}
                value={form.courseOfferingId}
                onChange={e => {
                  const val = e.target.value;
                  setValidationResult(null);
                  setHardConflicts([]);
                  setForm(prev => ({ ...prev, courseOfferingId: val, sectionIds: [] }));
                  void loadOfferingSections(val);
                }}
              >
                <option value="">{isAr ? '-- اختر المقرر المطروح --' : '-- Select Course Offering --'}</option>
                {offerings.map(o => (
                  <option key={o.id} value={String(o.id)}>
                    {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} (
                    {pickLocalized(o.doctorName, o.doctorNameAr, language) || '—'})
                  </option>
                ))}
              </select>
              <FieldRules rules={selectRequiredRules(form.courseOfferingId, 'Course Offering', 'المقرر المطروح')} compact />
            </div>

            <div className="md:col-span-4">
              <label className="label text-xs">{isAr ? 'نوع الحصة *' : 'Session Type *'}</label>
              <select
                className="select w-full"
                value={form.sessionType}
                onChange={e => {
                  const st = e.target.value as SessionType;
                  setValidationResult(null);
                  setHardConflicts([]);
                  setForm(prev => ({
                    ...prev,
                    sessionType: st,
                    roomKind: st === 'Lecture' ? 'lectureHall' : 'sectionRoom',
                  }));
                }}
              >
                <option value="Lecture">{isAr ? 'محاضرة (Lecture)' : 'Lecture'}</option>
                <option value="Section">{isAr ? 'سكشن / معمل (Section)' : 'Section'}</option>
              </select>
            </div>
          </div>

          {/* Section Multi-Select (when SessionType === 'Section') */}
          {form.sessionType === 'Section' && (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="label text-xs mb-0">
                  {isAr ? 'اختر السكشن / السكاشن المشتركة *' : 'Select Section(s) *'}
                </label>
                <span className="text-[11px] muted">
                  {isAr
                    ? 'يمكن مشاركة الجلسة لأكثر من سكشن من نفس المقرر وبنفس المعيد.'
                    : 'Multiple sections may share one session if they belong to the same offering & assigned TA.'}
                </span>
              </div>

              {loadingSections ? (
                <p className="text-xs muted">{isAr ? 'جاري تحميل السكاشن...' : 'Loading sections...'}</p>
              ) : offeringSections.length === 0 ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {isAr
                    ? 'لا توجد سكاشن مسجلة لهذا المقرر المطروح بعد. أنشئ سكاشن أولاً من صفحة إدارة السكاشن.'
                    : 'No sections exist for this course offering yet. Create sections first in Sections Management.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                  {offeringSections.map(sec => {
                    const checked = form.sectionIds.includes(sec.id);
                    const taName = pickLocalized(sec.teachingAssistantNameEn, sec.teachingAssistantNameAr, language);
                    return (
                      <label
                        key={sec.id}
                        className={`flex items-center justify-between gap-2 p-2 rounded border cursor-pointer text-xs ${
                          checked
                            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSectionSelection(sec.id)}
                          />
                          <span className="font-semibold">{sec.name}</span>
                        </div>
                        <span className="muted truncate max-w-[140px]">
                          {taName || (isAr ? 'بدون معيد' : 'No TA')}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              {selectedDistinctTAs > 1 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {isAr
                    ? 'تنبيه: السكاشن المختارة لها معيدون مختلفون — السيرفر يسمح بمشاركة السكاشن فقط إذا كانت تتبع نفس المعيد.'
                    : 'Note: Selected sections have different TAs — shared section sessions require the same assigned TA.'}
                </p>
              )}
              <FieldRules
                rules={[
                  {
                    en: 'At least 1 section selected',
                    ar: 'اختيار سكشن واحد على الأقل',
                    met: form.sectionIds.length > 0,
                  },
                  {
                    en: 'Shared sections belong to the same TA',
                    ar: 'السكاشن المشتركة تتبع نفس المعيد',
                    met: form.sectionIds.length > 0 && selectedDistinctTAs <= 1,
                  },
                ]}
                compact
              />
            </div>
          )}

          {/* Room Selection */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {form.sessionType === 'Section' && (
              <div className="md:col-span-4">
                <label className="label text-xs">{isAr ? 'نوع المكان' : 'Room Category'}</label>
                <select
                  className="select w-full"
                  value={form.roomKind}
                  onChange={e => {
                    setValidationResult(null);
                    setHardConflicts([]);
                    setForm(prev => ({ ...prev, roomKind: e.target.value as RoomKind }));
                  }}
                >
                  <option value="sectionRoom">{isAr ? 'قاعة سكشن / معمل' : 'Section Room / Lab'}</option>
                  <option value="lectureHall">{isAr ? 'مدرج محاضرات' : 'Lecture Hall'}</option>
                </select>
              </div>
            )}

            <div className={form.sessionType === 'Section' ? 'md:col-span-8' : 'md:col-span-12'}>
              {form.sessionType === 'Lecture' || form.roomKind === 'lectureHall' ? (
                <>
                  <label className="label text-xs">{isAr ? 'مدرج المحاضرات *' : 'Lecture Hall *'}</label>
                  <select
                    className="select w-full"
                    value={form.lectureHallId}
                    onChange={e => {
                      setValidationResult(null);
                      setHardConflicts([]);
                      setForm(prev => ({ ...prev, lectureHallId: e.target.value }));
                    }}
                  >
                    <option value="">{isAr ? '-- اختر المدرج --' : '-- Select Lecture Hall --'}</option>
                    {activeLectureHalls.map(h => (
                      <option key={h.id} value={String(h.id)}>
                        {pickLocalized(h.name, h.nameAr, language)} ·{' '}
                        {isAr ? `سعة ${h.capacity}` : `Cap ${h.capacity}`}
                        {h.floor || h.floorAr ? ` (${pickLocalized(h.floor, h.floorAr, language)})` : ''}
                      </option>
                    ))}
                  </select>
                  <FieldRules rules={selectRequiredRules(form.lectureHallId, 'Lecture Hall', 'مدرج المحاضرات')} compact />
                </>
              ) : (
                <>
                  <label className="label text-xs">{isAr ? 'قاعة السكشن / المعمل *' : 'Section Room *'}</label>
                  <select
                    className="select w-full"
                    value={form.sectionRoomId}
                    onChange={e => {
                      setValidationResult(null);
                      setHardConflicts([]);
                      setForm(prev => ({ ...prev, sectionRoomId: e.target.value }));
                    }}
                  >
                    <option value="">{isAr ? '-- اختر قاعة السكشن --' : '-- Select Section Room --'}</option>
                    {activeSectionRooms.map(r => (
                      <option key={r.id} value={String(r.id)}>
                        {pickLocalized(r.name, r.nameAr, language)} ·{' '}
                        {isAr ? `سعة ${r.capacity}` : `Cap ${r.capacity}`}
                        {r.floor || r.floorAr ? ` (${pickLocalized(r.floor, r.floorAr, language)})` : ''}
                      </option>
                    ))}
                  </select>
                  <FieldRules rules={selectRequiredRules(form.sectionRoomId, 'Section Room', 'قاعة السكشن')} compact />
                </>
              )}
            </div>
          </div>

          {/* Day & Time Slot */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="label text-xs">{isAr ? 'اليوم *' : 'Day of Week *'}</label>
              <select
                className="select w-full"
                value={form.dayOfWeek}
                onChange={e => {
                  setValidationResult(null);
                  setHardConflicts([]);
                  setForm(prev => ({ ...prev, dayOfWeek: e.target.value as DayOfWeekName }));
                }}
              >
                {DAYS_OF_WEEK.map(d => (
                  <option key={d.value} value={d.value}>
                    {isAr ? d.ar : d.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label text-xs">{isAr ? 'وقت البداية *' : 'Start Time *'}</label>
              <input
                type="time"
                className="input w-full"
                value={form.startTime}
                onChange={e => {
                  setValidationResult(null);
                  setHardConflicts([]);
                  setForm(prev => ({ ...prev, startTime: e.target.value }));
                }}
              />
              <FieldRules
                rules={[
                  {
                    en: 'Start time is required',
                    ar: 'وقت البداية مطلوب',
                    met: form.startTime.trim().length >= 4,
                  },
                ]}
                compact
              />
            </div>

            <div>
              <label className="label text-xs">{isAr ? 'وقت النهاية *' : 'End Time *'}</label>
              <input
                type="time"
                className="input w-full"
                value={form.endTime}
                onChange={e => {
                  setValidationResult(null);
                  setHardConflicts([]);
                  setForm(prev => ({ ...prev, endTime: e.target.value }));
                }}
              />
              <FieldRules rules={endTimeAfterStartRules(form.startTime, form.endTime)} compact />
            </div>
          </div>

          <p className="text-[11px] muted">
            {isAr
              ? 'ملاحظة: الفترات الزمنية المتجاورة مسموحة (مثل 08:00–10:00 تليها 10:00–12:00)، وسعة القاعة ليست شرطاً مانعاً في الجدول الأسبوعي.'
              : 'Note: Adjacent time slots (e.g., 08:00–10:00 followed by 10:00–12:00) are permitted, and room capacity is non-blocking for weekly timetable entries.'}
          </p>
        </div>
      </Modal>

      {/* Advisory Warnings Confirmation Modal (400 CONFIRMATION_REQUIRED) */}
      <Modal
        open={confirmModalWarnings !== null}
        onClose={() => !saving && setConfirmModalWarnings(null)}
        title={isAr ? 'تأكيد التحذيرات الاسترشادية' : 'Confirm Advisory Scheduling Warnings'}
        subtitle={
          isAr
            ? 'لا توجد تعارضات حرجة، لكن السيرفر أعاد التحذيرات التالية. هل تريد المتابعة وحفظ الحصة؟'
            : 'No blocking conflicts exist, but the server raised advisory warning(s). Confirm to save anyway.'
        }
        icon="alertTriangle"
        size="md"
        busy={saving}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={saving}
              onClick={() => setConfirmModalWarnings(null)}
            >
              {isAr ? 'رجوع للتعديل' : 'Go Back & Adjust'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={saving}
              onClick={() => void handleConfirmWarningsAndSave()}
            >
              {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'تأكيد وحفظ الحصة' : 'Confirm & Save Anyway'}
            </button>
          </div>
        }
      >
        <div className="space-y-2">
          {(confirmModalWarnings ?? []).map((w, idx) => (
            <div key={idx} className="alert alert-warning">
              <Icon name="alertTriangle" size="sm" />
              <div className="text-xs space-y-0.5">
                {w.code && (
                  <span className="badge badge-warning text-[10px] font-mono">
                    {w.code} · {getPhase4CodeLabel(w.code, language)}
                  </span>
                )}
                <p>{w.message}</p>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={isAr ? 'تأكيد حذف الحصة' : 'Delete Timetable Entry'}
        subtitle={
          deleteTarget
            ? `${deleteTarget.courseCode} · ${pickLocalized(deleteTarget.courseName, deleteTarget.courseNameAr, language)} — ${getDayLabel(deleteTarget.dayOfWeek, language, deleteTarget.dayOfWeekAr)} ${formatTimeRange(deleteTarget.startTime, deleteTarget.endTime, language)}`
            : undefined
        }
        icon="trash"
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
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting ? (isAr ? 'جاري الحذف...' : 'Deleting...') : isAr ? 'تأكيد الحذف' : 'Delete Entry'}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm">
            {isAr
              ? 'هل أنت متأكد من حذف هذه الحصة من الجدول الدراسي؟'
              : 'Are you sure you want to remove this entry from the weekly timetable?'}
          </p>
          {deleteError && (
            <div className="alert alert-danger" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1 text-xs">
                {deleteErrCodes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {deleteErrCodes.map(c => (
                      <span key={c} className="badge badge-danger text-[10px] font-mono">
                        {c} · {getPhase4CodeLabel(c, language)}
                      </span>
                    ))}
                  </div>
                )}
                <p>{deleteError.message}</p>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
