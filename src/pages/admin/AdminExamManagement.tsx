/**
 * Module E — Admin Official Exam Schedules & Committees Management
 *
 * 100% Live Backend Integration (All 10 Admin Exam Endpoints, Zero static/fakeApi):
 *  1. GET    /api/admin/exam-schedules
 *  2. POST   /api/admin/exam-schedules
 *  3. GET    /api/admin/exam-schedules/{id}
 *  4. PUT    /api/admin/exam-schedules/{id}
 *  5. DELETE /api/admin/exam-schedules/{id}
 *  6. POST   /api/admin/exam-schedules/{id}/distribute
 *  7. GET    /api/admin/exam-schedules/{id}/committees/{committeeId}/students
 *  8. GET    /api/admin/exam-schedules/{id}/committees/{committeeId}/print-sheet
 *  9. PUT    /api/admin/exam-schedules/{id}/students/{enrollmentId}/committee
 * 10. POST   /api/admin/semesters/{semesterId}/exam-schedules/publish
 *
 * Business Rules:
 * - ExamType: Midterm | Final only (Practical exams out of scope).
 * - DeliveryMode: Offline | Online only (Online omits physical committees & chairs).
 * - Inline save-time validation: submits `confirmSameDayWarning: false` first -> 409
 *   (`EXAM_ROOM_CONFLICT` / `EXAM_STUDENT_CONFLICT`) blocks saving -> 400 `CONFIRMATION_REQUIRED`
 *   (`SAME_DAY_EXAM_WARNING`) opens confirmation modal -> resubmits with `confirmSameDayWarning: true`.
 * - Clearly surfaces `UNASSIGNED_EXAM_STUDENTS_WARNING` and `COMMITTEE_CAPACITY_FULL`.
 * - Print Sheet strictly uses the dedicated non-paginated `/print-sheet` endpoint.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../../services/api';
import {
  extractExamWarnings,
  extractTimetableConflicts,
  getErrorCodes,
  getPhase4CodeLabel,
  hasErrorCode,
  isConfirmationRequiredError,
  PHASE4_ERROR_CODES,
} from '../../services/phase4Errors';
import type { SemesterOptionItem } from '../../services/semesterService';
import type { CourseOfferingListItemDto, PaginationMetadata } from '../../types/api';
import {
  formatTimeRange,
  getDayLabel,
  toApiTime,
  toInputTime,
  type CreateOfficialExamRequest,
  type ExamCommitteeDto,
  type ExamCommitteeInputDto,
  type ExamCommitteePrintSheetDto,
  type ExamCommitteeStudentDto,
  type ExamDeliveryMode,
  type ExamWarningDto,
  type LectureHallListItemDto,
  type OfficialExamScheduleDto,
  type OfficialExamScheduleListItemDto,
  type OfficialExamType,
  type SectionRoomListItemDto,
  type TimetableConflictDto,
  type UpdateOfficialExamRequest,
} from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { Modal } from '../../components/common/Modal';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ApiValidationList, FieldRules } from '../../components/common/FieldRules';
import {
  dateRequiredRules,
  endTimeAfterStartRules,
  numberRangeRules,
  optionalTextRules,
  selectRequiredRules,
} from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

interface CommitteeRowForm {
  committeeNumber: string;
  hallCommitteeNumber: string;
  roomKind: 'lectureHall' | 'sectionRoom';
  lectureHallId: string;
  sectionRoomId: string;
  sectorNumber: string;
  maxCapacity: string;
  startRowLetter: string;
  seatsPerRow: string;
}

interface ExamFormState {
  courseOfferingId: string;
  examType: OfficialExamType;
  deliveryMode: ExamDeliveryMode;
  examDate: string;
  startTime: string;
  endTime: string;
  notes: string;
  redistributeStudents: boolean;
  committees: CommitteeRowForm[];
}

function makeDefaultCommittee(nextNum: number, defaultHallId: string, defaultRoomId: string): CommitteeRowForm {
  return {
    committeeNumber: String(nextNum),
    hallCommitteeNumber: '',
    roomKind: defaultHallId ? 'lectureHall' : 'sectionRoom',
    lectureHallId: defaultHallId,
    sectionRoomId: defaultRoomId,
    sectorNumber: '1',
    maxCapacity: '30',
    startRowLetter: 'A',
    seatsPerRow: '6',
  };
}

export const AdminExamManagement: React.FC = () => {
  const { showToast, language } = useAuth();
  const { activeSemester } = useAcademic();
  const isAr = language === 'ar';

  // Lookups
  const [semesters, setSemesters] = useState<SemesterOptionItem[]>([]);
  const [offerings, setOfferings] = useState<CourseOfferingListItemDto[]>([]);
  const [lectureHalls, setLectureHalls] = useState<LectureHallListItemDto[]>([]);
  const [sectionRooms, setSectionRooms] = useState<SectionRoomListItemDto[]>([]);

  // Filters
  const [filterSemesterId, setFilterSemesterId] = useState<string>('');
  const [filterExamType, setFilterExamType] = useState<string>('');
  const [filterDeliveryMode, setFilterDeliveryMode] = useState<string>('');
  const [filterPublished, setFilterPublished] = useState<string>('');
  const [filterOfferingId, setFilterOfferingId] = useState<string>('');
  const [filterExamDate, setFilterExamDate] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 15;

  // Exam List State
  const [exams, setExams] = useState<OfficialExamScheduleListItemDto[]>([]);
  const [meta, setMeta] = useState<PaginationMetadata | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Selected Exam Detail Workspace
  const [selectedExam, setSelectedExam] = useState<OfficialExamScheduleDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [distributionBanner, setDistributionBanner] = useState<{
    message: string;
    studentsAssigned: number;
    remainingUnassigned: number;
    warnings: ExamWarningDto[];
  } | null>(null);
  const [distributing, setDistributing] = useState<boolean>(false);
  const [confirmResetDistribute, setConfirmResetDistribute] = useState<boolean>(false);

  // Selected Committee Roster inside Detail Workspace
  const [activeCommittee, setActiveCommittee] = useState<ExamCommitteeDto | null>(null);
  const [rosterItems, setRosterItems] = useState<ExamCommitteeStudentDto[]>([]);
  const [rosterMeta, setRosterMeta] = useState<PaginationMetadata | null>(null);
  const [rosterSearch, setRosterSearch] = useState<string>('');
  const [rosterPage, setRosterPage] = useState<number>(1);
  const [rosterLoading, setRosterLoading] = useState<boolean>(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  // Move Student Committee Modal
  const [moveStudent, setMoveStudent] = useState<ExamCommitteeStudentDto | null>(null);
  const [moveTargetCommitteeId, setMoveTargetCommitteeId] = useState<string>('');
  const [moveChairOverride, setMoveChairOverride] = useState<string>('');
  const [movingStudent, setMovingStudent] = useState<boolean>(false);
  const [moveError, setMoveError] = useState<ApiError | null>(null);

  // Print Sheet Modal (dedicated non-paginated endpoint)
  const [printSheet, setPrintSheet] = useState<ExamCommitteePrintSheetDto | null>(null);
  const [loadingPrintSheet, setLoadingPrintSheet] = useState<boolean>(false);

  // Create / Edit Exam Modal
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingExamId, setEditingExamId] = useState<number | null>(null);
  const [form, setForm] = useState<ExamFormState>({
    courseOfferingId: '',
    examType: 'Midterm',
    deliveryMode: 'Offline',
    examDate: '',
    startTime: '09:00',
    endTime: '11:00',
    notes: '',
    redistributeStudents: false,
    committees: [],
  });
  const [savingExam, setSavingExam] = useState<boolean>(false);
  const [formClientError, setFormClientError] = useState<string | null>(null);
  const [formApiError, setFormApiError] = useState<ApiError | null>(null);
  const [formConflicts, setFormConflicts] = useState<TimetableConflictDto[]>([]);

  // Same-Day Warning Confirmation Modal (400 CONFIRMATION_REQUIRED)
  const [sameDayWarnings, setSameDayWarnings] = useState<ExamWarningDto[] | null>(null);
  const [pendingCreateReq, setPendingCreateReq] = useState<CreateOfficialExamRequest | null>(null);
  const [pendingUpdateReq, setPendingUpdateReq] = useState<{
    id: number;
    payload: UpdateOfficialExamRequest;
  } | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; label: string } | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<ApiError | null>(null);

  // Bulk Publish / Unpublish Modal
  const [publishOpen, setPublishOpen] = useState<boolean>(false);
  const [publishSemesterId, setPublishSemesterId] = useState<string>('');
  const [publishExamType, setPublishExamType] = useState<OfficialExamType>('Midterm');
  const [publishFlag, setPublishFlag] = useState<boolean>(true);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [publishResult, setPublishResult] = useState<{
    affectedSchedulesCount: number;
    isPublished: boolean;
    message: string;
  } | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const { filteredItems: visibleExams, triggerImmediateSearch } = useSmartSearch({
    items: exams,
    query: searchInput,
    clientFilter: (ex, q) =>
      (ex.courseCode ?? '').toLowerCase().includes(q) ||
      (ex.courseName ?? '').toLowerCase().includes(q) ||
      (ex.courseNameAr ?? '').toLowerCase().includes(q) ||
      (ex.doctorNameEn ?? '').toLowerCase().includes(q) ||
      (ex.doctorNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      setSearchQuery(q);
    },
  });

  // Load Lookups (semesters + rooms)
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      api.semesters.getAllAcrossYears(),
      api.rooms.lectureHalls.listAllOptions(false),
      api.rooms.sectionRooms.listAllOptions(false),
    ]).then(([semRes, hallRes, roomRes]) => {
      if (cancelled) return;
      if (semRes.status === 'fulfilled') {
        setSemesters(semRes.value.semesters);
        const def = semRes.value.semesters.find(s => s.isActive) ?? semRes.value.semesters[0];
        if (def) {
          if (!filterSemesterId) setFilterSemesterId(String(def.id));
          if (!publishSemesterId) setPublishSemesterId(String(def.id));
        }
      }
      if (hallRes.status === 'fulfilled') setLectureHalls(hallRes.value);
      if (roomRes.status === 'fulfilled') setSectionRooms(roomRes.value);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load offerings for selected semester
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

  const activeSemesterId = activeSemester?.id;

  // Fetch Exam Schedules List
  const fetchExams = useCallback(
    async (targetPage = page, targetSearch = searchQuery) => {
      setLoading(true);
      setLoadError(null);
      try {
        const semNum = filterSemesterId ? Number(filterSemesterId) : activeSemesterId;
        const res = await api.examSchedules.admin.list({
          SemesterId: semNum,
          ExamType: (filterExamType as OfficialExamType) || undefined,
          DeliveryMode: (filterDeliveryMode as ExamDeliveryMode) || undefined,
          CourseOfferingId: filterOfferingId ? Number(filterOfferingId) : undefined,
          ExamDate: filterExamDate || undefined,
          IsPublished:
            filterPublished === 'published' ? true : filterPublished === 'draft' ? false : undefined,
          Search: targetSearch.trim() || undefined,
          Page: targetPage,
          PageSize: pageSize,
        });
        setExams(res.items ?? []);
        setMeta(res.meta ?? null);
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load exam schedules.');
      } finally {
        setLoading(false);
      }
    },
    [
      page,
      searchQuery,
      filterSemesterId,
      activeSemesterId,
      filterExamType,
      filterDeliveryMode,
      filterOfferingId,
      filterExamDate,
      filterPublished,
    ]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchExams(page, searchQuery);
    });
    return () => {
      active = false;
    };
  }, [fetchExams, page, searchQuery]);

  // Load Exam Details workspace
  const openExamDetails = useCallback(async (id: number, preserveBanner = false) => {
    setLoadingDetail(true);
    if (!preserveBanner) setDistributionBanner(null);
    setActiveCommittee(null);
    setRosterItems([]);
    setRosterMeta(null);
    setRosterSearch('');
    setRosterPage(1);
    try {
      const detail = await api.examSchedules.admin.getById(id);
      setSelectedExam(detail);
      if (detail.deliveryMode === 'Offline' && detail.committees && detail.committees.length > 0) {
        const first = detail.committees[0];
        setActiveCommittee(first);
      }
    } catch (err: unknown) {
      showToast(
        isAr ? 'تعذر تحميل تفاصيل الامتحان' : 'Load Failed',
        err instanceof Error ? err.message : 'Unable to load exam schedule details.',
        'error'
      );
    } finally {
      setLoadingDetail(false);
    }
  }, [isAr, showToast]);

  // Load Committee Roster whenever activeCommittee / rosterPage changes
  const fetchCommitteeRoster = useCallback(
    async (examId: number, committeeId: number, targetPage = 1, q = '') => {
      setRosterLoading(true);
      setRosterError(null);
      try {
        const res = await api.examSchedules.admin.getCommitteeStudents(examId, committeeId, {
          Search: q.trim() || undefined,
          Page: targetPage,
          PageSize: 20,
        });
        setRosterItems(res.items ?? []);
        setRosterMeta(res.meta ?? null);
      } catch (err: unknown) {
        setRosterError(err instanceof Error ? err.message : 'Unable to load committee students.');
      } finally {
        setRosterLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (selectedExam && activeCommittee) {
      let active = true;
      const examId = selectedExam.id;
      const commId = activeCommittee.id;
      Promise.resolve().then(() => {
        if (active) void fetchCommitteeRoster(examId, commId, rosterPage, rosterSearch);
      });
      return () => {
        active = false;
      };
    }
  }, [selectedExam, activeCommittee, rosterPage, rosterSearch, fetchCommitteeRoster]);

  // Active rooms options
  const activeHalls = useMemo(() => lectureHalls.filter(h => h.isActive), [lectureHalls]);
  const activeSectionRooms = useMemo(() => sectionRooms.filter(r => r.isActive), [sectionRooms]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditorMode('create');
    setEditingExamId(null);
    setFormClientError(null);
    setFormApiError(null);
    setFormConflicts([]);

    const defOffering = filterOfferingId || (offerings[0] ? String(offerings[0].id) : '');
    const defHall = activeHalls[0] ? String(activeHalls[0].id) : '';
    const defRoom = activeSectionRooms[0] ? String(activeSectionRooms[0].id) : '';

    setForm({
      courseOfferingId: defOffering,
      examType: 'Midterm',
      deliveryMode: 'Offline',
      examDate: '',
      startTime: '09:00',
      endTime: '11:00',
      notes: '',
      redistributeStudents: false,
      committees: [makeDefaultCommittee(1, defHall, defRoom)],
    });
  };

  // Open Edit Modal (loads latest full detail from backend)
  const openEditModal = async (examId: number) => {
    setFormClientError(null);
    setFormApiError(null);
    setFormConflicts([]);
    setEditingExamId(examId);
    setEditorMode('edit');
    setSavingExam(true);
    try {
      const detail = await api.examSchedules.admin.getById(examId);
      const mappedCommittees: CommitteeRowForm[] = (detail.committees ?? []).map(c => ({
        committeeNumber: String(c.committeeNumber),
        hallCommitteeNumber: c.hallCommitteeNumber ? String(c.hallCommitteeNumber) : '',
        roomKind: c.lectureHallId ? 'lectureHall' : 'sectionRoom',
        lectureHallId: c.lectureHallId ? String(c.lectureHallId) : '',
        sectionRoomId: c.sectionRoomId ? String(c.sectionRoomId) : '',
        sectorNumber: String(c.sectorNumber || 1),
        maxCapacity: String(c.maxCapacity || 30),
        startRowLetter: c.startRowLetter || 'A',
        seatsPerRow: String(c.seatsPerRow || 6),
      }));
      setForm({
        courseOfferingId: String(detail.courseOfferingId),
        examType: detail.examType,
        deliveryMode: detail.deliveryMode,
        examDate: detail.examDate ? detail.examDate.slice(0, 10) : '',
        startTime: toInputTime(detail.startTime) || '09:00',
        endTime: toInputTime(detail.endTime) || '11:00',
        notes: detail.notes || '',
        redistributeStudents: false,
        committees: mappedCommittees,
      });
    } catch (err: unknown) {
      showToast(
        isAr ? 'تعذر التحميل' : 'Load Failed',
        err instanceof Error ? err.message : 'Unable to load exam details.',
        'error'
      );
      setEditorMode(null);
    } finally {
      setSavingExam(false);
    }
  };

  const addCommitteeRow = () => {
    const nextNum =
      form.committees.reduce((max, c) => Math.max(max, Number(c.committeeNumber) || 0), 0) + 1;
    const defHall = activeHalls[0] ? String(activeHalls[0].id) : '';
    const defRoom = activeSectionRooms[0] ? String(activeSectionRooms[0].id) : '';
    setForm(prev => ({
      ...prev,
      committees: [...prev.committees, makeDefaultCommittee(nextNum, defHall, defRoom)],
    }));
  };

  const updateCommitteeRow = (idx: number, patch: Partial<CommitteeRowForm>) => {
    setForm(prev => ({
      ...prev,
      committees: prev.committees.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  const removeCommitteeRow = (idx: number) => {
    setForm(prev => ({
      ...prev,
      committees: prev.committees.filter((_, i) => i !== idx),
    }));
  };

  const buildValidatedCommittees = (): { committees: ExamCommitteeInputDto[] | null; error: string | null } => {
    if (form.deliveryMode === 'Online') {
      // Strictly omit/empty committees for Online exams
      return { committees: [], error: null };
    }
    if (form.committees.length === 0) {
      return {
        committees: null,
        error: isAr
          ? 'الامتحان الحضوري (Offline) يتطلب لجنة واحدة على الأقل.'
          : 'An Offline exam requires at least one physical committee.',
      };
    }

    const parsed: ExamCommitteeInputDto[] = [];
    const seenNums = new Set<number>();

    for (let i = 0; i < form.committees.length; i++) {
      const c = form.committees[i];
      const committeeNumber = Number(c.committeeNumber);
      const sectorNumber = Number(c.sectorNumber || '1');
      const maxCapacity = Number(c.maxCapacity);
      const seatsPerRow = Number(c.seatsPerRow || '6');
      const hallCommitteeNumber = c.hallCommitteeNumber.trim() ? Number(c.hallCommitteeNumber.trim()) : null;

      if (!Number.isInteger(committeeNumber) || committeeNumber < 1) {
        return {
          committees: null,
          error: isAr ? `رقم اللجنة في الصف ${i + 1} غير صحيح.` : `Committee # in row ${i + 1} must be >= 1.`,
        };
      }
      if (seenNums.has(committeeNumber)) {
        return {
          committees: null,
          error: isAr
            ? `رقم اللجنة ${committeeNumber} مكرر.`
            : `Committee number #${committeeNumber} is duplicated.`,
        };
      }
      seenNums.add(committeeNumber);

      if (!Number.isInteger(maxCapacity) || maxCapacity < 1) {
        return {
          committees: null,
          error: isAr ? `سعة اللجنة #${committeeNumber} يجب أن تكون 1 أو أكثر.` : `Capacity for committee #${committeeNumber} must be >= 1.`,
        };
      }
      if (!Number.isInteger(seatsPerRow) || seatsPerRow < 1) {
        return {
          committees: null,
          error: isAr ? `عدد المقاعد في الصف للجنة #${committeeNumber} غير صحيح.` : `Seats per row for committee #${committeeNumber} must be >= 1.`,
        };
      }

      if (c.roomKind === 'lectureHall') {
        if (!c.lectureHallId) {
          return {
            committees: null,
            error: isAr ? `اختر مدرجاً للجنة #${committeeNumber}.` : `Select a Lecture Hall for committee #${committeeNumber}.`,
          };
        }
        parsed.push({
          committeeNumber,
          hallCommitteeNumber,
          lectureHallId: Number(c.lectureHallId),
          sectionRoomId: null,
          sectorNumber: Number.isInteger(sectorNumber) && sectorNumber >= 1 ? sectorNumber : 1,
          maxCapacity,
          startRowLetter: c.startRowLetter.trim() || 'A',
          seatsPerRow,
        });
      } else {
        if (!c.sectionRoomId) {
          return {
            committees: null,
            error: isAr ? `اختر قاعة سكشن للجنة #${committeeNumber}.` : `Select a Section Room for committee #${committeeNumber}.`,
          };
        }
        parsed.push({
          committeeNumber,
          hallCommitteeNumber,
          lectureHallId: null,
          sectionRoomId: Number(c.sectionRoomId),
          sectorNumber: 1,
          maxCapacity,
          startRowLetter: c.startRowLetter.trim() || 'A',
          seatsPerRow,
        });
      }
    }

    return { committees: parsed, error: null };
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormClientError(null);
    setFormApiError(null);
    setFormConflicts([]);

    if (editorMode === 'create' && !form.courseOfferingId) {
      setFormClientError(isAr ? 'يرجى اختيار المقرر المطروح.' : 'Please select a course offering.');
      return;
    }
    if (!form.examDate) {
      setFormClientError(isAr ? 'يرجى اختيار تاريخ الامتحان.' : 'Please select the exam date.');
      return;
    }
    if (!form.startTime || !form.endTime || toApiTime(form.endTime) <= toApiTime(form.startTime)) {
      setFormClientError(isAr ? 'وقت النهاية يجب أن يكون بعد وقت البداية.' : 'End time must be after start time.');
      return;
    }

    const { committees, error: commErr } = buildValidatedCommittees();
    if (commErr) {
      setFormClientError(commErr);
      return;
    }

    setSavingExam(true);
    try {
      if (editorMode === 'create') {
        const payload: CreateOfficialExamRequest = {
          courseOfferingId: Number(form.courseOfferingId),
          examType: form.examType,
          deliveryMode: form.deliveryMode,
          examDate: form.examDate,
          startTime: toApiTime(form.startTime),
          endTime: toApiTime(form.endTime),
          committees,
          notes: form.notes.trim() || null,
          confirmSameDayWarning: false,
        };
        const res = await api.examSchedules.admin.create(payload);
        const warnings = res.data.warnings ?? [];
        showToast(
          isAr ? 'تم إنشاء جدول الامتحان' : 'Exam Schedule Created',
          res.message,
          warnings.length > 0 ? 'info' : 'success'
        );
        setEditorMode(null);
        await fetchExams(page, searchQuery);
        if (res.data.examSchedule) {
          setSelectedExam(res.data.examSchedule);
          if (res.data.examSchedule.deliveryMode === 'Offline') {
            setDistributionBanner({
              message: res.message,
              studentsAssigned: res.data.studentsAssigned,
              remainingUnassigned: res.data.remainingUnassigned,
              warnings,
            });
            setActiveCommittee(res.data.examSchedule.committees?.[0] ?? null);
          }
        }
      } else if (editorMode === 'edit' && editingExamId !== null) {
        const payload: UpdateOfficialExamRequest = {
          deliveryMode: form.deliveryMode,
          examDate: form.examDate,
          startTime: toApiTime(form.startTime),
          endTime: toApiTime(form.endTime),
          committees,
          notes: form.notes.trim() || null,
          confirmSameDayWarning: false,
          redistributeStudents: form.redistributeStudents,
        };
        const res = await api.examSchedules.admin.update(editingExamId, payload);
        const warnings = res.data.warnings ?? [];
        showToast(
          isAr ? 'تم تحديث جدول الامتحان' : 'Exam Schedule Updated',
          res.message,
          warnings.length > 0 ? 'info' : 'success'
        );
        setEditorMode(null);
        await fetchExams(page, searchQuery);
        if (selectedExam && selectedExam.id === editingExamId) {
          setSelectedExam(res.data.examSchedule);
          setDistributionBanner({
            message: res.message,
            studentsAssigned: res.data.studentsAssigned,
            remainingUnassigned: res.data.remainingUnassigned,
            warnings,
          });
          setActiveCommittee(res.data.examSchedule.committees?.[0] ?? null);
        }
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        // 409 -> EXAM_ROOM_CONFLICT / EXAM_STUDENT_CONFLICT (strictly blocking)
        if (err.status === 409) {
          setFormApiError(err);
          setFormConflicts(extractTimetableConflicts(err));
          return;
        }
        // 400 CONFIRMATION_REQUIRED -> SAME_DAY_EXAM_WARNING modal
        if (isConfirmationRequiredError(err)) {
          const warnings = extractExamWarnings(err);
          const list: ExamWarningDto[] =
            warnings.length > 0
              ? warnings
              : [
                  {
                    code: PHASE4_ERROR_CODES.SAME_DAY_EXAM_WARNING,
                    message: err.message,
                    affectedStudentsCount: null,
                    sampleStudentCodes: null,
                  },
                ];
          setSameDayWarnings(list);
          if (editorMode === 'create') {
            setPendingCreateReq({
              courseOfferingId: Number(form.courseOfferingId),
              examType: form.examType,
              deliveryMode: form.deliveryMode,
              examDate: form.examDate,
              startTime: toApiTime(form.startTime),
              endTime: toApiTime(form.endTime),
              committees,
              notes: form.notes.trim() || null,
              confirmSameDayWarning: true,
            });
            setPendingUpdateReq(null);
          } else if (editorMode === 'edit' && editingExamId !== null) {
            setPendingUpdateReq({
              id: editingExamId,
              payload: {
                deliveryMode: form.deliveryMode,
                examDate: form.examDate,
                startTime: toApiTime(form.startTime),
                endTime: toApiTime(form.endTime),
                committees,
                notes: form.notes.trim() || null,
                confirmSameDayWarning: true,
                redistributeStudents: form.redistributeStudents,
              },
            });
            setPendingCreateReq(null);
          }
          return;
        }
        setFormApiError(err);
        setFormConflicts(extractTimetableConflicts(err));
      } else {
        setFormClientError(err instanceof Error ? err.message : 'Unable to save exam schedule.');
      }
    } finally {
      setSavingExam(false);
    }
  };

  const handleConfirmSameDayAndSave = async () => {
    setSavingExam(true);
    setFormApiError(null);
    setFormConflicts([]);
    try {
      if (pendingCreateReq) {
        const res = await api.examSchedules.admin.create(pendingCreateReq);
        const warnings = res.data.warnings ?? [];
        showToast(isAr ? 'تم إنشاء جدول الامتحان مع تأكيد التحذير' : 'Exam Created (Same-Day Confirmed)', res.message, 'success');
        setSameDayWarnings(null);
        setPendingCreateReq(null);
        setEditorMode(null);
        await fetchExams(page, searchQuery);
        if (res.data.examSchedule) {
          setSelectedExam(res.data.examSchedule);
          setDistributionBanner({
            message: res.message,
            studentsAssigned: res.data.studentsAssigned,
            remainingUnassigned: res.data.remainingUnassigned,
            warnings,
          });
          setActiveCommittee(res.data.examSchedule.committees?.[0] ?? null);
        }
      } else if (pendingUpdateReq) {
        const res = await api.examSchedules.admin.update(pendingUpdateReq.id, pendingUpdateReq.payload);
        const warnings = res.data.warnings ?? [];
        showToast(isAr ? 'تم تحديث جدول الامتحان مع تأكيد التحذير' : 'Exam Updated (Same-Day Confirmed)', res.message, 'success');
        setSameDayWarnings(null);
        setPendingUpdateReq(null);
        setEditorMode(null);
        await fetchExams(page, searchQuery);
        if (selectedExam && selectedExam.id === pendingUpdateReq.id) {
          setSelectedExam(res.data.examSchedule);
          setDistributionBanner({
            message: res.message,
            studentsAssigned: res.data.studentsAssigned,
            remainingUnassigned: res.data.remainingUnassigned,
            warnings,
          });
          setActiveCommittee(res.data.examSchedule.committees?.[0] ?? null);
        }
      }
    } catch (err: unknown) {
      setSameDayWarnings(null);
      if (err instanceof ApiError) {
        setFormApiError(err);
        setFormConflicts(extractTimetableConflicts(err));
      } else {
        setFormClientError(err instanceof Error ? err.message : 'Save failed.');
      }
    } finally {
      setSavingExam(false);
    }
  };

  // Automatic Distribution
  const handleDistribute = async (resetExisting: boolean) => {
    if (!selectedExam) return;
    setDistributing(true);
    setConfirmResetDistribute(false);
    try {
      const res = await api.examSchedules.admin.distribute(selectedExam.id, { resetExisting });
      const warnings = res.data.warnings ?? [];
      setDistributionBanner({
        message: res.message,
        studentsAssigned: res.data.studentsAssigned,
        remainingUnassigned: res.data.remainingUnassigned,
        warnings,
      });
      showToast(
        isAr ? 'تم توزيع الطلاب على اللجان' : 'Committee Distribution Complete',
        res.message,
        warnings.length > 0 ? 'info' : 'success'
      );
      await openExamDetails(selectedExam.id, true);
      await fetchExams(page, searchQuery);
    } catch (err: unknown) {
      showToast(
        isAr ? 'فشل التوزيع' : 'Distribution Failed',
        err instanceof Error ? err.message : 'Could not distribute students.',
        'error'
      );
    } finally {
      setDistributing(false);
    }
  };

  // Move Student Committee
  const openMoveModal = (student: ExamCommitteeStudentDto) => {
    setMoveStudent(student);
    setMoveError(null);
    setMoveChairOverride('');
    const other = (selectedExam?.committees ?? []).find(c => c.id !== student.committeeId);
    setMoveTargetCommitteeId(other ? String(other.id) : '');
  };

  const handleConfirmMoveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !moveStudent || !moveTargetCommitteeId) return;
    setMovingStudent(true);
    setMoveError(null);
    try {
      const res = await api.examSchedules.admin.moveStudentCommittee(
        selectedExam.id,
        moveStudent.enrollmentId,
        {
          targetCommitteeId: Number(moveTargetCommitteeId),
          chairNumber: moveChairOverride.trim() ? moveChairOverride.trim() : null,
        }
      );
      showToast(
        isAr ? 'تم نقل الطالب للجنة الجديدة' : 'Student Moved',
        res.message,
        'success'
      );
      setMoveStudent(null);
      await openExamDetails(selectedExam.id, true);
      await fetchExams(page, searchQuery);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setMoveError(err);
      } else {
        setMoveError(new ApiError(err instanceof Error ? err.message : 'Move failed.', 400));
      }
    } finally {
      setMovingStudent(false);
    }
  };

  // Open Official Print Committee Sheet
  const openCommitteePrintSheet = async (examId: number, committeeId: number) => {
    setLoadingPrintSheet(true);
    setPrintSheet(null);
    try {
      const sheet = await api.examSchedules.admin.getCommitteePrintSheet(examId, committeeId);
      setPrintSheet(sheet);
    } catch (err: unknown) {
      showToast(
        isAr ? 'تعذر تحميل كشف الطباعة' : 'Print Sheet Failed',
        err instanceof Error ? err.message : 'Could not load committee print sheet.',
        'error'
      );
    } finally {
      setLoadingPrintSheet(false);
    }
  };

  // Delete Exam Schedule
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const msg = await api.examSchedules.admin.remove(deleteTarget.id);
      showToast(isAr ? 'تم حذف جدول الامتحان' : 'Exam Schedule Deleted', msg, 'success');
      if (selectedExam?.id === deleteTarget.id) {
        setSelectedExam(null);
      }
      setDeleteTarget(null);
      await fetchExams(page, searchQuery);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setDeleteError(err);
      } else {
        setDeleteError(new ApiError(err instanceof Error ? err.message : 'Delete failed.', 400));
      }
    } finally {
      setDeleting(false);
    }
  };

  // Bulk Publish / Unpublish
  const handleBulkPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const semId = publishSemesterId ? Number(publishSemesterId) : activeSemester?.id;
    if (!semId) {
      setPublishError(isAr ? 'يرجى اختيار الفصل الدراسي.' : 'Please select a semester.');
      return;
    }
    setPublishing(true);
    setPublishError(null);
    setPublishResult(null);
    try {
      const res = await api.examSchedules.admin.publishBySemester(semId, {
        examType: publishExamType,
        publish: publishFlag,
      });
      setPublishResult({
        affectedSchedulesCount: res.data.affectedSchedulesCount,
        isPublished: res.data.isPublished,
        message: res.message,
      });
      showToast(
        res.data.isPublished
          ? isAr
            ? 'تم نشر جداول الامتحانات'
            : 'Exam Schedules Published'
          : isAr
          ? 'تم إلغاء نشر جداول الامتحانات'
          : 'Exam Schedules Unpublished',
        `${res.message} (${res.data.affectedSchedulesCount})`,
        'success'
      );
      await fetchExams(page, searchQuery);
      if (selectedExam) {
        await openExamDetails(selectedExam.id, true);
      }
    } catch (err: unknown) {
      setPublishError(err instanceof Error ? err.message : 'Publish request failed.');
    } finally {
      setPublishing(false);
    }
  };

  const formErrCodes = formApiError ? getErrorCodes(formApiError) : [];
  const moveErrCodes = moveError ? getErrorCodes(moveError) : [];
  const deleteErrCodes = deleteError ? getErrorCodes(deleteError) : [];

  return (
    <div className="space-y-5">
      <PageHead
        title="Official Exam Schedules & Committees"
        subtitle="Manage Midterm and Final exam timetables, offline committees, Arabic alphabetical student seating distribution, print sheets, and publication."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          selectedExam
            ? { label: 'Official Exams', href: '#/admin/exam-management' }
            : { label: 'Official Exams' },
          ...(selectedExam ? [{ label: `${selectedExam.courseCode} · ${selectedExam.examType}` }] : []),
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap no-print">
            {selectedExam && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSelectedExam(null);
                  setActiveCommittee(null);
                }}
              >
                <Icon name="arrowLeft" size="sm" /> {isAr ? 'العودة لقائمة الامتحانات' : 'Back to Exam List'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setPublishResult(null);
                setPublishError(null);
                setPublishSemesterId(filterSemesterId || (activeSemester ? String(activeSemester.id) : ''));
                setPublishOpen(true);
              }}
            >
              <Icon name="globe" size="sm" /> {isAr ? 'نشر / إلغاء نشر الجداول' : 'Publish / Unpublish'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Icon name="plus" size="sm" /> {isAr ? 'جدولة امتحان رسمي' : 'New Official Exam'}
            </button>
          </div>
        }
      />

      {/* VIEW A: Exam Details & Committees Management Workspace */}
      {selectedExam ? (
        loadingDetail ? (
          <CardSkeleton count={4} />
        ) : (
          <div className="space-y-5">
            {/* Exam Header Summary Card */}
            <div className="card card-pad space-y-4">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="badge badge-primary font-mono">{selectedExam.courseCode}</span>
                    <span className="badge badge-info">
                      {pickLocalized(selectedExam.examTypeLabelEn, selectedExam.examTypeLabelAr, language) ||
                        selectedExam.examType}
                    </span>
                    <span
                      className={`badge ${
                        selectedExam.deliveryMode === 'Offline' ? 'badge-neutral' : 'badge-success'
                      }`}
                    >
                      {pickLocalized(selectedExam.deliveryModeLabelEn, selectedExam.deliveryModeLabelAr, language) ||
                        selectedExam.deliveryMode}
                    </span>
                    <span className={`badge ${selectedExam.isPublished ? 'badge-success' : 'badge-warning'}`}>
                      {selectedExam.isPublished
                        ? isAr
                          ? 'منشور للطلاب'
                          : 'Published'
                        : isAr
                        ? 'مسودة (Draft)'
                        : 'Draft'}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold">
                    {pickLocalized(selectedExam.courseName, selectedExam.courseNameAr, language)}
                  </h2>
                  <p className="text-xs muted">
                    {selectedExam.semesterName} · {isAr ? 'الدكتور: ' : 'Doctor: '}
                    {pickLocalized(selectedExam.doctorNameEn, selectedExam.doctorNameAr, language) || '—'}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void openEditModal(selectedExam.id)}
                  >
                    <Icon name="edit" size="sm" /> {isAr ? 'تعديل الامتحان' : 'Edit Exam'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget({
                        id: selectedExam.id,
                        label: `${selectedExam.courseCode} · ${selectedExam.examType}`,
                      });
                    }}
                  >
                    <Icon name="trash" size="sm" /> {isAr ? 'حذف' : 'Delete'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="muted">{isAr ? 'التاريخ واليوم' : 'Date & Day'}</div>
                  <div className="font-bold font-mono mt-0.5">{selectedExam.examDate}</div>
                  <div className="muted">{getDayLabel(selectedExam.dayOfWeek, language, selectedExam.dayOfWeekAr)}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="muted">{isAr ? 'الوقت والمدة' : 'Time Window'}</div>
                  <div className="font-bold font-mono mt-0.5">
                    {formatTimeRange(selectedExam.startTime, selectedExam.endTime, language)}
                  </div>
                  <div className="muted">
                    {selectedExam.durationMinutes} {isAr ? 'دقيقة' : 'min'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="muted">{isAr ? 'إجمالي الطلاب المسجلين' : 'Total Enrolled'}</div>
                  <div className="font-bold text-base mt-0.5">{selectedExam.totalEnrolledCount}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="muted">{isAr ? 'الموزعون على لجان' : 'Assigned'}</div>
                  <div className="font-bold text-base text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {selectedExam.deliveryMode === 'Offline' ? selectedExam.assignedStudentsCount : '—'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="muted">{isAr ? 'غير موزعين' : 'Unassigned'}</div>
                  <div
                    className={`font-bold text-base mt-0.5 ${
                      selectedExam.deliveryMode === 'Offline' && selectedExam.unassignedStudentsCount > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : ''
                    }`}
                  >
                    {selectedExam.deliveryMode === 'Offline' ? selectedExam.unassignedStudentsCount : '—'}
                  </div>
                </div>
              </div>

              {selectedExam.notes && (
                <div className="text-xs muted border-t border-slate-200 dark:border-slate-700 pt-2">
                  <strong>{isAr ? 'ملاحظات:' : 'Notes:'}</strong> {selectedExam.notes}
                </div>
              )}
            </div>

            {/* Post-Save / Distribution Result & Warnings Banner */}
            {distributionBanner && (
              <div
                className={`alert ${
                  distributionBanner.warnings.length > 0 || distributionBanner.remainingUnassigned > 0
                    ? 'alert-warning'
                    : 'alert-success'
                }`}
              >
                <Icon
                  name={distributionBanner.warnings.length > 0 ? 'alertTriangle' : 'checkCircle'}
                  size="sm"
                />
                <div className="space-y-1 text-xs w-full">
                  <div className="font-semibold">{distributionBanner.message}</div>
                  <div>
                    {isAr
                      ? `تم توزيع ${distributionBanner.studentsAssigned} طالب — المتبقي بدون لجنة: ${distributionBanner.remainingUnassigned}`
                      : `Students assigned: ${distributionBanner.studentsAssigned} · Remaining unassigned: ${distributionBanner.remainingUnassigned}`}
                  </div>
                  {distributionBanner.warnings.map((w, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 flex-wrap pt-1">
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

            {/* Unassigned Students Persistent Alert for Offline Exams */}
            {selectedExam.deliveryMode === 'Offline' && selectedExam.unassignedStudentsCount > 0 && (
              <div className="alert alert-warning">
                <Icon name="alertTriangle" size="sm" />
                <div className="flex items-center justify-between flex-wrap gap-2 w-full text-xs">
                  <div>
                    <span className="badge badge-warning font-mono text-[10px] mr-1.5">
                      {PHASE4_ERROR_CODES.UNASSIGNED_EXAM_STUDENTS_WARNING}
                    </span>
                    <strong>
                      {isAr
                        ? `يوجد ${selectedExam.unassignedStudentsCount} طالب مسجل غير موزع على لجنة بعد.`
                        : `${selectedExam.unassignedStudentsCount} enrolled student(s) are not yet assigned to any committee.`}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    disabled={distributing}
                    onClick={() => void handleDistribute(false)}
                  >
                    {isAr ? 'توزيع غير الموزعين الآن' : 'Distribute Unassigned Now'}
                  </button>
                </div>
              </div>
            )}

            {/* Offline Committees & Seating Section vs Online Notice */}
            {selectedExam.deliveryMode === 'Online' ? (
              <div className="card card-pad">
                <div className="alert alert-info">
                  <Icon name="globe" size="sm" />
                  <div className="text-sm">
                    <strong>{isAr ? 'امتحان إلكتروني (Online)' : 'Online Official Exam'}</strong>
                    <p className="text-xs mt-0.5">
                      {isAr
                        ? 'الامتحانات الإلكترونية لا تحتوي على لجان حضورية أو توزيع مقاعد أو كشوف طباعة.'
                        : 'Online exams do not have physical committees, chair assignments, or committee print sheets.'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Distribution Controls Bar */}
                <div className="card card-pad flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <h3 className="font-bold text-sm">
                      {isAr ? 'اللجان وتوزيع الطلاب (أبجدياً بالعربية)' : 'Committees & Automatic Arabic Alphabetical Distribution'}
                    </h3>
                    <p className="text-xs muted mt-0.5">
                      {isAr
                        ? 'توزيع غير الموزعين يحافظ على أماكن الطلاب الحاليين، بينما إعادة التوزيع تعيد ترتيب كل الطلاب النشطين أبجدياً.'
                        : 'Distribute Unassigned keeps existing assignments intact; Reset & Redistribute reassigns all active students alphabetically.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={distributing}
                      onClick={() => void handleDistribute(false)}
                    >
                      <Icon name="users" size="sm" />{' '}
                      {distributing
                        ? isAr
                          ? 'جاري التوزيع...'
                          : 'Distributing...'
                        : isAr
                        ? 'توزيع غير الموزعين'
                        : 'Distribute Unassigned'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={distributing}
                      onClick={() => setConfirmResetDistribute(true)}
                    >
                      <Icon name="refresh" size="sm" />{' '}
                      {isAr ? 'إعادة توزيع الكل أبجدياً' : 'Reset & Redistribute All'}
                    </button>
                  </div>
                </div>

                {/* Committees Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {(selectedExam.committees ?? []).map(c => {
                    const isSelected = activeCommittee?.id === c.id;
                    const place =
                      pickLocalized(c.placeEn, c.placeAr, language) ||
                      pickLocalized(
                        c.lectureHallName || c.sectionRoomName,
                        c.lectureHallNameAr || c.sectionRoomNameAr,
                        language
                      );
                    const pct = c.maxCapacity > 0 ? Math.min(100, Math.round((c.assignedStudentsCount / c.maxCapacity) * 100)) : 0;

                    return (
                      <div
                        key={c.id}
                        className={`card card-pad space-y-3 transition-all ${
                          isSelected ? 'ring-2 ring-indigo-500' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="badge badge-primary font-mono">
                              {isAr ? `لجنة #${c.committeeNumber}` : `Committee #${c.committeeNumber}`}
                            </span>
                            {c.totalSectors > 1 && (
                              <span className="badge badge-info text-[10px]">
                                {isAr ? `قطاع ${c.sectorNumber}/${c.totalSectors}` : `Sector ${c.sectorNumber}/${c.totalSectors}`}
                              </span>
                            )}
                          </div>
                          <span className={`badge font-mono text-xs ${c.freeSeats === 0 ? 'badge-warning' : 'badge-success'}`}>
                            {c.assignedStudentsCount} / {c.maxCapacity}
                          </span>
                        </div>

                        <div className="text-sm font-semibold">{place || '—'}</div>
                        <div className="text-xs muted flex items-center justify-between flex-wrap gap-1">
                          <span>{pickLocalized(c.roomFloor, c.roomFloorAr, language) || '—'}</span>
                          <span>
                            {isAr
                              ? `مقاعد متاحة: ${c.freeSeats} · صف ${c.startRowLetter || 'A'} (${c.seatsPerRow}/صف)`
                              : `Free: ${c.freeSeats} · Row ${c.startRowLetter || 'A'} (${c.seatsPerRow}/row)`}
                          </span>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full ${pct >= 100 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            className={`btn btn-xs flex-1 ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => {
                              setActiveCommittee(c);
                              setRosterPage(1);
                              setRosterSearch('');
                            }}
                          >
                            <Icon name="users" size="sm" /> {isAr ? 'كشف الطلاب' : 'View Roster'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            disabled={loadingPrintSheet}
                            onClick={() => void openCommitteePrintSheet(selectedExam.id, c.id)}
                          >
                            <Icon name="printer" size="sm" /> {isAr ? 'طباعة الكشف' : 'Print Sheet'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Committee Student Roster Table */}
                {activeCommittee && (
                  <div className="card">
                    <div className="card-pad border-b border-slate-200 dark:border-slate-700 flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <h3 className="font-bold text-sm">
                          {isAr
                            ? `كشف طلاب اللجنة #${activeCommittee.committeeNumber}`
                            : `Committee #${activeCommittee.committeeNumber} Student Roster`}
                        </h3>
                        <p className="text-xs muted">
                          {pickLocalized(activeCommittee.placeEn, activeCommittee.placeAr, language)} ·{' '}
                          {activeCommittee.assignedStudentsCount} / {activeCommittee.maxCapacity}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          className="input text-xs"
                          style={{ width: '220px' }}
                          value={rosterSearch}
                          onChange={e => {
                            setRosterSearch(e.target.value);
                            setRosterPage(1);
                          }}
                          placeholder={isAr ? 'بحث بالكود أو الاسم...' : 'Search code or name...'}
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          disabled={loadingPrintSheet}
                          onClick={() => void openCommitteePrintSheet(selectedExam.id, activeCommittee.id)}
                        >
                          <Icon name="printer" size="sm" /> {isAr ? 'كشف الطباعة' : 'Print Sheet'}
                        </button>
                      </div>
                    </div>

                    {rosterLoading ? (
                      <div className="card-pad">
                        <CardSkeleton count={3} />
                      </div>
                    ) : rosterError ? (
                      <div className="card-pad">
                        <div className="alert alert-danger text-xs">{rosterError}</div>
                      </div>
                    ) : rosterItems.length === 0 ? (
                      <div className="card-pad text-center text-sm muted py-8">
                        {isAr ? 'لا يوجد طلاب موزعون في هذه اللجنة حالياً.' : 'No students assigned to this committee yet.'}
                      </div>
                    ) : (
                      <>
                        <div className="table-wrap">
                          <table className="table">
                            <thead>
                              <tr>
                                <th>{isAr ? 'الترتيب' : 'Seat #'}</th>
                                <th>{isAr ? 'رقم الكرسي' : 'Chair'}</th>
                                <th>{isAr ? 'كود الطالب' : 'Student Code'}</th>
                                <th>{isAr ? 'الاسم بالعربية' : 'Arabic Name'}</th>
                                <th>{isAr ? 'الاسم بالإنجليزية' : 'English Name'}</th>
                                <th className="text-right">{isAr ? 'إجراء' : 'Action'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rosterItems.map(st => (
                                <tr key={st.assignmentId}>
                                  <td className="font-mono text-xs">{st.seatOrder}</td>
                                  <td>
                                    <span className="badge badge-primary font-mono text-xs">
                                      {st.chairNumber || '—'}
                                    </span>
                                  </td>
                                  <td className="font-mono text-xs">{st.studentCode || '—'}</td>
                                  <td className="font-medium text-sm">{st.studentNameAr || '—'}</td>
                                  <td className="text-sm muted">{st.studentNameEn || '—'}</td>
                                  <td className="text-right">
                                    {(selectedExam.committees?.length ?? 0) > 1 && (
                                      <button
                                        type="button"
                                        className="btn btn-outline btn-xs"
                                        onClick={() => openMoveModal(st)}
                                      >
                                        {isAr ? 'نقل للجنة أخرى' : 'Move Committee'}
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {rosterMeta && rosterMeta.totalPages > 1 && (
                          <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
                            <span className="text-xs muted">
                              {isAr
                                ? `صفحة ${rosterMeta.pageIndex} من ${rosterMeta.totalPages} (${rosterMeta.totalCount} طالب)`
                                : `Page ${rosterMeta.pageIndex} of ${rosterMeta.totalPages} (${rosterMeta.totalCount} students)`}
                            </span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                disabled={!rosterMeta.hasPreviousPage && rosterMeta.pageIndex <= 1}
                                onClick={() => setRosterPage(p => Math.max(1, p - 1))}
                              >
                                {isAr ? 'السابق' : 'Previous'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                disabled={!rosterMeta.hasNextPage && rosterMeta.pageIndex >= rosterMeta.totalPages}
                                onClick={() => setRosterPage(p => p + 1)}
                              >
                                {isAr ? 'التالي' : 'Next'}
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      ) : (
        /* VIEW B: Official Exam Schedules List */
        <>
          {/* Filters */}
          <div className="card card-pad space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-2">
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
                <label className="label text-xs">{isAr ? 'نوع الامتحان' : 'Exam Type'}</label>
                <select
                  className="select w-full"
                  value={filterExamType}
                  onChange={e => {
                    setFilterExamType(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{isAr ? 'الكل (ميدتيرم ونهائي)' : 'All Types'}</option>
                  <option value="Midterm">{isAr ? 'ميدتيرم (Midterm)' : 'Midterm'}</option>
                  <option value="Final">{isAr ? 'نهائي (Final)' : 'Final'}</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="label text-xs">{isAr ? 'نظام العقد' : 'Delivery Mode'}</label>
                <select
                  className="select w-full"
                  value={filterDeliveryMode}
                  onChange={e => {
                    setFilterDeliveryMode(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{isAr ? 'الكل (حضوري وإلكتروني)' : 'All Modes'}</option>
                  <option value="Offline">{isAr ? 'حضوري (Offline)' : 'Offline'}</option>
                  <option value="Online">{isAr ? 'إلكتروني (Online)' : 'Online'}</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="label text-xs">{isAr ? 'حالة النشر' : 'Status'}</label>
                <select
                  className="select w-full"
                  value={filterPublished}
                  onChange={e => {
                    setFilterPublished(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{isAr ? 'الكل (مسودة ومنشور)' : 'All Statuses'}</option>
                  <option value="draft">{isAr ? 'مسودة (Draft)' : 'Draft'}</option>
                  <option value="published">{isAr ? 'منشور (Published)' : 'Published'}</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="label text-xs">{isAr ? 'تاريخ الامتحان' : 'Exam Date'}</label>
                <input
                  type="date"
                  className="input w-full"
                  value={filterExamDate}
                  onChange={e => {
                    setFilterExamDate(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <div className="md:col-span-2">
                <label className="label text-xs">{isAr ? 'بحث' : 'Search'}</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    className="input flex-1"
                    value={searchInput}
                    onChange={e => setSearchInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') triggerImmediateSearch();
                    }}
                    placeholder={isAr ? 'كود/اسم المقرر...' : 'Course/Doctor...'}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => triggerImmediateSearch()}
                  >
                    <Icon name="search" size="sm" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <label className="text-xs muted">{isAr ? 'المقرر المطروح:' : 'Offering:'}</label>
                <select
                  className="select text-xs"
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => {
                    setFilterExamType('');
                    setFilterDeliveryMode('');
                    setFilterPublished('');
                    setFilterOfferingId('');
                    setFilterExamDate('');
                    setSearchInput('');
                    setSearchQuery('');
                    setPage(1);
                  }}
                >
                  {isAr ? 'إعادة ضبط' : 'Reset'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => void fetchExams(page, searchQuery)}
                >
                  <Icon name="refresh" size="sm" /> {isAr ? 'تحديث' : 'Refresh'}
                </button>
              </div>
            </div>
          </div>

          {/* Exam Schedules Table */}
          {loading ? (
            <CardSkeleton count={4} />
          ) : loadError ? (
            <div className="card card-pad state">
              <div className="state-art danger">
                <Icon name="alertCircle" size="lg" />
              </div>
              <h3>{isAr ? 'تعذر تحميل جداول الامتحانات' : 'Could Not Load Exam Schedules'}</h3>
              <p className="text-sm muted">{loadError}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-3"
                onClick={() => void fetchExams(page, searchQuery)}
              >
                {isAr ? 'إعادة المحاولة' : 'Retry'}
              </button>
            </div>
          ) : visibleExams.length === 0 ? (
            <div className="card card-pad state">
              <div className="state-art">
                <Icon name="fileText" size="lg" />
              </div>
              <h3>{isAr ? 'لا توجد جداول امتحانات مطابقة' : 'No Official Exam Schedules Found'}</h3>
              <p className="text-sm muted">
                {isAr
                  ? 'أنشئ امتحان ميدتيرم أو نهائي جديد باستخدام الزر أعلاه.'
                  : 'Create a new Midterm or Final official exam schedule using the button above.'}
              </p>
              <button type="button" className="btn btn-primary btn-sm mt-3" onClick={openCreateModal}>
                <Icon name="plus" size="sm" /> {isAr ? 'جدولة امتحان رسمي' : 'New Official Exam'}
              </button>
            </div>
          ) : (
            <div className="card">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{isAr ? 'المقرر' : 'Course'}</th>
                      <th>{isAr ? 'النوع والنظام' : 'Type & Mode'}</th>
                      <th>{isAr ? 'التاريخ والوقت' : 'Date & Time'}</th>
                      <th>{isAr ? 'اللجان والتوزيع' : 'Committees & Seating'}</th>
                      <th>{isAr ? 'الحالة' : 'Status'}</th>
                      <th className="text-right">{isAr ? 'إجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleExams.map(ex => (
                      <tr key={ex.id}>
                        <td>
                          <div className="font-semibold text-sm">
                            <span className="font-mono text-xs muted mr-1">{ex.courseCode}</span>
                            {pickLocalized(ex.courseName, ex.courseNameAr, language)}
                          </div>
                          <div className="text-xs muted">
                            {pickLocalized(ex.doctorNameEn, ex.doctorNameAr, language) || '—'}
                          </div>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            <span className="badge badge-info text-xs">
                              {pickLocalized(ex.examTypeLabelEn, ex.examTypeLabelAr, language) || ex.examType}
                            </span>
                            <span
                              className={`badge text-xs ${
                                ex.deliveryMode === 'Offline' ? 'badge-neutral' : 'badge-success'
                              }`}
                            >
                              {pickLocalized(ex.deliveryModeLabelEn, ex.deliveryModeLabelAr, language) ||
                                ex.deliveryMode}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="font-mono text-xs font-semibold">
                            {ex.examDate} · {getDayLabel(ex.dayOfWeek, language, ex.dayOfWeekAr)}
                          </div>
                          <div className="font-mono text-xs muted">
                            {formatTimeRange(ex.startTime, ex.endTime, language)}
                          </div>
                        </td>
                        <td className="text-xs">
                          {ex.deliveryMode === 'Offline' ? (
                            <div className="space-y-0.5">
                              <div>
                                <strong>{ex.committeesCount}</strong> {isAr ? 'لجنة' : 'committee(s)'} ·{' '}
                                <strong>{ex.assignedStudentsCount}</strong>/{ex.totalEnrolledCount}{' '}
                                {isAr ? 'موزع' : 'assigned'}
                              </div>
                              {ex.unassignedStudentsCount > 0 && (
                                <span className="badge badge-warning text-[10px]">
                                  {isAr
                                    ? `${ex.unassignedStudentsCount} غير موزع`
                                    : `${ex.unassignedStudentsCount} unassigned`}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="muted">
                              {ex.totalEnrolledCount} {isAr ? 'طالب (أونلاين)' : 'enrolled (Online)'}
                            </span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${ex.isPublished ? 'badge-success' : 'badge-warning'}`}>
                            {ex.isPublished ? (isAr ? 'منشور' : 'Published') : isAr ? 'مسودة' : 'Draft'}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => void openExamDetails(ex.id)}
                            >
                              {isAr ? 'اللجان والتفاصيل' : 'Manage'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => void openEditModal(ex.id)}
                            >
                              {isAr ? 'تعديل' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget({
                                  id: ex.id,
                                  label: `${ex.courseCode} · ${ex.examType}`,
                                });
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
                      ? `صفحة ${meta.pageIndex} من ${meta.totalPages} (${meta.totalCount} امتحان)`
                      : `Page ${meta.pageIndex} of ${meta.totalPages} (${meta.totalCount} exam schedules)`}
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
        </>
      )}

      {/* Create / Edit Official Exam Modal */}
      <Modal
        open={editorMode !== null}
        onClose={() => !savingExam && setEditorMode(null)}
        title={
          editorMode === 'create'
            ? isAr
              ? 'جدولة امتحان رسمي جديد'
              : 'Create Official Exam Schedule'
            : isAr
            ? `تعديل الامتحان الرسمي #${editingExamId}`
            : `Edit Official Exam Schedule #${editingExamId}`
        }
        subtitle={
          isAr
            ? 'يدعم امتحانات الميدتيرم والنهائي فقط (حضوري بلجان ومقاعد، أو إلكتروني بدون لجان).'
            : 'Supports Midterm and Final exams (Offline with physical committees & seating, or Online without committees).'
        }
        icon="fileText"
        size="xl"
        busy={savingExam}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingExam}
              onClick={() => setEditorMode(null)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="official-exam-form"
              className="btn btn-primary btn-sm"
              disabled={savingExam}
            >
              {savingExam
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : editorMode === 'create'
                ? isAr
                  ? 'إنشاء وتوزيع'
                  : 'Create Exam'
                : isAr
                ? 'حفظ التعديلات'
                : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form id="official-exam-form" onSubmit={handleSaveExam} className="space-y-4">
          {formClientError && (
            <div className="alert alert-danger text-xs" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div>{formClientError}</div>
            </div>
          )}

          {(formApiError || formConflicts.length > 0) && (
            <div className="alert alert-danger text-xs" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1.5 w-full">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <strong>
                    {formApiError?.status === 409
                      ? isAr
                        ? 'تعارض حرج يمنع حفظ الامتحان'
                        : 'Blocking Exam Conflict Detected'
                      : isAr
                      ? 'تعذر حفظ الامتحان'
                      : 'Could Not Save Exam'}
                  </strong>
                  {formErrCodes.map(c => (
                    <span key={c} className="badge badge-danger text-[10px] font-mono">
                      {c} · {getPhase4CodeLabel(c, language)}
                    </span>
                  ))}
                </div>
                {formApiError?.message && <p>{formApiError.message}</p>}
                <ApiValidationList error={formApiError} />
                {formConflicts.map((c, idx) => (
                  <div key={idx} className="border-t border-red-200/50 dark:border-red-800/50 pt-1">
                    {c.code && <span className="badge badge-danger text-[10px] font-mono mr-1">{c.code}</span>}
                    <span>{c.message}</span>
                    {c.affectedStudentsCount != null && c.affectedStudentsCount > 0 && (
                      <div className="muted">
                        {isAr ? `طلاب متعارضون: ${c.affectedStudentsCount}` : `Conflicting students: ${c.affectedStudentsCount}`}
                        {c.sampleStudentCodes?.length ? ` (${c.sampleStudentCodes.join(', ')})` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Core Exam Fields */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6">
              <label className="label text-xs">{isAr ? 'المقرر المطروح *' : 'Course Offering *'}</label>
              <select
                className="select w-full"
                disabled={editorMode === 'edit'}
                value={form.courseOfferingId}
                onChange={e => setForm(prev => ({ ...prev, courseOfferingId: e.target.value }))}
              >
                <option value="">{isAr ? '-- اختر المقرر --' : '-- Select Course Offering --'}</option>
                {offerings.map(o => (
                  <option key={o.id} value={String(o.id)}>
                    {o.courseCode} · {pickLocalized(o.courseName, o.courseNameAr, language)} ({o.semesterName})
                  </option>
                ))}
              </select>
              <FieldRules rules={selectRequiredRules(form.courseOfferingId, 'Course Offering', 'المقرر المطروح')} compact />
            </div>

            <div className="md:col-span-3">
              <label className="label text-xs">{isAr ? 'نوع الامتحان *' : 'Exam Type *'}</label>
              <select
                className="select w-full"
                disabled={editorMode === 'edit'}
                value={form.examType}
                onChange={e => setForm(prev => ({ ...prev, examType: e.target.value as OfficialExamType }))}
              >
                <option value="Midterm">{isAr ? 'ميدتيرم (Midterm)' : 'Midterm'}</option>
                <option value="Final">{isAr ? 'نهائي (Final)' : 'Final'}</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="label text-xs">{isAr ? 'نظام العقد *' : 'Delivery Mode *'}</label>
              <select
                className="select w-full"
                value={form.deliveryMode}
                onChange={e => {
                  const mode = e.target.value as ExamDeliveryMode;
                  setForm(prev => ({
                    ...prev,
                    deliveryMode: mode,
                    committees:
                      mode === 'Online'
                        ? []
                        : prev.committees.length > 0
                        ? prev.committees
                        : [
                            makeDefaultCommittee(
                              1,
                              activeHalls[0] ? String(activeHalls[0].id) : '',
                              activeSectionRooms[0] ? String(activeSectionRooms[0].id) : ''
                            ),
                          ],
                  }));
                }}
              >
                <option value="Offline">{isAr ? 'حضوري (Offline)' : 'Offline'}</option>
                <option value="Online">{isAr ? 'إلكتروني (Online)' : 'Online'}</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="label text-xs">{isAr ? 'تاريخ الامتحان *' : 'Exam Date *'}</label>
              <input
                type="date"
                className="input w-full"
                value={form.examDate}
                onChange={e => setForm(prev => ({ ...prev, examDate: e.target.value }))}
              />
              <FieldRules rules={dateRequiredRules(form.examDate)} compact />
            </div>

            <div className="md:col-span-4">
              <label className="label text-xs">{isAr ? 'وقت البداية *' : 'Start Time *'}</label>
              <input
                type="time"
                className="input w-full"
                value={form.startTime}
                onChange={e => setForm(prev => ({ ...prev, startTime: e.target.value }))}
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

            <div className="md:col-span-4">
              <label className="label text-xs">{isAr ? 'وقت النهاية *' : 'End Time *'}</label>
              <input
                type="time"
                className="input w-full"
                value={form.endTime}
                onChange={e => setForm(prev => ({ ...prev, endTime: e.target.value }))}
              />
              <FieldRules rules={endTimeAfterStartRules(form.startTime, form.endTime)} compact />
            </div>

            <div className="md:col-span-12">
              <label className="label text-xs">{isAr ? 'ملاحظات (اختياري)' : 'Notes (Optional)'}</label>
              <input
                type="text"
                className="input w-full"
                value={form.notes}
                onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
                placeholder={isAr ? 'تعليمات أو ملاحظات إضافية...' : 'Optional exam instructions or notes...'}
              />
              <FieldRules rules={optionalTextRules(form.notes, 500)} compact />
            </div>

            {editorMode === 'edit' && form.deliveryMode === 'Offline' && (
              <div className="md:col-span-12">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.redistributeStudents}
                    onChange={e => setForm(prev => ({ ...prev, redistributeStudents: e.target.checked }))}
                  />
                  <span>
                    {isAr
                      ? 'إعادة توزيع الطلاب تلقائياً على اللجان بعد حفظ التعديلات'
                      : 'Automatically redistribute students across committees after saving changes'}
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Committees Builder (Offline Only) */}
          {form.deliveryMode === 'Offline' ? (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wide">
                    {isAr ? 'اللجان الامتحانية الحضورية' : 'Physical Examination Committees'}
                  </h4>
                  <p className="text-[11px] muted">
                    {isAr
                      ? 'حدد القاعات والقطاعات وسعة كل لجنة وترقيم الصفوف.'
                      : 'Configure halls (with sectors) or section rooms, capacity, and seating row layout.'}
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-xs" onClick={addCommitteeRow}>
                  <Icon name="plus" size="sm" /> {isAr ? 'إضافة لجنة' : 'Add Committee'}
                </button>
              </div>

              <FieldRules
                rules={[
                  {
                    en: 'At least 1 committee configured',
                    ar: 'تحديد لجنة امتحانية واحدة على الأقل',
                    met: form.committees.length > 0,
                  },
                  {
                    en: 'Every committee has a selected Hall or Section Room',
                    ar: 'كل لجنة مرتبطة بمدرج أو قاعة سكشن',
                    met:
                      form.committees.length > 0 &&
                      form.committees.every(c =>
                        c.roomKind === 'lectureHall' ? Boolean(c.lectureHallId) : Boolean(c.sectionRoomId)
                      ),
                  },
                  {
                    en: 'Every committee has Max Capacity ≥ 1',
                    ar: 'سعة كل لجنة تساوي 1 أو أكثر',
                    met:
                      form.committees.length > 0 &&
                      form.committees.every(c => Number.isInteger(Number(c.maxCapacity)) && Number(c.maxCapacity) >= 1),
                  },
                  {
                    en: 'Unique positive committee numbers (≥ 1)',
                    ar: 'أرقام لجان صحيحة موجبة وغير مكررة (≥ 1)',
                    met: (() => {
                      if (form.committees.length === 0) return false;
                      const nums = form.committees.map(c => Number(c.committeeNumber));
                      return nums.every(n => Number.isInteger(n) && n >= 1) && new Set(nums).size === nums.length;
                    })(),
                  },
                  {
                    en: 'No duplicate Hall+Sector or Section Room within the exam',
                    ar: 'عدم تكرار نفس المدرج والقطاع أو قاعة السكشن في نفس الامتحان',
                    met: (() => {
                      if (form.committees.length === 0) return false;
                      const keys = form.committees.map(c =>
                        c.roomKind === 'lectureHall'
                          ? `H:${c.lectureHallId}:S:${c.sectorNumber}`
                          : `R:${c.sectionRoomId}`
                      );
                      return new Set(keys).size === keys.length;
                    })(),
                  },
                  {
                    en: 'Valid start row letters (A–Z)',
                    ar: 'حرف صف البداية صحيح (A–Z)',
                    met:
                      form.committees.length > 0 &&
                      form.committees.every(c => /^[A-Z]{1,2}$/.test((c.startRowLetter || '').trim())),
                  },
                ]}
                compact
              />

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {form.committees.map((c, idx) => {
                  const selectedHall = lectureHalls.find(h => String(h.id) === c.lectureHallId);
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">
                          {isAr ? `لجنة #${c.committeeNumber || idx + 1}` : `Committee #${c.committeeNumber || idx + 1}`}
                        </span>
                        {form.committees.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            onClick={() => removeCommitteeRow(idx)}
                          >
                            {isAr ? 'إزالة' : 'Remove'}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                        <div className="sm:col-span-2">
                          <label className="label text-[11px]">{isAr ? 'رقم اللجنة' : 'Comm. #'}</label>
                          <input
                            type="number"
                            min={1}
                            className="input w-full text-xs"
                            value={c.committeeNumber}
                            onChange={e => updateCommitteeRow(idx, { committeeNumber: e.target.value })}
                          />
                        </div>

                        <div className="sm:col-span-3">
                          <label className="label text-[11px]">{isAr ? 'نوع المكان' : 'Room Type'}</label>
                          <select
                            className="select w-full text-xs"
                            value={c.roomKind}
                            onChange={e =>
                              updateCommitteeRow(idx, {
                                roomKind: e.target.value as 'lectureHall' | 'sectionRoom',
                              })
                            }
                          >
                            <option value="lectureHall">{isAr ? 'مدرج محاضرات' : 'Lecture Hall'}</option>
                            <option value="sectionRoom">{isAr ? 'قاعة سكشن' : 'Section Room'}</option>
                          </select>
                        </div>

                        <div className="sm:col-span-5">
                          {c.roomKind === 'lectureHall' ? (
                            <>
                              <label className="label text-[11px]">{isAr ? 'المدرج *' : 'Lecture Hall *'}</label>
                              <select
                                className="select w-full text-xs"
                                value={c.lectureHallId}
                                onChange={e => updateCommitteeRow(idx, { lectureHallId: e.target.value })}
                              >
                                <option value="">{isAr ? '-- اختر --' : '-- Select --'}</option>
                                {lectureHalls
                                  .filter(h => h.isActive || String(h.id) === c.lectureHallId)
                                  .map(h => (
                                      <option key={h.id} value={String(h.id)}>
                                        {pickLocalized(h.name, h.nameAr, language)} ({h.capacity} / {h.sectorsCount}s)
                                      </option>
                                    ))}
                                </select>
                                <FieldRules rules={selectRequiredRules(c.lectureHallId, 'Hall', 'المدرج')} compact />
                              </>
                            ) : (
                              <>
                                <label className="label text-[11px]">{isAr ? 'قاعة السكشن *' : 'Section Room *'}</label>
                                <select
                                  className="select w-full text-xs"
                                  value={c.sectionRoomId}
                                  onChange={e => updateCommitteeRow(idx, { sectionRoomId: e.target.value })}
                                >
                                  <option value="">{isAr ? '-- اختر --' : '-- Select --'}</option>
                                  {sectionRooms
                                    .filter(r => r.isActive || String(r.id) === c.sectionRoomId)
                                    .map(r => (
                                      <option key={r.id} value={String(r.id)}>
                                        {pickLocalized(r.name, r.nameAr, language)} ({r.capacity})
                                      </option>
                                    ))}
                                </select>
                                <FieldRules rules={selectRequiredRules(c.sectionRoomId, 'Room', 'القاعة')} compact />
                              </>
                            )}
                          </div>

                          <div className="sm:col-span-2">
                            <label className="label text-[11px]">
                              {isAr ? 'القطاع' : 'Sector'}
                              {selectedHall ? ` (1-${selectedHall.sectorsCount})` : ''}
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={selectedHall?.sectorsCount || 10}
                              disabled={c.roomKind === 'sectionRoom'}
                              className="input w-full text-xs"
                              value={c.roomKind === 'sectionRoom' ? '1' : c.sectorNumber}
                              onChange={e => updateCommitteeRow(idx, { sectorNumber: e.target.value })}
                            />
                            {c.roomKind === 'lectureHall' && (
                              <FieldRules
                                rules={numberRangeRules(c.sectorNumber, 1, selectedHall?.sectorsCount || 20, { integer: true })}
                                compact
                              />
                            )}
                          </div>

                          <div className="sm:col-span-3">
                            <label className="label text-[11px]">{isAr ? 'السعة القصوى *' : 'Max Capacity *'}</label>
                            <input
                              type="number"
                              min={1}
                              className="input w-full text-xs"
                              value={c.maxCapacity}
                              onChange={e => updateCommitteeRow(idx, { maxCapacity: e.target.value })}
                            />
                            <FieldRules rules={numberRangeRules(c.maxCapacity, 1, 2000, { integer: true })} compact />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="label text-[11px]">{isAr ? 'حرف صف البداية' : 'Start Row Letter'}</label>
                            <input
                              type="text"
                              maxLength={2}
                              className="input w-full text-xs"
                              value={c.startRowLetter}
                              onChange={e => updateCommitteeRow(idx, { startRowLetter: e.target.value.toUpperCase() })}
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="label text-[11px]">{isAr ? 'مقاعد لكل صف' : 'Seats / Row'}</label>
                            <input
                              type="number"
                              min={1}
                              className="input w-full text-xs"
                              value={c.seatsPerRow}
                              onChange={e => updateCommitteeRow(idx, { seatsPerRow: e.target.value })}
                            />
                            <FieldRules rules={numberRangeRules(c.seatsPerRow, 1, 200, { integer: true })} compact />
                          </div>

                        <div className="sm:col-span-3">
                          <label className="label text-[11px]">{isAr ? 'رقم لجنة المدرج (اختياري)' : 'Hall Comm. #'}</label>
                          <input
                            type="number"
                            min={1}
                            className="input w-full text-xs"
                            value={c.hallCommitteeNumber}
                            onChange={e => updateCommitteeRow(idx, { hallCommitteeNumber: e.target.value })}
                            placeholder={isAr ? 'تلقائي' : 'Auto'}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="alert alert-info text-xs">
              <Icon name="globe" size="sm" />
              <span>
                {isAr
                  ? 'للامتحانات الإلكترونية يتم إرسال قائمة اللجان فارغة تلقائياً ولا يتم تخصيص مقاعد أو مدرجات.'
                  : 'For Online exams, committees are omitted automatically and no physical seating applies.'}
              </span>
            </div>
          )}
        </form>
      </Modal>

      {/* Same-Day Exam Warning Confirmation Modal (400 CONFIRMATION_REQUIRED) */}
      <Modal
        open={sameDayWarnings !== null}
        onClose={() => !savingExam && setSameDayWarnings(null)}
        title={isAr ? 'تحذير: طلاب لديهم امتحان آخر في نفس اليوم' : 'Same-Day Exam Warning — Confirmation Required'}
        subtitle={
          isAr
            ? 'لا يوجد تعارض في التوقيت، لكن بعض الطلاب لديهم امتحان آخر في نفس اليوم. هل تؤكد المتابعة؟'
            : 'No direct time overlap exists, but some enrolled students already have another exam on the same date. Confirm to save.'
        }
        icon="alertTriangle"
        size="md"
        busy={savingExam}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={savingExam}
              onClick={() => setSameDayWarnings(null)}
            >
              {isAr ? 'رجوع لتغيير التاريخ' : 'Go Back & Change Date'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={savingExam}
              onClick={() => void handleConfirmSameDayAndSave()}
            >
              {savingExam
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'تأكيد وحفظ الامتحان'
                : 'Confirm Same-Day & Save'}
            </button>
          </div>
        }
      >
        <div className="space-y-2">
          {(sameDayWarnings ?? []).map((w, idx) => (
            <div key={idx} className="alert alert-warning text-xs">
              <Icon name="alertTriangle" size="sm" />
              <div className="space-y-1">
                {w.code && (
                  <span className="badge badge-warning font-mono text-[10px]">
                    {w.code} · {getPhase4CodeLabel(w.code, language)}
                  </span>
                )}
                <p>{w.message}</p>
                {w.affectedStudentsCount != null && w.affectedStudentsCount > 0 && (
                  <p className="muted">
                    {isAr ? `عدد الطلاب المتأثرين: ${w.affectedStudentsCount}` : `Affected students: ${w.affectedStudentsCount}`}
                    {w.sampleStudentCodes?.length ? ` (${w.sampleStudentCodes.join(', ')})` : ''}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Confirm Reset & Redistribute All Modal */}
      <Modal
        open={confirmResetDistribute}
        onClose={() => !distributing && setConfirmResetDistribute(false)}
        title={isAr ? 'إعادة توزيع جميع الطلاب أبجدياً' : 'Reset & Redistribute All Students'}
        subtitle={
          isAr
            ? 'سيتم مسح توزيع اللجان الحالي لهذا الامتحان وإعادة توزيع جميع الطلاب النشطين حسب الترتيب الأبجدي العربي.'
            : 'This clears all current committee assignments for this exam and redistributes all active enrolled students in Arabic alphabetical order.'
        }
        icon="refresh"
        size="sm"
        busy={distributing}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={distributing}
              onClick={() => setConfirmResetDistribute(false)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={distributing}
              onClick={() => void handleDistribute(true)}
            >
              {distributing ? (isAr ? 'جاري التوزيع...' : 'Redistributing...') : isAr ? 'تأكيد إعادة التوزيع' : 'Confirm Reset & Distribute'}
            </button>
          </div>
        }
      >
        <p className="text-sm">
          {isAr
            ? 'هل تريد المتابعة وإعادة توزيع جميع الطلاب؟'
            : 'Are you sure you want to reset existing seats and redistribute all active students?'}
        </p>
      </Modal>

      {/* Move Student Between Committees Modal */}
      <Modal
        open={moveStudent !== null}
        onClose={() => !movingStudent && setMoveStudent(null)}
        title={isAr ? 'نقل طالب إلى لجنة أخرى' : 'Move Student to Another Committee'}
        subtitle={
          moveStudent
            ? `${moveStudent.studentCode} · ${pickLocalized(moveStudent.studentNameEn, moveStudent.studentNameAr, language)}`
            : undefined
        }
        icon="users"
        size="sm"
        busy={movingStudent}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={movingStudent}
              onClick={() => setMoveStudent(null)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="move-student-committee-form"
              className="btn btn-primary btn-sm"
              disabled={movingStudent || !moveTargetCommitteeId}
            >
              {movingStudent ? (isAr ? 'جاري النقل...' : 'Moving...') : isAr ? 'تأكيد النقل' : 'Move Student'}
            </button>
          </div>
        }
      >
        <form id="move-student-committee-form" onSubmit={handleConfirmMoveStudent} className="space-y-3">
          {moveError && (
            <div className="alert alert-danger text-xs" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1">
                {moveErrCodes.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {moveErrCodes.map(c => (
                      <span key={c} className="badge badge-danger text-[10px] font-mono">
                        {c} · {getPhase4CodeLabel(c, language)}
                      </span>
                    ))}
                  </div>
                )}
                {hasErrorCode(moveError, PHASE4_ERROR_CODES.COMMITTEE_CAPACITY_FULL) && (
                  <strong className="block">
                    {isAr ? 'اللجنة المستهدفة ممتلئة بالكامل.' : 'Target committee capacity is full.'}
                  </strong>
                )}
                <p>{moveError.message}</p>
                <ApiValidationList error={moveError} />
              </div>
            </div>
          )}

          <div>
            <label className="label text-xs">{isAr ? 'اللجنة المستهدفة *' : 'Target Committee *'}</label>
            <select
              className="select w-full"
              value={moveTargetCommitteeId}
              onChange={e => setMoveTargetCommitteeId(e.target.value)}
            >
              <option value="">{isAr ? '-- اختر اللجنة --' : '-- Select Committee --'}</option>
              {(selectedExam?.committees ?? [])
                .filter(c => c.id !== moveStudent?.committeeId)
                .map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {isAr ? `لجنة #${c.committeeNumber}` : `Committee #${c.committeeNumber}`} ·{' '}
                    {pickLocalized(c.placeEn, c.placeAr, language)} (
                    {isAr ? `متاح ${c.freeSeats}` : `${c.freeSeats} free`})
                  </option>
                ))}
            </select>
            <FieldRules
              rules={[
                ...selectRequiredRules(moveTargetCommitteeId, 'Target Committee', 'اللجنة المستهدفة'),
                ...(moveTargetCommitteeId
                  ? [
                      {
                        en: 'Target committee has available seats (> 0 free)',
                        ar: 'اللجنة المستهدفة بها مقاعد متاحة (> 0)',
                        met: Boolean(
                          (selectedExam?.committees ?? []).find(c => String(c.id) === moveTargetCommitteeId)?.freeSeats
                        ),
                      },
                    ]
                  : []),
              ]}
              compact
            />
          </div>

          <div>
            <label className="label text-xs">
              {isAr ? 'رقم الكرسي المخصص (اختياري — اتركه فارغاً للتوليد التلقائي)' : 'Chair Number Override (Optional — blank for auto)'}
            </label>
            <input
              type="text"
              className="input w-full"
              value={moveChairOverride}
              onChange={e => setMoveChairOverride(e.target.value)}
              placeholder={isAr ? 'مثال: B-04 أو اتركه فارغاً' : 'e.g. B-04 or leave blank'}
            />
            <FieldRules rules={optionalTextRules(moveChairOverride, 20)} compact />
          </div>
        </form>
      </Modal>

      {/* Official Print Committee Sheet Modal (Dedicated /print-sheet endpoint) */}
      <Modal
        open={printSheet !== null}
        onClose={() => setPrintSheet(null)}
        title={
          printSheet
            ? isAr
              ? `كشف طباعة اللجنة #${printSheet.committeeNumber}`
              : `Committee #${printSheet.committeeNumber} Print Sheet`
            : ''
        }
        subtitle={printSheet ? `${printSheet.courseCode} · ${printSheet.courseNameAr || printSheet.courseName}` : undefined}
        icon="printer"
        size="xl"
        footer={
          <div className="flex gap-2 justify-end no-print">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setPrintSheet(null)}>
              {isAr ? 'إغلاق' : 'Close'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Icon name="printer" size="sm" /> {isAr ? 'طباعة الكشف الرسمي' : 'Print Official Sheet'}
            </button>
          </div>
        }
      >
        {printSheet && (
          <div id="exam-print-sheet-root" className="space-y-4 text-sm">
            {/* Official Header */}
            <div className="p-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 space-y-2">
              <div className="flex items-start justify-between flex-wrap gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide muted">
                    FCAI — Beni-Suef University · كلية الحاسبات والذكاء الاصطناعي — جامعة بني سويف
                  </div>
                  <h3 className="text-base font-bold mt-0.5">
                    {printSheet.courseCode} — {printSheet.courseName}
                  </h3>
                  {printSheet.courseNameAr && (
                    <div className="text-sm font-semibold">{printSheet.courseNameAr}</div>
                  )}
                </div>
                <div className="text-right text-xs space-y-0.5">
                  <span className="badge badge-primary">
                    {printSheet.examTypeLabelEn || printSheet.examType}
                    {printSheet.examTypeLabelAr ? ` · ${printSheet.examTypeLabelAr}` : ''}
                  </span>
                  <div className="muted">{printSheet.semesterName}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                <div>
                  <span className="muted block">{isAr ? 'التاريخ واليوم' : 'Date & Day'}</span>
                  <strong className="font-mono">
                    {printSheet.examDate} ({printSheet.dayOfWeekAr || printSheet.dayOfWeek})
                  </strong>
                </div>
                <div>
                  <span className="muted block">{isAr ? 'الوقت والمدة' : 'Time & Duration'}</span>
                  <strong className="font-mono">
                    {formatTimeRange(printSheet.startTime, printSheet.endTime, language)} ({printSheet.durationMinutes}m)
                  </strong>
                </div>
                <div>
                  <span className="muted block">{isAr ? 'اللجنة والقاعة والقطاع' : 'Committee / Room / Sector'}</span>
                  <strong>
                    #{printSheet.committeeNumber} · {pickLocalized(printSheet.placeEn, printSheet.placeAr, language) || pickLocalized(printSheet.roomName, printSheet.roomNameAr, language)}
                    {printSheet.totalSectors > 1 ? ` (S${printSheet.sectorNumber}/${printSheet.totalSectors})` : ''}
                  </strong>
                </div>
                <div>
                  <span className="muted block">{isAr ? 'عدد الطلاب / السعة' : 'Assigned / Capacity'}</span>
                  <strong>
                    {printSheet.assignedStudentsCount} / {printSheet.maxCapacity}
                  </strong>
                </div>
              </div>

              {(printSheet.doctorNameEn || printSheet.doctorNameAr) && (
                <div className="text-xs muted">
                  {isAr ? 'دكتور المقرر:' : 'Course Doctor:'}{' '}
                  <strong>{pickLocalized(printSheet.doctorNameEn, printSheet.doctorNameAr, language)}</strong>
                  {printSheet.roomFloor || printSheet.roomFloorAr
                    ? ` · ${pickLocalized(printSheet.roomFloor, printSheet.roomFloorAr, language)}`
                    : ''}
                </div>
              )}
            </div>

            {/* Official Attendance & Seating Roster Table with Signature Column */}
            <div className="table-wrap border border-slate-300 dark:border-slate-600 rounded-lg">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: '56px' }}>{isAr ? 'م' : 'Seat'}</th>
                    <th style={{ width: '90px' }}>{isAr ? 'الكرسي' : 'Chair'}</th>
                    <th style={{ width: '130px' }}>{isAr ? 'كود الطالب' : 'Student Code'}</th>
                    <th>{isAr ? 'اسم الطالب (عربي)' : 'Student Name (Arabic)'}</th>
                    <th>{isAr ? 'الاسم (إنجليزي)' : 'English Name'}</th>
                    <th style={{ width: '150px' }}>{isAr ? 'التوقيع' : 'Signature'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(printSheet.students ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center muted py-6 text-xs">
                        {isAr ? 'لا يوجد طلاب مسجلون في هذه اللجنة.' : 'No students assigned to this committee.'}
                      </td>
                    </tr>
                  ) : (
                    (printSheet.students ?? []).map(st => (
                      <tr key={st.assignmentId}>
                        <td className="font-mono text-xs">{st.seatOrder}</td>
                        <td className="font-mono font-bold text-xs">{st.chairNumber || '—'}</td>
                        <td className="font-mono text-xs">{st.studentCode || '—'}</td>
                        <td className="font-semibold text-sm">{st.studentNameAr || '—'}</td>
                        <td className="text-xs muted">{st.studentNameEn || '—'}</td>
                        <td style={{ borderLeft: '1px solid var(--border, #cbd5e1)' }}>&nbsp;</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="text-[11px] muted flex items-center justify-between">
              <span>
                {isAr ? 'وقت التوليد:' : 'Generated UTC:'}{' '}
                {formatDateTimeLocalized(printSheet.printedAtUtc, language)}
              </span>
              <span>
                {isAr ? 'توقيع رئيس اللجنة: ______________________' : 'Proctor Signature: ______________________'}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Bulk Publish / Unpublish Modal */}
      <Modal
        open={publishOpen}
        onClose={() => !publishing && setPublishOpen(false)}
        title={isAr ? 'نشر / إلغاء نشر جداول الامتحانات' : 'Publish / Unpublish Exam Schedules'}
        subtitle={
          isAr
            ? 'تحكم في ظهور جداول الميدتيرم أو النهائي لجميع الطلاب في الفصل الدراسي المحدد.'
            : 'Bulk publish or unpublish all Midterm or Final schedules for a semester.'
        }
        icon="globe"
        size="sm"
        busy={publishing}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={publishing}
              onClick={() => setPublishOpen(false)}
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
            <button
              type="submit"
              form="bulk-publish-exams-form"
              className={`btn btn-sm ${publishFlag ? 'btn-primary' : 'btn-danger'}`}
              disabled={publishing}
            >
              {publishing
                ? isAr
                  ? 'جاري التنفيذ...'
                  : 'Processing...'
                : publishFlag
                ? isAr
                  ? 'نشر الجداول للطلاب'
                  : 'Publish Schedules'
                : isAr
                ? 'إلغاء النشر (مسودة)'
                : 'Unpublish to Draft'}
            </button>
          </div>
        }
      >
        <form id="bulk-publish-exams-form" onSubmit={handleBulkPublish} className="space-y-3">
          {publishError && (
            <div className="alert alert-danger text-xs" role="alert">
              <Icon name="alertCircle" size="sm" />
              <span>{publishError}</span>
            </div>
          )}

          {publishResult && (
            <div className="alert alert-success text-xs">
              <Icon name="checkCircle" size="sm" />
              <div>
                <strong>{publishResult.message}</strong>
                <p className="mt-0.5">
                  {isAr
                    ? `عدد الجداول المتأثرة: ${publishResult.affectedSchedulesCount}`
                    : `Affected exam schedules: ${publishResult.affectedSchedulesCount}`}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="label text-xs">{isAr ? 'الفصل الدراسي *' : 'Semester *'}</label>
            <select
              className="select w-full"
              value={publishSemesterId}
              onChange={e => setPublishSemesterId(e.target.value)}
            >
              {semesters.map(s => (
                <option key={s.id} value={String(s.id)}>
                  {s.name} {s.isActive ? (isAr ? '(نشط)' : '(Active)') : ''}
                </option>
              ))}
            </select>
            <FieldRules rules={selectRequiredRules(publishSemesterId, 'Semester', 'الفصل الدراسي')} compact />
          </div>

          <div>
            <label className="label text-xs">{isAr ? 'فئة الامتحانات *' : 'Exam Type *'}</label>
            <select
              className="select w-full"
              value={publishExamType}
              onChange={e => setPublishExamType(e.target.value as OfficialExamType)}
            >
              <option value="Midterm">{isAr ? 'امتحانات منتصف الفصل (Midterm)' : 'Midterm'}</option>
              <option value="Final">{isAr ? 'الامتحانات النهائية (Final)' : 'Final'}</option>
            </select>
          </div>

          <div>
            <label className="label text-xs">{isAr ? 'الإجراء *' : 'Action *'}</label>
            <select
              className="select w-full"
              value={publishFlag ? 'publish' : 'unpublish'}
              onChange={e => setPublishFlag(e.target.value === 'publish')}
            >
              <option value="publish">{isAr ? 'نشر للطلاب (Publish)' : 'Publish to Students'}</option>
              <option value="unpublish">{isAr ? 'إلغاء النشر وإرجاع لمسودة (Unpublish)' : 'Unpublish (Return to Draft)'}</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* Delete Exam Schedule Confirmation Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={isAr ? 'تأكيد حذف جدول الامتحان' : 'Delete Official Exam Schedule'}
        subtitle={deleteTarget?.label}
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
              {deleting ? (isAr ? 'جاري الحذف...' : 'Deleting...') : isAr ? 'تأكيد الحذف' : 'Delete Exam'}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm">
            {isAr
              ? 'هل أنت متأكد من حذف هذا الجدول الامتحاني ولجانه وتوزيعات المقاعد المرتبطة به؟'
              : 'Are you sure you want to delete this official exam schedule along with its committees and seating assignments?'}
          </p>
          {deleteError && (
            <div className="alert alert-danger text-xs" role="alert">
              <Icon name="alertCircle" size="sm" />
              <div className="space-y-1">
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
