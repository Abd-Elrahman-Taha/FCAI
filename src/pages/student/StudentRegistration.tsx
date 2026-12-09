/**
 * Screen 12: Student Course Registration & My Enrollments (Phase 3)
 *
 * 100% Live Backend Integration — All 8 Student Phase 3 Swagger endpoints:
 * - GET    /api/course-offerings
 * - GET    /api/course-offerings/{id}
 * - GET    /api/course-offerings/{id}/check
 * - POST   /api/course-offerings/{id}/enroll
 * - DELETE /api/course-offerings/{id}/enroll
 * - POST   /api/course-offerings/{id}/withdraw
 * - GET    /api/students/me/enrollments
 * - GET    /api/students/me/enrollments/{id}
 */

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import { getErrorCodes, getPhase4CodeLabel } from '../../services/phase4Errors';
import { formatTimeRange, getDayLabel } from '../../types/api/phase4.types';
import type {
  DepartmentLookupDto,
  EnrollmentCheckResultDto,
  MyEnrollmentDto,
  MyEnrollmentListItemDto,
  PaginationMetadata,
  RegistrationOfferingDto,
  RegistrationOfferingListItemDto,
  ResolvedCreditLoadDto,
} from '../../types/api';
import { PageHead } from '../../components/layout/Breadcrumbs';
import { Icon } from '../../components/icons/Icon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { Modal } from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useAcademic } from '../../context/AcademicContext';
import { useSmartSearch } from '../../hooks/useSmartSearch';
import { formatDateTimeLocalized, pickLocalized } from '../../i18n/localize';

export interface StudentRegistrationProps {
  initialTab?: 'catalog' | 'enrollments';
}

const windowChipClass = (status?: string): string => {
  if (status === 'Open') return 'chip chip-primary';
  if (status === 'Upcoming') return 'chip chip-info';
  if (status === 'Closed') return 'chip chip-danger';
  return 'chip';
};

