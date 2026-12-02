/**
 * Enrollments Service — Phase 3 (7 Confirmed Swagger Endpoints)
 *
 * Admin (5):
 * - GET    /api/admin/enrollments
 * - POST   /api/admin/enrollments
 * - DELETE /api/admin/enrollments/{id}
 * - POST   /api/admin/enrollments/{id}/withdraw
 * - PUT    /api/admin/enrollments/{id}/section
 *
 * Student Self-Service (2):
 * - GET    /api/students/me/enrollments
 * - GET    /api/students/me/enrollments/{id}
 */

import { apiClient, ApiError } from './apiClient';
import { ADMIN_ENDPOINTS, STUDENT_ME_ENDPOINTS } from './endpoints';
import type {
  AdminEnrollmentListItemDtoPagedResult,
  AdminEnrollStudentRequest,
  ChangeEnrollmentSectionRequest,
  ChangeEnrollmentSectionResponseDto,
  DropResponseDto,
  EnrollResponseDto,
  MyEnrollmentDto,
  MyEnrollmentListItemDtoPagedResult,
  WithdrawResponseDto,
} from '../types/api/swagger.types';

export interface AdminEnrollmentsQuery {
  SemesterId?: number;
  CourseOfferingId?: number;
  StudentId?: number;
  SectionId?: number;
  DepartmentId?: number;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface MyEnrollmentsQuery {
  SemesterId?: number;
  Page?: number;
  PageSize?: number;
}

export const enrollmentService = {
  // ---------------- Admin Enrollments (5) ----------------
  admin: {
    async list(params?: AdminEnrollmentsQuery): Promise<AdminEnrollmentListItemDtoPagedResult> {
      const data = await apiClient.get<AdminEnrollmentListItemDtoPagedResult | null>(
        ADMIN_ENDPOINTS.ENROLLMENTS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async enroll(payload: AdminEnrollStudentRequest): Promise<{ data: EnrollResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<EnrollResponseDto>(ADMIN_ENDPOINTS.ENROLLMENTS, payload);
      if (!env.data) throw new ApiError(env.message || 'Enrollment failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Student enrolled.' };
    },

    async drop(id: number): Promise<{ data: DropResponseDto; message: string }> {
      const env = await apiClient.deleteEnvelope<DropResponseDto>(ADMIN_ENDPOINTS.ENROLLMENT_BY_ID(id));
      if (!env.data) throw new ApiError(env.message || 'Drop failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Enrollment dropped.' };
    },

    async withdraw(id: number): Promise<{ data: WithdrawResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<WithdrawResponseDto>(ADMIN_ENDPOINTS.ENROLLMENT_WITHDRAW(id));
      if (!env.data) throw new ApiError(env.message || 'Withdrawal failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Enrollment withdrawn (W).' };
    },

    async changeSection(
      id: number,
      payload: ChangeEnrollmentSectionRequest
    ): Promise<{ data: ChangeEnrollmentSectionResponseDto; message: string }> {
      const env = await apiClient.putEnvelope<ChangeEnrollmentSectionResponseDto>(
        ADMIN_ENDPOINTS.ENROLLMENT_SECTION(id),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to update section assignment.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Section updated.' };
    },
  },

  // ---------------- Student Self-Service My Enrollments (2) ----------------
  student: {
    async listMine(params?: MyEnrollmentsQuery): Promise<MyEnrollmentListItemDtoPagedResult> {
      const data = await apiClient.get<MyEnrollmentListItemDtoPagedResult | null>(
        STUDENT_ME_ENDPOINTS.ENROLLMENTS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async getMineById(id: number): Promise<MyEnrollmentDto> {
      const data = await apiClient.get<MyEnrollmentDto | null>(STUDENT_ME_ENDPOINTS.ENROLLMENT_BY_ID(id));
      if (!data) throw new ApiError('Enrollment not found.', 404);
      return data;
    },
  },
};
