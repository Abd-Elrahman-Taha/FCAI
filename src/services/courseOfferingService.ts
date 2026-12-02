/**
 * Course Offerings Service — Phase 3 (16 Confirmed Swagger Endpoints)
 *
 * Admin (7):
 * - GET    /api/admin/course-offerings
 * - POST   /api/admin/course-offerings
 * - GET    /api/admin/course-offerings/{id}
 * - PUT    /api/admin/course-offerings/{id}
 * - DELETE /api/admin/course-offerings/{id}
 * - PUT    /api/admin/course-offerings/{id}/doctor
 * - GET    /api/admin/course-offerings/{id}/students
 *
 * Doctor (3):
 * - GET    /api/doctor/course-offerings
 * - GET    /api/doctor/course-offerings/{id}
 * - GET    /api/doctor/course-offerings/{id}/students
 *
 * Student (6):
 * - GET    /api/course-offerings
 * - GET    /api/course-offerings/{id}
 * - GET    /api/course-offerings/{id}/check
 * - POST   /api/course-offerings/{id}/enroll
 * - DELETE /api/course-offerings/{id}/enroll
 * - POST   /api/course-offerings/{id}/withdraw
 */

import { apiClient, ApiError } from './apiClient';
import { ADMIN_ENDPOINTS, DOCTOR_ME_ENDPOINTS, STUDENT_OFFERING_ENDPOINTS } from './endpoints';
import type {
  AssignDoctorRequest,
  CourseOfferingDto,
  CourseOfferingListItemDto,
  CourseOfferingListItemDtoPagedResult,
  CreateCourseOfferingRequest,
  DoctorOfferingDto,
  DropResponseDto,
  EnrollmentCheckResultDto,
  EnrollResponseDto,
  OfferingStudentDtoPagedResult,
  RegistrationOfferingDto,
  RegistrationOfferingListItemDtoPagedResult,
  UpdateCourseOfferingRequest,
  WithdrawResponseDto,
} from '../types/api/swagger.types';

