/**
 * Semesters Service — Active Semester (All Authenticated Roles) & Admin Semesters (11 endpoints)
 *
 * - GET  /api/semesters/active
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

import { apiClient, ApiError } from './apiClient';
import { ADMIN_ENDPOINTS, SEMESTER_ENDPOINTS } from './endpoints';
import type { AcademicYear, ActiveSemester, SemesterSummary } from '../types/api/academic.types';
import type {
  CalculateLevelsRequest,
  CalculateLevelsResultDto,
  CreateSemesterRequest,
  RegistrationSummaryDto,
  SemesterDto,
  SetDropPeriodRequest,
  SetWindowRequest,
  UpdateSemesterRequest,
} from '../types/api/swagger.types';

export interface SemesterOptionItem extends SemesterSummary {
  academicYearId: number;
  academicYearName: string;
}

export const semesterService = {
  /** GET /api/semesters/active — returns null strictly on 404 */
  async getActive(): Promise<ActiveSemester | null> {
    try {
      const data = await apiClient.get<ActiveSemester | null>(SEMESTER_ENDPOINTS.ACTIVE);
      return data ?? null;
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  /** GET /api/admin/semesters?yearId={yearId} */
  async getAll(yearId?: number): Promise<SemesterDto[]> {
    const data = await apiClient.get<SemesterDto[] | null>(
      ADMIN_ENDPOINTS.SEMESTERS,
      yearId !== undefined ? { yearId } : undefined
    );
    return Array.isArray(data) ? data : [];
  },

  /**
   * Reliably loads all semesters across every academic year by querying
   * GET /api/admin/academic-years, GET /api/admin/semesters?yearId={id} per year,
   * and GET /api/semesters/active as fallback, deduplicated by semester ID.
   */
  async getAllAcrossYears(): Promise<{ years: AcademicYear[]; semesters: SemesterOptionItem[] }> {
    const byId = new Map<number, SemesterOptionItem>();
    let years: AcademicYear[] = [];

    try {
      const rawYears = await apiClient.get<AcademicYear[] | null>(ADMIN_ENDPOINTS.ACADEMIC_YEARS);
      if (Array.isArray(rawYears)) {
        years = rawYears.map(y => ({
          ...y,
          semesters: Array.isArray(y.semesters) ? y.semesters : [],
        }));
      }
    } catch {
      years = [];
    }

    // 1. Seed from nested year.semesters
    for (const y of years) {
      for (const s of y.semesters) {
        if (s && typeof s.id === 'number') {
          byId.set(s.id, { ...s, academicYearId: y.id, academicYearName: y.name });
        }
      }
    }

    // 2. Also fetch GET /api/admin/semesters?yearId={id} per year (authoritative semester list)
    if (years.length > 0) {
      const perYear = await Promise.allSettled(
        years.map(async y => {
          const list = await semesterService.getAll(y.id);
          return { year: y, list };
        })
      );
      for (const r of perYear) {
        if (r.status === 'fulfilled') {
          for (const s of r.value.list) {
            byId.set(s.id, {
              id: s.id,
              name: s.name || `Semester #${s.id}`,
              semesterType: s.semesterType,
              startDate: s.startDate,
              endDate: s.endDate,
              isActive: s.isActive,
              academicYearId: s.academicYearId || r.value.year.id,
              academicYearName: s.academicYearName || r.value.year.name,
            });
          }
        }
      }
    }

    // 3. Fallback: ensure active semester is always present if any exists
    try {
      const active = await semesterService.getActive();
      if (active && !byId.has(active.id)) {
        byId.set(active.id, {
          id: active.id,
          name: active.name,
          semesterType: active.semesterType,
          startDate: active.startDate,
          endDate: active.endDate,
          isActive: true,
          academicYearId: active.academicYearId,
          academicYearName: active.academicYearName,
        });
      }
    } catch {
      // ignore fallback errors
    }

    const semesters = [...byId.values()].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return (b.startDate || '').localeCompare(a.startDate || '');
    });

    return { years, semesters };
  },

  /** GET /api/admin/semesters/{id} */
  async getById(id: number): Promise<SemesterDto> {
    const data = await apiClient.get<SemesterDto | null>(ADMIN_ENDPOINTS.SEMESTER_BY_ID(id));
    if (!data) throw new ApiError('Semester not found.', 404);
    return data;
  },

  /** POST /api/admin/semesters */
  async create(payload: CreateSemesterRequest): Promise<{ data: SemesterDto; message: string }> {
    const env = await apiClient.postEnvelope<SemesterDto>(ADMIN_ENDPOINTS.SEMESTERS, payload);
    if (!env.data) throw new ApiError(env.message || 'Semester creation failed.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Semester created.' };
  },

  /** PUT /api/admin/semesters/{id} */
  async update(
    id: number,
    payload: UpdateSemesterRequest
  ): Promise<{ data: SemesterDto; message: string }> {
    const env = await apiClient.putEnvelope<SemesterDto>(ADMIN_ENDPOINTS.SEMESTER_BY_ID(id), payload);
    if (!env.data) throw new ApiError(env.message || 'Semester update failed.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Semester updated.' };
  },

  /** POST /api/admin/semesters/{id}/activate */
  async activate(id: number): Promise<{ data: ActiveSemester; message: string }> {
    const env = await apiClient.postEnvelope<ActiveSemester>(ADMIN_ENDPOINTS.SEMESTER_ACTIVATE(id));
    if (!env.data) throw new ApiError(env.message || 'Activation failed.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Semester activated.' };
  },

  /** PUT /api/admin/semesters/{id}/windows/registration */
  async setRegistrationWindow(
    id: number,
    payload: SetWindowRequest
  ): Promise<{ data: SemesterDto; message: string }> {
    const env = await apiClient.putEnvelope<SemesterDto>(
      ADMIN_ENDPOINTS.SEMESTER_WINDOW_REGISTRATION(id),
      payload
    );
    if (!env.data) throw new ApiError(env.message || 'Failed to set registration window.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Registration window updated.' };
  },

  /** PUT /api/admin/semesters/{id}/windows/drop */
  async setDropWindow(
    id: number,
    payload: SetDropPeriodRequest
  ): Promise<{ data: SemesterDto; message: string }> {
    const env = await apiClient.putEnvelope<SemesterDto>(
      ADMIN_ENDPOINTS.SEMESTER_WINDOW_DROP(id),
      payload
    );
    if (!env.data) throw new ApiError(env.message || 'Failed to set drop window.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Drop window updated.' };
  },

  /** PUT /api/admin/semesters/{id}/windows/withdrawal */
  async setWithdrawalWindow(
    id: number,
    payload: SetWindowRequest
  ): Promise<{ data: SemesterDto; message: string }> {
    const env = await apiClient.putEnvelope<SemesterDto>(
      ADMIN_ENDPOINTS.SEMESTER_WINDOW_WITHDRAWAL(id),
      payload
    );
    if (!env.data) throw new ApiError(env.message || 'Failed to set withdrawal window.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Withdrawal window updated.' };
  },

  /** PUT /api/admin/semesters/{id}/windows/preference */
  async setPreferenceWindow(
    id: number,
    payload: SetWindowRequest
  ): Promise<{ data: SemesterDto; message: string }> {
    const env = await apiClient.putEnvelope<SemesterDto>(
      ADMIN_ENDPOINTS.SEMESTER_WINDOW_PREFERENCE(id),
      payload
    );
    if (!env.data) throw new ApiError(env.message || 'Failed to set preference window.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Preference window updated.' };
  },

  /** POST /api/admin/semesters/{id}/calculate-levels */
  async calculateLevels(
    id: number,
    payload: CalculateLevelsRequest = { force: false }
  ): Promise<{ data: CalculateLevelsResultDto; message: string }> {
    const env = await apiClient.postEnvelope<CalculateLevelsResultDto>(
      ADMIN_ENDPOINTS.SEMESTER_CALCULATE_LEVELS(id),
      payload
    );
    if (!env.data) throw new ApiError(env.message || 'Level calculation failed.', 500, env.errors, env);
    return { data: env.data, message: env.message || 'Levels calculated.' };
  },

  /** GET /api/admin/semesters/{id}/registration-summary */
  async getRegistrationSummary(id: number): Promise<RegistrationSummaryDto> {
    const data = await apiClient.get<RegistrationSummaryDto | null>(
      ADMIN_ENDPOINTS.SEMESTER_REGISTRATION_SUMMARY(id)
    );
    if (!data) throw new ApiError('Registration summary not found.', 404);
    return data;
  },
};
