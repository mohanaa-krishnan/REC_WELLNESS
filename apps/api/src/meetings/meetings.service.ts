import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  AttendanceStatus,
  AvailabilityStatus,
  type CreateMeetingResponse,
  type MeetingDetailView,
  type MeetingParticipantView,
  MeetingStatus,
  type MeetingView,
  type Paginated,
  Role,
  UserStatus,
} from '@rec/shared-types';

import { buildMeta, toSkipTake } from '../common/pagination';
import type { AuthUser } from '../common/types';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicyService } from '../rbac/access-policy.service';

import {
  AcknowledgeMeetingDto,
  CreateMeetingDto,
  ListMeetingsQueryDto,
  MarkAttendanceDto,
  UpdateMeetingDto,
} from './meetings.dto';
import {
  meetingDetailInclude,
  type MeetingDetailRow,
  participantInclude,
  type ParticipantRow,
  type RescheduleRow,
  type SessionRow,
  toMeetingDetailView,
  toMeetingView,
  toParticipantView,
} from './meetings.mapper';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class MeetingsService {
  private readonly logger = new Logger(MeetingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicyService,
    private readonly notifications: NotificationsService,
  ) {}

  async listMy(actor: AuthUser): Promise<MeetingView[]> {
    const where = this.scopeWhere(actor);
    const rows = await this.prisma.meeting.findMany({
      where,
      include: meetingDetailInclude,
      orderBy: [{ scheduledStart: 'desc' }],
      take: 50,
    });
    return rows.map((row) => this.mapMeetingSummaryForActor(actor, row));
  }

  async list(actor: AuthUser, query: ListMeetingsQueryDto): Promise<Paginated<MeetingView>> {
    const scope = this.scopeWhere(actor);
    // HOD is always forced to their own department regardless of departmentId query param.
    const departmentFilter =
      actor.role === Role.HOD
        ? actor.departmentId
          ? { departmentId: actor.departmentId }
          : { departmentId: '00000000-0000-0000-0000-000000000000' }
        : query.departmentId
          ? { departmentId: query.departmentId }
          : {};

    let weekFilter: Prisma.MeetingWhereInput = {};
    if (query.weekStart) {
      const start = new Date(query.weekStart);
      if (Number.isNaN(start.getTime())) {
        throw new BadRequestException('Invalid weekStart date');
      }
      const end = new Date(start.getTime() + SEVEN_DAYS_MS);
      weekFilter = { weekStart: { gte: start, lt: end } };
    }

    const where: Prisma.MeetingWhereInput = {
      AND: [
        scope,
        departmentFilter,
        weekFilter,
        ...(query.status ? [{ status: query.status }] : []),
      ],
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.meeting.count({ where }),
      this.prisma.meeting.findMany({
        where,
        include: meetingDetailInclude,
        orderBy: [{ scheduledStart: 'desc' }],
        ...toSkipTake(query),
      }),
    ]);

    return {
      items: rows.map((row) => this.mapMeetingSummaryForActor(actor, row)),
      meta: buildMeta(query, total),
    };
  }

  /**
   * Creates a weekly meeting for a department inside a transaction and creates one
   * MeetingParticipant row for every ACTIVE student in that department that has an
   * ACTIVE MentorAllocation. Counts and warns about unallocated active students.
   */
  async create(actor: AuthUser, dto: CreateMeetingDto): Promise<CreateMeetingResponse> {
    const departmentId = actor.role === Role.HOD ? actor.departmentId : (dto.departmentId ?? null);
    if (!departmentId) {
      throw new BadRequestException('departmentId is required to create a meeting');
    }
    if (!this.policy.canManageMeeting(actor, departmentId)) {
      throw new ForbiddenException('You can only create meetings for your own department');
    }

    const weekStart = new Date(dto.weekStart);
    const scheduledStart = new Date(dto.scheduledStart);
    const scheduledEnd = new Date(dto.scheduledEnd);
    if (scheduledEnd.getTime() <= scheduledStart.getTime()) {
      throw new BadRequestException('scheduledEnd must be after scheduledStart');
    }

    const department = await this.prisma.department.findUnique({ where: { id: departmentId } });
    if (!department) {
      throw new NotFoundException('Department not found');
    }

    const { meeting, unallocatedStudentCount } = await this.prisma.$transaction(async (tx) => {
      const activeStudents = await tx.user.findMany({
        where: {
          departmentId,
          role: Role.STUDENT,
          status: UserStatus.ACTIVE,
        },
        select: {
          id: true,
          studentAllocations: {
            where: { isActive: true },
            orderBy: { assignedAt: 'desc' },
            take: 1,
            select: { mentorId: true },
          },
        },
      });

      const participantData: Array<{
        studentId: string;
        mentorId: string;
        status: AttendanceStatus;
        availability: AvailabilityStatus;
      }> = [];
      let unallocated = 0;

      for (const student of activeStudents) {
        const allocation = student.studentAllocations[0];
        if (!allocation) {
          unallocated += 1;
          continue;
        }
        participantData.push({
          studentId: student.id,
          mentorId: allocation.mentorId,
          status: AttendanceStatus.INVITED,
          availability: AvailabilityStatus.PENDING,
        });
      }

      const created = await tx.meeting.create({
        data: {
          departmentId,
          title: dto.title.trim(),
          weekStart,
          scheduledStart,
          scheduledEnd,
          mode: dto.mode,
          status: MeetingStatus.SCHEDULED,
          createdById: actor.id,
          ...(participantData.length > 0
            ? {
                participants: {
                  createMany: {
                    data: participantData,
                    skipDuplicates: true,
                  },
                },
              }
            : {}),
        },
        include: meetingDetailInclude,
      });

      if (participantData.length > 0) {
        await this.notifications.createMany(
          participantData.map((p) => ({
            userId: p.studentId,
            type: 'MEETING_CREATED',
            title: `New meeting: ${created.title}`,
            body: 'A weekly mentor-mentee meeting has been scheduled. Please confirm your availability.',
            data: { meetingId: created.id },
          })),
          tx,
        );
      }

      return { meeting: created, unallocatedStudentCount: unallocated };
    });

    if (unallocatedStudentCount > 0) {
      this.logger.warn(
        `Meeting ${meeting.id} (${department.code}): ${unallocatedStudentCount} active student(s) had no active mentor allocation and were excluded from participants.`,
      );
    }

    const detail = this.mapMeetingDetailForActor(actor, meeting);
    return { ...detail, unallocatedStudentCount };
  }

  async getById(actor: AuthUser, id: string): Promise<MeetingDetailView> {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id },
      include: meetingDetailInclude,
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }
    const allowed = await this.policy.canReadMeeting(actor, {
      id: meeting.id,
      departmentId: meeting.departmentId,
    });
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this meeting');
    }
    return this.mapMeetingDetailForActor(actor, meeting);
  }

  async update(actor: AuthUser, id: string, dto: UpdateMeetingDto): Promise<MeetingDetailView> {
    const existing = await this.prisma.meeting.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Meeting not found');
    }
    if (!this.policy.canManageMeeting(actor, existing.departmentId)) {
      throw new ForbiddenException('You cannot modify meetings outside your department');
    }

    const nextStart = dto.scheduledStart ? new Date(dto.scheduledStart) : existing.scheduledStart;
    const nextEnd = dto.scheduledEnd ? new Date(dto.scheduledEnd) : existing.scheduledEnd;
    if (nextEnd.getTime() <= nextStart.getTime()) {
      throw new BadRequestException('scheduledEnd must be after scheduledStart');
    }

    const updated = await this.prisma.meeting.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.scheduledStart !== undefined ? { scheduledStart: nextStart } : {}),
        ...(dto.scheduledEnd !== undefined ? { scheduledEnd: nextEnd } : {}),
        ...(dto.mode !== undefined ? { mode: dto.mode } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: meetingDetailInclude,
    });
    return this.mapMeetingDetailForActor(actor, updated);
  }

  /**
   * Student acknowledges their availability for a meeting.
   * Keeps `status` (AttendanceStatus) strictly separate from `availability` (AvailabilityStatus).
   * Re-acknowledging before scheduledStart is allowed and overwrites.
   */
  async acknowledge(
    actor: AuthUser,
    meetingId: string,
    dto: AcknowledgeMeetingDto,
  ): Promise<MeetingParticipantView> {
    if (actor.role !== Role.STUDENT) {
      throw new ForbiddenException('Only students can acknowledge meeting availability');
    }

    if (dto.availability === AvailabilityStatus.UNAVAILABLE && !dto.unavailableReason) {
      throw new BadRequestException('unavailableReason is required when marking unavailable');
    }

    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { id: true, scheduledStart: true, status: true },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }
    if (meeting.status === MeetingStatus.CANCELLED || meeting.status === MeetingStatus.COMPLETED) {
      throw new BadRequestException('Cannot acknowledge a completed or cancelled meeting');
    }

    const participant = await this.prisma.meetingParticipant.findUnique({
      where: { meetingId_studentId: { meetingId, studentId: actor.id } },
    });
    if (!participant) {
      throw new ForbiddenException('You are not a participant in this meeting');
    }

    if (
      participant.availability !== AvailabilityStatus.PENDING &&
      Date.now() >= meeting.scheduledStart.getTime()
    ) {
      throw new ConflictException(
        'Availability has already been acknowledged and the meeting has started',
      );
    }

    const updated = await this.prisma.meetingParticipant.update({
      where: { id: participant.id },
      data: {
        availability: dto.availability,
        unavailableReason:
          dto.availability === AvailabilityStatus.UNAVAILABLE
            ? (dto.unavailableReason ?? null)
            : null,
        availabilityNote: dto.availabilityNote?.trim() || null,
        respondedAt: new Date(),
      },
      include: participantInclude,
    });

    return toParticipantView(updated);
  }

  /**
   * Marks attendance (ATTENDED | ABSENT | ON_DUTY | LEAVE) for one or more participants.
   * Mentors may only mark attendance for students actively allocated to them (403 otherwise).
   * Notifies each student whose attendance was marked.
   */
  async markAttendance(
    actor: AuthUser,
    meetingId: string,
    dto: MarkAttendanceDto,
  ): Promise<MeetingParticipantView[]> {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
      select: { id: true, title: true, departmentId: true, status: true },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }
    if (meeting.status === MeetingStatus.CANCELLED) {
      throw new BadRequestException('Cannot mark attendance for a cancelled meeting');
    }

    // Deduplicate by studentId (last entry wins if repeated in payload)
    const uniqueRecords = new Map<string, MarkAttendanceDto['records'][number]>();
    for (const rec of dto.records) {
      uniqueRecords.set(rec.studentId, rec);
    }
    const items = Array.from(uniqueRecords.values());

    const participants = await this.prisma.meetingParticipant.findMany({
      where: { meetingId, studentId: { in: items.map((i) => i.studentId) } },
      select: { id: true, studentId: true, mentorId: true },
    });
    const byStudentId = new Map(participants.map((p) => [p.studentId, p]));

    // Authorize every single student before writing anything
    for (const item of items) {
      const allowed = await this.policy.canMarkAttendance(
        actor,
        item.studentId,
        meeting.departmentId,
      );
      if (!allowed) {
        throw new ForbiddenException(
          'You can only mark attendance for students actively allocated to you',
        );
      }
      if (!byStudentId.has(item.studentId)) {
        throw new NotFoundException(`Student ${item.studentId} is not a participant in this meeting`);
      }
    }

    const now = new Date();
    const updatedRows = await this.prisma.$transaction(async (tx) => {
      const results: ParticipantRow[] = [];
      for (const item of items) {
        const participant = byStudentId.get(item.studentId);
        if (!participant) continue;
        const row = await tx.meetingParticipant.update({
          where: { id: participant.id },
          data: {
            status: item.status,
            attendanceMarkedAt: now,
            attendanceMarkedById: actor.id,
          },
          include: participantInclude,
        });
        results.push(row);
      }

      await this.notifications.createMany(
        items.map((item) => ({
          userId: item.studentId,
          type: 'ATTENDANCE_MARKED',
          title: `Attendance updated: ${meeting.title}`,
          body: `Your attendance was marked as ${item.status.replace('_', ' ')}.`,
          data: { meetingId: meeting.id, status: item.status },
        })),
        tx,
      );

      return results;
    });

    return updatedRows.map(toParticipantView);
  }

  private scopeWhere(actor: AuthUser): Prisma.MeetingWhereInput {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return {};
      case Role.HOD:
        return {
          departmentId: actor.departmentId ?? '00000000-0000-0000-0000-000000000000',
        };
      case Role.FACULTY_MENTOR:
        return { participants: { some: { mentorId: actor.id } } };
      case Role.STUDENT:
        return { participants: { some: { studentId: actor.id } } };
      default:
        throw new ForbiddenException('Your role does not have access to meetings');
    }
  }

  private scopeParticipants(actor: AuthUser, participants: ParticipantRow[]): ParticipantRow[] {
    if (actor.role === Role.STUDENT) {
      return participants.filter((p) => p.studentId === actor.id);
    }
    if (actor.role === Role.FACULTY_MENTOR) {
      return participants.filter((p) => p.mentorId === actor.id);
    }
    return participants;
  }

  private scopeSessions(actor: AuthUser, sessions: SessionRow[]): SessionRow[] {
    if (actor.role === Role.STUDENT) {
      return sessions.filter((s) => s.studentId === actor.id);
    }
    if (actor.role === Role.FACULTY_MENTOR) {
      return sessions.filter((s) => s.mentorId === actor.id);
    }
    return sessions;
  }

  private scopeReschedules(
    actor: AuthUser,
    reschedules: RescheduleRow[],
    scopedParticipants: ParticipantRow[],
  ): RescheduleRow[] {
    if (actor.role === Role.STUDENT) {
      return reschedules.filter((r) => r.requestedById === actor.id);
    }
    if (actor.role === Role.FACULTY_MENTOR) {
      const menteeIds = new Set(scopedParticipants.map((p) => p.studentId));
      return reschedules.filter(
        (r) => r.requestedById === actor.id || menteeIds.has(r.requestedById),
      );
    }
    return reschedules;
  }

  private mapMeetingSummaryForActor(actor: AuthUser, row: MeetingDetailRow): MeetingView {
    const scopedParticipants = this.scopeParticipants(actor, row.participants);
    const myParticipation =
      actor.role === Role.STUDENT ? (scopedParticipants[0] ?? null) : undefined;
    return toMeetingView(row, scopedParticipants, myParticipation);
  }

  private mapMeetingDetailForActor(actor: AuthUser, row: MeetingDetailRow): MeetingDetailView {
    const scopedParticipants = this.scopeParticipants(actor, row.participants);
    const scopedSessions = this.scopeSessions(actor, row.sessions);
    const scopedReschedules = this.scopeReschedules(actor, row.rescheduleRequests, scopedParticipants);
    const myParticipation =
      actor.role === Role.STUDENT ? (scopedParticipants[0] ?? null) : undefined;
    return toMeetingDetailView(
      row,
      scopedParticipants,
      scopedSessions,
      myParticipation,
      scopedReschedules,
    );
  }
}
