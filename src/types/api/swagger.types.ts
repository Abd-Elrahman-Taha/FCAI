/**
 * Auto-generated from https://fcaibsu.runasp.net/swagger/v1/swagger.json
 * Exact DTO & Enum contracts for all 136 confirmed Swagger endpoints.
 */

import type { PaginationMetadata } from './common.types';
import type { TimetableSlotSummaryDto } from './phase4.types';

export interface AcademicLevelDto {
  id: number;
  levelNumber: number;
  name: string | null;
  nameAr: string | null;
  fromCredits: number;
  toCredits: number;
  isLastLevel: boolean;
}

export interface AcademicLevelsDto {
  policyVersionId: number;
  policyTotalCredits: number;
  levels: AcademicLevelDto[] | null;
}

export type AcademicStatus = "Active" | "Suspended" | "Graduated" | "Withdrawn" | "Dismissed";

export interface AcademicYearDto {
  id: number;
  name: string | null;
  startDate: string;
  endDate: string;
  isActive: boolean;
  semesters: SemesterSummaryDto[] | null;
}

export interface ActivateGradeScaleResponse {
  version: GradeScaleVersionDto;
  retiredVersionId: number | null;
  warnings: string[] | null;
}

export interface ActiveSemesterDto {
  id: number;
  academicYearId: number;
  academicYearName: string | null;
  name: string | null;
  semesterType: SemesterType;
  startDate: string;
  endDate: string;
  windows: SemesterWindowsDto;
  serverTimeUtc: string;
}

export interface AdminDetailDto {
  id: number;
  username: string | null;
  email: string | null;
  fullNameAr: string | null;
  fullNameEn: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminListItemDto {
  id: number;
  username: string | null;
  email: string | null;
  fullNameAr: string | null;
  fullNameEn: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminListItemDtoPagedResult {
  items: AdminListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface AdminResetDoctorPasswordDto {
  newTemporaryPassword?: string | null;
}

export interface AdminResetEmployeePasswordDto {
  newTemporaryPassword?: string | null;
}

export interface AdminResetPasswordDto {
  newPassword?: string | null;
}

export interface AdminResetStudentPasswordDto {
  newTemporaryPassword?: string | null;
}

export interface AdminResetTeachingAssistantPasswordDto {
  newTemporaryPassword?: string | null;
}

export interface BulkResetResultDto {
  affectedStudentsCount: number;
  message?: string | null;
}

export interface BulkResetStudentsPasswordDto {
  newTemporaryPassword?: string | null;
  departmentId?: number | null;
  admissionYear?: number | null;
}

export interface CalculateLevelsRequest {
  force: boolean;
  studentIds?: number[] | null;
}

export interface CalculateLevelsResultDto {
  semesterId: number;
  semesterName?: string | null;
  totalStudentsProcessed: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  failures?: StudentLevelCalculationFailureDto[] | null;
}

export interface ChangePasswordDto {
  currentPassword: string | null;
  newPassword: string | null;
  confirmNewPassword: string | null;
}

export interface CourseCatalogItemDto {
  id: number;
  code: string | null;
  name: string | null;
  nameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentName: string | null;
  departmentNameAr?: string | null;
  groupCode: string | null;
  groupName: string | null;
  groupNameAr?: string | null;
  isCompulsory: boolean | null;
  level: number | null;
  suggestedSemester: number | null;
  prerequisites: PrerequisiteDto[] | null;
}

export interface CourseDto {
  id: number;
  code: string | null;
  name: string | null;
  nameAr: string | null;
  description: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr?: string | null;
  placements: CoursePlacementDto[] | null;
  prerequisites: PrerequisiteDto[] | null;
}

export interface CourseListItemDto {
  id: number;
  code: string | null;
  name: string | null;
  nameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr?: string | null;
  groupCode: string | null;
  isCompulsory: boolean | null;
  level: number | null;
  suggestedSemester: number | null;
}

export interface CourseListItemDtoPagedResult {
  items: CourseListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface CoursePlacementDto {
  curriculumVersionId: number;
  curriculumName: string | null;
  requirementGroupId: number;
  groupCode: string | null;
  groupName: string | null;
  groupNameAr?: string | null;
  isCompulsory: boolean;
  level: number;
  suggestedSemester: number;
}

export interface CoursePlacementRequest {
  curriculumVersionId?: number | null;
  requirementGroupId: number;
  isCompulsory: boolean;
  level?: number | null;
  suggestedSemester?: number | null;
}

export interface CreateAcademicYearRequest {
  name?: string | null;
  startDate: string;
  endDate: string;
}

export interface CreateAdminDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  username?: string | null;
  phoneNumber?: string | null;
  password?: string | null;
}

export interface CreateCourseRequest {
  code?: string | null;
  name?: string | null;
  nameAr?: string | null;
  description?: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  placement: CoursePlacementRequest;
}

export interface CreateCurriculumVersionRequest {
  name?: string | null;
  academicPolicyVersionId: number;
  effectiveCohortFrom: number;
  effectiveCohortTo?: number | null;
  decisionReference?: string | null;
}

export interface CreateDepartmentDto {
  nameAr?: string | null;
  nameEn?: string | null;
  code?: string | null;
  type: DepartmentType;
  headDoctorId?: number | null;
}

export interface CreateDoctorRequestDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  departmentId: number;
  title?: string | null;
  hireDate: string;
  maxSupervisedProjects: number;
  temporaryPassword?: string | null;
}

export interface CreateDoctorResponseDto {
  doctorId: number;
  userId: number;
  email?: string | null;
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  temporaryPassword?: string | null;
}

export interface CreateEmployeeRequestDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  departmentId: number;
  jobTitle?: string | null;
  hireDate: string;
  temporaryPassword?: string | null;
}

export interface CreateEmployeeResponseDto {
  employeeId: number;
  userId: number;
  email?: string | null;
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  temporaryPassword?: string | null;
}

export interface CreateGradeScaleVersionRequest {
  name?: string | null;
  effectiveFrom: string;
  baseVersionId?: number | null;
  useDefaultScale: boolean;
}

export interface CreatePolicyVersionRequest {
  name?: string | null;
  effectiveCohortFrom: number;
  effectiveCohortTo?: number | null;
  decisionReference?: string | null;
  parameters: PolicyParametersDto;
}

export interface CreateRequirementGroupRequest {
  code?: string | null;
  name?: string | null;
  nameAr?: string | null;
  groupType: RequirementGroupType;
}

export interface CreateSemesterRequest {
  academicYearId: number;
  name?: string | null;
  semesterType: SemesterType;
  startDate: string;
  endDate: string;
}

export interface CreateStudentRequestDto {
  nationalId?: string | null;
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  governorate?: string | null;
  departmentId: number;
  secondaryTrack: SecondaryTrack;
  secondaryCertificateYear: number;
  seatNumber?: string | null;
  secondaryScore: number;
  admissionYear: number;
  curriculumVersionId?: number | null;
  academicAdvisorDoctorId?: number | null;
  temporaryPassword?: string | null;
}

export interface CreateStudentResponseDto {
  studentId: number;
  userId: number;
  studentCode?: string | null;
  email?: string | null;
  temporaryPassword?: string | null;
}

export interface CreateTeachingAssistantRequestDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  departmentId: number;
  academicDegree?: string | null;
  hireDate: string;
  maxSupervisedProjects: number;
  temporaryPassword?: string | null;
}

