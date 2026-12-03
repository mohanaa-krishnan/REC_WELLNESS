/**
 * Domain enums. Each enum is a const object (runtime values) plus a string-union type.
 * Values MUST stay identical to the enums in apps/api/prisma/schema.prisma.
 */

export const Role = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  HOD: 'HOD',
  FACULTY_MENTOR: 'FACULTY_MENTOR',
  COUNSELLOR: 'COUNSELLOR',
  STUDENT: 'STUDENT',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const MeetingMode = {
  IN_PERSON: 'IN_PERSON',
  ONLINE: 'ONLINE',
} as const;
export type MeetingMode = (typeof MeetingMode)[keyof typeof MeetingMode];

export const MeetingStatus = {
  SCHEDULED: 'SCHEDULED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  RESCHEDULED: 'RESCHEDULED',
} as const;
export type MeetingStatus = (typeof MeetingStatus)[keyof typeof MeetingStatus];

export const AttendanceStatus = {
  INVITED: 'INVITED',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  ATTENDED: 'ATTENDED',
  ABSENT: 'ABSENT',
  ON_DUTY: 'ON_DUTY',
  LEAVE: 'LEAVE',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const SessionStatus = {
  SCHEDULED: 'SCHEDULED',
  IN_PROGRESS: 'IN_PROGRESS',
  AWAITING_SUMMARY: 'AWAITING_SUMMARY',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const ProcessingStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;
export type ProcessingStatus = (typeof ProcessingStatus)[keyof typeof ProcessingStatus];

export const SummaryStatus = {
  DRAFT: 'DRAFT',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type SummaryStatus = (typeof SummaryStatus)[keyof typeof SummaryStatus];

export const AcknowledgementResponse = {
  COMPLETELY_AGREE: 'COMPLETELY_AGREE',
  PARTIALLY_DISAGREE: 'PARTIALLY_DISAGREE',
  COMPLETELY_DISAGREE: 'COMPLETELY_DISAGREE',
} as const;
export type AcknowledgementResponse =
  (typeof AcknowledgementResponse)[keyof typeof AcknowledgementResponse];

export const EscalationType = {
  DISAGREEMENT: 'DISAGREEMENT',
  COUNSELLING: 'COUNSELLING',
  IMMEDIATE_RISK: 'IMMEDIATE_RISK',
  GRIEVANCE: 'GRIEVANCE',
} as const;
export type EscalationType = (typeof EscalationType)[keyof typeof EscalationType];

export const EscalationLevel = {
  HOD: 'HOD',
  DEAN_STUDENT_AFFAIRS: 'DEAN_STUDENT_AFFAIRS',
  COUNSELLING_CELL: 'COUNSELLING_CELL',
  GRIEVANCE_COMMITTEE: 'GRIEVANCE_COMMITTEE',
} as const;
export type EscalationLevel = (typeof EscalationLevel)[keyof typeof EscalationLevel];

export const GrievanceCategory = {
  FOOD: 'FOOD',
  TRANSPORT: 'TRANSPORT',
  HOSTEL: 'HOSTEL',
  INFRASTRUCTURE: 'INFRASTRUCTURE',
  OTHER: 'OTHER',
} as const;
export type GrievanceCategory = (typeof GrievanceCategory)[keyof typeof GrievanceCategory];

export const CaseStatus = {
  OPEN: 'OPEN',
  IN_REVIEW: 'IN_REVIEW',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
} as const;
export type CaseStatus = (typeof CaseStatus)[keyof typeof CaseStatus];

export const Urgency = {
  ROUTINE: 'ROUTINE',
  PRIORITY: 'PRIORITY',
  IMMEDIATE: 'IMMEDIATE',
} as const;
export type Urgency = (typeof Urgency)[keyof typeof Urgency];

export const ConsentType = {
  RECORDING: 'RECORDING',
  AI_PROCESSING: 'AI_PROCESSING',
  DATA_PROCESSING: 'DATA_PROCESSING',
} as const;
export type ConsentType = (typeof ConsentType)[keyof typeof ConsentType];

/**
 * Not listed in the build prompt but required to give typed statuses to
 * RescheduleRequest and MentorRemark.visibility (see docs/RUN_ON_OTHER_MACHINE.md notes).
 */
export const RescheduleStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type RescheduleStatus = (typeof RescheduleStatus)[keyof typeof RescheduleStatus];

export const RemarkVisibility = {
  MENTOR_ONLY: 'MENTOR_ONLY',
  STUDENT_VISIBLE: 'STUDENT_VISIBLE',
} as const;
export type RemarkVisibility = (typeof RemarkVisibility)[keyof typeof RemarkVisibility];

export const AvailabilityStatus = {
  PENDING: 'PENDING',
  AVAILABLE: 'AVAILABLE',
  UNAVAILABLE: 'UNAVAILABLE',
} as const;
export type AvailabilityStatus = (typeof AvailabilityStatus)[keyof typeof AvailabilityStatus];

export const UnavailabilityReason = {
  ON_DUTY: 'ON_DUTY',
  LEAVE: 'LEAVE',
  ABSENT: 'ABSENT',
  OTHER: 'OTHER',
} as const;
export type UnavailabilityReason = (typeof UnavailabilityReason)[keyof typeof UnavailabilityReason];
