import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import {
  AttendanceStatus,
  AvailabilityStatus,
  MeetingMode,
  MeetingStatus,
  RescheduleStatus,
  Role,
  UnavailabilityReason,
} from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { MeetingsService } from './meetings.service';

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
const mentor1: AuthUser = {
  id: 'mentor-1',
  email: 'mentor1.cse@rec.edu.in',
  fullName: 'Mentor 1',
  role: Role.FACULTY_MENTOR,
  departmentId: CSE,
};
const mentor2: AuthUser = {
  id: 'mentor-2',
  email: 'mentor2.cse@rec.edu.in',
  fullName: 'Mentor 2',
  role: Role.FACULTY_MENTOR,
  departmentId: CSE,
};
const student1: AuthUser = {
  id: 'student-1',
  email: 'student1.cse@rec.edu.in',
  fullName: 'Student 1',
  role: Role.STUDENT,
  departmentId: CSE,
};

function makeParticipantRow(studentId: string, mentorId: string) {
  return {
    id: `p-${studentId}`,
    meetingId: MEETING_ID,
    studentId,
    mentorId,
    status: AttendanceStatus.INVITED,
    availability: AvailabilityStatus.PENDING,
    unavailableReason: null,
    availabilityNote: null,
    respondedAt: null,
    attendanceMarkedAt: null,
    attendanceMarkedById: null,
    student: {
      id: studentId,
      fullName: `Student ${studentId}`,
      email: `${studentId}@rec.edu.in`,
      departmentId: CSE,
      studentProfile: { rollNumber: `R-${studentId}` },
    },
    mentor: {
      id: mentorId,
      fullName: `Mentor ${mentorId}`,
      email: `${mentorId}@rec.edu.in`,
      departmentId: CSE,
    },
  };
}

function makeMeetingRow(participants = [makeParticipantRow('student-1', 'mentor-1')]) {
  const now = new Date();
  return {
    id: MEETING_ID,
    departmentId: CSE,
    department: { id: CSE, code: 'CSE', name: 'CSE' },
    title: 'CSE Weekly',
    weekStart: now,
    scheduledStart: new Date(now.getTime() + 3600_000),
    scheduledEnd: new Date(now.getTime() + 10800_000),
    mode: MeetingMode.IN_PERSON,
    status: MeetingStatus.SCHEDULED,
    createdById: hodCse.id,
    createdAt: now,
    updatedAt: now,
    participants,
    sessions: [],
    rescheduleRequests: [],
  };
}

function build() {
  const notifications = { createMany: jest.fn().mockResolvedValue(undefined) };
  const prisma = {
    department: { findUnique: jest.fn().mockResolvedValue({ id: CSE, code: 'CSE', name: 'CSE' }) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    meeting: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
    },
    meetingParticipant: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
    },
    mentorAllocation: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((arg: unknown): unknown => {
    if (typeof arg === 'function') {
      return (arg as (tx: unknown) => unknown)(prisma);
    }
    return Promise.all(arg as Array<Promise<unknown>>);
  });
  const policy = new AccessPolicyService(prisma as never);
  const service = new MeetingsService(prisma as never, policy, notifications as never);
  return { service, prisma, notifications };
}