export interface AdminCourseOfferingsQuery {
  AcademicYearId?: number;
  SemesterId?: number;
  CourseId?: number;
  DoctorId?: number;
  DepartmentId?: number;
  TargetDepartmentId?: number;
  TargetLevel?: number;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface OfferingStudentsQuery {
  SectionId?: number;
  UnassignedOnly?: boolean;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface DoctorCourseOfferingsQuery {
  SemesterId?: number;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface StudentCourseOfferingsQuery {
  SemesterId?: number;
  Search?: string;
  DepartmentId?: number;
  Level?: number;
  Page?: number;
  PageSize?: number;
}

export const courseOfferingService = {
  // ---------------- Admin Course Offerings (7) ----------------
  admin: {
    async list(params?: AdminCourseOfferingsQuery): Promise<CourseOfferingListItemDtoPagedResult> {
      const data = await apiClient.get<
        CourseOfferingListItemDtoPagedResult | CourseOfferingListItemDto[] | null
      >(
        ADMIN_ENDPOINTS.COURSE_OFFERINGS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      if (Array.isArray(data)) {
        return {
          items: data,
          meta: { pageIndex: 1, pageSize: data.length, totalCount: data.length, totalPages: 1 },
        };
      }
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    /** Loads all offerings safely using 50-item pages (never exceeds backend PageSize limits) */
    async listAllOptions(semesterId?: number): Promise<CourseOfferingListItemDto[]> {
      const first = await courseOfferingService.admin.list({
        SemesterId: semesterId,
        Page: 1,
        PageSize: 50,
      });
      const collected = [...(first.items ?? [])];
      const totalPages = Math.min(first.meta?.totalPages ?? 1, 5);
      if (totalPages > 1) {
        const rest = await Promise.allSettled(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            courseOfferingService.admin.list({
              SemesterId: semesterId,
              Page: i + 2,
              PageSize: 50,
            })
          )
        );
        for (const r of rest) {
          if (r.status === 'fulfilled' && r.value.items) {
            collected.push(...r.value.items);
          }
        }
      }
      return collected;
    },

    async getById(id: number): Promise<CourseOfferingDto> {
      const data = await apiClient.get<CourseOfferingDto | null>(ADMIN_ENDPOINTS.COURSE_OFFERING_BY_ID(id));
      if (!data) throw new ApiError('Course offering not found.', 404);
      return data;
    },

    async create(payload: CreateCourseOfferingRequest): Promise<{ data: CourseOfferingDto; message: string }> {
      const env = await apiClient.postEnvelope<CourseOfferingDto>(ADMIN_ENDPOINTS.COURSE_OFFERINGS, payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to create course offering.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Course offering created.' };
    },

    async update(
      id: number,
      payload: UpdateCourseOfferingRequest
    ): Promise<{ data: CourseOfferingDto; message: string }> {
      const env = await apiClient.putEnvelope<CourseOfferingDto>(ADMIN_ENDPOINTS.COURSE_OFFERING_BY_ID(id), payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to update course offering.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Course offering updated.' };
    },

    async remove(id: number): Promise<string> {
      const env = await apiClient.deleteEnvelope<unknown>(ADMIN_ENDPOINTS.COURSE_OFFERING_BY_ID(id));
      return env.message || 'Course offering deleted.';
    },

    async assignDoctor(
      id: number,
      payload: AssignDoctorRequest
    ): Promise<{ data: CourseOfferingDto; message: string }> {
      const env = await apiClient.putEnvelope<CourseOfferingDto>(
        ADMIN_ENDPOINTS.COURSE_OFFERING_DOCTOR(id),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to assign doctor.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Doctor updated.' };
    },

    async getStudents(id: number, params?: OfferingStudentsQuery): Promise<OfferingStudentDtoPagedResult> {
      const data = await apiClient.get<OfferingStudentDtoPagedResult | null>(
        ADMIN_ENDPOINTS.COURSE_OFFERING_STUDENTS(id),
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },
  },

  // ---------------- Doctor Course Offerings (3) ----------------
  doctor: {
    async list(params?: DoctorCourseOfferingsQuery): Promise<CourseOfferingListItemDtoPagedResult> {
      const data = await apiClient.get<CourseOfferingListItemDtoPagedResult | null>(
        DOCTOR_ME_ENDPOINTS.COURSE_OFFERINGS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async getById(id: number): Promise<DoctorOfferingDto> {
      const data = await apiClient.get<DoctorOfferingDto | null>(DOCTOR_ME_ENDPOINTS.COURSE_OFFERING_BY_ID(id));
      if (!data) throw new ApiError('Course offering not found.', 404);
      return data;
    },

    async getStudents(id: number, params?: OfferingStudentsQuery): Promise<OfferingStudentDtoPagedResult> {
      const data = await apiClient.get<OfferingStudentDtoPagedResult | null>(
        DOCTOR_ME_ENDPOINTS.COURSE_OFFERING_STUDENTS(id),
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },
  },

  // ---------------- Student Course Offerings & Registration (6) ----------------
  student: {
    async list(params?: StudentCourseOfferingsQuery): Promise<RegistrationOfferingListItemDtoPagedResult> {
      const data = await apiClient.get<RegistrationOfferingListItemDtoPagedResult | null>(
        STUDENT_OFFERING_ENDPOINTS.LIST,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async getById(id: number): Promise<RegistrationOfferingDto> {
      const data = await apiClient.get<RegistrationOfferingDto | null>(STUDENT_OFFERING_ENDPOINTS.BY_ID(id));
      if (!data) throw new ApiError('Course offering not found.', 404);
      return data;
    },

    async checkEligibility(id: number): Promise<EnrollmentCheckResultDto> {
      const data = await apiClient.get<EnrollmentCheckResultDto | null>(STUDENT_OFFERING_ENDPOINTS.CHECK(id));
      if (!data) throw new ApiError('Eligibility check response was empty.', 500);
      return data;
    },

    async enroll(id: number): Promise<{ data: EnrollResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<EnrollResponseDto>(STUDENT_OFFERING_ENDPOINTS.ENROLL(id));
      if (!env.data) throw new ApiError(env.message || 'Enrollment failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Enrolled successfully.' };
    },

    async drop(id: number): Promise<{ data: DropResponseDto; message: string }> {
      const env = await apiClient.deleteEnvelope<DropResponseDto>(STUDENT_OFFERING_ENDPOINTS.ENROLL(id));
      if (!env.data) throw new ApiError(env.message || 'Drop failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Course dropped.' };
    },

    async withdraw(id: number): Promise<{ data: WithdrawResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<WithdrawResponseDto>(STUDENT_OFFERING_ENDPOINTS.WITHDRAW(id));
      if (!env.data) throw new ApiError(env.message || 'Withdrawal failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Withdrawn with grade W.' };
    },
  },
};
