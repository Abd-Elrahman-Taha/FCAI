/**
 * Sections Service — Phase 3 (12 Confirmed Swagger Endpoints)
 *
 * Admin & TA Section Operations (10):
 * - GET    /api/admin/sections
 * - POST   /api/admin/sections
 * - GET    /api/admin/sections/{id}
 * - PUT    /api/admin/sections/{id}
 * - DELETE /api/admin/sections/{id}
 * - PUT    /api/admin/sections/{id}/ta
 * - GET    /api/admin/sections/{id}/students
 * - POST   /api/admin/sections/{id}/students
 * - DELETE /api/admin/sections/{id}/students/{enrollmentId}
 * - POST   /api/admin/sections/swap
 *
 * TA Self-Service (2):
 * - GET    /api/teaching-assistants/me/sections
 * - GET    /api/teaching-assistants/me/sections/{id}/students
 */

import { apiClient, ApiError } from './apiClient';
import { ADMIN_ENDPOINTS, TA_ME_ENDPOINTS } from './endpoints';
import type {
  AddSectionStudentRequest,
  AssignSectionTaRequest,
  ChangeEnrollmentSectionResponseDto,
  CreateSectionRequest,
  CreateSectionResultDto,
  SectionDto,
  SectionListItemDtoPagedResult,
  SectionStudentDtoPagedResult,
  SwapSectionStudentsRequest,
  SwapSectionStudentsResponseDto,
  TaSectionDtoPagedResult,
  UpdateSectionRequest,
} from '../types/api/swagger.types';

export interface AdminSectionsQuery {
  SemesterId?: number;
  CourseOfferingId?: number;
  TeachingAssistantId?: number;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface SectionStudentsQuery {
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface TaSectionsQuery {
  SemesterId?: number;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export const sectionService = {
  // ---------------- Admin & Shared Section Operations (10) ----------------
  admin: {
    async list(params?: AdminSectionsQuery): Promise<SectionListItemDtoPagedResult> {
      const data = await apiClient.get<SectionListItemDtoPagedResult | null>(
        ADMIN_ENDPOINTS.SECTIONS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async getById(id: number): Promise<SectionDto> {
      const data = await apiClient.get<SectionDto | null>(ADMIN_ENDPOINTS.SECTION_BY_ID(id));
      if (!data) throw new ApiError('Section not found.', 404);
      return data;
    },

    async create(payload: CreateSectionRequest): Promise<{ data: CreateSectionResultDto; message: string }> {
      const env = await apiClient.postEnvelope<CreateSectionResultDto>(ADMIN_ENDPOINTS.SECTIONS, payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to create section.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Section created.' };
    },

    async update(id: number, payload: UpdateSectionRequest): Promise<{ data: SectionDto; message: string }> {
      const env = await apiClient.putEnvelope<SectionDto>(ADMIN_ENDPOINTS.SECTION_BY_ID(id), payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to update section.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Section updated.' };
    },

    async remove(id: number): Promise<string> {
      const env = await apiClient.deleteEnvelope<unknown>(ADMIN_ENDPOINTS.SECTION_BY_ID(id));
      return env.message || 'Section deleted.';
    },

    async assignTa(
      id: number,
      payload: AssignSectionTaRequest
    ): Promise<{ data: SectionDto; message: string }> {
      const env = await apiClient.putEnvelope<SectionDto>(ADMIN_ENDPOINTS.SECTION_TA(id), payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to assign Teaching Assistant.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Teaching Assistant updated.' };
    },

    async getStudents(id: number, params?: SectionStudentsQuery): Promise<SectionStudentDtoPagedResult> {
      const data = await apiClient.get<SectionStudentDtoPagedResult | null>(
        ADMIN_ENDPOINTS.SECTION_STUDENTS(id),
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async addStudent(
      id: number,
      payload: AddSectionStudentRequest
    ): Promise<{ data: ChangeEnrollmentSectionResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<ChangeEnrollmentSectionResponseDto>(
        ADMIN_ENDPOINTS.SECTION_STUDENTS(id),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to add student to section.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Student added to section.' };
    },

    async removeStudent(
      id: number,
      enrollmentId: number
    ): Promise<{ data: ChangeEnrollmentSectionResponseDto; message: string }> {
      const env = await apiClient.deleteEnvelope<ChangeEnrollmentSectionResponseDto>(
        ADMIN_ENDPOINTS.SECTION_STUDENT_BY_ENROLLMENT(id, enrollmentId)
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to remove student from section.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Student removed from section.' };
    },

    async swapStudents(
      payload: SwapSectionStudentsRequest
    ): Promise<{ data: SwapSectionStudentsResponseDto; message: string }> {
      const env = await apiClient.postEnvelope<SwapSectionStudentsResponseDto>(
        ADMIN_ENDPOINTS.SECTIONS_SWAP,
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Section swap failed.', 500, env.errors, env);
      return { data: env.data, message: env.message || env.data.message || 'Students swapped successfully.' };
    },
  },

  // ---------------- TA Self-Service Assigned Sections (2) ----------------
  ta: {
    async listMine(params?: TaSectionsQuery): Promise<TaSectionDtoPagedResult> {
      const data = await apiClient.get<TaSectionDtoPagedResult | null>(
        TA_ME_ENDPOINTS.SECTIONS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },

    async getMySectionStudents(id: number, params?: SectionStudentsQuery): Promise<SectionStudentDtoPagedResult> {
      const data = await apiClient.get<SectionStudentDtoPagedResult | null>(
        TA_ME_ENDPOINTS.SECTION_STUDENTS(id),
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: { pageIndex: 1, pageSize: 20, totalCount: 0, totalPages: 0 } };
    },
  },
};
