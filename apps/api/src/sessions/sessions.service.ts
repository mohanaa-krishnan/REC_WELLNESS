import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  AttendanceStatus,
  MeetingStatus,
  Role,
  SessionStatus,
  type SessionView,
} from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { sessionInMeetingInclude, toSessionView } from '../meetings/meetings.mapper';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { CreateSessionDto, UpdateSessionDto } from './sessions.dto';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Returns the UTC timestamp corresponding to 23:59:59.999 IST of the current IST calendar day. */
export function endOfTodayIstUtc(now: Date = new Date()): Date {
  const istMs = now.getTime() + IST_OFFSET_MS;
  const istDate = new Date(istMs);
  const endOfIstDayAsUtc = Date.UTC(
    istDate.getUTCFullYear(),
    istDate.getUTCMonth(),
    istDate.getUTCDate(),
    23,
    59,
    59,
    999,
  );
  return new Date(endOfIstDayAsUtc - IST_OFFSET_MS);
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicyService,
    private readonly notifications: NotificationsService,
  ) {}

  async listMy(actor: AuthUser): Promise<SessionView[]> {
    let where: Prisma.SessionWhereInput;
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        where = {};
        break;
      case Role.HOD:
        where = {
          student: {
            departmentId: actor.departmentId ?? '00000000-0000-0000-0000-000000000000',
          },
        };
        break;
      case Role.FACULTY_MENTOR:
        where = { mentorId: actor.id };
        break;
      case Role.STUDENT:
        where = { studentId: actor.id };
        break;
      default:
        throw new ForbiddenException('Your role does not have access to sessions');
    }

    const rows = await this.prisma.session.findMany({
      where,
      include: sessionInMeetingInclude,
      orderBy: { startedAt: 'desc' },
      take: 100,
    });
    return rows.map(toSessionView);
  }

  /**
   * Starts a session for an ATTENDED participant on a meeting scheduled today or earlier.
   * Rejects duplicates via unique [meetingId, studentId] with 409 Conflict.
   */
  async create(actor: AuthUser, dto: CreateSessionDto): Promise<SessionView> {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: dto.meetingId },
      select: { id: true, departmentId: true, scheduledStart: true, status: true },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }
    if (meeting.status === MeetingStatus.CANCELLED) {
      throw new BadRequestException('Cannot start a session for a cancelled meeting');
    }

    const participant = await this.prisma.meetingParticipant.findUnique({
      where: {
        meetingId_studentId: { meetingId: dto.meetingId, studentId: dto.studentId },
      },
      select: { id: true, studentId: true, mentorId: true, status: true },
    });
    if (!participant) {
      throw new NotFoundException('Student is not a participant in this meeting');
    }

    const allowed = await this.policy.canMarkAttendance(
      actor,
      dto.studentId,
      meeting.departmentId,
    );
    if (!allowed || (actor.role === Role.FACULTY_MENTOR && participant.mentorId !== actor.id)) {
      throw new ForbiddenException(
        'You can only start sessions for students actively allocated to you',
      );
    }

    if (participant.status !== AttendanceStatus.ATTENDED) {
      throw new BadRequestException(
        'A session can only start once the student is marked ATTENDED',
      );
    }

    if (meeting.scheduledStart.getTime() > endOfTodayIstUtc().getTime()) {
      throw new BadRequestException(
        'A session can only start on the day of the meeting or earlier meetings',
      );
    }

    const existing = await this.prisma.session.findUnique({
      where: { meetingId_studentId: { meetingId: dto.meetingId, studentId: dto.studentId } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('A session already exists for this student in this meeting');
    }

    try {
      const created = await this.prisma.session.create({
        data: {
          meetingId: dto.meetingId,
          studentId: dto.studentId,
          mentorId: participant.mentorId,
          startedAt: new Date(),
          status: SessionStatus.IN_PROGRESS,
        },
        include: sessionInMeetingInclude,
      });
      return toSessionView(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A session already exists for this student in this meeting');
      }
      throw error;
    }
  }

  async getById(actor: AuthUser, id: string): Promise<SessionView> {
    const row = await this.prisma.session.findUnique({
      where: { id },
      include: sessionInMeetingInclude,
    });
    if (!row) {
      throw new NotFoundException('Session not found');
    }
    const allowed = this.policy.canReadSession(actor, {
      id: row.id,
      mentorId: row.mentorId,
      studentId: row.studentId,
      studentDepartmentId: row.student.departmentId,
    });
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this session');
    }
    return toSessionView(row);
  }

  async update(actor: AuthUser, id: string, dto: UpdateSessionDto): Promise<SessionView> {
    const existing = await this.prisma.session.findUnique({
      where: { id },
      include: sessionInMeetingInclude,
    });
    if (!existing) {
      throw new NotFoundException('Session not found');
    }
    const allowed = this.policy.canManageSession(actor, {
      id: existing.id,
      mentorId: existing.mentorId,
      studentId: existing.studentId,
      studentDepartmentId: existing.student.departmentId,
    });
    if (!allowed) {
      throw new ForbiddenException('You do not have permission to update this session');
    }

    const nextStatus = dto.status ?? existing.status;
    const isCompleting =
      nextStatus === SessionStatus.COMPLETED && existing.status !== SessionStatus.COMPLETED;
    const endedAt =
      dto.endedAt !== undefined
        ? new Date(dto.endedAt)
        : nextStatus === SessionStatus.COMPLETED
          ? (existing.endedAt ?? new Date())
          : existing.endedAt;

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.session.update({
        where: { id },
        data: {
          ...(dto.mentorRemark !== undefined ? { mentorRemark: dto.mentorRemark.trim() } : {}),
          status: nextStatus,
          endedAt,
        },
        include: sessionInMeetingInclude,
      });

      if (isCompleting) {
        await this.notifications.createMany(
          [
            {
              userId: row.studentId,
              type: 'SESSION_COMPLETED',
              title: `Session completed: ${row.meeting.title}`,
              body: row.mentorRemark
                ? 'Your mentor completed the session and recorded remarks.'
                : 'Your mentor marked your mentoring session as completed.',
              data: { sessionId: row.id, meetingId: row.meetingId },
            },
          ],
          tx,
        );
      }

      return row;
    });

    return toSessionView(updated);
  }
}
