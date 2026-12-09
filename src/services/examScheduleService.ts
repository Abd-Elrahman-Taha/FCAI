/**
 * Official Exam Schedules & Committees Service — Phase 4 Module E (12 Confirmed Swagger Endpoints)
 *
 * Admin Exam Management (10):
 * - GET    /api/admin/exam-schedules
 * - POST   /api/admin/exam-schedules
 * - GET    /api/admin/exam-schedules/{id}
 * - PUT    /api/admin/exam-schedules/{id}
 * - DELETE /api/admin/exam-schedules/{id}
 * - POST   /api/admin/exam-schedules/{id}/distribute
 * - GET    /api/admin/exam-schedules/{id}/committees/{committeeId}/students
 * - GET    /api/admin/exam-schedules/{id}/committees/{committeeId}/print-sheet
 * - PUT    /api/admin/exam-schedules/{id}/students/{enrollmentId}/committee
 * - POST   /api/admin/semesters/{semesterId}/exam-schedules/publish
 *
 * Student Personal Exam Schedule (1):
 * - GET    /api/students/me/exam-schedule
 *
 * Doctor Personal Exam Schedule (1):
 * - GET    /api/doctors/me/exam-schedule
 */

import { apiClient, ApiError } from './apiClient';
import {
  ADMIN_ENDPOINTS,
  DOCTOR_ME_ENDPOINTS,
  STUDENT_ME_ENDPOINTS,
} from './endpoints';
import type {
  CreateOfficialExamRequest,
  DistributeExamCommitteesRequest,
  DistributeExamCommitteesResultDto,
  DoctorExamScheduleDto,
  ExamCommitteePrintSheetDto,
  ExamCommitteeStudentDtoPagedResult,
  ExamDeliveryMode,
  MoveExamStudentCommitteeRequest,
  MoveExamStudentCommitteeResponseDto,
  OfficialExamScheduleDto,
  OfficialExamScheduleListItemDtoPagedResult,
  OfficialExamType,
  PublishExamSchedulesRequest,
  PublishExamSchedulesResponseDto,
  SaveOfficialExamResultDto,
  StudentExamScheduleDto,
  UpdateOfficialExamRequest,
} from '../types/api/phase4.types';

