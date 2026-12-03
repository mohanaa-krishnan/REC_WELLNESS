import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import {
  AttendanceStatus,
  MeetingMode,
  MeetingStatus,
  Role,
  SessionStatus,
} from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { SessionsService } from './sessions.service';

const CSE = '11111111-1111-4111-8111-111111111111';
const MEETING_ID = '33333333-3333-4333-8333-333333333333';

const mentor1: AuthUser = {
  id: 'mentor-1',
  email: 'mentor1.cse@rec.edu.in',
  fullName: 'Mentor 1',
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
const student2: AuthUser = {
  id: 'student-2',
  email: 'student2.cse@rec.edu.in',
  fullName: 'Student 2',
  role: Role.STUDENT,
  departmentId: CSE,
};

function makeSessionRow(overrides: Record<string, unknown> = {}) {
  const now = new Date();
  return {
    id: 'session-1',
    meetingId: MEETING_ID,
    mentorId: mentor1.id,
    studentId: student1.id,
    startedAt: now,
    endedAt: null,
    status: SessionStatus.IN_PROGRESS,
    mentorRemark: null,
    createdAt: now,
    updatedAt: now,
    student: {
      id: student1.id,
      fullName: 'Student 1',
      email: student1.email,
      departmentId: CSE,
      studentProfile: { rollNumber: 'R1' },
    },
    mentor: {
      id: mentor1.id,
      fullName: mentor1.fullName,
      email: mentor1.email,
      departmentId: CSE,
    },
    meeting: {
      id: MEETING_ID,
      title: 'CSE Weekly',
      weekStart: now,
      scheduledStart: now,
      scheduledEnd: now,
      mode: MeetingMode.IN_PERSON,
      status: MeetingStatus.SCHEDULED,
    },
    ...overrides,
  };
}

function build() {
  const notifications = { createMany: jest.fn().mockResolvedValue(undefined) };
  const prisma = {
    meeting: { findUnique: jest.fn() },
    meetingParticipant: { findUnique: jest.fn() },
    mentorAllocation: { findFirst: jest.fn().mockResolvedValue({ id: 'alloc-1' }) },
    session: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown): unknown => cb(prisma));
  const policy = new AccessPolicyService(prisma as never);
  const service = new SessionsService(prisma as never, policy, notifications as never);
  return { service, prisma, notifications };
}

describe('SessionsService', () => {
  it('starts a session for an attended student on today/earlier meeting', async () => {
    const { service, prisma } = build();
    prisma.meeting.findUnique.mockResolvedValue({
      id: MEETING_ID,
      departmentId: CSE,
      scheduledStart: new Date(Date.now() - 3600_000),
      status: MeetingStatus.SCHEDULED,
    });
    prisma.meetingParticipant.findUnique.mockResolvedValue({
      id: 'p-1',
      studentId: student1.id,
      mentorId: mentor1.id,
      status: AttendanceStatus.ATTENDED,
    });
    prisma.session.findUnique.mockResolvedValue(null);
    prisma.session.create.mockResolvedValue(makeSessionRow());

    const created = await service.create(mentor1, { meetingId: MEETING_ID, studentId: student1.id });
    expect(created.status).toBe(SessionStatus.IN_PROGRESS);
    expect(created.studentId).toBe(student1.id);
  });

  it('rejects duplicate session for [meetingId, studentId] with 409', async () => {
    const { service, prisma } = build();
    prisma.meeting.findUnique.mockResolvedValue({
      id: MEETING_ID,
      departmentId: CSE,
      scheduledStart: new Date(Date.now() - 3600_000),
      status: MeetingStatus.SCHEDULED,
    });
    prisma.meetingParticipant.findUnique.mockResolvedValue({
      id: 'p-1',
      studentId: student1.id,
      mentorId: mentor1.id,
      status: AttendanceStatus.ATTENDED,
    });
    prisma.session.findUnique.mockResolvedValue({ id: 'existing-session' });

    await expect(
      service.create(mentor1, { meetingId: MEETING_ID, studentId: student1.id }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects starting a session for a non-attended student', async () => {
    const { service, prisma } = build();
    prisma.meeting.findUnique.mockResolvedValue({
      id: MEETING_ID,
      departmentId: CSE,
      scheduledStart: new Date(Date.now() - 3600_000),
      status: MeetingStatus.SCHEDULED,
    });
    prisma.meetingParticipant.findUnique.mockResolvedValue({
      id: 'p-1',
      studentId: student1.id,
      mentorId: mentor1.id,
      status: AttendanceStatus.ABSENT,
    });

    await expect(
      service.create(mentor1, { meetingId: MEETING_ID, studentId: student1.id }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects starting a session for a future-day meeting', async () => {
    const { service, prisma } = build();
    prisma.meeting.findUnique.mockResolvedValue({
      id: MEETING_ID,
      departmentId: CSE,
      scheduledStart: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      status: MeetingStatus.SCHEDULED,
    });
    prisma.meetingParticipant.findUnique.mockResolvedValue({
      id: 'p-1',
      studentId: student1.id,
      mentorId: mentor1.id,
      status: AttendanceStatus.ATTENDED,
    });

    await expect(
      service.create(mentor1, { meetingId: MEETING_ID, studentId: student1.id }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('completes a session with remark and notifies the student', async () => {
    const { service, prisma, notifications } = build();
    prisma.session.findUnique.mockResolvedValue(makeSessionRow());
    prisma.session.update.mockResolvedValue(
      makeSessionRow({
        status: SessionStatus.COMPLETED,
        endedAt: new Date(),
        mentorRemark: 'Good progress.',
      }),
    );

    const updated = await service.update(mentor1, 'session-1', {
      mentorRemark: 'Good progress.',
      status: SessionStatus.COMPLETED,
    });

    expect(updated.status).toBe(SessionStatus.COMPLETED);
    expect(updated.mentorRemark).toBe('Good progress.');
    expect(notifications.createMany).toHaveBeenCalledTimes(1);
  });

  it('forbids a student from reading another student session (403)', async () => {
    const { service, prisma } = build();
    prisma.session.findUnique.mockResolvedValue(makeSessionRow());

    await expect(service.getById(student2, 'session-1')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getById(student1, 'session-1')).resolves.toMatchObject({ id: 'session-1' });
  });
});
