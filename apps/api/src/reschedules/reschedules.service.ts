import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  MeetingStatus,
  type RescheduleRequestView,
  RescheduleStatus,
  Role,
  UserStatus,
} from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { rescheduleInclude, toRescheduleView } from '../meetings/meetings.mapper';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { CreateRescheduleDto, DecideRescheduleDto } from './reschedules.dto';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function startOfWeekUtc(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
  return d;
}

export function isWithinSameWeek(weekStart: Date, start: Date, end: Date): boolean {
  const min = weekStart.getTime();
  const max = min + SEVEN_DAYS_MS;
  return start.getTime() >= min && end.getTime() <= max;
}

@Injectable()
export class ReschedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicyService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Creates a PENDING reschedule request for a meeting.
   * Enforces at most one PENDING reschedule request per meeting (409 Conflict).
   * Notifies deciders (department HOD + active SUPER_ADMINs).
   */
  async request(
    actor: AuthUser,
    meetingId: string,
    dto: CreateRescheduleDto,
  ): Promise<RescheduleRequestView> {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { id: true, title: true, departmentId: true, status: true },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }
    if (meeting.status === MeetingStatus.CANCELLED || meeting.status === MeetingStatus.COMPLETED) {
      throw new BadRequestException('Cannot reschedule a completed or cancelled meeting');
    }

    const allowed = await this.policy.canRequestReschedule(actor, {
      id: meeting.id,
      departmentId: meeting.departmentId,
    });
    if (!allowed) {
      throw new ForbiddenException('You do not have permission to request a reschedule for this meeting');
    }

    const proposedStart = new Date(dto.proposedStart);
    const proposedEnd = new Date(dto.proposedEnd);
    if (proposedEnd.getTime() <= proposedStart.getTime()) {
      throw new BadRequestException('proposedEnd must be after proposedStart');
    }

    const existingPending = await this.prisma.rescheduleRequest.findFirst({
      where: { meetingId, status: RescheduleStatus.PENDING },
      select: { id: true },
    });
    if (existingPending) {
      throw new ConflictException('A pending reschedule request already exists for this meeting');
    }

    // Resolve deciders (department HOD + active SUPER_ADMINs)
    const deciders = await this.prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        id: { not: actor.id },
        OR: [
          { role: Role.SUPER_ADMIN },
          ...(meeting.departmentId
            ? [{ role: Role.HOD, departmentId: meeting.departmentId }]
            : []),
        ],
      },
      select: { id: true },
    });

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.rescheduleRequest.create({
          data: {
            meetingId,
            requestedById: actor.id,
            reason: dto.reason.trim(),
            proposedStart,
            proposedEnd,
            mode: dto.mode,
            status: RescheduleStatus.PENDING,
            pendingKey: meetingId,
          },
          include: rescheduleInclude,
        });

        await this.notifications.createMany(
          deciders.map((d) => ({
            userId: d.id,
            type: 'RESCHEDULE_REQUESTED',
            title: `Reschedule requested: ${meeting.title}`,
            body: `${actor.fullName} requested a reschedule (${dto.mode.replace('_', ' ')}).`,
            data: { meetingId, rescheduleId: row.id },
          })),
          tx,
        );

        return row;
      });
      return toRescheduleView(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A pending reschedule request already exists for this meeting');
      }
      throw error;
    }
  }

  /**
   * Approves or rejects a PENDING reschedule request (HOD own department or SUPER_ADMIN).
   * Approval enforces the same-week rule unless `allowOutsideWeek: true` is explicitly sent.
   * Updates meeting time/mode/status to RESCHEDULED and notifies participants.
   */
  async decide(
    actor: AuthUser,
    id: string,
    dto: DecideRescheduleDto,
  ): Promise<RescheduleRequestView> {
    const request = await this.prisma.rescheduleRequest.findUnique({
      where: { id },
      include: {
        meeting: {
          select: {
            id: true,
            title: true,
            departmentId: true,
            weekStart: true,
            status: true,
            participants: { select: { studentId: true, mentorId: true } },
          },
        },
      },
    });
    if (!request) {
      throw new NotFoundException('Reschedule request not found');
    }
    if (!this.policy.canDecideReschedule(actor, request.meeting.departmentId)) {
      throw new ForbiddenException('You can only decide reschedule requests in your own department');
    }
    if (request.status !== RescheduleStatus.PENDING) {
      throw new ConflictException('This reschedule request has already been decided');
    }

    const allowOutsideWeek = dto.allowOutsideWeek === true;
    const withinWeek = isWithinSameWeek(
      request.meeting.weekStart,
      request.proposedStart,
      request.proposedEnd,
    );
    if (dto.decision === 'APPROVED' && !withinWeek && !allowOutsideWeek) {
      throw new BadRequestException(
        'Proposed slot falls outside the meeting week; pass allowOutsideWeek=true to override',
      );
    }

    const decidedAt = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.rescheduleRequest.update({
        where: { id },
        data: {
          status:
            dto.decision === 'APPROVED' ? RescheduleStatus.APPROVED : RescheduleStatus.REJECTED,
          decidedById: actor.id,
          decidedAt,
          decidedNote: dto.decidedNote?.trim() || null,
          pendingKey: null,
        },
        include: rescheduleInclude,
      });

      if (dto.decision === 'APPROVED') {
        await tx.meeting.update({
          where: { id: request.meetingId },
          data: {
            scheduledStart: request.proposedStart,
            scheduledEnd: request.proposedEnd,
            mode: request.mode,
            status: MeetingStatus.RESCHEDULED,
            ...(!withinWeek ? { weekStart: startOfWeekUtc(request.proposedStart) } : {}),
          },
        });
      }

      // Notify participants (students + mentors) and the original requester
      const recipientIds = new Set<string>();
      for (const p of request.meeting.participants) {
        recipientIds.add(p.studentId);
        recipientIds.add(p.mentorId);
      }
      recipientIds.add(request.requestedById);
      recipientIds.delete(actor.id);

      const approved = dto.decision === 'APPROVED';
      await this.notifications.createMany(
        Array.from(recipientIds).map((userId) => ({
          userId,
          type: 'RESCHEDULE_DECIDED',
          title: approved
            ? `Meeting rescheduled: ${request.meeting.title}`
            : `Reschedule declined: ${request.meeting.title}`,
          body: approved
            ? `The meeting has been rescheduled (${request.mode.replace('_', ' ')}). Check your schedule for the updated time.`
            : `The reschedule request was rejected.${dto.decidedNote ? ` Note: ${dto.decidedNote.trim()}` : ''}`,
          data: {
            meetingId: request.meetingId,
            rescheduleId: request.id,
            decision: dto.decision,
          },
        })),
        tx,
      );

      return row;
    });

    return toRescheduleView(updated);
  }
}