export interface AdminExamSchedulesQuery {
  SemesterId?: number;
  ExamType?: OfficialExamType;
  DeliveryMode?: ExamDeliveryMode;
  CourseOfferingId?: number;
  ExamDate?: string;
  IsPublished?: boolean;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface CommitteeStudentsQuery {
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface PersonalExamScheduleQuery {
  SemesterId?: number;
  ExamType?: OfficialExamType;
}

const EMPTY_META = {
  pageIndex: 1,
  pageSize: 20,
  totalCount: 0,
  totalPages: 0,
  hasPreviousPage: false,
  hasNextPage: false,
};

export const examScheduleService = {
  // ---------------- Admin Official Exam Management (10) ----------------
  admin: {
    async list(params?: AdminExamSchedulesQuery): Promise<OfficialExamScheduleListItemDtoPagedResult> {
      const data = await apiClient.get<OfficialExamScheduleListItemDtoPagedResult | null>(
        ADMIN_ENDPOINTS.EXAM_SCHEDULES,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: EMPTY_META };
    },

    async getById(id: number): Promise<OfficialExamScheduleDto> {
      const data = await apiClient.get<OfficialExamScheduleDto | null>(ADMIN_ENDPOINTS.EXAM_SCHEDULE_BY_ID(id));
      if (!data) throw new ApiError('Official exam schedule not found.', 404);
      return data;
    },

    async create(
      payload: CreateOfficialExamRequest
    ): Promise<{ data: SaveOfficialExamResultDto; message: string }> {
      const env = await apiClient.postEnvelope<SaveOfficialExamResultDto>(ADMIN_ENDPOINTS.EXAM_SCHEDULES, payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to create exam schedule.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Exam schedule created.' };
    },

    async update(
      id: number,
      payload: UpdateOfficialExamRequest
    ): Promise<{ data: SaveOfficialExamResultDto; message: string }> {
      const env = await apiClient.putEnvelope<SaveOfficialExamResultDto>(
        ADMIN_ENDPOINTS.EXAM_SCHEDULE_BY_ID(id),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to update exam schedule.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Exam schedule updated.' };
    },

    async remove(id: number): Promise<string> {
      const env = await apiClient.deleteEnvelope<unknown>(ADMIN_ENDPOINTS.EXAM_SCHEDULE_BY_ID(id));
      return env.message || 'Exam schedule deleted.';
    },

    async distribute(
      id: number,
      payload: DistributeExamCommitteesRequest
    ): Promise<{ data: DistributeExamCommitteesResultDto; message: string }> {
      const env = await apiClient.postEnvelope<DistributeExamCommitteesResultDto>(
        ADMIN_ENDPOINTS.EXAM_SCHEDULE_DISTRIBUTE(id),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Distribution failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Students distributed across committees.' };
    },

    async getCommitteeStudents(
      id: number,
      committeeId: number,
      params?: CommitteeStudentsQuery
    ): Promise<ExamCommitteeStudentDtoPagedResult> {
      const data = await apiClient.get<ExamCommitteeStudentDtoPagedResult | null>(
        ADMIN_ENDPOINTS.EXAM_SCHEDULE_COMMITTEE_STUDENTS(id, committeeId),
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: EMPTY_META };
    },

    async getCommitteePrintSheet(id: number, committeeId: number): Promise<ExamCommitteePrintSheetDto> {
      const data = await apiClient.get<ExamCommitteePrintSheetDto | null>(
        ADMIN_ENDPOINTS.EXAM_SCHEDULE_COMMITTEE_PRINT_SHEET(id, committeeId)
      );
      if (!data) throw new ApiError('Committee print sheet not found.', 404);
      return data;
    },

    async moveStudentCommittee(
      id: number,
      enrollmentId: number,
      payload: MoveExamStudentCommitteeRequest
    ): Promise<{ data: MoveExamStudentCommitteeResponseDto; message: string }> {
      const env = await apiClient.putEnvelope<MoveExamStudentCommitteeResponseDto>(
        ADMIN_ENDPOINTS.EXAM_SCHEDULE_MOVE_STUDENT_COMMITTEE(id, enrollmentId),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to move student committee.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Student committee updated.' };
    },

    async publishBySemester(
      semesterId: number,
      payload: PublishExamSchedulesRequest
    ): Promise<{ data: PublishExamSchedulesResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<PublishExamSchedulesResponseDto>(
        ADMIN_ENDPOINTS.SEMESTER_EXAM_SCHEDULES_PUBLISH(semesterId),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Publish operation failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Publication status updated.' };
    },
  },

  // ---------------- Student Personal Exam Schedule (1) ----------------
  student: {
    async getMine(params?: PersonalExamScheduleQuery): Promise<StudentExamScheduleDto> {
      const data = await apiClient.get<StudentExamScheduleDto | null>(
        STUDENT_ME_ENDPOINTS.EXAM_SCHEDULE,
        params as Record<string, string | number | boolean | null | undefined>
      );
      if (!data) throw new ApiError('Student exam schedule not available.', 404);
      return data;
    },
  },

  // ---------------- Doctor Personal Exam Schedule (1) ----------------
  doctor: {
    async getMine(params?: PersonalExamScheduleQuery): Promise<DoctorExamScheduleDto> {
      const data = await apiClient.get<DoctorExamScheduleDto | null>(
        DOCTOR_ME_ENDPOINTS.EXAM_SCHEDULE,
        params as Record<string, string | number | boolean | null | undefined>
      );
      if (!data) throw new ApiError('Doctor exam schedule not available.', 404);
      return data;
    },
  },
};