export interface CreateTeachingAssistantResponseDto {
  teachingAssistantId: number;
  userId: number;
  email?: string | null;
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  temporaryPassword?: string | null;
}

export interface CreateTransferredStudentRequestDto {
  nationalId?: string | null;
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  governorate?: string | null;
  departmentId: number;
  secondaryTrack: SecondaryTrack;
  secondaryCertificateYear: number;
  seatNumber?: string | null;
  secondaryScore: number;
  admissionYear: number;
  curriculumVersionId: number;
  academicAdvisorDoctorId?: number | null;
  previousInstitution?: string | null;
  previousFacultyName?: string | null;
  cgpa: number;
  completedCourseIds?: number[] | null;
  temporaryPassword?: string | null;
}

export interface CreateTransferredStudentResponseDto {
  studentId: number;
  userId: number;
  studentCode?: string | null;
  email?: string | null;
  temporaryPassword?: string | null;
  previousInstitution?: string | null;
  previousFacultyName?: string | null;
  cgpa: number;
  calculatedPassedCredits: number;
  transferredCoursesCount: number;
  transferredCourses?: TransferredCourseItemDto[] | null;
}

export interface CreditLoadOverrideDto {
  studentId: number;
  semesterId: number;
  minCreditHours: number | null;
  maxCreditHours: number;
  reason: string | null;
  setByUserId: number;
  setAt: string;
}

