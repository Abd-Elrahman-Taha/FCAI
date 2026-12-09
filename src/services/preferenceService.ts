/**
 * Faculty Availability Preferences Service — Phase 4 Module B (6 Confirmed Swagger Endpoints)
 *
 * Doctor / Teaching Assistant Self-Service (2):
 * - GET /api/preferences/me
 * - PUT /api/preferences/me
 *
 * Admin Preferences Oversight & Manual Entry (4):
 * - GET /api/admin/preferences
 * - GET /api/admin/preferences/status
 * - GET /api/admin/preferences/{userId}
 * - PUT /api/admin/preferences/{userId}
 */

import { apiClient, ApiError } from './apiClient';
import { ADMIN_ENDPOINTS, PREFERENCES_ME_ENDPOINTS } from './endpoints';
import type {
  AdminMemberPreferencesDetailDto,
  AdminMemberPreferencesListItemDtoPagedResult,
  AdminUpsertPreferencesRequest,
  MyPreferencesDto,
  PreferenceStatusSummaryDto,
  SubmitMyPreferencesRequest,
} from '../types/api/phase4.types';

export interface AdminPreferencesQuery {
  SemesterId?: number;
  Role?: string;
  DepartmentId?: number;
  DayOfWeek?: string;
  Search?: string;
  Page?: number;
  PageSize?: number;
}

export interface AdminPreferencesStatusQuery {
  SemesterId?: number;
  Role?: string;
  DepartmentId?: number;
  SubmissionStatus?: string;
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

export const preferenceService = {
  // ---------------- Doctor / TA Self-Service (2) ----------------
  me: {
    async get(semesterId?: number): Promise<{ data: MyPreferencesDto; message: string }> {
      const env = await apiClient.getEnvelope<MyPreferencesDto>(
        PREFERENCES_ME_ENDPOINTS.ME,
        semesterId !== undefined ? { semesterId } : undefined
      );
      if (!env.data) throw new ApiError(env.message || 'Preferences unavailable.', 404, env.errors, env);
      return { data: env.data, message: env.message || '' };
    },

    async submit(payload: SubmitMyPreferencesRequest): Promise<{ data: MyPreferencesDto; message: string }> {
      const env = await apiClient.putEnvelope<MyPreferencesDto>(PREFERENCES_ME_ENDPOINTS.ME, payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to save preferences.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Preferences saved.' };
    },
  },

  // ---------------- Admin Preferences Dashboard (4) ----------------
  admin: {
    async list(params?: AdminPreferencesQuery): Promise<AdminMemberPreferencesListItemDtoPagedResult> {
      const data = await apiClient.get<AdminMemberPreferencesListItemDtoPagedResult | null>(
        ADMIN_ENDPOINTS.PREFERENCES,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: EMPTY_META };
    },

    async getStatus(params?: AdminPreferencesStatusQuery): Promise<PreferenceStatusSummaryDto> {
      const data = await apiClient.get<PreferenceStatusSummaryDto | null>(
        ADMIN_ENDPOINTS.PREFERENCES_STATUS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      if (!data) throw new ApiError('Preference status summary not found.', 404);
      return data;
    },

    async getByUserId(userId: number, semesterId?: number): Promise<AdminMemberPreferencesDetailDto> {
      const data = await apiClient.get<AdminMemberPreferencesDetailDto | null>(
        ADMIN_ENDPOINTS.PREFERENCE_BY_USER_ID(userId),
        semesterId !== undefined ? { semesterId } : undefined
      );
      if (!data) throw new ApiError('Faculty preferences not found.', 404);
      return data;
    },

    async upsertByUserId(
      userId: number,
      payload: AdminUpsertPreferencesRequest
    ): Promise<{ data: AdminMemberPreferencesDetailDto; message: string }> {
      const env = await apiClient.putEnvelope<AdminMemberPreferencesDetailDto>(
        ADMIN_ENDPOINTS.PREFERENCE_BY_USER_ID(userId),
        payload
      );
      if (!env.data) throw new ApiError(env.message || 'Failed to update preferences.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Preferences saved.' };
    },
  },
};
