import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  AttendanceStatus,
  AvailabilityStatus,
  type HodDashboardView,
  MeetingStatus,
  type MentorDashboardView,
  RescheduleStatus,
  Role,
  SessionStatus,
  type StudentDashboardView,
  UserStatus,
} from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { meetingDetailInclude, toMeetingView } from '../meetings/meetings.mapper';
import { PrismaService } from '../prisma/prisma.service';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function startOfWeekUtc(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
  return d;
}

function percentage(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentDashboard(actor: AuthUser): Promise<StudentDashboardView> {
    if (actor.role !== Role.STUDENT) {
      throw new ForbiddenException('Student dashboard is only available to students');
    }

    const now = new Date();
    const [
      upcomingMeetings,
      attendedParticipantsCount,
      completedSessionsCount,
      nonCancelledParticipations,
      activeAllocation,
      recentRemarkSessions,
      unreadNotificationsCount,
    ] = await Promise.all([
      this.prisma.meeting.findMany({
        where: {
          status: { in: [MeetingStatus.SCHEDULED, MeetingStatus.RESCHEDULED] },
          scheduledEnd: { gte: now },
          participants: { some: { studentId: actor.id } },
        },
        include: meetingDetailInclude,
        orderBy: { scheduledStart: 'asc' },
        take: 10,
      }),
      this.prisma.meetingParticipant.count({
        where: { studentId: actor.id, status: AttendanceStatus.ATTENDED },
      }),
      this.prisma.session.count({
        where: { studentId: actor.id, status: SessionStatus.COMPLETED },
      }),
      this.prisma.meetingParticipant.count({
        where: {
          studentId: actor.id,
          meeting: { status: { not: MeetingStatus.CANCELLED } },
        },
      }),
      this.prisma.mentorAllocation.findFirst({
        where: { studentId: actor.id, isActive: true },
        orderBy: { assignedAt: 'desc' },
        include: {
          mentor: {
            select: {
              id: true,
              fullName: true,
              email: true,
              departmentId: true,
              facultyProfile: { select: { employeeId: true, designation: true } },
            },
          },
        },
      }),
      this.prisma.session.findMany({
        where: {
          studentId: actor.id,
          mentorRemark: { not: null },
        },
        orderBy: { startedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          startedAt: true,
          mentorRemark: true,
          mentor: { select: { fullName: true } },
          meeting: { select: { title: true } },
        },
      }),
      this.prisma.notification.count({
        where: { userId: actor.id, readAt: null },
      }),
    ]);

    const mappedUpcoming = upcomingMeetings.map((row) => {
      const own = row.participants.filter((p) => p.studentId === actor.id);
      return toMeetingView(row, own, own[0] ?? null);
    });

    const upcomingMeeting = mappedUpcoming[0] ?? null;
    const pendingAcknowledgement =
      mappedUpcoming.find(
        (m) => m.myParticipation?.availability === AvailabilityStatus.PENDING,
      ) ?? null;

    const pendingSessionsCount = Math.max(0, nonCancelledParticipations - completedSessionsCount);

    const mentor = activeAllocation
      ? {
          id: activeAllocation.mentor.id,
          fullName: activeAllocation.mentor.fullName,
          email: activeAllocation.mentor.email,
          departmentId: activeAllocation.mentor.departmentId,
          employeeId: activeAllocation.mentor.facultyProfile?.employeeId ?? null,
          designation: activeAllocation.mentor.facultyProfile?.designation ?? null,
        }
      : null;

    return {
      upcomingMeeting,
      pendingAcknowledgement,
      attendedSessionsCount: attendedParticipantsCount,
      pendingSessionsCount,
      completedSessionsCount,
      mentor,
      recentRemarks: recentRemarkSessions
        .filter((s): s is typeof s & { mentorRemark: string } => Boolean(s.mentorRemark?.trim()))
        .map((s) => ({
          sessionId: s.id,
          meetingTitle: s.meeting.title,
          startedAt: s.startedAt.toISOString(),
          mentorRemark: s.mentorRemark,
          mentorName: s.mentor.fullName,
        })),
      unreadNotificationsCount,
    };
  }

  async getMentorDashboard(actor: AuthUser): Promise<MentorDashboardView> {
    if (actor.role !== Role.FACULTY_MENTOR) {
      throw new ForbiddenException('Mentor dashboard is only available to faculty mentors');
    }

    const weekStart = startOfWeekUtc(new Date());
    const weekEnd = new Date(weekStart.getTime() + SEVEN_DAYS_MS);

    const [
      thisWeekRows,
      menteeCount,
      attendancePendingCount,
      acknowledgementPendingCount,
      completedSessionsCount,
      missingRemarksCount,
      unreadNotificationsCount,
    ] = await Promise.all([
      this.prisma.meeting.findMany({
        where: {
          status: { not: MeetingStatus.CANCELLED },
          scheduledStart: { gte: weekStart, lt: weekEnd },
          participants: { some: { mentorId: actor.id } },
        },
        include: meetingDetailInclude,
        orderBy: { scheduledStart: 'asc' },
      }),
      this.prisma.mentorAllocation.count({
        where: { mentorId: actor.id, isActive: true },
      }),
      this.prisma.meetingParticipant.count({
        where: {
          mentorId: actor.id,
          status: AttendanceStatus.INVITED,
          meeting: { status: { not: MeetingStatus.CANCELLED } },
        },
      }),
      this.prisma.meetingParticipant.count({
        where: {
          mentorId: actor.id,
          availability: AvailabilityStatus.PENDING,
          meeting: {
            status: { in: [MeetingStatus.SCHEDULED, MeetingStatus.RESCHEDULED] },
          },
        },
      }),
      this.prisma.session.count({
        where: { mentorId: actor.id, status: SessionStatus.COMPLETED },
      }),
      this.prisma.session.count({
        where: {
          mentorId: actor.id,
          status: { not: SessionStatus.CANCELLED },
          OR: [{ mentorRemark: null }, { mentorRemark: '' }],
        },
      }),
      this.prisma.notification.count({
        where: { userId: actor.id, readAt: null },
      }),
    ]);

    const thisWeekMeetings = thisWeekRows.map((row) => {
      const own = row.participants.filter((p) => p.mentorId === actor.id);
      return toMeetingView(row, own);
    });

    return {
      thisWeekMeetings,
      menteeCount,
      attendancePendingCount,
      acknowledgementPendingCount,
      completedSessionsCount,
      missingRemarksCount,
      unreadNotificationsCount,
    };
  }

  async getHodDashboard(actor: AuthUser, requestedDeptId?: string): Promise<HodDashboardView> {
    if (actor.role !== Role.HOD && actor.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('HOD dashboard is only available to HODs and Super Admins');
    }

    // HOD is always pinned to their own department; SUPER_ADMIN may filter or view all.
    let departmentId: string | null;
    if (actor.role === Role.HOD) {
      if (!actor.departmentId) {
        throw new ForbiddenException('Your account is not linked to a department');
      }
      departmentId = actor.departmentId;
    } else {
      departmentId = requestedDeptId ?? null;
    }

    const meetingWhere: Prisma.MeetingWhereInput = {
      status: { not: MeetingStatus.CANCELLED },
      ...(departmentId ? { departmentId } : {}),
    };
    const participantWhere: Prisma.MeetingParticipantWhereInput = {
      meeting: meetingWhere,
    };
    const sessionWhere: Prisma.SessionWhereInput = {
      status: SessionStatus.COMPLETED,
      ...(departmentId ? { student: { departmentId } } : {}),
    };
    const mentorWhere: Prisma.UserWhereInput = {
      role: Role.FACULTY_MENTOR,
      status: UserStatus.ACTIVE,
      ...(departmentId ? { departmentId } : {}),
    };

    const [
      totalMeetings,
      completedMeetings,
      totalParticipants,
      attendedParticipants,
      sessionsCompleted,
      pendingRescheduleRequests,
      mentors,
    ] = await Promise.all([
      this.prisma.meeting.count({ where: meetingWhere }),
      this.prisma.meeting.count({
        where: {
          status: MeetingStatus.COMPLETED,
          ...(departmentId ? { departmentId } : {}),
        },
      }),
      this.prisma.meetingParticipant.count({ where: participantWhere }),
      this.prisma.meetingParticipant.count({
        where: { ...participantWhere, status: AttendanceStatus.ATTENDED },
      }),
      this.prisma.session.count({ where: sessionWhere }),
      this.prisma.rescheduleRequest.count({
        where: {
          status: RescheduleStatus.PENDING,
          ...(departmentId ? { meeting: { departmentId } } : {}),
        },
      }),
      this.prisma.user.findMany({
        where: mentorWhere,
        select: {
          id: true,
          fullName: true,
          email: true,
          _count: {
            select: {
              mentorAllocations: { where: { isActive: true } },
              sessionsAsMentor: { where: { status: SessionStatus.COMPLETED } },
            },
          },
        },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    const mentorsWithNoSessions = mentors
      .filter((m) => m._count.sessionsAsMentor === 0)
      .map((m) => ({
        id: m.id,
        fullName: m.fullName,
        email: m.email,
        menteeCount: m._count.mentorAllocations,
      }));

    return {
      departmentId,
      totalMeetings,
      completedMeetings,
      meetingCompletionRate: percentage(completedMeetings, totalMeetings),
      totalParticipants,
      attendedParticipants,
      attendanceRate: percentage(attendedParticipants, totalParticipants),
      sessionsCompleted,
      pendingRescheduleRequests,
      mentorsWithNoSessions,
    };
  }
}
