/**
 * Screen 91 / Semesters & Operational Windows Management (Admin)
 *
 * Connected strictly to all 10 confirmed Swagger AdminSemesters endpoints
 * + live GET /api/admin/academic-years:
 * - GET  /api/admin/semesters?yearId=
 * - POST /api/admin/semesters
 * - GET  /api/admin/semesters/{id}
 * - PUT  /api/admin/semesters/{id}
 * - POST /api/admin/semesters/{id}/activate
 * - PUT  /api/admin/semesters/{id}/windows/registration
 * - PUT  /api/admin/semesters/{id}/windows/drop
 * - PUT  /api/admin/semesters/{id}/windows/withdrawal
 * - PUT  /api/admin/semesters/{id}/windows/preference
 * - POST /api/admin/semesters/{id}/calculate-levels
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import type {
  AcademicYear,
  CalculateLevelsResultDto,
  RegistrationSummaryDto,
  SemesterDto,
  SemesterType,
  WindowDto,
} from '../../types/api';
import { pickLocalized } from '../../i18n/localize';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ActiveSemesterCard } from '../../components/common/ActiveSemesterCard';
import { Modal } from '../../components/common/Modal';
import { ApiValidationList, FieldRules } from '../../components/common/FieldRules';
import {
  dateRequiredRules,
  endDateAfterStartRules,
  requiredTextRules,
  selectRequiredRules,
} from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';

type WindowKey = 'registration' | 'drop' | 'withdrawal' | 'preference';

const SEMESTER_TYPES: SemesterType[] = ['Fall', 'Spring', 'Summer'];

const WINDOW_LABELS: Record<WindowKey, string> = {
  registration: 'Registration Window',
  drop: 'Drop Window',
  withdrawal: 'Withdrawal Window',
  preference: 'Preference Window',
};

const toDatetimeLocal = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toIsoUtc = (localValue: string): string => {
  const d = new Date(localValue);
  return Number.isNaN(d.getTime()) ? localValue : d.toISOString();
};

const windowBadgeClass = (status: string | undefined): string => {
  if (status === 'Open') return 'chip chip-primary';
  if (status === 'Upcoming') return 'chip chip-info';
  if (status === 'Closed') return 'chip chip-danger';
  return 'chip';
};

export const AdminRegistrationPeriods: React.FC = () => {
  const { showToast, language } = useAuth();
  const { refreshActiveSemester } = useAcademic();

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [yearsError, setYearsError] = useState<string | null>(null);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [semesters, setSemesters] = useState<SemesterDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Selected semester detail
  const [detailSemester, setDetailSemester] = useState<SemesterDto | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Create / Edit Semester modal
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [academicYearId, setAcademicYearId] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [semesterType, setSemesterType] = useState<SemesterType>('Fall');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formApiError, setFormApiError] = useState<ApiError | null>(null);

  // Window edit modal
  const [windowModal, setWindowModal] = useState<{
    semester: SemesterDto;
    key: WindowKey;
  } | null>(null);
  const [windowStart, setWindowStart] = useState<string>('');
  const [windowEnd, setWindowEnd] = useState<string>('');
  const [savingWindow, setSavingWindow] = useState<boolean>(false);
  const [windowError, setWindowError] = useState<string | null>(null);
  const [windowApiError, setWindowApiError] = useState<ApiError | null>(null);

  // Calculate levels modal
  const [calcModalSemester, setCalcModalSemester] = useState<SemesterDto | null>(null);
  const [calcForce, setCalcForce] = useState<boolean>(false);
  const [calcStudentIdsText, setCalcStudentIdsText] = useState<string>('');
  const [calculating, setCalculating] = useState<boolean>(false);
  const [calcResult, setCalcResult] = useState<CalculateLevelsResultDto | null>(null);

  // Phase 3: Registration summary modal (GET /api/admin/semesters/{id}/registration-summary)
  const [regSummary, setRegSummary] = useState<RegistrationSummaryDto | null>(null);
  const [loadingRegSummaryId, setLoadingRegSummaryId] = useState<number | null>(null);

  const openRegSummary = async (semId: number) => {
    setLoadingRegSummaryId(semId);
    try {
      const data = await api.semesters.getRegistrationSummary(semId);
      setRegSummary(data);
    } catch (err: unknown) {
      showToast(
        'Summary Failed',
        err instanceof Error ? err.message : 'Could not load registration summary.',
        'error'
      );
    } finally {
      setLoadingRegSummaryId(null);
    }
  };

  const fetchSemestersForSelection = useCallback(
    async (yearSelection: string, availableYears: AcademicYear[]) => {
      setLoading(true);
      setLoadError(null);
      try {
        if (yearSelection && yearSelection !== 'ALL') {
          const yId = Number(yearSelection);
          const list = await api.semesters.getAll(yId);
          setSemesters(list);
        } else if (availableYears.length > 0) {
          // Fetch live semesters for every academic year via GET /api/admin/semesters?yearId={id}
          const results = await Promise.allSettled(
            availableYears.map(y => api.semesters.getAll(y.id))
          );
          const merged: SemesterDto[] = [];
          for (const r of results) {
            if (r.status === 'fulfilled') merged.push(...r.value);
          }
          setSemesters(merged);
        } else {
          setSemesters([]);
        }
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load semesters.');
        setSemesters([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Step 1: Independently fetch live Academic Years, then fetch Semesters for the active/first year
  useEffect(() => {
    let cancelled = false;
    api.academicYears
      .getAll()
      .then(async yrList => {
        if (cancelled) return;
        setYears(yrList);
        setYearsError(null);
        const defaultYear = yrList.find(y => y.isActive) ?? yrList[0];
        if (!defaultYear) {
          setSelectedYearId('');
          setSemesters([]);
          setLoading(false);
          return;
        }
        const defaultIdStr = String(defaultYear.id);
        setSelectedYearId(defaultIdStr);
        try {
          const semList = await api.semesters.getAll(defaultYear.id);
          if (!cancelled) {
            setSemesters(semList);
            setLoadError(null);
          }
        } catch (err: unknown) {
          if (!cancelled) {
            setLoadError(err instanceof Error ? err.message : 'Failed to load semesters.');
            setSemesters([]);
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Failed to load academic years.';
        setYearsError(msg);
        setLoadError(msg);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleYearFilterChange = (val: string) => {
    setSelectedYearId(val);
    void fetchSemestersForSelection(val, years);
  };

  const handleRefresh = async () => {
    setLoading(true);
    setLoadError(null);
    setYearsError(null);
    try {
      const yrList = await api.academicYears.getAll();
      setYears(yrList);
      const nextSelection =
        selectedYearId && (selectedYearId === 'ALL' || yrList.some(y => String(y.id) === selectedYearId))
          ? selectedYearId
          : yrList.find(y => y.isActive)?.id
          ? String(yrList.find(y => y.isActive)!.id)
          : yrList[0]
          ? String(yrList[0].id)
          : '';
      setSelectedYearId(nextSelection);
      await fetchSemestersForSelection(nextSelection, yrList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to refresh academic years.';
      setYearsError(msg);
      setLoadError(msg);
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    const defaultYear =
      selectedYearId && selectedYearId !== 'ALL'
        ? selectedYearId
        : years.find(y => y.isActive)?.id
        ? String(years.find(y => y.isActive)!.id)
        : years[0]?.id
        ? String(years[0].id)
        : '';
    setAcademicYearId(defaultYear);
    setName('');
    setSemesterType('Fall');
    setStartDate('');
    setEndDate('');
    setFormError(null);
    setFormApiError(null);
  };

  const openEditModal = async (sem: SemesterDto) => {
    setBusyId(sem.id);
    setFormError(null);
    setFormApiError(null);
    try {
      const fresh = await api.semesters.getById(sem.id);
      setEditingId(fresh.id);
      setAcademicYearId(String(fresh.academicYearId));
      setName(fresh.name ?? '');
      setSemesterType(fresh.semesterType);
      setStartDate(fresh.startDate);
      setEndDate(fresh.endDate);
      setModalMode('edit');
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Failed to load semester.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openDetails = async (id: number) => {
    setBusyId(id);
    try {
      const fresh = await api.semesters.getById(id);
      setDetailSemester(fresh);
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Failed to load semester details.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormApiError(null);
    if (!name.trim() || !startDate || !endDate) {
      setFormError('Semester name, start date, and end date are required.');
      return;
    }
    if (startDate >= endDate) {
      setFormError('End date must be strictly after start date.');
      return;
    }
    if (modalMode === 'create' && !academicYearId) {
      setFormError('Please select an academic year.');
      return;
    }

    setSubmitting(true);
    try {
      if (modalMode === 'create') {
        const res = await api.semesters.create({
          academicYearId: Number(academicYearId),
          name: name.trim(),
          semesterType,
          startDate,
          endDate,
        });
        showToast('Semester Created', res.message, 'success');
        const nextSelection = selectedYearId === 'ALL' ? 'ALL' : academicYearId;
        setSelectedYearId(nextSelection);
        setModalMode(null);
        await fetchSemestersForSelection(nextSelection, years);
      } else if (modalMode === 'edit' && editingId !== null) {
        const res = await api.semesters.update(editingId, {
          name: name.trim(),
          startDate,
          endDate,
        });
        showToast('Semester Updated', res.message, 'success');
        setModalMode(null);
        await fetchSemestersForSelection(selectedYearId, years);
      }
      await refreshActiveSemester();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setFormApiError(err);
        setFormError(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : 'Failed to save semester.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivate = async (sem: SemesterDto) => {
    setBusyId(sem.id);
    try {
      const res = await api.semesters.activate(sem.id);
      showToast('Semester Activated', res.message, 'success');
      await fetchSemestersForSelection(selectedYearId, years);
      await refreshActiveSemester();
    } catch (err: unknown) {
      showToast('Activation Failed', err instanceof Error ? err.message : 'Could not activate semester.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openWindowModal = (semester: SemesterDto, key: WindowKey) => {
    const win: WindowDto | undefined = semester.windows?.[key];
    setWindowModal({ semester, key });
    setWindowStart(toDatetimeLocal(win?.start));
    setWindowEnd(toDatetimeLocal(win?.end));
    setWindowError(null);
    setWindowApiError(null);
  };

  const handleSaveWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!windowModal) return;
    setWindowError(null);
    setWindowApiError(null);
    const { semester, key } = windowModal;

    if (key === 'drop') {
      if (!windowEnd) {
        setWindowError('Drop period end date/time is required.');
        return;
      }
      setSavingWindow(true);
      try {
        const res = await api.semesters.setDropWindow(semester.id, { dropEnd: toIsoUtc(windowEnd) });
        showToast('Drop Window Updated', res.message, 'success');
        setWindowModal(null);
        await fetchSemestersForSelection(selectedYearId, years);
        await refreshActiveSemester();
      } catch (err: unknown) {
        setWindowApiError(err instanceof ApiError ? err : null);
        setWindowError(err instanceof Error ? err.message : 'Failed to update drop window.');
      } finally {
        setSavingWindow(false);
      }
      return;
    }

    if (!windowStart || !windowEnd) {
      setWindowError('Start and end date/time are both required.');
      return;
    }
    const startIso = toIsoUtc(windowStart);
    const endIso = toIsoUtc(windowEnd);
    if (new Date(startIso) >= new Date(endIso)) {
      setWindowError('Window end time must be after start time.');
      return;
    }

    setSavingWindow(true);
    try {
      const payload = { start: startIso, end: endIso };
      const res =
        key === 'registration'
          ? await api.semesters.setRegistrationWindow(semester.id, payload)
          : key === 'withdrawal'
          ? await api.semesters.setWithdrawalWindow(semester.id, payload)
          : await api.semesters.setPreferenceWindow(semester.id, payload);
      showToast('Window Updated', res.message, 'success');
      setWindowModal(null);
      await fetchSemestersForSelection(selectedYearId, years);
      await refreshActiveSemester();
    } catch (err: unknown) {
      setWindowApiError(err instanceof ApiError ? err : null);
      setWindowError(err instanceof Error ? err.message : 'Failed to update operational window.');
    } finally {
      setSavingWindow(false);
    }
  };

  const handleCalculateLevels = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calcModalSemester) return;
    setCalculating(true);
    setCalcResult(null);
    try {
      const parsedIds = calcStudentIdsText
        .split(/[,\s]+/)
        .map(v => Number(v.trim()))
        .filter(n => Number.isInteger(n) && n > 0);
      const res = await api.semesters.calculateLevels(calcModalSemester.id, {
        force: calcForce,
        studentIds: parsedIds.length > 0 ? parsedIds : null,
      });
      setCalcResult(res.data);
      showToast('Levels Calculated', res.message, 'success');
    } catch (err: unknown) {
      showToast('Calculation Failed', err instanceof Error ? err.message : 'Failed to calculate levels.', 'error');
    } finally {
      setCalculating(false);
    }
  };

  const renderWindowCell = (sem: SemesterDto, key: WindowKey) => {
    const win = sem.windows?.[key];
    return (
      <div className="flex flex-col gap-1">
        <span className={windowBadgeClass(win?.status)} style={{ width: 'fit-content', fontSize: '11px' }}>
          {win?.status || 'NotConfigured'}
        </span>
        <span className="text-[11px] muted">
          {win?.start ? new Date(win.start).toLocaleDateString() : '—'} →{' '}
          {win?.end ? new Date(win.end).toLocaleDateString() : '—'}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          style={{ width: 'fit-content', height: '24px', padding: '0 8px', fontSize: '11px' }}
          onClick={() => openWindowModal(sem, key)}
        >
          Configure
        </button>
      </div>
    );
  };

  const selectedYearObj = years.find(y => String(y.id) === academicYearId);

  return (
    <div className="space-y-6">
      <PageHead
        crumbs={[
          { label: 'Admin', href: '#/admin/dashboard' },
          { label: 'Academic Structure', href: '#/admin/academic-years' },
          { label: 'Semesters & Operational Windows' },
        ]}
        title="Semesters & Operational Windows"
        subtitle="Manage semesters per academic year, activate the current semester, configure operational windows, and run level calculations."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <select
              className="input"
              style={{ width: 'auto', minWidth: '220px' }}
              value={selectedYearId}
              onChange={e => handleYearFilterChange(e.target.value)}
              aria-label="Filter by academic year"
            >
              {years.length === 0 ? (
                <option value="">No academic years loaded</option>
              ) : (
                <>
                  <option value="ALL">All Academic Years ({years.length})</option>
                  {years.map(y => (
                    <option key={y.id} value={String(y.id)}>
                      {y.name} ({y.startDate} → {y.endDate}){y.isActive ? ' · Active' : ''}
                    </option>
                  ))}
                </>
              )}
            </select>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleRefresh()}>
              <Icon name="refresh" size="sm" /> Refresh
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Icon name="plus" size="sm" /> Create Semester
            </button>
          </div>
        }
      />

      <ActiveSemesterCard />

      {yearsError && (
        <div className="alert alert-danger text-sm">
          <Icon name="alert" size="sm" />
          <span>Could not load academic years: {yearsError}</span>
        </div>
      )}

      {!loading && years.length === 0 && !yearsError ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="calendar" size="lg" />
          </div>
          <h3>No Academic Years Exist Yet</h3>
          <p className="text-sm muted">
            Semesters belong to an Academic Year. Create an Academic Year first, then return here to add Fall, Spring, or Summer semesters.
          </p>
          <a href="#/admin/academic-years" className="btn btn-primary btn-sm mt-3">
            Go to Academic Years
          </a>
        </div>
      ) : loading ? (
        <CardSkeleton />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger">
            <Icon name="alert" size="lg" />
          </div>
          <h3>Could not load semesters</h3>
          <p className="text-sm muted">{loadError}</p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void handleRefresh()}>
            Retry
          </button>
        </div>
      ) : semesters.length === 0 ? (
        <div className="card card-pad state">
          <div className="state-art">
            <Icon name="calendarCheck" size="lg" />
          </div>
          <h3>No Semesters Found</h3>
          <p className="text-sm muted">
            No semesters have been created for the selected academic year yet.
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={openCreateModal}>
            <Icon name="plus" size="sm" /> Create Semester
          </button>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table w-full">
            <thead>
              <tr>
                <th>Semester</th>
                <th>Academic Year</th>
                <th>Dates</th>
                <th>Registration</th>
                <th>Drop</th>
                <th>Withdrawal</th>
                <th>Preference</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {semesters.map(sem => (
                <tr key={sem.id}>
                  <td>
                    <div className="font-semibold">{sem.name || `Semester #${sem.id}`}</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="chip">{sem.semesterType}</span>
                      {sem.isActive && <span className="chip chip-primary">Active</span>}
                    </div>
                  </td>
                  <td className="text-sm">{sem.academicYearName || `Year #${sem.academicYearId}`}</td>
                  <td className="text-xs font-mono">
                    <div>{sem.startDate}</div>
                    <div className="muted">→ {sem.endDate}</div>
                  </td>
                  <td>{renderWindowCell(sem, 'registration')}</td>
                  <td>{renderWindowCell(sem, 'drop')}</td>
                  <td>{renderWindowCell(sem, 'withdrawal')}</td>
                  <td>{renderWindowCell(sem, 'preference')}</td>
                  <td className="text-right">
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={busyId === sem.id}
                        onClick={() => void openDetails(sem.id)}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={loadingRegSummaryId === sem.id}
                        onClick={() => void openRegSummary(sem.id)}
                      >
                        {loadingRegSummaryId === sem.id ? 'Loading…' : 'Reg. Summary'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={busyId === sem.id}
                        onClick={() => void openEditModal(sem)}
                      >
                        Edit
                      </button>
                      {!sem.isActive && (
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          disabled={busyId === sem.id}
                          onClick={() => void handleActivate(sem)}
                        >
                          Activate
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => {
                          setCalcModalSemester(sem);
                          setCalcForce(false);
                          setCalcStudentIdsText('');
                          setCalcResult(null);
                        }}
                      >
                        Calc Levels
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Semester Modal */}
      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={modalMode === 'create' ? 'Create Semester' : 'Edit Semester'}
        subtitle={
          modalMode === 'create'
            ? 'Add a Fall, Spring, or Summer semester inside an existing academic year.'
            : 'Update semester name and date boundaries.'
        }
        icon="calendarCheck"
        size="md"
        busy={submitting}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setModalMode(null)} disabled={submitting}>
              Cancel
            </button>
            <button
              type="submit"
              form="semester-form"
              className="btn btn-primary"
              disabled={submitting || (modalMode === 'create' && years.length === 0)}
            >
              {submitting ? 'Saving...' : modalMode === 'create' ? 'Create Semester' : 'Save Changes'}
            </button>
          </>
        }
      >
        {formError && (
          <div className="alert alert-danger mb-4 text-sm">
            <Icon name="alert" size="sm" />
            <div>
              <div>{formError}</div>
              <ApiValidationList error={formApiError} />
            </div>
          </div>
        )}

        <form id="semester-form" onSubmit={handleSaveSemester} className="space-y-4">
          {modalMode === 'create' && (
            <>
              <div>
                <label className="label">Academic Year</label>
                {years.length === 0 ? (
                  <div className="alert alert-warning text-xs mt-1">
                    <span>
                      No academic years exist yet.{' '}
                      <a href="#/admin/academic-years" className="underline font-bold">
                        Create an Academic Year first
                      </a>
                      .
                    </span>
                  </div>
                ) : (
                  <>
                    <select
                      className="input"
                      value={academicYearId}
                      onChange={e => setAcademicYearId(e.target.value)}
                      required
                    >
                      <option value="">Select Academic Year...</option>
                      {years.map(y => (
                        <option key={y.id} value={String(y.id)}>
                          {y.name} ({y.startDate} → {y.endDate}){y.isActive ? ' · Active' : ''}
                        </option>
                      ))}
                    </select>
                    <FieldRules rules={selectRequiredRules(academicYearId, 'Academic Year', 'السنة الأكاديمية')} compact />
                    {selectedYearObj && (
                      <p className="text-xs muted mt-1.5">
                        Semester dates must fall inside <b>{selectedYearObj.startDate}</b> → <b>{selectedYearObj.endDate}</b>.
                      </p>
                    )}
                  </>
                )}
                {formApiError?.getFieldErrors('academicYearId').map((msg, i) => (
                  <p key={i} className="text-xs text-red-500 mt-1">{msg}</p>
                ))}
              </div>

              <div>
                <label className="label">Semester Type</label>
                <select
                  className="input"
                  value={semesterType}
                  onChange={e => setSemesterType(e.target.value as SemesterType)}
                  required
                >
                  {SEMESTER_TYPES.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <FieldRules rules={selectRequiredRules(semesterType, 'Semester Type', 'نوع الفصل الدراسي')} compact />
                {formApiError?.getFieldErrors('semesterType').map((msg, i) => (
                  <p key={i} className="text-xs text-red-500 mt-1">{msg}</p>
                ))}
              </div>
            </>
          )}

          <div>
            <label className="label">Semester Name</label>
            <input
              className="input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Fall 2026"
              required
            />
            <FieldRules rules={requiredTextRules(name, 2, 100)} compact />
            {formApiError?.getFieldErrors('name').map((msg, i) => (
              <p key={i} className="text-xs text-red-500 mt-1">{msg}</p>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Start Date</label>
              <input
                type="date"
                className="input"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                required
              />
              <FieldRules
                rules={[
                  ...dateRequiredRules(startDate),
                  ...(selectedYearObj
                    ? [
                        {
                          en: `Within academic year (${selectedYearObj.startDate} → ${selectedYearObj.endDate})`,
                          ar: `ضمن نطاق السنة الأكاديمية (${selectedYearObj.startDate} → ${selectedYearObj.endDate})`,
                          met:
                            Boolean(startDate) &&
                            startDate >= selectedYearObj.startDate &&
                            startDate <= selectedYearObj.endDate,
                        },
                      ]
                    : []),
                ]}
                compact
              />
              {formApiError?.getFieldErrors('startDate').map((msg, i) => (
                <p key={i} className="text-xs text-red-500 mt-1">{msg}</p>
              ))}
            </div>
            <div>
              <label className="label">End Date</label>
              <input
                type="date"
                className="input"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                required
              />
              <FieldRules
                rules={[
                  ...endDateAfterStartRules(startDate, endDate),
                  ...(selectedYearObj
                    ? [
                        {
                          en: `On or before ${selectedYearObj.endDate}`,
                          ar: `في أو قبل ${selectedYearObj.endDate}`,
                          met: Boolean(endDate) && endDate <= selectedYearObj.endDate,
                        },
                      ]
                    : []),
                ]}
                compact
              />
              {formApiError?.getFieldErrors('endDate').map((msg, i) => (
                <p key={i} className="text-xs text-red-500 mt-1">{msg}</p>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* Window Configuration Modal */}
      <Modal
        open={windowModal !== null}
        onClose={() => setWindowModal(null)}
        title={windowModal ? WINDOW_LABELS[windowModal.key] : 'Configure Window'}
        subtitle={windowModal?.semester.name ?? undefined}
        icon="clock"
        size="sm"
        busy={savingWindow}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setWindowModal(null)} disabled={savingWindow}>
              Cancel
            </button>
            <button type="submit" form="window-form" className="btn btn-primary" disabled={savingWindow}>
              {savingWindow ? 'Saving...' : 'Save Window'}
            </button>
          </>
        }
      >
        {windowError && (
          <div className="alert alert-danger mb-4 text-sm">
            <Icon name="alert" size="sm" />
            <div>
              <div>{windowError}</div>
              <ApiValidationList error={windowApiError} />
            </div>
          </div>
        )}

        <form id="window-form" onSubmit={handleSaveWindow} className="space-y-4">
          {windowModal?.key !== 'drop' && (
            <div>
              <label className="label">Start Date &amp; Time</label>
              <input
                type="datetime-local"
                className="input"
                value={windowStart}
                onChange={e => setWindowStart(e.target.value)}
                required
              />
              <FieldRules
                rules={[
                  ...dateRequiredRules(windowStart),
                  ...(windowModal?.key === 'withdrawal' && windowModal.semester.windows?.drop?.end
                    ? [
                        {
                          en: 'On or after Drop window end',
                          ar: 'عند أو بعد نهاية فترة الحذف',
                          met:
                            Boolean(windowStart) &&
                            new Date(toIsoUtc(windowStart)).getTime() >=
                              new Date(windowModal.semester.windows.drop.end).getTime(),
                        },
                      ]
                    : []),
                ]}
                compact
              />
            </div>
          )}
          <div>
            <label className="label">
              {windowModal?.key === 'drop' ? 'Drop Period End Date & Time' : 'End Date & Time'}
            </label>
            <input
              type="datetime-local"
              className="input"
              value={windowEnd}
              onChange={e => setWindowEnd(e.target.value)}
              required
            />
            <FieldRules
              rules={
                windowModal?.key === 'drop'
                  ? [
                      ...dateRequiredRules(windowEnd),
                      ...(windowModal.semester.windows?.registration?.start
                        ? [
                            {
                              en: 'Strictly after Registration window start',
                              ar: 'بعد بداية فترة التسجيل',
                              met:
                                Boolean(windowEnd) &&
                                new Date(toIsoUtc(windowEnd)).getTime() >
                                  new Date(windowModal.semester.windows.registration.start).getTime(),
                            },
                          ]
                        : []),
                    ]
                  : endDateAfterStartRules(windowStart, windowEnd)
              }
              compact
            />
          </div>
        </form>
      </Modal>

      {/* Calculate Levels Modal */}
      <Modal
        open={calcModalSemester !== null}
        onClose={() => setCalcModalSemester(null)}
        title="Calculate Student Levels"
        subtitle={calcModalSemester?.name ?? undefined}
        icon="layers"
        size="md"
        busy={calculating}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setCalcModalSemester(null)} disabled={calculating}>
              Close
            </button>
            <button type="submit" form="calc-levels-form" className="btn btn-primary" disabled={calculating}>
              {calculating ? 'Calculating...' : 'Run Calculation'}
            </button>
          </>
        }
      >
        <form id="calc-levels-form" onSubmit={handleCalculateLevels} className="space-y-4">
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={calcForce}
              onChange={e => setCalcForce(e.target.checked)}
            />
            <span>Force recalculation for students who already have a level snapshot</span>
          </label>

          <div>
            <label className="label">Specific Student IDs (optional, comma-separated)</label>
            <input
              className="input"
              value={calcStudentIdsText}
              onChange={e => setCalcStudentIdsText(e.target.value)}
              placeholder="Leave blank to calculate for all students"
            />
            <FieldRules
              rules={[
                {
                  en:
                    calcStudentIdsText.trim().length === 0
                      ? 'Optional — leave empty to process all students'
                      : 'Comma-separated numeric IDs only (e.g. 12, 15, 22)',
                  ar:
                    calcStudentIdsText.trim().length === 0
                      ? 'اختياري — اتركه فارغاً لحساب مستوى جميع الطلاب'
                      : 'أرقام معرفات مفصولة بفاصلة فقط (مثال: 12, 15, 22)',
                  met:
                    calcStudentIdsText.trim().length === 0 ||
                    /^\d+(\s*,\s*\d+)*$/.test(calcStudentIdsText.trim()),
                },
              ]}
              compact
            />
          </div>

          {calcResult && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2 text-sm">
              <div className="font-bold">Calculation Summary</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>Total Processed: <b>{calcResult.totalStudentsProcessed}</b></div>
                <div>Created: <b>{calcResult.createdCount}</b></div>
                <div>Updated: <b>{calcResult.updatedCount}</b></div>
                <div>Skipped: <b>{calcResult.skippedCount}</b></div>
                <div>Failed: <b>{calcResult.failedCount}</b></div>
              </div>
              {calcResult.failures && calcResult.failures.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <div className="font-semibold text-red-500">Failures:</div>
                  {calcResult.failures.slice(0, 10).map((f, idx) => (
                    <div key={idx}>
                      Student #{f.studentId}: {f.error || 'Unknown error'}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>

      {/* Semester Details Modal */}
      <Modal
        open={detailSemester !== null}
        onClose={() => setDetailSemester(null)}
        title={detailSemester?.name || 'Semester Details'}
        subtitle={
          detailSemester
            ? `ID #${detailSemester.id} · ${detailSemester.academicYearName} · ${detailSemester.semesterType}`
            : undefined
        }
        icon="calendar"
        size="md"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDetailSemester(null)}>
            Close
          </button>
        }
      >
        {detailSemester && (
          <div className="space-y-4 text-sm">
            <div className="flex justify-between">
              <span className="muted">Duration</span>
              <span className="font-mono">{detailSemester.startDate} → {detailSemester.endDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="muted">Status</span>
              <span className={detailSemester.isActive ? 'chip chip-primary' : 'chip'}>
                {detailSemester.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {(['registration', 'drop', 'withdrawal', 'preference'] as WindowKey[]).map(key => {
                const win = detailSemester.windows?.[key];
                return (
                  <div key={key} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs">{WINDOW_LABELS[key]}</span>
                      <span className={windowBadgeClass(win?.status)} style={{ fontSize: '11px' }}>
                        {win?.status || 'NotConfigured'}
                      </span>
                    </div>
                    <div className="text-xs muted">
                      Start: {win?.start ? new Date(win.start).toLocaleString() : '—'}
                    </div>
                    <div className="text-xs muted">
                      End: {win?.end ? new Date(win.end).toLocaleString() : '—'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
      {/* Phase 3: Registration Summary Modal */}
      <Modal
        open={regSummary !== null}
        onClose={() => setRegSummary(null)}
        title={regSummary ? `Registration Summary · ${regSummary.semesterName}` : 'Registration Summary'}
        subtitle={
          regSummary
            ? `${regSummary.isActive ? 'Active Semester' : 'Inactive Semester'} · ${
                regSummary.registrationClosed ? 'Registration Closed' : 'Registration Open / Pending'
              }`
            : undefined
        }
        icon="barChart"
        size="xl"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setRegSummary(null)}>
            Close
          </button>
        }
      >
        {regSummary && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="info-tile">
                <small>Registered Students</small>
                <b>{regSummary.totalRegisteredStudents}</b>
              </div>
              <div className="info-tile">
                <small>Active Enrollments</small>
                <b>{regSummary.totalActiveEnrollments}</b>
              </div>
              <div className="info-tile">
                <small>Withdrawn (W)</small>
                <b>{regSummary.withdrawnEnrollmentsCount}</b>
              </div>
              <div className="info-tile">
                <small>Total Offerings</small>
                <b>{regSummary.totalOfferings}</b>
              </div>
              <div className="info-tile">
                <small>Empty Offerings</small>
                <b>{regSummary.offeringsWithNoStudentsCount}</b>
              </div>
              <div className="info-tile">
                <small>Unassigned to Section</small>
                <b>{regSummary.unassignedEnrollmentsCount}</b>
              </div>
            </div>

            {regSummary.departmentBreakdown && regSummary.departmentBreakdown.length > 0 && (
              <div className="table-responsive">
                <table className="table w-full text-sm">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th className="text-right">Registered Students</th>
                      <th className="text-right">Active Enrollments</th>
                      <th className="text-right">Withdrawn (W)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regSummary.departmentBreakdown.map(dep => (
                      <tr key={dep.departmentId}>
                        <td>
                          <span className="badge badge-primary mr-2">{dep.departmentCode}</span>
                          <span className="font-medium">
                            {pickLocalized(dep.departmentNameEn, dep.departmentNameAr, language)}
                          </span>
                        </td>
                        <td className="text-right font-semibold">{dep.registeredStudentsCount}</td>
                        <td className="text-right">{dep.activeEnrollmentsCount}</td>
                        <td className="text-right muted">{dep.withdrawnEnrollmentsCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
