import type { Role, UserStatus } from './enums';

/** Pagination envelope used by every paginated list endpoint. */
export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

/** Consistent error envelope returned by the API for every non-2xx response. */
export interface ErrorEnvelope {
  statusCode: number;
  error: string;
  message: string;
  details?: string[];
  path: string;
  timestamp: string;
}

export interface StudentProfileView {
  rollNumber: string;
  year: number;
  section: string;
  phone: string | null;
}

export interface FacultyProfileView {
  employeeId: string;
  designation: string | null;
}

export interface DepartmentSummary {
  id: string;
  code: string;
  name: string;
}

/** Safe user representation. Never contains passwordHash or token hashes. */
export interface UserView {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: UserStatus;
  departmentId: string | null;
  department: DepartmentSummary | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  studentProfile: StudentProfileView | null;
  facultyProfile: FacultyProfileView | null;
}

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  departmentId: string | null;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
}

export interface LoginResponse extends TokenPair {
  user: UserSummary;
}

export type RefreshResponse = TokenPair;

export interface DepartmentCounts {
  students: number;
  mentors: number;
  activeAllocations: number;
}

export interface DepartmentView {
  id: string;
  code: string;
  name: string;
  hodId: string | null;
  hod: { id: string; fullName: string; email: string } | null;
  createdAt: string;
}

export interface DepartmentDetailView extends DepartmentView {
  counts: DepartmentCounts;
}

export interface PersonRef {
  id: string;
  fullName: string;
  email: string;
  departmentId: string | null;
}

export interface AllocationView {
  id: string;
  mentorId: string;
  studentId: string;
  academicYear: string;
  isActive: boolean;
  assignedById: string;
  assignedAt: string;
  endedAt: string | null;
  mentor: PersonRef;
  student: PersonRef;
}

export interface AuditLogView {
  id: string;
  actorId: string | null;
  actor: { id: string; fullName: string; email: string } | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  createdAt: string;
}

export interface HealthResponse {
  status: 'ok' | 'error';
  database: 'up' | 'down';
  uptimeSeconds: number;
  timestamp: string;
}
