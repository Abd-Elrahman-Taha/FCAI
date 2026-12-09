/**
 * Physical Rooms Service — Phase 4 Module A (10 Confirmed Swagger Endpoints)
 *
 * Lecture Halls (5):
 * - GET    /api/admin/lecture-halls
 * - POST   /api/admin/lecture-halls
 * - GET    /api/admin/lecture-halls/{id}
 * - PUT    /api/admin/lecture-halls/{id}
 * - DELETE /api/admin/lecture-halls/{id}
 *
 * Section Rooms (5):
 * - GET    /api/admin/section-rooms
 * - POST   /api/admin/section-rooms
 * - GET    /api/admin/section-rooms/{id}
 * - PUT    /api/admin/section-rooms/{id}
 * - DELETE /api/admin/section-rooms/{id}
 */

import { apiClient, ApiError } from './apiClient';
import { ADMIN_ENDPOINTS } from './endpoints';
import type {
  CreateLectureHallRequest,
  CreateSectionRoomRequest,
  LectureHallDto,
  LectureHallListItemDto,
  LectureHallListItemDtoPagedResult,
  SectionRoomDto,
  SectionRoomListItemDto,
  SectionRoomListItemDtoPagedResult,
  UpdateLectureHallRequest,
  UpdateSectionRoomRequest,
} from '../types/api/phase4.types';

export interface RoomsQuery {
  IsActive?: boolean;
  MinCapacity?: number;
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

export const roomService = {
  lectureHalls: {
    async list(params?: RoomsQuery): Promise<LectureHallListItemDtoPagedResult> {
      const data = await apiClient.get<LectureHallListItemDtoPagedResult | null>(
        ADMIN_ENDPOINTS.LECTURE_HALLS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: EMPTY_META };
    },

    /** Loads all lecture halls safely via 50-item pages for dropdown selectors */
    async listAllOptions(onlyActive?: boolean): Promise<LectureHallListItemDto[]> {
      const first = await roomService.lectureHalls.list({
        IsActive: onlyActive ? true : undefined,
        Page: 1,
        PageSize: 50,
      });
      const items = [...(first.items ?? [])];
      const totalPages = Math.min(first.meta?.totalPages ?? 1, 5);
      if (totalPages > 1) {
        const rest = await Promise.allSettled(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            roomService.lectureHalls.list({
              IsActive: onlyActive ? true : undefined,
              Page: i + 2,
              PageSize: 50,
            })
          )
        );
        for (const r of rest) {
          if (r.status === 'fulfilled' && r.value.items) items.push(...r.value.items);
        }
      }
      return items;
    },

    async getById(id: number): Promise<LectureHallDto> {
      const data = await apiClient.get<LectureHallDto | null>(ADMIN_ENDPOINTS.LECTURE_HALL_BY_ID(id));
      if (!data) throw new ApiError('Lecture hall not found.', 404);
      return data;
    },

    async create(payload: CreateLectureHallRequest): Promise<{ data: LectureHallDto; message: string }> {
      const env = await apiClient.postEnvelope<LectureHallDto>(ADMIN_ENDPOINTS.LECTURE_HALLS, payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to create lecture hall.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Lecture hall created.' };
    },

    async update(id: number, payload: UpdateLectureHallRequest): Promise<{ data: LectureHallDto; message: string }> {
      const env = await apiClient.putEnvelope<LectureHallDto>(ADMIN_ENDPOINTS.LECTURE_HALL_BY_ID(id), payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to update lecture hall.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Lecture hall updated.' };
    },

    async remove(id: number): Promise<string> {
      const env = await apiClient.deleteEnvelope<unknown>(ADMIN_ENDPOINTS.LECTURE_HALL_BY_ID(id));
      return env.message || 'Lecture hall deleted.';
    },
  },

  sectionRooms: {
    async list(params?: RoomsQuery): Promise<SectionRoomListItemDtoPagedResult> {
      const data = await apiClient.get<SectionRoomListItemDtoPagedResult | null>(
        ADMIN_ENDPOINTS.SECTION_ROOMS,
        params as Record<string, string | number | boolean | null | undefined>
      );
      return data ?? { items: [], meta: EMPTY_META };
    },

    /** Loads all section rooms safely via 50-item pages for dropdown selectors */
    async listAllOptions(onlyActive?: boolean): Promise<SectionRoomListItemDto[]> {
      const first = await roomService.sectionRooms.list({
        IsActive: onlyActive ? true : undefined,
        Page: 1,
        PageSize: 50,
      });
      const items = [...(first.items ?? [])];
      const totalPages = Math.min(first.meta?.totalPages ?? 1, 5);
      if (totalPages > 1) {
        const rest = await Promise.allSettled(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            roomService.sectionRooms.list({
              IsActive: onlyActive ? true : undefined,
              Page: i + 2,
              PageSize: 50,
            })
          )
        );
        for (const r of rest) {
          if (r.status === 'fulfilled' && r.value.items) items.push(...r.value.items);
        }
      }
      return items;
    },

    async getById(id: number): Promise<SectionRoomDto> {
      const data = await apiClient.get<SectionRoomDto | null>(ADMIN_ENDPOINTS.SECTION_ROOM_BY_ID(id));
      if (!data) throw new ApiError('Section room not found.', 404);
      return data;
    },

    async create(payload: CreateSectionRoomRequest): Promise<{ data: SectionRoomDto; message: string }> {
      const env = await apiClient.postEnvelope<SectionRoomDto>(ADMIN_ENDPOINTS.SECTION_ROOMS, payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to create section room.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Section room created.' };
    },

    async update(id: number, payload: UpdateSectionRoomRequest): Promise<{ data: SectionRoomDto; message: string }> {
      const env = await apiClient.putEnvelope<SectionRoomDto>(ADMIN_ENDPOINTS.SECTION_ROOM_BY_ID(id), payload);
      if (!env.data) throw new ApiError(env.message || 'Failed to update section room.', 500, env.errors, env);
      return { data: env.data, message: env.message || 'Section room updated.' };
    },

    async remove(id: number): Promise<string> {
      const env = await apiClient.deleteEnvelope<unknown>(ADMIN_ENDPOINTS.SECTION_ROOM_BY_ID(id));
      return env.message || 'Section room deleted.';
    },
  },
};
