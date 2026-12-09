/**
 * Real Backend API Facade — All 208 Confirmed Swagger Endpoints (Phases 1–4)
 *
 * Single unified entry point exposing the shared API client, auth session,
 * and every Swagger-confirmed domain service. Zero mock fallbacks.
 */

import { config } from '../config/env';
import { apiClient, ApiError } from './apiClient';
import { authSession } from './authSession';
import { authService } from './authService';
import { academicYearService } from './academicYearService';
import { academicLevelService } from './academicLevelService';
import { semesterService } from './semesterService';
import { courseService } from './courseService';
import { departmentService } from './departmentService';
import { policyService } from './policyService';
import { curriculumService } from './curriculumService';
import { adminPeopleService } from './adminPeopleService';
import { profileService } from './profileService';
import { courseOfferingService } from './courseOfferingService';
import { enrollmentService } from './enrollmentService';
import { sectionService } from './sectionService';
import { roomService } from './roomService';
import { preferenceService } from './preferenceService';
import { timetableService } from './timetableService';
import { examScheduleService } from './examScheduleService';

export const api = {
  config,
  client: apiClient,
  session: authSession,
  auth: authService,
  academicYears: academicYearService,
  academicLevels: academicLevelService,
  semesters: semesterService,
  courses: courseService,
  departments: departmentService,
  policies: policyService,
  curriculum: curriculumService,
  people: adminPeopleService,
  profile: profileService,
  courseOfferings: courseOfferingService,
  enrollments: enrollmentService,
  sections: sectionService,
  rooms: roomService,
  preferences: preferenceService,
  timetable: timetableService,
  examSchedules: examScheduleService,
} as const;

export {
  ApiError,
  apiClient,
  authSession,
  authService,
  academicYearService,
  academicLevelService,
  semesterService,
  courseService,
  departmentService,
  policyService,
  curriculumService,
  adminPeopleService,
  profileService,
  courseOfferingService,
  enrollmentService,
  sectionService,
  roomService,
  preferenceService,
  timetableService,
  examScheduleService,
};

export default api;
