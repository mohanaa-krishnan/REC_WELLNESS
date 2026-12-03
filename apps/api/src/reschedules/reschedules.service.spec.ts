import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { MeetingMode, MeetingStatus, RescheduleStatus, Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { ReschedulesService } from './reschedules.service';

const CSE = '11111111-1111-4111-8111-111111111111';
const ECE = '22222222-2222-4222-8222-222222222222';
const MEETING_ID = '33333333-3333-4333-8333-333333333333';

const hodCse: AuthUser = {
  id: 'hod-cse',
  email: 'hod.cse@rec.edu.in',
  fullName: 'HOD CSE',
  role: Role.HOD,
  departmentId: CSE,
};
const hodEce: AuthUser = {
  id: 'hod-ece',
  email: 'hod.ece@rec.edu.in',
  fullName: 'HOD ECE',
  role: Role.HOD,
  departmentId: ECE,
};
const mentorCse: AuthUser = {
  id: 'mentor-1',
  email: 'mentor1.cse@rec.edu.in',
  fullName: 'Mentor CSE',
  role: Role.FACULTY_MENTOR,
  departmentId: CSE,
};

const weekStart = new Date('2026-11-30T00:00:00.000Z');
const inWeekStart = new Date('2026-12-05T04:30:00.000Z');
const inWeekEnd = new Date('2026-12-05T06:30:00.000Z');
const nextWeekStart = new Date('2026-12-10T04:30:00.000Z');
const nextWeekEnd = new Date('2026-12-10T06:30:00.000Z');

function makeRescheduleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'req-1',
    meetingId: MEETING_ID,
    requestedById: mentorCse.id,
    requestedBy: { id: mentorCse.id, fullName: mentorCse.fullName, email: mentorCse.email, departmentId: CSE },
    reason: 'Workshop overlap',
    proposedStart: inWeekStart,
    proposedEnd: inWeekEnd,
    mode: MeetingMode.ONLINE,
    status: RescheduleStatus.PENDING,
    decidedById: null,
    decidedBy: null,
    decidedAt: null,
    decidedNote: null,
    pendingKey: MEETING_ID,
    createdAt: new Date(),
    ...overrides,
  };
}

function build() {
  const notifications = { createMany: jest.fn().mockResolvedValue(undefined) };
  const prisma = {
    meeting: { findUnique: jest.fn(), update: jest.fn().mockResolvedValue({}) },
    meetingParticipant: { findFirst: jest.fn(), findUnique: jest.fn() },
    user: { findMany: jest.fn().mockResolvedValue([{ id: hodCse.id }]) },
    rescheduleRequest: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown): unknown => cb(prisma));
  const policy = new AccessPolicyService(prisma as never);
  const service = new ReschedulesService(prisma as never, policy, notifications as never);
  return { service, prisma, notifications };
}

describe('ReschedulesService', () => {
  describe('request', () => {
    it('rejects a second PENDING reschedule request for the same meeting with 409', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue({
        id: MEETING_ID,
        title: 'CSE Weekly',
        departmentId: CSE,
        status: MeetingStatus.SCHEDULED,
      });
      prisma.meetingParticipant.findFirst.mockResolvedValue({ id: 'p-1' });
      prisma.rescheduleRequest.findFirst.mockResolvedValue({ id: 'existing-pending' });

      await expect(
        service.request(mentorCse, MEETING_ID, {
          reason: 'Conflict with lab exam',
          proposedStart: inWeekStart.toISOString(),
          proposedEnd: inWeekEnd.toISOString(),
          mode: MeetingMode.ONLINE,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('forbids an unallocated/other-department mentor from requesting reschedule (403)', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue({
        id: MEETING_ID,
        title: 'ECE Weekly',
        departmentId: ECE,
        status: MeetingStatus.SCHEDULED,
      });

      await expect(
        service.request(mentorCse, MEETING_ID, {
          reason: 'Not my department',
          proposedStart: inWeekStart.toISOString(),
          proposedEnd: inWeekEnd.toISOString(),
          mode: MeetingMode.ONLINE,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('decide', () => {
    it('approves same-week reschedule, updates meeting to RESCHEDULED, clears pendingKey and notifies participants', async () => {
      const { service, prisma, notifications } = build();
      prisma.rescheduleRequest.findUnique.mockResolvedValue({
        ...makeRescheduleRow(),
        meeting: {
          id: MEETING_ID,
          title: 'CSE Weekly',
          departmentId: CSE,
          weekStart,
          status: MeetingStatus.SCHEDULED,
          participants: [{ studentId: 's-1', mentorId: mentorCse.id }],
        },
      });
      prisma.rescheduleRequest.update.mockResolvedValue(
        makeRescheduleRow({
          status: RescheduleStatus.APPROVED,
          decidedById: hodCse.id,
          decidedAt: new Date(),
          decidedNote: 'Approved for Saturday',
          pendingKey: null,
        }),
      );

      const res = await service.decide(hodCse, 'req-1', {
        decision: 'APPROVED',
        decidedNote: 'Approved for Saturday',
      });

      expect(res.status).toBe(RescheduleStatus.APPROVED);
      expect(prisma.meeting.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: MEETING_ID },
          data: expect.objectContaining({
            mode: MeetingMode.ONLINE,
            status: MeetingStatus.RESCHEDULED,
          }),
        }),
      );
      expect(notifications.createMany).toHaveBeenCalledTimes(1);
    });

    it('rejects outside-week approval unless allowOutsideWeek is explicitly true', async () => {
      const { service, prisma } = build();
      prisma.rescheduleRequest.findUnique.mockResolvedValue({
        ...makeRescheduleRow({ proposedStart: nextWeekStart, proposedEnd: nextWeekEnd }),
        meeting: {
          id: MEETING_ID,
          title: 'CSE Weekly',
          departmentId: CSE,
          weekStart,
          status: MeetingStatus.SCHEDULED,
          participants: [],
        },
      });

      await expect(
        service.decide(hodCse, 'req-1', { decision: 'APPROVED' }),
      ).rejects.toBeInstanceOf(BadRequestException);

      prisma.rescheduleRequest.update.mockResolvedValue(
        makeRescheduleRow({
          proposedStart: nextWeekStart,
          proposedEnd: nextWeekEnd,
          status: RescheduleStatus.APPROVED,
          decidedById: hodCse.id,
          decidedAt: new Date(),
          pendingKey: null,
        }),
      );

      await expect(
        service.decide(hodCse, 'req-1', { decision: 'APPROVED', allowOutsideWeek: true }),
      ).resolves.toMatchObject({ status: RescheduleStatus.APPROVED });
    });

    it('forbids a HOD from deciding another department reschedule request (403)', async () => {
      const { service, prisma } = build();
      prisma.rescheduleRequest.findUnique.mockResolvedValue({
        ...makeRescheduleRow(),
        meeting: {
          id: MEETING_ID,
          title: 'CSE Weekly',
          departmentId: CSE,
          weekStart,
          status: MeetingStatus.SCHEDULED,
          participants: [],
        },
      });

      await expect(
        service.decide(hodEce, 'req-1', { decision: 'APPROVED' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