export interface CreditLoadRuleDto {
  id: number;
  ruleType: CreditLoadRuleType;
  name: string | null;
  minCgpa: number | null;
  maxCgpaExclusive: number | null;
  minCredits: number | null;
  maxCredits: number;
  priority: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export type CreditLoadRuleType = "Summer" | "FirstRegularSemester" | "CgpaBand";

export interface CreditLoadRulesDto {
  policyVersionId: number;
  effectiveFrom: string;
  rules: CreditLoadRuleDto[] | null;
}

export type CreditLoadSource = "Override" | "Summer" | "FirstRegularSemester" | "CgpaBand";

export interface CurrentUserResponseDto {
  id: number;
  username: string | null;
  email: string | null;
  fullNameAr: string | null;
  fullNameEn: string | null;
  phoneNumber: string | null;
  role: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface CurriculumCheckDto {
  code: string | null;
  message: string | null;
  severity: string | null;
}

export interface CurriculumCourseItemRequest {
  courseId: number;
  requirementGroupId: number;
  isCompulsory: boolean;
  level?: number | null;
  suggestedSemester?: number | null;
}

export interface CurriculumGroupDto {
  requirementGroupId: number;
  code: string | null;
  name: string | null;
  nameAr: string | null;
  groupType: RequirementGroupType;
  requiredCredits: number;
  compulsoryCredits: number;
  electiveCredits: number | null;
}

export interface CurriculumValidationDto {
  canActivate: boolean;
  totalGroupCredits: number;
  policyTotalCredits: number;
  checks: CurriculumCheckDto[] | null;
}

export interface CurriculumVersionDto {
  id: number;
  name: string | null;
  versionNumber: number;
  academicPolicyVersionId: number;
  academicPolicyVersionName: string | null;
  policyTotalCredits: number;
  totalGroupCredits: number;
  effectiveCohortFrom: number;
  effectiveCohortTo: number | null;
  decisionReference: string | null;
  isActive: boolean;
  isEditable: boolean;
  createdAt: string;
  createdByUserName: string | null;
  groups: CurriculumGroupDto[] | null;
  validation: CurriculumValidationDto;
}

export interface CurriculumVersionListItemDto {
  id: number;
  name: string | null;
  versionNumber: number;
  academicPolicyVersionId: number;
  academicPolicyVersionName: string | null;
  effectiveCohortFrom: number;
  effectiveCohortTo: number | null;
  isActive: boolean;
  isEditable: boolean;
  totalGroupCredits: number;
  createdAt: string;
}

export interface DepartmentDetailDto {
  id: number;
  nameAr: string | null;
  nameEn: string | null;
  code: string | null;
  type: DepartmentType;
  isActive: boolean;
  headDoctorId: number | null;
  headDoctorNameAr: string | null;
  headDoctorNameEn: string | null;
}

export interface DepartmentListItemDto {
  id: number;
  nameAr: string | null;
  nameEn: string | null;
  code: string | null;
  type: string | null;
  isActive: boolean;
  headDoctorName: string | null;
  headDoctorNameAr?: string | null;
}

export interface DepartmentListItemDtoPagedResult {
  items: DepartmentListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface DepartmentLookupDto {
  id: number;
  nameAr: string | null;
  nameEn: string | null;
  code: string | null;
  type: string | null;
}

export type DepartmentType = "Academic" | "Administrative";

export interface DoctorListItemDto {
  id: number;
  userId: number;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentName: string | null;
  departmentNameAr?: string | null;
  title: string | null;
  maxSupervisedProjects: number;
  isActive: boolean;
}

export interface DoctorListItemDtoPagedResult {
  items: DoctorListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface DoctorProfileResponseDto {
  id: number;
  userId: number;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr?: string | null;
  title: string | null;
  hireDate: string;
  maxSupervisedProjects: number;
  isActive: boolean;
}

export interface EmployeeListItemDto {
  id: number;
  userId: number;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentName: string | null;
  departmentNameAr?: string | null;
  jobTitle: string | null;
  isActive: boolean;
}

export interface EmployeeListItemDtoPagedResult {
  items: EmployeeListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface EmployeeProfileResponseDto {
  id: number;
  userId: number;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr?: string | null;
  jobTitle: string | null;
  hireDate: string;
  isActive: boolean;
}

export interface ForgotPasswordRequestDto {
  email: string | null;
}

export interface ForgotPasswordResponseDto {
  message: string | null;
  resetToken: string | null;
}

export interface GradeScaleRowDto {
  id: number | null;
  symbol: string | null;
  scaleType: string | null;
  minPercentage: number | null;
  maxPercentage: number | null;
  gradePoints: number | null;
  includedInGpa: boolean;
  appliesTo: string | null;
  description: string | null;
  sortOrder: number;
}

export interface GradeScaleVersionDto {
  id: number;
  name: string | null;
  status: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
  isEditable: boolean;
  scales: GradeScaleRowDto[] | null;
  createdAt: string;
}

export interface GradeScaleVersionSummaryDto {
  id: number;
  name: string | null;
  status: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
  scaleRowsCount: number;
  createdAt: string;
}

export interface LoginRequestDto {
  email: string | null;
  nationalId: string | null;
  studentCode: string | null;
  password: string | null;
}

export interface LoginResponseDto {
  userId: number;
  email: string | null;
  fullName: string | null;
  fullNameAr?: string | null;
  role: string | null;
  token: string | null;
  refreshToken: string | null;
  expiresAt: string;
  requiresPasswordChange: boolean;
}

export interface LogoutRequestDto {
  refreshToken: string | null;
}

export interface PolicyParametersDto {
  totalRequiredCredits: number;
  minGraduationCGPA: number;
  warningCGPAThreshold: number;
  coursePassPercentage: number;
  finalExamWeight: number;
  finalExamPassPercentage: number;
  finalExamDurationMinutes: number;
  retakeCapPercentage: number;
  improvementRetakeLimit: number;
  projectEligibilityPercentage: number;
  projectPassPercentage: number;
  trainingEligibilityPercentage: number;
  trainingWeeks: number;
  trainingHoursPerWeek: number;
  prerequisiteAttendancePercentage: number;
  honorsMinCGPA: number;
  honorsMaxRegularSemesters: number;
  maxStudyDurationSemesters: number | null;
}

export interface PolicyVersionDto {
  id: number;
  versionNumber: number;
  name: string | null;
  isActive: boolean;
  effectiveCohortFrom: number;
  effectiveCohortTo: number | null;
  decisionReference: string | null;
  parameters: PolicyParametersDto;
  createdAt: string;
  createdByUserName: string | null;
  isEditable: boolean;
}

export interface PolicyVersionListItemDto {
  id: number;
  versionNumber: number;
  name: string | null;
  isActive: boolean;
  effectiveCohortFrom: number;
  effectiveCohortTo: number | null;
  createdAt: string;
  isEditable: boolean;
}

export interface PrerequisiteDto {
  prerequisiteCourseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr?: string | null;
  mode: PrerequisiteMode;
}

export interface PrerequisiteItemRequest {
  prerequisiteCourseId: number;
  mode: PrerequisiteMode;
}

export type PrerequisiteMode = "Passed" | "Registered";

export interface RefreshTokenRequestDto {
  accessToken: string | null;
  refreshToken: string | null;
}

export interface RefreshTokenResponseDto {
  token: string | null;
  refreshToken: string | null;
  expiresAt: string;
}

export interface RequirementGroupDto {
  id: number;
  code: string | null;
  name: string | null;
  nameAr: string | null;
  groupType: RequirementGroupType;
  isActive: boolean;
}

export interface RequirementGroupProgressDto {
  groupCode: string | null;
  groupName: string | null;
  groupNameAr: string | null;
  earnedHours: number;
  remainingHours: number;
  requiredHours: number;
}

export type RequirementGroupType = "Credit" | "NonCredit";

export interface ResetPasswordRequestDto {
  email: string | null;
  token: string | null;
  newPassword: string | null;
  confirmNewPassword: string | null;
}

export interface ResolvedCreditLoadDto {
  semesterId: number;
  semesterName: string | null;
  minCredits: number | null;
  maxCredits: number;
  source: CreditLoadSource;
  ruleId: number | null;
  policyVersionId: number | null;
  cgpaUsed: number | null;
  registeredCredits: number;
  remainingCredits: number;
  explanation: string | null;
}

export type SecondaryTrack = "Science" | "Math";

export interface SecondaryTrackRequirementDto {
  track: SecondaryTrack;
  trackName: string | null;
  trackNameAr: string | null;
  courses: TrackRequirementCourseDto[] | null;
}

export interface SemesterDto {
  id: number;
  academicYearId: number;
  academicYearName: string | null;
  name: string | null;
  semesterType: SemesterType;
  startDate: string;
  endDate: string;
  isActive: boolean;
  windows: SemesterWindowsDto;
}

export interface SemesterSummaryDto {
  id: number;
  name: string | null;
  semesterType: SemesterType;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export type SemesterType = "Fall" | "Spring" | "Summer";

export interface SemesterWindowsDto {
  registration: WindowDto;
  drop: WindowDto;
  withdrawal: WindowDto;
  preference: WindowDto;
}

export interface SetCreditLoadOverrideRequest {
  semesterId: number;
  minCreditHours?: number | null;
  maxCreditHours: number;
  reason?: string | null;
}

export interface SetCreditLoadRuleItemDto {
  ruleType: CreditLoadRuleType;
  name?: string | null;
  minCgpa?: number | null;
  maxCgpaExclusive?: number | null;
  minCredits?: number | null;
  maxCredits: number;
}

export interface SetCreditLoadRulesRequest {
  policyVersionId?: number | null;
  effectiveFrom: string;
  rules?: SetCreditLoadRuleItemDto[] | null;
}

export interface SetCurriculumCoursesRequest {
  courses?: CurriculumCourseItemRequest[] | null;
}

export interface SetCurriculumGroupItemRequest {
  requirementGroupId: number;
  compulsoryCredits: number;
  electiveCredits?: number | null;
}

export interface SetCurriculumGroupsRequest {
  groups?: SetCurriculumGroupItemRequest[] | null;
}

export interface SetDropPeriodRequest {
  dropEnd: string;
}

export interface SetGradeScalesRequest {
  scales?: GradeScaleRowDto[] | null;
}

export interface SetHeadDoctorDto {
  headDoctorId?: number | null;
}

export interface SetPrerequisitesRequest {
  prerequisites?: PrerequisiteItemRequest[] | null;
}

export interface SetSecondaryTrackRequirementsRequest {
  requirements?: TrackRequirementItemRequest[] | null;
}

export interface SetWindowRequest {
  start: string;
  end: string;
}

export interface StudentAcademicStandingDto {
  studentCode: string | null;
  studentName: string | null;
  studentNameEn?: string | null;
  department: string | null;
  departmentNameEn?: string | null;
  departmentNameAr?: string | null;
  level: number;
  levelName: string | null;
  levelNameAr: string | null;
  cgpa: number;
  earnedHours: number;
  remainingHours: number;
  percentage: number;
  totalRequiredCredits: number;
  nextLevelNumber: number | null;
  creditsToNextLevel: number | null;
  groups: RequirementGroupProgressDto[] | null;
  curriculumName: string | null;
  requiredNonCreditCourses: StudentNonCreditCourseDto[] | null;
}

export interface StudentLevelCalculationFailureDto {
  studentId: number;
  error: string | null;
}

export interface StudentListItemDto {
  id: number;
  userId: number;
  studentCode: string | null;
  nationalId: string | null;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phone: string | null;
  departmentName: string | null;
  departmentNameAr?: string | null;
  cgpa: number;
  passedCredits: number;
}

export interface StudentListItemDtoPagedResult {
  items: StudentListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface StudentNonCreditCourseDto {
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  status: string | null;
  courseNameAr: string | null;
}

export interface StudentProfileResponseDto {
  id: number;
  userId: number;
  studentCode: string | null;
  nationalId: string | null;
  firstName: string | null;
  lastName: string | null;
  fullNameAr: string | null;
  fullNameEn: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  nationality: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  governorate: string | null;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr?: string | null;
  secondaryTrack: string | null;
  secondaryCertificateYear: number;
  seatNumber: string | null;
  secondaryScore: number;
  admissionYear: number;
  curriculumVersionId: number;
  academicStatus: string | null;
  cgpa: number;
  passedCredits: number;
  totalWarningsCount: number;
  consecutiveWarningsCount: number;
  academicAdvisorDoctorId: number | null;
  academicAdvisorName: string | null;
  academicAdvisorNameAr?: string | null;
  isActive: boolean;
}

export interface StudentTransferCreditsResponseDto {
  studentId: number;
  studentCode: string | null;
  fullNameAr: string | null;
  fullNameEn: string | null;
  previousInstitution: string | null;
  previousFacultyName: string | null;
  totalPassedCredits: number;
  cgpa: number;
  courses: TransferredCourseItemDto[] | null;
}

export interface TeachingAssistantListItemDto {
  id: number;
  userId: number;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentName: string | null;
  departmentNameAr?: string | null;
  academicDegree: string | null;
  maxSupervisedProjects: number;
  isActive: boolean;
}

export interface TeachingAssistantListItemDtoPagedResult {
  items: TeachingAssistantListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface TeachingAssistantProfileResponseDto {
  id: number;
  userId: number;
  fullNameAr: string | null;
  fullNameEn: string | null;
  email: string | null;
  phoneNumber: string | null;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr?: string | null;
  academicDegree: string | null;
  hireDate: string;
  maxSupervisedProjects: number;
  isActive: boolean;
}

export interface TrackRequirementCourseDto {
  courseId: number;
  code: string | null;
  name: string | null;
  nameAr?: string | null;
  creditHours: number;
  isCreditBearing: boolean;
}

export interface TrackRequirementItemRequest {
  secondaryTrack: SecondaryTrack;
  courseIds?: number[] | null;
}

export interface TransferDepartmentDto {
  departmentId: number;
}

export interface TransferDoctorDepartmentDto {
  departmentId: number;
}

export interface TransferEmployeeDepartmentDto {
  departmentId: number;
}

export interface TransferTeachingAssistantDepartmentDto {
  departmentId: number;
}

export interface TransferredCourseItemDto {
  courseId: number;
  courseCode?: string | null;
  courseName?: string | null;
  courseNameAr?: string | null;
  creditHours: number;
  requirementGroupId: number;
  requirementGroupName?: string | null;
  requirementGroupNameAr?: string | null;
  externalCourseCode?: string | null;
  externalCourseName?: string | null;
}

export interface UpdateAcademicLevelItemDto {
  levelNumber: number;
  fromCredits: number;
  toCredits: number;
}

export interface UpdateAcademicLevelsRequest {
  policyVersionId?: number | null;
  levels?: UpdateAcademicLevelItemDto[] | null;
}

export interface UpdateAcademicYearRequest {
  name?: string | null;
  startDate: string;
  endDate: string;
}

export interface UpdateAdminDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  username?: string | null;
  phoneNumber?: string | null;
}

export interface UpdateCohortRangeRequest {
  effectiveCohortTo?: number | null;
}

export interface UpdateCourseRequest {
  name?: string | null;
  nameAr?: string | null;
  description?: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  placement: CoursePlacementRequest;
}

export interface UpdateCurriculumCohortRangeRequest {
  effectiveCohortTo?: number | null;
}

export interface UpdateCurriculumVersionRequest {
  name?: string | null;
  academicPolicyVersionId: number;
  effectiveCohortFrom: number;
  effectiveCohortTo?: number | null;
  decisionReference?: string | null;
}

export interface UpdateDepartmentDto {
  nameAr?: string | null;
  nameEn?: string | null;
  code?: string | null;
  type: DepartmentType;
}

export interface UpdateDoctorAdminDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  departmentId: number;
  title?: string | null;
  hireDate: string;
  maxSupervisedProjects: number;
}

export interface UpdateDoctorContactDto {
  phoneNumber?: string | null;
  email?: string | null;
}

export interface UpdateEmployeeAdminDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  departmentId: number;
  jobTitle?: string | null;
  hireDate: string;
}

export interface UpdateEmployeeContactDto {
  phoneNumber?: string | null;
  email?: string | null;
}

export interface UpdatePolicyVersionRequest {
  name?: string | null;
  effectiveCohortFrom: number;
  effectiveCohortTo?: number | null;
  decisionReference?: string | null;
  parameters: PolicyParametersDto;
}

export interface UpdateRequirementGroupRequest {
  code?: string | null;
  name?: string | null;
  nameAr?: string | null;
  groupType: RequirementGroupType;
  isActive: boolean;
}

export interface UpdateSemesterRequest {
  name?: string | null;
  startDate: string;
  endDate: string;
}

export interface UpdateStudentAdminDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  governorate?: string | null;
  secondaryTrack: SecondaryTrack;
  secondaryCertificateYear: number;
  seatNumber?: string | null;
  secondaryScore: number;
  admissionYear: number;
  curriculumVersionId: number;
  academicAdvisorDoctorId?: number | null;
  academicStatus: AcademicStatus;
  previousInstitution?: string | null;
  previousFacultyName?: string | null;
  cgpa?: number | null;
}

export interface UpdateStudentContactDto {
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  governorate?: string | null;
}

export interface UpdateStudentTransferCreditsRequest {
  completedCourseIds?: number[] | null;
}

export interface UpdateTeachingAssistantAdminDto {
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  departmentId: number;
  academicDegree?: string | null;
  hireDate: string;
  maxSupervisedProjects: number;
}

export interface UpdateTeachingAssistantContactDto {
  phoneNumber?: string | null;
  email?: string | null;
}

export interface VerifyResetTokenRequestDto {
  email: string | null;
  token: string | null;
}

export interface WindowDto {
  start: string | null;
  end: string | null;
  status: WindowStatus;
}

export type WindowStatus = "NotConfigured" | "Upcoming" | "Open" | "Closed";

// =============================================================================
// Phase 3: Course Offerings, Registration, Enrollments & Sections (36 Endpoints)
// =============================================================================

export interface CourseOfferingTargetRequest {
  departmentId?: number | null;
  targetLevel?: number | null;
}

export interface CourseOfferingTargetDto {
  id: number;
  departmentId: number | null;
  departmentCode: string | null;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  targetLevel: number | null;
}

export interface CreateCourseOfferingRequest {
  courseId: number;
  semesterId: number;
  doctorId: number;
  targets?: CourseOfferingTargetRequest[] | null;
}

export interface UpdateCourseOfferingRequest {
  courseId: number;
  semesterId: number;
  doctorId: number;
  targets?: CourseOfferingTargetRequest[] | null;
}

export interface AssignDoctorRequest {
  doctorId: number;
}

export interface CourseOfferingListItemDto {
  id: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr: string | null;
  academicYearId: number;
  academicYearName: string | null;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorName: string | null;
  doctorNameAr: string | null;
  enrolledCount: number;
  sectionsCount: number;
  unassignedCount: number;
  targets: CourseOfferingTargetDto[] | null;
}

export interface CourseOfferingListItemDtoPagedResult {
  items: CourseOfferingListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface CourseOfferingDto {
  id: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  courseDescription: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentName: string | null;
  departmentNameAr: string | null;
  academicYearId: number;
  academicYearName: string | null;
  semesterId: number;
  semesterName: string | null;
  isSemesterActive: boolean;
  registrationStart: string;
  registrationEnd: string;
  dropStart: string;
  dropEnd: string;
  withdrawalStart: string;
  withdrawalEnd: string;
  doctorId: number;
  doctorName: string | null;
  doctorNameAr: string | null;
  doctorTitle: string | null;
  doctorEmail: string | null;
  enrolledCount: number;
  sectionsCount: number;
  unassignedCount: number;
  targets: CourseOfferingTargetDto[] | null;
}

export interface OfferingStudentDto {
  enrollmentId: number;
  studentId: number;
  studentCode: string | null;
  fullNameEn: string | null;
  fullNameAr: string | null;
  sectionId: number | null;
  sectionName: string | null;
  enrollmentDate: string;
}

export interface OfferingStudentDtoPagedResult {
  items: OfferingStudentDto[] | null;
  meta: PaginationMetadata;
}

export interface RegistrationPrerequisiteSummaryDto {
  prerequisiteCourseId: number;
  code: string | null;
  name: string | null;
  nameAr: string | null;
  mode: PrerequisiteMode;
}

export interface RegistrationOfferingListItemDto {
  id: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  alreadyEnrolled: boolean;
  prerequisites: RegistrationPrerequisiteSummaryDto[] | null;
  targets: CourseOfferingTargetDto[] | null;
}

export interface RegistrationOfferingListItemDtoPagedResult {
  items: RegistrationOfferingListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface RegistrationOfferingDto {
  id: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  courseDescription: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  academicYearId: number;
  academicYearName: string | null;
  semesterId: number;
  semesterName: string | null;
  registrationStart: string;
  registrationEnd: string;
  dropStart: string;
  dropEnd: string;
  withdrawalStart: string;
  withdrawalEnd: string;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  doctorTitle: string | null;
  alreadyEnrolled: boolean;
  prerequisites: RegistrationPrerequisiteSummaryDto[] | null;
  targets: CourseOfferingTargetDto[] | null;
}

export interface EnrollmentCheckCreditSummaryDto {
  currentRegisteredCredits: number;
  courseCredits: number;
  maxCredits: number;
  minCredits: number | null;
  source: CreditLoadSource;
}

export interface EnrollmentCheckItemDto {
  code: string | null;
  name: string | null;
  passed: boolean;
  message: string | null;
  isConditional: boolean;
  isApplicable: boolean;
}

export interface EnrollmentCheckResultDto {
  offeringId: number;
  canEnroll: boolean;
  checks: EnrollmentCheckItemDto[] | null;
  creditSummary: EnrollmentCheckCreditSummaryDto | null;
}

export interface EnrollResponseDto {
  enrollmentId: number;
  offeringId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  enrollmentDate: string;
  creditSummary: EnrollmentCheckCreditSummaryDto | null;
}

export interface DropResponseDto {
  offeringId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  message: string | null;
  creditSummary: EnrollmentCheckCreditSummaryDto | null;
}

export interface WithdrawResponseDto {
  enrollmentId: number;
  offeringId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  gradeSymbol: string | null;
  message: string | null;
  creditSummary: EnrollmentCheckCreditSummaryDto | null;
}

export interface MyEnrollmentListItemDto {
  enrollmentId: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  sectionId: number | null;
  sectionName: string | null;
  isWithdrawn: boolean;
  gradeSymbol: string | null;
  enrollmentDate: string;
  scheduleSlots?: TimetableSlotSummaryDto[] | null;
}

export interface MyEnrollmentListItemDtoPagedResult {
  items: MyEnrollmentListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface MyEnrollmentDto {
  enrollmentId: number;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  courseDescription: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  academicYearId: number;
  academicYearName: string | null;
  semesterId: number;
  semesterName: string | null;
  dropStart: string;
  dropEnd: string;
  withdrawalStart: string;
  withdrawalEnd: string;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  doctorTitle: string | null;
  sectionId: number | null;
  sectionName: string | null;
  teachingAssistantId: number | null;
  teachingAssistantNameEn: string | null;
  teachingAssistantNameAr: string | null;
  isWithdrawn: boolean;
  gradeSymbol: string | null;
  enrollmentDate: string;
  scheduleSlots?: TimetableSlotSummaryDto[] | null;
}

export interface AdminEnrollStudentRequest {
  studentId: number;
  courseOfferingId: number;
}

export interface AdminEnrollmentListItemDto {
  enrollmentId: number;
  studentId: number;
  studentCode: string | null;
  studentNameEn: string | null;
  studentNameAr: string | null;
  studentDepartmentId: number;
  studentDepartmentCode: string | null;
  studentDepartmentNameEn: string | null;
  studentDepartmentNameAr: string | null;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  semesterId: number;
  semesterName: string | null;
  sectionId: number | null;
  sectionName: string | null;
  isWithdrawn: boolean;
  gradeSymbol: string | null;
  enrollmentDate: string;
  scheduleSlots?: TimetableSlotSummaryDto[] | null;
}

export interface AdminEnrollmentListItemDtoPagedResult {
  items: AdminEnrollmentListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface ChangeEnrollmentSectionRequest {
  sectionId: number | null;
}

export interface ChangeEnrollmentSectionResponseDto {
  enrollmentId: number;
  courseOfferingId: number;
  studentId: number;
  sectionId: number | null;
  sectionName: string | null;
  message: string | null;
}

export interface RegistrationDepartmentSummaryDto {
  departmentId: number;
  departmentCode: string | null;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  registeredStudentsCount: number;
  activeEnrollmentsCount: number;
  withdrawnEnrollmentsCount: number;
}

export interface RegistrationSummaryDto {
  semesterId: number;
  semesterName: string | null;
  isActive: boolean;
  registrationClosed: boolean;
  totalRegisteredStudents: number;
  totalActiveEnrollments: number;
  withdrawnEnrollmentsCount: number;
  totalOfferings: number;
  offeringsWithNoStudentsCount: number;
  unassignedEnrollmentsCount: number;
  departmentBreakdown: RegistrationDepartmentSummaryDto[] | null;
}

export interface CreateSectionRequest {
  courseOfferingId: number;
  name: string;
  maxCapacity: number;
  teachingAssistantId?: number | null;
}

export interface UpdateSectionRequest {
  name: string;
  maxCapacity: number;
}

export interface AssignSectionTaRequest {
  teachingAssistantId: number | null;
}

export interface AddSectionStudentRequest {
  enrollmentId: number;
}

export interface SwapSectionStudentsRequest {
  firstEnrollmentId: number;
  secondEnrollmentId: number;
}

export interface SwapSectionStudentsResponseDto {
  courseOfferingId: number;
  firstEnrollmentId: number;
  firstStudentId: number;
  firstNewSectionId: number;
  firstNewSectionName: string | null;
  secondEnrollmentId: number;
  secondStudentId: number;
  secondNewSectionId: number;
  secondNewSectionName: string | null;
  message: string | null;
}

export interface SectionDto {
  id: number;
  name: string | null;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  academicYearId: number;
  academicYearName: string | null;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  teachingAssistantId: number | null;
  teachingAssistantNameEn: string | null;
  teachingAssistantNameAr: string | null;
  maxCapacity: number;
  studentsCount: number;
  freeSeats: number;
  offeringTotalRegistered: number;
  offeringUnassignedCount: number;
}

export interface CreateSectionResultDto {
  section: SectionDto;
  studentsAssigned: number;
  remainingUnassigned: number;
  warnings: string[] | null;
}

export interface SectionListItemDto {
  id: number;
  name: string | null;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  teachingAssistantId: number | null;
  teachingAssistantNameEn: string | null;
  teachingAssistantNameAr: string | null;
  maxCapacity: number;
  studentsCount: number;
  freeSeats: number;
}

export interface SectionListItemDtoPagedResult {
  items: SectionListItemDto[] | null;
  meta: PaginationMetadata;
}

export interface SectionStudentDto {
  enrollmentId: number;
  studentId: number;
  studentCode: string | null;
  studentNameEn: string | null;
  studentNameAr: string | null;
  enrollmentDate: string;
}

export interface SectionStudentDtoPagedResult {
  items: SectionStudentDto[] | null;
  meta: PaginationMetadata;
}

export interface DoctorOfferingSectionSummaryDto {
  id: number;
  name: string | null;
  maxCapacity: number;
  teachingAssistantId: number | null;
  teachingAssistantNameEn: string | null;
  teachingAssistantNameAr: string | null;
  studentsCount: number;
}

export interface DoctorOfferingDto {
  id: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  courseDescription: string | null;
  creditHours: number;
  isCreditBearing: boolean;
  departmentId: number;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  academicYearId: number;
  academicYearName: string | null;
  semesterId: number;
  semesterName: string | null;
  isSemesterActive: boolean;
  enrolledCount: number;
  sectionsCount: number;
  unassignedCount: number;
  sections: DoctorOfferingSectionSummaryDto[] | null;
}

export interface TaSectionDto {
  id: number;
  name: string | null;
  courseOfferingId: number;
  courseId: number;
  courseCode: string | null;
  courseName: string | null;
  courseNameAr: string | null;
  semesterId: number;
  semesterName: string | null;
  doctorId: number;
  doctorNameEn: string | null;
  doctorNameAr: string | null;
  maxCapacity: number;
  studentsCount: number;
  freeSeats: number;
}

export interface TaSectionDtoPagedResult {
  items: TaSectionDto[] | null;
  meta: PaginationMetadata;
}
