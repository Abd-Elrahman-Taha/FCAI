/**
 * Weekly Timetable Service — Phase 4 Modules C & D (8 Confirmed Swagger Endpoints)
 *
 * Admin Timetable Builder & Conflict Engine (5):
 * - GET    /api/admin/timetable
 * - POST   /api/admin/timetable-entries/validate
 * - POST   /api/admin/timetable-entries
 * - PUT    /api/admin/timetable-entries/{id}
 * - DELETE /api/admin/timetable-entries/{id}
 *
 * Personal Weekly Timetables (3):
 * - GET    /api/students/me/timetable
 * - GET    /api/doctors/me/timetable
 * - GET    /api/teaching-assistants/me/timetable
 */

import { apiClient, ApiError } from './apiClient';
import {
  ADMIN_ENDPOINTS,
  DOCTOR_ME_ENDPOINTS,
  STUDENT_ME_ENDPOINTS,
  TA_ME_ENDPOINTS,
} from './endpoints';
import type {
  CreateTimetableEntryRequest,
  SaveTimetableEntryResultDto,
  SessionType,
  TimetableEntryDtoPagedResult,
  TimetableValidationResultDto,
  UpdateTimetableEntryRequest,
  ValidateTimetableEntryRequest,
  WeeklyTimetableDto,
} from '../types/api/phase4.types';

export interface AdminTimetableQuery {
  SemesterId?: number;
  DepartmentId?: number;
  TargetLevel?: number;
  CourseOfferingId?: number;
  DoctorId?: number;
  TeachingAssistantId?: number;
  LectureHallId?: number;
  SectionRoomId?: number;
  SessionType?: SessionType;
  DayOfWeek?: string;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

const EMPTY_META = {
  pageIndex: 1,
  pageSize: 20,
  totalCount: 0,
  totalPages: 0,
  hasPreviousPage: false,
  hasNextPage: false,
};

export const timetableService = {
  // ---------------- Admin Timetable Builder (5) ----------------
  admin: {
    async list(params?: AdminTimetableQuery): Promise<TimetableEntryDtoPagedResult> {
      const data = await apiClient.get<TimetableEntryDtoPagedResult | null>(
        ADMIN_ENDPOINTS.TIMETABLE,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: EMPTY_META };
    },

    async validate(payload: ValidateTimetableEntryRequest): Promise<TimetableValidationResultDto> {
      const data = await apiClient.post<TimetableValidationResultDto | null>(
        ADMIN_ENDPOINTS.TIMETABLE_ENTRIES_VALIDATE,
        payload
      );
      if (!data) throw new ApiError('Timetable validation returned empty response.', 500);
      return data;
    },

    async create(
      payload: CreateTimetableEntryRequest
    ): Promise<{ data: SaveTimetableEntryResultDto; message: string }> {
      const env = await apiClient.postEnvelope<SaveTimetableEntryResultDto>(
        ADMIN_ENDPOINTS.TIMETABLE_ENTRIES,
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to create timetable entry.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Timetable entry created.' };
    },

    async update(
      id: number,
      payload: UpdateTimetableEntryRequest
    ): Promise<{ data: SaveTimetableEntryResultDto; message: string }> {
      const env = await apiClient.putEnvelope<SaveTimetableEntryResultDto>(
        ADMIN_ENDPOINTS.TIMETABLE_ENTRY_BY_ID(id),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to update timetable entry.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Timetable entry updated.' };
    },

    async remove(id: number): Promise<string> {
      const env = await apiClient.deleteEnvelope<unknown>(ADMIN_ENDPOINTS.TIMETABLE_ENTRY_BY_ID(id));
      return env.message || 'Timetable entry deleted.';
    },
  },

  // ---------------- Personal Weekly Timetables (3) ----------------
  student: {
    async getMine(semesterId?: number): Promise<WeeklyTimetableDto> {
      const data = await apiClient.get<WeeklyTimetableDto | null>(
        STUDENT_ME_ENDPOINTS.TIMETABLE,
        semesterId !== undefined ? { SemesterId: semesterId } : undefined
      );
      if (!data) throw new ApiError('Student timetable not available.', 404);
      return data;
    },
  },

  doctor: {
    async getMine(semesterId?: number): Promise<WeeklyTimetableDto> {
      const data = await apiClient.get<WeeklyTimetableDto | null>(
        DOCTOR_ME_ENDPOINTS.TIMETABLE,
        semesterId !== undefined ? { SemesterId: semesterId } : undefined
      );
      if (!data) throw new ApiError('Doctor timetable not available.', 404);
      return data;
    },
  },

  ta: {
    async getMine(semesterId?: number): Promise<WeeklyTimetableDto> {
      const data = await apiClient.get<WeeklyTimetableDto | null>(
        TA_ME_ENDPOINTS.TIMETABLE,
        semesterId !== undefined ? { SemesterId: semesterId } : undefined
      );
      if (!data) throw new ApiError('Teaching assistant timetable not available.', 404);
      return data;
    },
  },
};
