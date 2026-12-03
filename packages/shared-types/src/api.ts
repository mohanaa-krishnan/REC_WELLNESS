import type {
  AttendanceStatus,
  AvailabilityStatus,
  MeetingMode,
  MeetingStatus,
  RescheduleStatus,
  Role,
  SessionStatus,
  UnavailabilityReason,
  UserStatus,
} from './enums';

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

// ───────────────────── Phase 3: Core mentoring flow ─────────────────────

export interface MeetingParticipantView {
  id: string;
  meetingId: string;
  studentId: string;
  mentorId: string;
  status: AttendanceStatus;
  availability: AvailabilityStatus;
  unavailableReason: UnavailabilityReason | null;
  availabilityNote: string | null;
  respondedAt: string | null;
  attendanceMarkedAt: string | null;
  attendanceMarkedById: string | null;
  student: PersonRef & { rollNumber: string | null };
  mentor: PersonRef;
}

export interface RescheduleRequestView {
  id: string;
  meetingId: string;
  requestedById: string;
  requestedBy: PersonRef;
  reason: string;
  proposedStart: string;
  proposedEnd: string;
  mode: MeetingMode;
  status: RescheduleStatus;
  decidedById: string | null;
  decidedBy: PersonRef | null;
  decidedAt: string | null;
  decidedNote: string | null;
  createdAt: string;
}

export interface SessionView {
  id: string;
  meetingId: string;
  mentorId: string;
  studentId: string;
  startedAt: string;
  endedAt: string | null;
  status: SessionStatus;
  mentorRemark: string | null;
  createdAt: string;
  updatedAt: string;
  student: PersonRef & { rollNumber: string | null };
  mentor: PersonRef;
  meeting: {
    id: string;
    title: string;
    weekStart: string;
    scheduledStart: string;
    scheduledEnd: string;
    mode: MeetingMode;
    status: MeetingStatus;
  };
}

export interface MeetingView {
  id: string;
  departmentId: string | null;
  department: DepartmentSummary | null;
  title: string;
  weekStart: string;
  scheduledStart: string;
  scheduledEnd: string;
  mode: MeetingMode;
  status: MeetingStatus;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  participantCount: number;
  attendedCount: number;
  pendingAvailabilityCount: number;
  pendingRescheduleCount: number;
  /** Present on student/mentor views where a specific participant row applies. */
  myParticipation?: MeetingParticipantView | null;
}

export interface MeetingDetailView extends MeetingView {
  participants: MeetingParticipantView[];
  sessions: SessionView[];
  rescheduleRequests: RescheduleRequestView[];
}

export interface CreateMeetingResponse extends MeetingDetailView {
  unallocatedStudentCount: number;
}

export interface StudentDashboardView {
  upcomingMeeting: MeetingView | null;
  pendingAcknowledgement: MeetingView | null;
  attendedSessionsCount: number;
  pendingSessionsCount: number;
  completedSessionsCount: number;
  mentor: (PersonRef & { employeeId: string | null; designation: string | null }) | null;
  recentRemarks: Array<{
    sessionId: string;
    meetingTitle: string;
    startedAt: string;
    mentorRemark: string;
    mentorName: string;
  }>;
  unreadNotificationsCount: number;
}

export interface MentorDashboardView {
  thisWeekMeetings: MeetingView[];
  menteeCount: number;
  attendancePendingCount: number;
  acknowledgementPendingCount: number;
  completedSessionsCount: number;
  missingRemarksCount: number;
  unreadNotificationsCount: number;
}

export interface HodDashboardView {
  departmentId: string | null;
  totalMeetings: number;
  completedMeetings: number;
  meetingCompletionRate: number;
  totalParticipants: number;
  attendedParticipants: number;
  attendanceRate: number;
  sessionsCompleted: number;
  pendingRescheduleRequests: number;
  mentorsWithNoSessions: Array<{
    id: string;
    fullName: string;
    email: string;
    menteeCount: number;
  }>;
}

export interface NotificationView {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
}
