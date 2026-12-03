import { Prisma } from '@prisma/client';
import {
  AttendanceStatus,
  AvailabilityStatus,
  type MeetingDetailView,
  type MeetingParticipantView,
  type MeetingView,
  RescheduleStatus,
  type RescheduleRequestView,
  type SessionView,
} from '@rec/shared-types';

const personSelect = {
  id: true,
  fullName: true,
  email: true,
  departmentId: true,
} as const;

export const participantInclude = {
  student: {
    select: {
      ...personSelect,
      studentProfile: { select: { rollNumber: true } },
    },
  },
  mentor: { select: personSelect },
} satisfies Prisma.MeetingParticipantInclude;

export const rescheduleInclude = {
  requestedBy: { select: personSelect },
  decidedBy: { select: personSelect },
} satisfies Prisma.RescheduleRequestInclude;

export const sessionInMeetingInclude = {
  student: {
    select: {
      ...personSelect,
      studentProfile: { select: { rollNumber: true } },
    },
  },
  mentor: { select: personSelect },
  meeting: {
    select: {
      id: true,
      title: true,
      weekStart: true,
      scheduledStart: true,
      scheduledEnd: true,
      mode: true,
      status: true,
    },
  },
} satisfies Prisma.SessionInclude;

export const meetingDetailInclude = {
  department: { select: { id: true, code: true, name: true } },
  participants: {
    include: participantInclude,
    orderBy: { student: { fullName: 'asc' as const } },
  },
  sessions: {
    include: sessionInMeetingInclude,
    orderBy: { startedAt: 'desc' as const },
  },
  rescheduleRequests: {
    include: rescheduleInclude,
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.MeetingInclude;

export type ParticipantRow = Prisma.MeetingParticipantGetPayload<{
  include: typeof participantInclude;
}>;
export type RescheduleRow = Prisma.RescheduleRequestGetPayload<{
  include: typeof rescheduleInclude;
}>;
export type SessionRow = Prisma.SessionGetPayload<{
  include: typeof sessionInMeetingInclude;
}>;
export type MeetingDetailRow = Prisma.MeetingGetPayload<{
  include: typeof meetingDetailInclude;
}>;

export function toParticipantView(row: ParticipantRow): MeetingParticipantView {
  return {
    id: row.id,
    meetingId: row.meetingId,
    studentId: row.studentId,
    mentorId: row.mentorId,
    status: row.status,
    availability: row.availability,
    unavailableReason: row.unavailableReason,
    availabilityNote: row.availabilityNote,
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
    attendanceMarkedAt: row.attendanceMarkedAt ? row.attendanceMarkedAt.toISOString() : null,
    attendanceMarkedById: row.attendanceMarkedById,
    student: {
      id: row.student.id,
      fullName: row.student.fullName,
      email: row.student.email,
      departmentId: row.student.departmentId,
      rollNumber: row.student.studentProfile?.rollNumber ?? null,
    },
    mentor: row.mentor,
  };
}

export function toRescheduleView(row: RescheduleRow): RescheduleRequestView {
  return {
    id: row.id,
    meetingId: row.meetingId,
    requestedById: row.requestedById,
    requestedBy: row.requestedBy,
    reason: row.reason,
    proposedStart: row.proposedStart.toISOString(),
    proposedEnd: row.proposedEnd.toISOString(),
    mode: row.mode,
    status: row.status,
    decidedById: row.decidedById,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    decidedNote: row.decidedNote,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toSessionView(row: SessionRow): SessionView {
  return {
    id: row.id,
    meetingId: row.meetingId,
    mentorId: row.mentorId,
    studentId: row.studentId,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    status: row.status,
    mentorRemark: row.mentorRemark,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    student: {
      id: row.student.id,
      fullName: row.student.fullName,
      email: row.student.email,
      departmentId: row.student.departmentId,
      rollNumber: row.student.studentProfile?.rollNumber ?? null,
    },
    mentor: row.mentor,
    meeting: {
      id: row.meeting.id,
      title: row.meeting.title,
      weekStart: row.meeting.weekStart.toISOString(),
      scheduledStart: row.meeting.scheduledStart.toISOString(),
      scheduledEnd: row.meeting.scheduledEnd.toISOString(),
      mode: row.meeting.mode,
      status: row.meeting.status,
    },
  };
}

export function toMeetingView(
  row: MeetingDetailRow,
  scopedParticipants: ParticipantRow[],
  myParticipation?: ParticipantRow | null,
): MeetingView {
  return {
    id: row.id,
    departmentId: row.departmentId,
    department: row.department,
    title: row.title,
    weekStart: row.weekStart.toISOString(),
    scheduledStart: row.scheduledStart.toISOString(),
    scheduledEnd: row.scheduledEnd.toISOString(),
    mode: row.mode,
    status: row.status,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    participantCount: scopedParticipants.length,
    attendedCount: scopedParticipants.filter((p) => p.status === AttendanceStatus.ATTENDED).length,
    pendingAvailabilityCount: scopedParticipants.filter(
      (p) => p.availability === AvailabilityStatus.PENDING,
    ).length,
    pendingRescheduleCount: row.rescheduleRequests.filter(
      (r) => r.status === RescheduleStatus.PENDING,
    ).length,
    ...(myParticipation !== undefined
      ? { myParticipation: myParticipation ? toParticipantView(myParticipation) : null }
      : {}),
  };
}

export function toMeetingDetailView(
  row: MeetingDetailRow,
  scopedParticipants: ParticipantRow[],
  scopedSessions: SessionRow[],
  myParticipation?: ParticipantRow | null,
  scopedReschedules?: RescheduleRow[],
): MeetingDetailView {
  return {
    ...toMeetingView(row, scopedParticipants, myParticipation),
    participants: scopedParticipants.map(toParticipantView),
    sessions: scopedSessions.map(toSessionView),
    rescheduleRequests: (scopedReschedules ?? row.rescheduleRequests).map(toRescheduleView),
  };
}
