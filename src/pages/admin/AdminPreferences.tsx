/**
 * Module B — Admin Faculty Availability Preferences Dashboard
 *
 * 100% Live Backend Integration (4 Confirmed Swagger Endpoints, Zero static/fakeApi):
 * - GET /api/admin/preferences/status
 * - GET /api/admin/preferences
 * - GET /api/admin/preferences/{userId}
 * - PUT /api/admin/preferences/{userId}
 *
 * Allows Admins to monitor submission status KPIs, filter Doctors & TAs across semesters
 * and departments, inspect member preferences, and manually enter/overwrite preferences
 * on behalf of any faculty member (allowed outside the normal preference window).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import { getErrorCodes, getPhase4CodeLabel } from '../../services/phase4Errors';
import type { DepartmentLookupDto, PaginationMetadata } from '../../types/api';
import type { SemesterOptionItem } from '../../services/semesterService';
import {
  DAYS_OF_WEEK,
  formatTimeRange,
  getDayLabel,
  toApiTime,
  toInputTime,
  type AdminMemberPreferencesDetailDto,
  type AdminMemberPreferencesListItemDto,
  type DayOfWeekName,
  type PreferenceStatusSummaryDto,
} from '../../types/api/phase4.types';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { Modal } from '../../components/common/Modal';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { ApiValidationList, FieldRules } from '../../components/common/FieldRules';
import { endTimeAfterStartRules } from '../../utils/validationRules';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

type ViewTab = 'status' | 'submitted';

interface DayRow {
  dayOfWeek: DayOfWeekName;
  startTime: string;
  endTime: string;
}

function getSubmissionBadge(status: string | null | undefined, isAr: boolean): { cls: string; label: string } {
  switch (status) {
    case 'Submitted':
      return { cls: 'badge-success', label: isAr ? 'تم التقديم' : 'Submitted' };
    case 'EnteredByAdmin':
      return { cls: 'badge-info', label: isAr ? 'بواسطة الإدارة' : 'Entered by Admin' };
    case 'NotSubmitted':
    default:
      return { cls: 'badge-warning', label: isAr ? 'لم يقدّم' : 'Not Submitted' };
  }
}

export const AdminPreferences: React.FC = () => {
  const { showToast, language } = useAuth();
  const { activeSemester } = useAcademic();
  const isAr = language === 'ar';

  const [viewTab, setViewTab] = useState<ViewTab>('status');
  const [semesters, setSemesters] = useState<SemesterOptionItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentLookupDto[]>([]);

  const [semesterId, setSemesterId] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dayFilter, setDayFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const pageSize = 15;

  // Status Summary Tab Data
  const [summary, setSummary] = useState<PreferenceStatusSummaryDto | null>(null);
  // Submitted List Tab Data
  const [submittedList, setSubmittedList] = useState<AdminMemberPreferencesListItemDto[]>([]);
  const [submittedMeta, setSubmittedMeta] = useState<PaginationMetadata | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Member Detail & Manual Entry Modal
  const [modalMember, setModalMember] = useState<AdminMemberPreferencesDetailDto | null>(null);
  const [loadingMember, setLoadingMember] = useState<boolean>(false);
  const [editRows, setEditRows] = useState<DayRow[]>([]);
  const [savingMember, setSavingMember] = useState<boolean>(false);
  const [saveApiError, setSaveApiError] = useState<ApiError | null>(null);
  const [saveClientError, setSaveClientError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const searchSourceItems: Array<{
    fullNameEn?: string | null;
    fullNameAr?: string | null;
    departmentNameEn?: string | null;
    departmentNameAr?: string | null;
  }> = viewTab === 'status' ? (summary?.members?.items ?? []) : submittedList;

  const { triggerImmediateSearch } = useSmartSearch({
    items: searchSourceItems,
    query: searchInput,
    clientFilter: (item, q) =>
      (item.fullNameEn ?? '').toLowerCase().includes(q) ||
      (item.fullNameAr ?? '').toLowerCase().includes(q) ||
      (item.departmentNameEn ?? '').toLowerCase().includes(q) ||
      (item.departmentNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setPage(1);
      setSearchQuery(q);
    },
  });

  const resetSearch = () => {
    setSearchInput('');
    setSearchQuery('');
  };

  // Load semesters + departments lookup
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api.semesters.getAllAcrossYears(), api.departments.getLookup()]).then(([semRes, depRes]) => {
      if (cancelled) return;
      if (semRes.status === 'fulfilled') {
        setSemesters(semRes.value.semesters);
        const def = semRes.value.semesters.find(s => s.isActive) ?? semRes.value.semesters[0];
        if (def && !semesterId) {
          setSemesterId(String(def.id));
        }
      }
      if (depRes.status === 'fulfilled') {
        setDepartments(depRes.value);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeSemesterId = activeSemester?.id;

  const fetchData = useCallback(
    async (tab: ViewTab, targetPage: number, targetSearch: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const semNum = semesterId ? Number(semesterId) : activeSemesterId;
        const depNum = deptFilter ? Number(deptFilter) : undefined;

        if (tab === 'status') {
          const res = await api.preferences.admin.getStatus({
            SemesterId: semNum,
            Role: roleFilter || undefined,
            DepartmentId: depNum,
            SubmissionStatus: statusFilter || undefined,
            Search: targetSearch.trim() || undefined,
            Page: targetPage,
            PageSize: pageSize,
          });
          setSummary(res);
        } else {
          const [listRes, statusRes] = await Promise.all([
            api.preferences.admin.list({
              SemesterId: semNum,
              Role: roleFilter || undefined,
              DepartmentId: depNum,
              DayOfWeek: dayFilter || undefined,
              Search: targetSearch.trim() || undefined,
              Page: targetPage,
              PageSize: pageSize,
            }),
            api.preferences.admin
              .getStatus({ SemesterId: semNum, Page: 1, PageSize: 1 })
              .catch(() => null),
          ]);
          setSubmittedList(listRes.items ?? []);
          setSubmittedMeta(listRes.meta ?? null);
          if (statusRes) setSummary(statusRes);
        }
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load faculty preferences.');
      } finally {
        setLoading(false);
      }
    },
    [semesterId, activeSemesterId, roleFilter, deptFilter, statusFilter, dayFilter]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchData(viewTab, page, searchQuery);
    });
    return () => {
      active = false;
    };
  }, [viewTab, page, searchQuery, fetchData]);

  const openMemberModal = async (userId: number) => {
    setLoadingMember(true);
    setModalMember(null);
    setSaveApiError(null);
    setSaveClientError(null);
    try {
      const semNum = semesterId ? Number(semesterId) : activeSemester?.id;
      const detail = await api.preferences.admin.getByUserId(userId, semNum);
      setModalMember(detail);
      setEditRows(
        (detail.days ?? []).map(d => ({
          dayOfWeek: (d.dayOfWeek as DayOfWeekName) || 'Saturday',
          startTime: toInputTime(d.startTime) || '09:00',
          endTime: toInputTime(d.endTime) || '15:00',
        }))
      );
    } catch (err: unknown) {
      showToast(
        isAr ? 'تعذر التحميل' : 'Load Failed',
        err instanceof Error ? err.message : 'Unable to load member preferences.',
        'error'
      );
    } finally {
      setLoadingMember(false);
    }
  };

  const usedEditDays = new Set(editRows.map(r => r.dayOfWeek));

  const addEditDay = () => {
    const next = DAYS_OF_WEEK.find(d => !usedEditDays.has(d.value));
    if (!next) return;
    setEditRows(prev => [...prev, { dayOfWeek: next.value, startTime: '09:00', endTime: '15:00' }]);
  };

  const handleSaveMemberPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMember) return;
    setSaveApiError(null);
    setSaveClientError(null);

    const seen = new Set<string>();
    for (const r of editRows) {
      if (seen.has(r.dayOfWeek)) {
        setSaveClientError(
          isAr
            ? `اليوم "${getDayLabel(r.dayOfWeek, 'ar')}" مكرر؛ يجب اختيار كل يوم مرة واحدة.`
            : `Day "${r.dayOfWeek}" is duplicated. Each day must be unique.`
        );
        return;
      }
      seen.add(r.dayOfWeek);
      if (!r.startTime || !r.endTime || r.startTime >= r.endTime) {
        setSaveClientError(
          isAr
            ? `وقت النهاية يجب أن يكون بعد وقت البداية ليوم ${getDayLabel(r.dayOfWeek, 'ar')}.`
            : `End time must be after start time for ${r.dayOfWeek}.`
        );
        return;
      }
    }

    setSavingMember(true);
    try {
      const res = await api.preferences.admin.upsertByUserId(modalMember.userId, {
        semesterId: modalMember.semesterId,
        days: editRows.map(r => ({
          dayOfWeek: r.dayOfWeek,
          startTime: toApiTime(r.startTime),
          endTime: toApiTime(r.endTime),
        })),
      });
      setModalMember(res.data);
      showToast(isAr ? 'تم حفظ رغبات العضو' : 'Preferences Saved', res.message, 'success');
      setModalMember(null);
      await fetchData(viewTab, page, searchQuery);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setSaveApiError(err);
      } else {
        setSaveClientError(err instanceof Error ? err.message : 'Save failed.');
      }
    } finally {
      setSavingMember(false);
    }
  };

  const statusMeta = summary?.members?.meta ?? null;
  const activeMeta = viewTab === 'status' ? statusMeta : submittedMeta;
  const modalErrCodes = saveApiError ? getErrorCodes(saveApiError) : [];

  return (
    <div className="space-y-5">
      <PageHead
        title="Faculty Availability Preferences"
        subtitle="Monitor preference submissions across Doctors and Teaching Assistants, inspect weekly availability, and enter or overwrite preferences administratively."
        breadcrumbs={[
          { label: 'College Admin', href: '#/admin/dashboard' },
          { label: 'Faculty Preferences' },
        ]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a href="#/admin/semesters" className="btn btn-secondary btn-sm">
              <Icon name="sliders" size="sm" /> {isAr ? 'إعداد فترة الرغبات' : 'Preference Window'}
            </a>
            <a href="#/admin/timetable" className="btn btn-primary btn-sm">
              <Icon name="calendar" size="sm" /> {isAr ? 'بناء الجدول الدراسي' : 'Timetable Builder'}
            </a>
          </div>
        }
      />

      {/* Submission KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'إجمالي أعضاء التدريس والمعيدين' : 'Total Active Faculty'}</span>
              <span className="kpi-ico info"><Icon name="users" size="sm" /></span>
            </div>
            <div className="kpi-value">{summary.totalActiveFaculty}</div>
            <div className="kpi-meta">{summary.semesterName || '—'} · {summary.windowStatus || 'NotConfigured'}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'قدّموا رغباتهم بأنفسهم' : 'Submitted by Faculty'}</span>
              <span className="kpi-ico primary"><Icon name="checkCircle" size="sm" /></span>
            </div>
            <div className="kpi-value">{summary.submittedCount}</div>
            <div className="kpi-meta">{isAr ? 'تقديم ذاتي خلال الفترة' : 'Self-submitted'}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'أُدخلت بواسطة الإدارة' : 'Entered by Admin'}</span>
              <span className="kpi-ico info"><Icon name="shield" size="sm" /></span>
            </div>
            <div className="kpi-value">{summary.enteredByAdminCount}</div>
            <div className="kpi-meta">{isAr ? 'إدخال أو تعديل إداري' : 'Administrative entry'}</div>
          </div>

          <div className="card kpi">
            <div className="kpi-top">
              <span className="kpi-label">{isAr ? 'لم يقدّموا بعد' : 'Not Submitted'}</span>
              <span className="kpi-ico primary"><Icon name="alertCircle" size="sm" /></span>
            </div>
            <div className="kpi-value">{summary.notSubmittedCount}</div>
            <div className="kpi-meta">{isAr ? 'بانتظار التقديم أو الإدخال الإداري' : 'Pending submission'}</div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button
          type="button"
          className={`tab ${viewTab === 'status' ? 'active' : ''}`}
          onClick={() => {
            setViewTab('status');
            setPage(1);
          }}
        >
          <Icon name="barChart" size="sm" /> {isAr ? 'حالة التقديم للجميع' : 'Submission Status Dashboard'}
        </button>
        <button
          type="button"
          className={`tab ${viewTab === 'submitted' ? 'active' : ''}`}
          onClick={() => {
            setViewTab('submitted');
            setPage(1);
          }}
        >
          <Icon name="calendarCheck" size="sm" /> {isAr ? 'دليل الرغبات المقدّمة والأيام' : 'Submitted Preferences & Days'}
        </button>
      </div>

      {/* Filters */}
      <div className="card card-pad">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="label text-xs">{isAr ? 'الفصل الدراسي' : 'Semester'}</label>
            <select
              className="select w-full"
              value={semesterId}
              onChange={e => {
                setSemesterId(e.target.value);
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
            <label className="label text-xs">{isAr ? 'الدور' : 'Role'}</label>
            <select
              className="select w-full"
              value={roleFilter}
              onChange={e => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{isAr ? 'الكل (دكاترة ومعيدون)' : 'All Faculty'}</option>
              <option value="Doctor">{isAr ? 'دكتور' : 'Doctor'}</option>
              <option value="TeachingAssistant">{isAr ? 'معيد' : 'Teaching Assistant'}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="label text-xs">{isAr ? 'القسم' : 'Department'}</label>
            <select
              className="select w-full"
              value={deptFilter}
              onChange={e => {
                setDeptFilter(e.target.value);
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

          {viewTab === 'status' ? (
            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'حالة التقديم' : 'Submission Status'}</label>
              <select
                className="select w-full"
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
                <option value="Submitted">{isAr ? 'تم التقديم' : 'Submitted'}</option>
                <option value="EnteredByAdmin">{isAr ? 'بواسطة الإدارة' : 'EnteredByAdmin'}</option>
                <option value="NotSubmitted">{isAr ? 'لم يقدّم' : 'NotSubmitted'}</option>
              </select>
            </div>
          ) : (
            <div className="md:col-span-2">
              <label className="label text-xs">{isAr ? 'اليوم' : 'Day of Week'}</label>
              <select
                className="select w-full"
                value={dayFilter}
                onChange={e => {
                  setDayFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{isAr ? 'كل الأيام' : 'All Days'}</option>
                {DAYS_OF_WEEK.map(d => (
                  <option key={d.value} value={d.value}>
                    {isAr ? d.ar : d.en}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="md:col-span-3">
            <label className="label text-xs">{isAr ? 'بحث بالاسم أو البريد' : 'Search'}</label>
            <div className="flex gap-2">
              <input
                type="text"
                className="input flex-1"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') triggerImmediateSearch();
                }}
                placeholder={isAr ? 'الاسم أو البريد...' : 'Name or email...'}
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => triggerImmediateSearch()}>
                <Icon name="search" size="sm" />
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  resetSearch();
                  setRoleFilter('');
                  setDeptFilter('');
                  setStatusFilter('');
                  setDayFilter('');
                  setPage(1);
                }}
                title={isAr ? 'إعادة ضبط' : 'Reset'}
              >
                <Icon name="rotate" size="sm" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <CardSkeleton count={4} />
      ) : loadError ? (
        <div className="card card-pad state">
          <div className="state-art danger"><Icon name="alertCircle" size="lg" /></div>
          <h3>{isAr ? 'تعذر تحميل الرغبات' : 'Could Not Load Preferences'}</h3>
          <p className="text-sm muted">{loadError}</p>
          <button
            type="button"
            className="btn btn-primary btn-sm mt-3"
            onClick={() => void fetchData(viewTab, page, searchQuery)}
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="card-head">
            <h3>
              {viewTab === 'status'
                ? isAr
                  ? 'حالة تقديم رغبات أعضاء هيئة التدريس والمعيدين'
                  : 'Faculty Preference Submission Status'
                : isAr
                ? 'الرغبات المقدّمة وجدول الأيام'
                : 'Submitted Availability Preferences'}
            </h3>
          </div>

          <div className="table-responsive">
            {viewTab === 'status' ? (
              <table className="table w-full">
                <thead>
                  <tr>
                    <th>{isAr ? 'العضو' : 'Faculty Member'}</th>
                    <th>{isAr ? 'الدور' : 'Role'}</th>
                    <th>{isAr ? 'القسم' : 'Department'}</th>
                    <th>{isAr ? 'الحالة' : 'Status'}</th>
                    <th>{isAr ? 'عدد الأيام' : 'Days'}</th>
                    <th>{isAr ? 'آخر تحديث' : 'Last Submitted'}</th>
                    <th className="text-right">{isAr ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary?.members?.items ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center muted py-8">
                        {isAr ? 'لا توجد نتائج مطابقة.' : 'No faculty members match your filters.'}
                      </td>
                    </tr>
                  ) : (
                    (summary?.members?.items ?? []).map(m => {
                      const badge = getSubmissionBadge(m.submissionStatus, isAr);
                      return (
                        <tr key={m.userId}>
                          <td>
                            <div className="font-semibold">
                              {pickLocalized(m.fullNameEn, m.fullNameAr, language)}
                            </div>
                            <div className="text-xs muted">{m.email}</div>
                          </td>
                          <td>
                            <span className="chip text-xs">
                              {m.role === 'TeachingAssistant'
                                ? isAr
                                  ? 'معيد'
                                  : 'Teaching Assistant'
                                : isAr
                                ? 'دكتور'
                                : 'Doctor'}
                            </span>
                          </td>
                          <td className="text-sm">{pickLocalized(m.departmentNameEn, m.departmentNameAr, language)}</td>
                          <td>
                            <span className={`badge no-dot ${badge.cls}`}>{badge.label}</span>
                          </td>
                          <td className="font-mono text-sm">{m.daysCount}</td>
                          <td className="text-xs muted">
                            {m.lastSubmittedAt ? formatDateTimeLocalized(m.lastSubmittedAt, language) : '—'}
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => void openMemberModal(m.userId)}
                            >
                              <Icon name="edit" size="sm" />{' '}
                              {m.submissionStatus === 'NotSubmitted'
                                ? isAr
                                  ? 'إدخال يدوي'
                                  : 'Enter Manually'
                                : isAr
                                ? 'عرض / تعديل'
                                : 'View / Edit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="table w-full">
                <thead>
                  <tr>
                    <th>{isAr ? 'العضو' : 'Faculty Member'}</th>
                    <th>{isAr ? 'الدور / القسم' : 'Role / Department'}</th>
                    <th>{isAr ? 'الحالة' : 'Status'}</th>
                    <th>{isAr ? 'الأيام والأوقات المفضلة' : 'Preferred Days & Hours'}</th>
                    <th className="text-right">{isAr ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {submittedList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center muted py-8">
                        {isAr ? 'لا توجد رغبات مقدّمة مطابقة للتصفية.' : 'No submitted preferences match your filters.'}
                      </td>
                    </tr>
                  ) : (
                    submittedList.map(m => {
                      const badge = getSubmissionBadge(m.submissionStatus, isAr);
                      return (
                        <tr key={m.userId}>
                          <td>
                            <div className="font-semibold">
                              {pickLocalized(m.fullNameEn, m.fullNameAr, language)}
                            </div>
                            {m.enteredByAdmin && (
                              <span className="badge badge-info no-dot text-xs mt-1">
                                {isAr ? 'أُدخلت بواسطة الإدارة' : 'Entered by Admin'}
                              </span>
                            )}
                          </td>
                          <td className="text-sm">
                            <div>
                              {m.role === 'TeachingAssistant'
                                ? isAr
                                  ? 'معيد'
                                  : 'Teaching Assistant'
                                : isAr
                                ? 'دكتور'
                                : 'Doctor'}
                            </div>
                            <div className="text-xs muted">
                              {pickLocalized(m.departmentNameEn, m.departmentNameAr, language)}
                            </div>
                          </td>
                          <td>
                            <span className={`badge no-dot ${badge.cls}`}>{badge.label}</span>
                          </td>
                          <td>
                            <div className="flex flex-wrap gap-1.5">
                              {(m.days ?? []).map((d, idx) => (
                                <span key={idx} className="chip chip-primary text-xs">
                                  {getDayLabel(d.dayOfWeek, language, d.dayOfWeekAr)}:{' '}
                                  {formatTimeRange(d.startTime, d.endTime, language)}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => void openMemberModal(m.userId)}
                            >
                              <Icon name="edit" size="sm" /> {isAr ? 'تعديل' : 'Edit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>

          {activeMeta && activeMeta.totalPages > 1 && (
            <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
              <span className="text-xs muted">
                {isAr
                  ? `صفحة ${activeMeta.pageIndex} من ${activeMeta.totalPages} (${activeMeta.totalCount})`
                  : `Page ${activeMeta.pageIndex} of ${activeMeta.totalPages} (${activeMeta.totalCount})`}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!activeMeta.hasPreviousPage && activeMeta.pageIndex <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  {isAr ? 'السابق' : 'Previous'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={!activeMeta.hasNextPage && activeMeta.pageIndex >= activeMeta.totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Member Details & Admin Manual Upsert Modal */}
      <Modal
        open={loadingMember || modalMember !== null}
        onClose={() => !savingMember && setModalMember(null)}
        title={
          modalMember
            ? `${pickLocalized(modalMember.fullNameEn, modalMember.fullNameAr, language)}`
            : isAr
            ? 'رغبات عضو هيئة التدريس'
            : 'Faculty Member Preferences'
        }
        subtitle={
          modalMember
            ? `${modalMember.semesterName || ''} · ${pickLocalized(
                modalMember.departmentNameEn,
                modalMember.departmentNameAr,
                language
              )}`
            : undefined
        }
        icon="calendarCheck"
        size="lg"
        busy={savingMember}
        footer={
          modalMember ? (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={savingMember}
                onClick={() => setModalMember(null)}
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
              <button
                type="submit"
                form="admin-member-prefs-form"
                className="btn btn-primary btn-sm"
                disabled={savingMember}
              >
                {savingMember
                  ? isAr
                    ? 'جارٍ الحفظ…'
                    : 'Saving…'
                  : isAr
                  ? 'حفظ رغبات العضو (إدخال إداري)'
                  : 'Save Member Preferences'}
              </button>
            </div>
          ) : undefined
        }
      >
        {loadingMember ? (
          <CardSkeleton count={2} />
        ) : modalMember && (
          <form id="admin-member-prefs-form" className="space-y-4" onSubmit={handleSaveMemberPrefs} noValidate>
            <div className="flex items-center justify-between flex-wrap gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`badge no-dot ${getSubmissionBadge(modalMember.submissionStatus, isAr).cls}`}>
                  {getSubmissionBadge(modalMember.submissionStatus, isAr).label}
                </span>
                {modalMember.enteredByAdminUserId !== null && (
                  <span className="badge badge-info no-dot">
                    {isAr
                      ? `أُدخلت بواسطة المسؤول #${modalMember.enteredByAdminUserId}`
                      : `Entered by Admin #${modalMember.enteredByAdminUserId}`}
                  </span>
                )}
              </div>
              <span className="muted">
                {isAr
                  ? 'يُسمح بالإدخال الإداري خارج فترة الرغبات طالما لم ينتهِ الفصل الدراسي.'
                  : 'Admin manual entry is allowed outside the preference window while the semester has not ended.'}
              </span>
            </div>

            {(saveClientError || saveApiError) && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alertCircle" size="sm" />
                <div className="space-y-1">
                  {modalErrCodes.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap">
                      {modalErrCodes.map(c => (
                        <span key={c} className="badge badge-danger no-dot text-xs">
                          {getPhase4CodeLabel(c, language)} ({c})
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-sm">{saveClientError || saveApiError?.message}</p>
                  <ApiValidationList error={saveApiError} />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-sm">
                {isAr ? 'الأيام والأوقات المفضلة' : 'Preferred Weekly Days & Times'}
              </h4>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={editRows.length >= DAYS_OF_WEEK.length}
                onClick={addEditDay}
              >
                <Icon name="plus" size="sm" /> {isAr ? 'إضافة يوم' : 'Add Day'}
              </button>
            </div>

            {editRows.length === 0 ? (
              <p className="text-sm muted text-center py-4">
                {isAr ? 'لا توجد أيام محددة بعد. أضف يوماً للبدء.' : 'No days configured yet. Click "Add Day" to add availability.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                <FieldRules
                  rules={[
                    {
                      en: 'No duplicate days selected',
                      ar: 'عدم تكرار نفس اليوم أكثر من مرة',
                      met: new Set(editRows.map(r => r.dayOfWeek)).size === editRows.length,
                    },
                    {
                      en: 'Every day has End Time after Start Time',
                      ar: 'وقت النهاية بعد وقت البداية في كل يوم',
                      met: editRows.every(r => Boolean(r.startTime && r.endTime && r.endTime > r.startTime)),
                    },
                  ]}
                  compact
                />
                {editRows.map((row, idx) => (
                  <div
                    key={`${row.dayOfWeek}-${idx}`}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    <div className="sm:col-span-4">
                      <label className="label text-xs">{isAr ? 'اليوم' : 'Day'}</label>
                      <select
                        className="select w-full"
                        value={row.dayOfWeek}
                        onChange={e =>
                          setEditRows(prev =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, dayOfWeek: e.target.value as DayOfWeekName } : r
                            )
                          )
                        }
                      >
                        {DAYS_OF_WEEK.map(d => (
                          <option
                            key={d.value}
                            value={d.value}
                            disabled={usedEditDays.has(d.value) && d.value !== row.dayOfWeek}
                          >
                            {isAr ? d.ar : d.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="label text-xs">{isAr ? 'من' : 'Start'}</label>
                      <input
                        type="time"
                        className="input w-full"
                        value={row.startTime}
                        onChange={e =>
                          setEditRows(prev =>
                            prev.map((r, i) => (i === idx ? { ...r, startTime: e.target.value } : r))
                          )
                        }
                        required
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="label text-xs">{isAr ? 'إلى' : 'End'}</label>
                      <input
                        type="time"
                        className="input w-full"
                        value={row.endTime}
                        onChange={e =>
                          setEditRows(prev =>
                            prev.map((r, i) => (i === idx ? { ...r, endTime: e.target.value } : r))
                          )
                        }
                        required
                      />
                      <FieldRules rules={endTimeAfterStartRules(row.startTime, row.endTime)} compact />
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="button"
                        className="btn btn-danger btn-xs"
                        onClick={() => setEditRows(prev => prev.filter((_, i) => i !== idx))}
                      >
                        <Icon name="trash" size="sm" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
};