export const StudentRegistration: React.FC<StudentRegistrationProps> = ({ initialTab = 'catalog' }) => {
  const { showToast, language } = useAuth();
  const { activeSemester, noActiveSemester } = useAcademic();

  const [activeTab, setActiveTab] = useState<'catalog' | 'enrollments'>(initialTab);

  // Student live credit load & lookups
  const [creditLoad, setCreditLoad] = useState<ResolvedCreditLoadDto | null>(null);
  const [departments, setDepartments] = useState<DepartmentLookupDto[]>([]);

  // Available Offerings tab state
  const [offerings, setOfferings] = useState<RegistrationOfferingListItemDto[]>([]);
  const [offeringsMeta, setOfferingsMeta] = useState<PaginationMetadata | null>(null);
  const [loadingOfferings, setLoadingOfferings] = useState(true);
  const [offeringsError, setOfferingsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterDeptId, setFilterDeptId] = useState('');
  const [filterLevel, setFilterLevel] = useState('');
  const [offeringsPage, setOfferingsPage] = useState(1);

  // My Enrollments tab state
  const [enrollments, setEnrollments] = useState<MyEnrollmentListItemDto[]>([]);
  const [enrollmentsMeta, setEnrollmentsMeta] = useState<PaginationMetadata | null>(null);
  const [loadingEnrollments, setLoadingEnrollments] = useState(true);
  const [enrollmentsError, setEnrollmentsError] = useState<string | null>(null);
  const [enrollmentsPage, setEnrollmentsPage] = useState(1);

  // Offering Details modal
  const [detailOffering, setDetailOffering] = useState<RegistrationOfferingDto | null>(null);

  // Enrollment Details modal
  const [detailEnrollment, setDetailEnrollment] = useState<MyEnrollmentDto | null>(null);

  // Eligibility Check & Enroll modal
  const [checkTarget, setCheckTarget] = useState<RegistrationOfferingListItemDto | null>(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<EnrollmentCheckResultDto | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checkErrorCodes, setCheckErrorCodes] = useState<string[]>([]);
  const [enrolling, setEnrolling] = useState(false);

  // Drop or Withdraw modal
  const [actionModal, setActionModal] = useState<{
    kind: 'drop' | 'withdraw';
    offeringId: number;
    courseCode: string | null;
    courseName: string;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionErrorCodes, setActionErrorCodes] = useState<string[]>([]);

  const loadCreditLoad = useCallback(async () => {
    try {
      const cl = await api.profile.student.getCreditLoad();
      setCreditLoad(cl);
    } catch {
      setCreditLoad(null);
    }
  }, []);

  const loadOfferings = useCallback(
    async (p = offeringsPage, q = search, dId = filterDeptId, lvl = filterLevel) => {
      setLoadingOfferings(true);
      setOfferingsError(null);
      try {
        const res = await api.courseOfferings.student.list({
          Search: q.trim() || undefined,
          DepartmentId: dId ? Number(dId) : undefined,
          Level: lvl ? Number(lvl) : undefined,
          Page: p,
          PageSize: 15,
        });
        setOfferings(res.items ?? []);
        setOfferingsMeta(res.meta ?? null);
      } catch (err: unknown) {
        setOfferingsError(err instanceof Error ? err.message : 'Failed to load available course offerings.');
      } finally {
        setLoadingOfferings(false);
      }
    },
    [offeringsPage, search, filterDeptId, filterLevel]
  );

  const loadMyEnrollments = useCallback(async (p = enrollmentsPage) => {
    setLoadingEnrollments(true);
    setEnrollmentsError(null);
    try {
      const res = await api.enrollments.student.listMine({ Page: p, PageSize: 20 });
      setEnrollments(res.items ?? []);
      setEnrollmentsMeta(res.meta ?? null);
    } catch (err: unknown) {
      setEnrollmentsError(err instanceof Error ? err.message : 'Failed to load your enrollments.');
    } finally {
      setLoadingEnrollments(false);
    }
  }, [enrollmentsPage]);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      api.departments.getLookup(),
      api.profile.student.getCreditLoad(),
      api.courseOfferings.student.list({ Page: 1, PageSize: 15 }),
      api.enrollments.student.listMine({ Page: 1, PageSize: 20 }),
    ]).then(([deptRes, clRes, offRes, enrRes]) => {
      if (cancelled) return;
      if (deptRes.status === 'fulfilled') setDepartments(deptRes.value);
      if (clRes.status === 'fulfilled') setCreditLoad(clRes.value);
      if (offRes.status === 'fulfilled') {
        setOfferings(offRes.value.items ?? []);
        setOfferingsMeta(offRes.value.meta ?? null);
      } else {
        setOfferingsError(offRes.reason instanceof Error ? offRes.reason.message : 'Failed to load offerings.');
      }
      if (enrRes.status === 'fulfilled') {
        setEnrollments(enrRes.value.items ?? []);
        setEnrollmentsMeta(enrRes.value.meta ?? null);
      } else {
        setEnrollmentsError(enrRes.reason instanceof Error ? enrRes.reason.message : 'Failed to load enrollments.');
      }
      setLoadingOfferings(false);
      setLoadingEnrollments(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const { filteredItems: visibleOfferings, triggerImmediateSearch } = useSmartSearch({
    items: offerings,
    query: search,
    clientFilter: (o, q) =>
      (o.courseCode ?? '').toLowerCase().includes(q) ||
      (o.courseName ?? '').toLowerCase().includes(q) ||
      (o.courseNameAr ?? '').toLowerCase().includes(q) ||
      (o.doctorNameEn ?? '').toLowerCase().includes(q) ||
      (o.doctorNameAr ?? '').toLowerCase().includes(q),
    onServerSearch: q => {
      setOfferingsPage(1);
      void loadOfferings(1, q);
    },
  });

  const openOfferingDetails = async (id: number) => {
    try {
      const data = await api.courseOfferings.student.getById(id);
      setDetailOffering(data);
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Could not load offering details.', 'error');
    }
  };

  const openEnrollmentDetails = async (id: number) => {
    try {
      const data = await api.enrollments.student.getMineById(id);
      setDetailEnrollment(data);
    } catch (err: unknown) {
      showToast('Load Failed', err instanceof Error ? err.message : 'Could not load enrollment details.', 'error');
    }
  };

  const openEligibilityCheck = async (offering: RegistrationOfferingListItemDto) => {
    setCheckTarget(offering);
    setCheckResult(null);
    setCheckError(null);
    setCheckErrorCodes([]);
    setCheckLoading(true);
    try {
      const res = await api.courseOfferings.student.checkEligibility(offering.id);
      setCheckResult(res);
    } catch (err: unknown) {
      setCheckError(err instanceof Error ? err.message : 'Could not run eligibility check.');
      setCheckErrorCodes(getErrorCodes(err));
    } finally {
      setCheckLoading(false);
    }
  };

  const handleConfirmEnroll = async () => {
    if (!checkTarget) return;
    setEnrolling(true);
    setCheckError(null);
    setCheckErrorCodes([]);
    try {
      const res = await api.courseOfferings.student.enroll(checkTarget.id);
      showToast('Enrolled Successfully', res.message, 'success');
      setCheckTarget(null);
      await Promise.all([loadOfferings(offeringsPage), loadMyEnrollments(enrollmentsPage), loadCreditLoad()]);
    } catch (err: unknown) {
      setCheckError(err instanceof ApiError || err instanceof Error ? err.message : 'Enrollment failed.');
      setCheckErrorCodes(getErrorCodes(err));
    } finally {
      setEnrolling(false);
    }
  };

  const handleConfirmDropOrWithdraw = async () => {
    if (!actionModal) return;
    setActionBusy(true);
    setActionError(null);
    setActionErrorCodes([]);
    try {
      if (actionModal.kind === 'drop') {
        const res = await api.courseOfferings.student.drop(actionModal.offeringId);
        showToast('Course Dropped', res.message, 'success');
      } else {
        const res = await api.courseOfferings.student.withdraw(actionModal.offeringId);
        showToast('Course Withdrawn (W)', res.message, 'success');
      }
      setActionModal(null);
      await Promise.all([loadOfferings(offeringsPage), loadMyEnrollments(enrollmentsPage), loadCreditLoad()]);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
      setActionErrorCodes(getErrorCodes(err));
    } finally {
      setActionBusy(false);
    }
  };

  const regStatus = activeSemester?.windows?.registration?.status;
  const dropStatus = activeSemester?.windows?.drop?.status;
  const withdrawStatus = activeSemester?.windows?.withdrawal?.status;

  const activeEnrollmentsCount = enrollments.filter(e => !e.isWithdrawn).length;

  return (
    <div className="space-y-6">
      <PageHead
        title="Course Registration & My Enrollments"
        subtitle="Browse semester offerings, run real-time server eligibility checks, register directly, or manage active drops and withdrawals."
        breadcrumbs={[
          { label: 'Student Portal', href: '#/student/dashboard' },
          { label: 'Course Registration' },
        ]}
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'catalog' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('catalog')}
            >
              <Icon name="plusSquare" size="sm" /> Available Offerings
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'enrollments' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('enrollments')}
            >
              <Icon name="bookOpen" size="sm" /> My Enrollments ({activeEnrollmentsCount})
            </button>
          </div>
        }
      />

      {/* Server-Driven Window Status & Live Credit Load Banner */}
      <div className="card card-pad">
        <div className="row-between wrap gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              {noActiveSemester || !activeSemester ? (
                <span className="chip chip-danger">No Active Semester</span>
              ) : (
                <>
                  <span className="badge badge-primary">{activeSemester.name}</span>
                  <span className={windowChipClass(regStatus)}>Registration: {regStatus || 'NotConfigured'}</span>
                  <span className={windowChipClass(dropStatus)}>Drop: {dropStatus || 'NotConfigured'}</span>
                  <span className={windowChipClass(withdrawStatus)}>
                    Withdrawal: {withdrawStatus || 'NotConfigured'}
                  </span>
                </>
              )}
            </div>
            {creditLoad ? (
              <div>
                <h2 className="text-lg font-bold">
                  Semester Credit Load: {creditLoad.registeredCredits} / {creditLoad.maxCredits} Credit Hours
                </h2>
                <p className="text-xs muted mt-0.5">
                  Remaining: <b>{creditLoad.remainingCredits} CH</b>
                  {creditLoad.minCredits !== null && ` · Min: ${creditLoad.minCredits} CH`} · Rule Source:{' '}
                  <b>{creditLoad.source}</b>
                  {creditLoad.explanation ? ` — ${creditLoad.explanation}` : ''}
                </p>
              </div>
            ) : (
              <p className="text-xs muted">
                Live enrollment rules and credit caps are validated directly by the university server.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: AVAILABLE OFFERINGS */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          <div className="card card-pad">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div className="field">
                <label className="label">Search Offerings</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Course code, title, or doctor..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') triggerImmediateSearch();
                  }}
                />
              </div>
              <div className="field">
                <label className="label">Department</label>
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
              <div className="field">
                <label className="label">Level</label>
                <select
                  className="select"
                  value={filterLevel}
                  onChange={e => setFilterLevel(e.target.value)}
                >
                  <option value="">All Levels</option>
                  {[1, 2, 3, 4].map(lvl => (
                    <option key={lvl} value={lvl}>
                      Level {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setSearch('');
                    setFilterDeptId('');
                    setFilterLevel('');
                    setOfferingsPage(1);
                    void loadOfferings(1, '', '', '');
                  }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setOfferingsPage(1);
                    void loadOfferings(1, search, filterDeptId, filterLevel);
                  }}
                >
                  Filter
                </button>
              </div>
            </div>
          </div>

          {loadingOfferings ? (
            <CardSkeleton count={4} />
          ) : offeringsError ? (
            <div className="card card-pad state">
              <div className="state-art danger">
                <Icon name="alertCircle" size="lg" />
              </div>
              <h3>Could not load course offerings</h3>
              <p className="text-sm muted">{offeringsError}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-3"
                onClick={() => void loadOfferings(offeringsPage)}
              >
                Retry
              </button>
            </div>
          ) : visibleOfferings.length === 0 ? (
            <div className="card card-pad state">
              <div className="state-art">
                <Icon name="bookOpen" size="lg" />
              </div>
              <h3>No Course Offerings Available</h3>
              <p className="text-sm muted">
                There are no offerings matching your filters for the current semester.
              </p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="card-head">
                <h3>
                  Available Course Offerings{' '}
                  <span className="text-xs muted font-normal">
                    ({offeringsMeta?.totalCount ?? visibleOfferings.length} total)
                  </span>
                </h3>
              </div>
              <div className="table-responsive">
                <table className="table w-full">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>CH</th>
                      <th>Lead Doctor</th>
                      <th>Prerequisites</th>
                      <th>Status</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleOfferings.map(o => (
                      <tr key={o.id}>
                        <td>
                          <span className="badge badge-primary">{o.courseCode}</span>
                          <div className="font-semibold mt-1">
                            {pickLocalized(o.courseName, o.courseNameAr, language)}
                          </div>
                          <div className="text-xs muted">
                            {pickLocalized(o.departmentNameEn, o.departmentNameAr, language)}
                          </div>
                        </td>
                        <td>
                          <strong>{o.creditHours}</strong>
                          {!o.isCreditBearing && <div className="text-xs muted">Non-Credit</div>}
                        </td>
                        <td className="text-sm">
                          {pickLocalized(o.doctorNameEn, o.doctorNameAr, language)}
                        </td>
                        <td>
                          {!o.prerequisites || o.prerequisites.length === 0 ? (
                            <span className="text-xs muted">None</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {o.prerequisites.map(pr => (
                                <span key={pr.prerequisiteCourseId} className="chip text-xs">
                                  {pr.code} ({pr.mode})
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          {o.alreadyEnrolled ? (
                            <span className="chip chip-primary text-xs">Enrolled</span>
                          ) : (
                            <span className="chip text-xs">Available</span>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => void openOfferingDetails(o.id)}
                            >
                              Details
                            </button>
                            {!o.alreadyEnrolled ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={() => void openEligibilityCheck(o)}
                              >
                                Check &amp; Enroll
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => setActiveTab('enrollments')}
                              >
                                Manage
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {offeringsMeta && offeringsMeta.totalPages > 1 && (
                <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs muted">
                    Page {offeringsMeta.pageIndex} of {offeringsMeta.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      disabled={offeringsMeta.pageIndex <= 1}
                      onClick={() => {
                        const prev = Math.max(1, offeringsPage - 1);
                        setOfferingsPage(prev);
                        void loadOfferings(prev);
                      }}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      disabled={offeringsMeta.pageIndex >= offeringsMeta.totalPages}
                      onClick={() => {
                        const next = offeringsPage + 1;
                        setOfferingsPage(next);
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
        </div>
      )}

      {/* TAB 2: MY ENROLLMENTS */}
      {activeTab === 'enrollments' && (
        <div>
          {loadingEnrollments ? (
            <CardSkeleton count={3} />
          ) : enrollmentsError ? (
            <div className="card card-pad state">
              <div className="state-art danger">
                <Icon name="alertCircle" size="lg" />
              </div>
              <h3>Could not load your enrollments</h3>
              <p className="text-sm muted">{enrollmentsError}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-3"
                onClick={() => void loadMyEnrollments(enrollmentsPage)}
              >
                Retry
              </button>
            </div>
          ) : enrollments.length === 0 ? (
            <div className="card card-pad state">
              <div className="state-art">
                <Icon name="bookOpen" size="lg" />
              </div>
              <h3>No Enrolled Courses Yet</h3>
              <p className="text-sm muted">
                You have not registered in any course offerings for the active semester yet.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-3"
                onClick={() => setActiveTab('catalog')}
              >
                Browse Available Offerings
              </button>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="card-head">
                <h3>
                  My Semester Enrollments{' '}
                  <span className="text-xs muted font-normal">
                    ({enrollmentsMeta?.totalCount ?? enrollments.length} records)
                  </span>
                </h3>
              </div>
              <div className="table-responsive">
                <table className="table w-full">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>CH</th>
                      <th>Lead Doctor</th>
                      <th>Lab Section</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrollments.map(enr => {
                      const title = pickLocalized(enr.courseName, enr.courseNameAr, language);
                      return (
                        <tr key={enr.enrollmentId}>
                          <td>
                            <span className="badge badge-primary">{enr.courseCode}</span>
                            <div className="font-semibold mt-1">{title}</div>
                            <div className="text-xs muted">{enr.semesterName}</div>
                          </td>
                          <td>
                            <strong>{enr.creditHours}</strong>
                            {!enr.isCreditBearing && <div className="text-xs muted">Non-Credit</div>}
                          </td>
                          <td className="text-sm">
                            {pickLocalized(enr.doctorNameEn, enr.doctorNameAr, language)}
                          </td>
                          <td>
                            {enr.sectionName ? (
                              <span className="chip chip-primary text-xs">{enr.sectionName}</span>
                            ) : (
                              <span className="chip text-xs">Not Assigned Yet</span>
                            )}
                          </td>
                          <td>
                            {enr.isWithdrawn ? (
                              <span className="chip chip-danger text-xs">
                                Withdrawn ({enr.gradeSymbol || 'W'})
                              </span>
                            ) : (
                              <span className="chip chip-primary text-xs">Active</span>
                            )}
                          </td>
                          <td className="text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                onClick={() => void openEnrollmentDetails(enr.enrollmentId)}
                              >
                                Details
                              </button>
                              {!enr.isWithdrawn && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-xs"
                                    disabled={dropStatus === 'Closed'}
                                    title={
                                      dropStatus === 'Closed'
                                        ? 'Drop window is closed'
                                        : 'Drop course during drop window'
                                    }
                                    onClick={() => {
                                      setActionError(null);
                                      setActionModal({
                                        kind: 'drop',
                                        offeringId: enr.courseOfferingId,
                                        courseCode: enr.courseCode,
                                        courseName: title,
                                      });
                                    }}
                                  >
                                    Drop
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    disabled={withdrawStatus === 'Closed'}
                                    title={
                                      withdrawStatus === 'Closed'
                                        ? 'Withdrawal window is closed'
                                        : 'Withdraw with grade W during withdrawal window'
                                    }
                                    onClick={() => {
                                      setActionError(null);
                                      setActionModal({
                                        kind: 'withdraw',
                                        offeringId: enr.courseOfferingId,
                                        courseCode: enr.courseCode,
                                        courseName: title,
                                      });
                                    }}
                                  >
                                    Withdraw (W)
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {enrollmentsMeta && enrollmentsMeta.totalPages > 1 && (
                <div className="card-pad flex items-center justify-between border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs muted">
                    Page {enrollmentsMeta.pageIndex} of {enrollmentsMeta.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      disabled={enrollmentsMeta.pageIndex <= 1}
                      onClick={() => {
                        const prev = Math.max(1, enrollmentsPage - 1);
                        setEnrollmentsPage(prev);
                        void loadMyEnrollments(prev);
                      }}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      disabled={enrollmentsMeta.pageIndex >= enrollmentsMeta.totalPages}
                      onClick={() => {
                        const next = enrollmentsPage + 1;
                        setEnrollmentsPage(next);
                        void loadMyEnrollments(next);
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Eligibility Check & Direct Enroll Modal */}
      <Modal
        open={checkTarget !== null}
        onClose={() => !enrolling && setCheckTarget(null)}
        title={
          checkTarget
            ? `Eligibility Check · ${checkTarget.courseCode}`
            : 'Eligibility Check'
        }
        subtitle={
          checkTarget
            ? `${pickLocalized(checkTarget.courseName, checkTarget.courseNameAr, language)} (${checkTarget.creditHours} CH)`
            : undefined
        }
        icon="shieldCheck"
        tone={checkResult ? (checkResult.canEnroll ? 'success' : 'warning') : 'info'}
        size="lg"
        busy={enrolling}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={enrolling}
              onClick={() => setCheckTarget(null)}
            >
              Close
            </button>
            {checkResult?.canEnroll && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={enrolling}
                onClick={() => void handleConfirmEnroll()}
              >
                {enrolling ? 'Enrolling…' : 'Confirm Enrollment'}
              </button>
            )}
          </div>
        }
      >
        {checkLoading ? (
          <CardSkeleton count={2} />
        ) : (
          <div className="space-y-4">
            {checkError && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alertCircle" size="sm" />
                <div className="space-y-1">
                  {checkErrorCodes.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {checkErrorCodes.map(code => (
                        <span key={code} className="badge badge-danger text-[10px] font-mono">
                          {code} · {getPhase4CodeLabel(code, language)}
                        </span>
                      ))}
                    </div>
                  )}
                  <p>{checkError}</p>
                </div>
              </div>
            )}

            {checkResult && (
              <>
                <div className={`alert ${checkResult.canEnroll ? 'alert-success' : 'alert-warning'}`}>
                  <Icon name={checkResult.canEnroll ? 'checkCircle' : 'alertCircle'} size="sm" />
                  <div>
                    <strong>
                      {checkResult.canEnroll
                        ? 'Eligible for Direct Enrollment'
                        : 'One or more registration requirements are not satisfied'}
                    </strong>
                    {checkResult.creditSummary && (
                      <p className="text-xs mt-1">
                        Current: <b>{checkResult.creditSummary.currentRegisteredCredits} CH</b> + Course:{' '}
                        <b>{checkResult.creditSummary.courseCredits} CH</b> / Max Allowed:{' '}
                        <b>{checkResult.creditSummary.maxCredits} CH</b> ({checkResult.creditSummary.source})
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {(checkResult.checks ?? []).map((item, idx) => {
                    const notApplicable = item.isApplicable === false;
                    const badgeClass = notApplicable
                      ? 'chip text-xs'
                      : item.passed
                      ? item.isConditional
                        ? 'chip chip-info text-xs'
                        : 'chip chip-primary text-xs'
                      : 'chip chip-danger text-xs';
                    const badgeText = notApplicable
                      ? 'Not Applicable'
                      : item.passed
                      ? item.isConditional
                        ? 'Conditional'
                        : 'Passed'
                      : 'Failed';

                    return (
                      <div
                        key={item.code || idx}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-sm">{item.name || item.code}</span>
                            {!notApplicable && !item.passed && item.code && (
                              <span className="badge badge-danger text-[10px] font-mono">
                                {item.code}
                              </span>
                            )}
                          </div>
                          {item.message && <p className="text-xs muted mt-0.5">{item.message}</p>}
                        </div>
                        <span className={badgeClass}>{badgeText}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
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
        subtitle={detailOffering ? `${detailOffering.semesterName} (${detailOffering.academicYearName})` : undefined}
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
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="muted">Department</span>
                <strong>{pickLocalized(detailOffering.departmentNameEn, detailOffering.departmentNameAr, language)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="muted">Lead Doctor</span>
                <strong>
                  {detailOffering.doctorTitle ? `${detailOffering.doctorTitle} ` : ''}
                  {pickLocalized(detailOffering.doctorNameEn, detailOffering.doctorNameAr, language)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="muted">Credits</span>
                <strong>
                  {detailOffering.creditHours} CH {!detailOffering.isCreditBearing ? '(Non-Credit)' : ''}
                </strong>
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

      {/* My Enrollment Details Modal */}
      <Modal
        open={detailEnrollment !== null}
        onClose={() => setDetailEnrollment(null)}
        title={
          detailEnrollment
            ? `${detailEnrollment.courseCode} · ${pickLocalized(detailEnrollment.courseName, detailEnrollment.courseNameAr, language)}`
            : 'Enrollment Details'
        }
        subtitle={
          detailEnrollment
            ? `${detailEnrollment.semesterName} (${detailEnrollment.academicYearName})`
            : undefined
        }
        icon="bookOpen"
        size="md"
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDetailEnrollment(null)}>
            Close
          </button>
        }
      >
        {detailEnrollment && (
          <div className="space-y-3 text-sm">
            {detailEnrollment.courseDescription && (
              <p className="muted text-xs leading-relaxed">{detailEnrollment.courseDescription}</p>
            )}
            <div className="flex justify-between">
              <span className="muted">Status</span>
              {detailEnrollment.isWithdrawn ? (
                <span className="chip chip-danger text-xs">Withdrawn ({detailEnrollment.gradeSymbol || 'W'})</span>
              ) : (
                <span className="chip chip-primary text-xs">Active</span>
              )}
            </div>
            <div className="flex justify-between">
              <span className="muted">Department</span>
              <strong>
                {pickLocalized(detailEnrollment.departmentNameEn, detailEnrollment.departmentNameAr, language)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="muted">Lead Doctor</span>
              <strong>
                {detailEnrollment.doctorTitle ? `${detailEnrollment.doctorTitle} ` : ''}
                {pickLocalized(detailEnrollment.doctorNameEn, detailEnrollment.doctorNameAr, language)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="muted">Assigned Section</span>
              <strong>{detailEnrollment.sectionName || 'Not assigned yet'}</strong>
            </div>
            <div className="flex justify-between">
              <span className="muted">Teaching Assistant</span>
              <strong>
                {detailEnrollment.teachingAssistantId
                  ? pickLocalized(
                      detailEnrollment.teachingAssistantNameEn,
                      detailEnrollment.teachingAssistantNameAr,
                      language
                    )
                  : '—'}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="muted">Enrolled On</span>
              <span className="text-xs">{formatDateTimeLocalized(detailEnrollment.enrollmentDate, language)}</span>
            </div>
            <div className="flex justify-between">
              <span className="muted">Drop Ends</span>
              <span className="text-xs">{formatDateTimeLocalized(detailEnrollment.dropEnd, language)}</span>
            </div>
            <div className="flex justify-between">
              <span className="muted">Withdrawal Ends</span>
              <span className="text-xs">{formatDateTimeLocalized(detailEnrollment.withdrawalEnd, language)}</span>
            </div>

            {/* Phase 4 Cross-Phase: Scheduled Weekly Slots for this Enrollment */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-xs uppercase tracking-wide muted">
                  {language === 'ar' ? 'المواعيد الأسبوعية المجدولة' : 'Weekly Schedule Slots'}
                </span>
                <a href="#/student/timetable" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
                  {language === 'ar' ? 'عرض الجدول الكامل' : 'Full Timetable'}
                </a>
              </div>
              {detailEnrollment.scheduleSlots && detailEnrollment.scheduleSlots.length > 0 ? (
                <div className="space-y-1.5">
                  {detailEnrollment.scheduleSlots.map(slot => (
                    <div
                      key={slot.timetableEntryId}
                      data-timetable-entry-id={slot.timetableEntryId}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`badge text-[10px] ${
                              slot.sessionType === 'Lecture' ? 'badge-primary' : 'badge-info'
                            }`}
                          >
                            {pickLocalized(slot.sessionTypeLabelEn, slot.sessionTypeLabelAr, language) ||
                              slot.sessionType}
                          </span>
                          <span className="font-semibold">
                            {getDayLabel(slot.dayOfWeek, language, slot.dayOfWeekAr)}
                          </span>
                        </div>
                        <div className="muted">
                          {pickLocalized(slot.roomName, slot.roomNameAr, language) || '—'}
                        </div>
                      </div>
                      <span className="font-mono font-medium whitespace-nowrap">
                        {formatTimeRange(slot.startTime, slot.endTime, language)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs muted">
                  {language === 'ar'
                    ? 'لم يتم جدولة حصص لهذا المقرر بعد.'
                    : 'No weekly timetable slots have been scheduled for this enrollment yet.'}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Drop vs. Withdraw Confirmation Modal */}
      <Modal
        open={actionModal !== null}
        onClose={() => !actionBusy && setActionModal(null)}
        title={actionModal?.kind === 'drop' ? 'Drop Course' : 'Withdraw From Course (Grade W)'}
        subtitle={
          actionModal?.kind === 'drop'
            ? 'Dropping removes this course completely from your semester registration with no transcript mark.'
            : 'Withdrawing keeps the course on your record with grade "W". This action cannot be undone.'
        }
        icon="alertCircle"
        tone={actionModal?.kind === 'drop' ? 'danger' : 'warning'}
        size="sm"
        busy={actionBusy}
        footer={
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={actionBusy}
              onClick={() => setActionModal(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={`btn btn-sm ${actionModal?.kind === 'drop' ? 'btn-danger' : 'btn-primary'}`}
              disabled={actionBusy}
              onClick={() => void handleConfirmDropOrWithdraw()}
            >
              {actionBusy
                ? 'Processing…'
                : actionModal?.kind === 'drop'
                ? 'Confirm Drop'
                : 'Confirm Withdraw (W)'}
            </button>
          </div>
        }
      >
        {actionModal && (
          <div className="space-y-3">
            {actionError && (
              <div className="alert alert-danger" role="alert">
                <Icon name="alertCircle" size="sm" />
                <div className="space-y-1">
                  {actionErrorCodes.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {actionErrorCodes.map(code => (
                        <span key={code} className="badge badge-danger text-[10px] font-mono">
                          {code} · {getPhase4CodeLabel(code, language)}
                        </span>
                      ))}
                    </div>
                  )}
                  <p>{actionError}</p>
                </div>
              </div>
            )}
            <p className="text-sm">
              Are you sure you want to {actionModal.kind === 'drop' ? 'drop' : 'withdraw from'}{' '}
              <strong>
                {actionModal.courseCode} — {actionModal.courseName}
              </strong>
              ?
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