describe('MeetingsService', () => {
  describe('create', () => {
    it('creates participants for allocated active students, reports unallocatedStudentCount, and notifies participants', async () => {
      const { service, prisma, notifications } = build();
      prisma.user.findMany.mockResolvedValue([
        { id: 'student-1', studentAllocations: [{ mentorId: 'mentor-1' }] },
        { id: 'student-unallocated', studentAllocations: [] },
      ]);
      prisma.meeting.create.mockResolvedValue(makeMeetingRow());

      const start = new Date(Date.now() + 3600_000).toISOString();
      const end = new Date(Date.now() + 10800_000).toISOString();
      const res = await service.create(hodCse, {
        title: 'CSE Weekly',
        departmentId: ECE, // ignored for HOD -> forced to CSE
        weekStart: start,
        scheduledStart: start,
        scheduledEnd: end,
        mode: MeetingMode.IN_PERSON,
      });

      expect(res.unallocatedStudentCount).toBe(1);
      expect(res.participantCount).toBe(1);
      expect(prisma.meeting.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ departmentId: CSE }),
        }),
      );
      expect(notifications.createMany).toHaveBeenCalledTimes(1);
    });

    it('rejects scheduledEnd <= scheduledStart', async () => {
      const { service } = build();
      const t = new Date().toISOString();
      await expect(
        service.create(hodCse, {
          title: 'Bad slot',
          weekStart: t,
          scheduledStart: t,
          scheduledEnd: t,
          mode: MeetingMode.ONLINE,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('getById scoping', () => {
    it('filters out other students data when a student views a meeting', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue(
        makeMeetingRow([
          makeParticipantRow('student-1', 'mentor-1'),
          makeParticipantRow('student-2', 'mentor-1'),
        ]),
      );
      prisma.meetingParticipant.findUnique.mockResolvedValue({ id: 'p-student-1' });

      const detail = await service.getById(student1, MEETING_ID);
      expect(detail.participants).toHaveLength(1);
      expect(detail.participants[0]?.studentId).toBe('student-1');
    });

    it('forbids a student who is not a participant from viewing a meeting', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue(makeMeetingRow());
      prisma.meetingParticipant.findUnique.mockResolvedValue(null);

      await expect(service.getById(student1, MEETING_ID)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('acknowledge', () => {
    it('updates availability separately from attendance status and allows overwrite before meeting starts', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue({
        id: MEETING_ID,
        scheduledStart: new Date(Date.now() + 3600_000),
        status: MeetingStatus.SCHEDULED,
      });
      prisma.meetingParticipant.findUnique.mockResolvedValue({
        id: 'p-student-1',
        availability: AvailabilityStatus.AVAILABLE,
        status: AttendanceStatus.INVITED,
      });
      prisma.meetingParticipant.update.mockResolvedValue({
        ...makeParticipantRow('student-1', 'mentor-1'),
        availability: AvailabilityStatus.UNAVAILABLE,
        unavailableReason: UnavailabilityReason.ON_DUTY,
        availabilityNote: 'OD',
      });

      const res = await service.acknowledge(student1, MEETING_ID, {
        availability: AvailabilityStatus.UNAVAILABLE,
        unavailableReason: UnavailabilityReason.ON_DUTY,
        availabilityNote: 'OD',
      });

      expect(res.availability).toBe(AvailabilityStatus.UNAVAILABLE);
      expect(res.status).toBe(AttendanceStatus.INVITED);
      const updateData = prisma.meetingParticipant.update.mock.calls[0][0].data;
      expect(updateData.status).toBeUndefined();
    });

    it('rejects re-acknowledgement once the meeting has started', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue({
        id: MEETING_ID,
        scheduledStart: new Date(Date.now() - 60_000),
        status: MeetingStatus.SCHEDULED,
      });
      prisma.meetingParticipant.findUnique.mockResolvedValue({
        id: 'p-student-1',
        availability: AvailabilityStatus.AVAILABLE,
      });

      await expect(
        service.acknowledge(student1, MEETING_ID, { availability: AvailabilityStatus.AVAILABLE }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('markAttendance authorization', () => {
    it('allows an actively allocated mentor to mark attendance and notifies the student', async () => {
      const { service, prisma, notifications } = build();
      prisma.meeting.findUnique.mockResolvedValue({
        id: MEETING_ID,
        title: 'CSE Weekly',
        departmentId: CSE,
        status: MeetingStatus.SCHEDULED,
      });
      prisma.meetingParticipant.findMany.mockResolvedValue([
        { id: 'p-student-1', studentId: 'student-1', mentorId: 'mentor-1' },
      ]);
      prisma.mentorAllocation.findFirst.mockResolvedValue({ id: 'alloc-1' });
      prisma.meetingParticipant.update.mockResolvedValue({
        ...makeParticipantRow('student-1', 'mentor-1'),
        status: AttendanceStatus.ATTENDED,
      });

      const res = await service.markAttendance(mentor1, MEETING_ID, {
        records: [{ studentId: 'student-1', status: AttendanceStatus.ATTENDED }],
      });

      expect(res[0]?.status).toBe(AttendanceStatus.ATTENDED);
      expect(notifications.createMany).toHaveBeenCalledTimes(1);
    });

    it('forbids an unallocated mentor with 403', async () => {
      const { service, prisma } = build();
      prisma.meeting.findUnique.mockResolvedValue({
        id: MEETING_ID,
        title: 'CSE Weekly',
        departmentId: CSE,
        status: MeetingStatus.SCHEDULED,
      });
      prisma.meetingParticipant.findMany.mockResolvedValue([
        { id: 'p-student-1', studentId: 'student-1', mentorId: 'mentor-1' },
      ]);
      prisma.mentorAllocation.findFirst.mockResolvedValue(null);

      await expect(
        service.markAttendance(mentor2, MEETING_ID, {
          records: [{ studentId: 'student-1', status: AttendanceStatus.ATTENDED }],
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('getById information isolation', () => {
    it('hides other students participants and reschedule requests from a student caller', async () => {
      const { service, prisma } = build();
      const now = new Date();
      prisma.meeting.findUnique.mockResolvedValue({
        ...makeMeetingRow([
          makeParticipantRow('student-1', 'mentor-1'),
          makeParticipantRow('student-2', 'mentor-2'),
        ]),
        rescheduleRequests: [
          {
            id: 'req-own',
            meetingId: MEETING_ID,
            requestedById: 'student-1',
            requestedBy: {
              id: 'student-1',
              fullName: 'Student 1',
              email: 'student1.cse@rec.edu.in',
              departmentId: CSE,
            },
            reason: 'Own lab conflict',
            proposedStart: now,
            proposedEnd: new Date(now.getTime() + 3600_000),
            mode: MeetingMode.ONLINE,
            status: RescheduleStatus.PENDING,
            decidedById: null,
            decidedBy: null,
            decidedAt: null,
            decidedNote: null,
            createdAt: now,
          },
          {
            id: 'req-other',
            meetingId: MEETING_ID,
            requestedById: 'student-2',
            requestedBy: {
              id: 'student-2',
              fullName: 'Student 2',
              email: 'student2.cse@rec.edu.in',
              departmentId: CSE,
            },
            reason: 'Private medical appointment',
            proposedStart: now,
            proposedEnd: new Date(now.getTime() + 3600_000),
            mode: MeetingMode.ONLINE,
            status: RescheduleStatus.REJECTED,
            decidedById: null,
            decidedBy: null,
            decidedAt: null,
            decidedNote: null,
            createdAt: now,
          },
        ],
      });
      prisma.meetingParticipant.findUnique.mockResolvedValue({ id: 'p-student-1' });

      const detail = await service.getById(student1, MEETING_ID);

      expect(detail.participants.map((p) => p.studentId)).toEqual(['student-1']);
      expect(detail.rescheduleRequests.map((r) => r.id)).toEqual(['req-own']);
    });
  });
});
