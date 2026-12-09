/**
 * Central API Request & Response Types Barrel
 *
 * Re-exports common envelopes, auth contracts, academic contracts,
 * and all 208 OpenAPI-confirmed Swagger DTOs & enums (Phases 1–4).
 */

export * from './api/common.types';
export * from './api/auth.types';
export * from './api/academic.types';
export * from './api/swagger.types';
export * from './api/phase4.types';
export type {
  CreateAcademicYearRequest,
  UpdateAcademicYearRequest,
  UpdateAcademicLevelsRequest,
} from './api/academic.types';
