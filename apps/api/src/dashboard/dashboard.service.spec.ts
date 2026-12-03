import { ForbiddenException } from '@nestjs/common';
import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';

import { DashboardService } from './dashboard.service';

const CSE = '11111111-1111-4111-8111-111111111111';
const ECE = '22222222-2222-4222-8222-222222222222';

const hodCse: AuthUser = {
  id: 'hod-cse',
  email: 'hod.cse@rec.edu.in',
  fullName: 'HOD CSE',
  role: Role.HOD,
  departmentId: CSE,
};
const admin: AuthUser = {
  id: 'admin-1',
  email: 'admin@rec.edu.in',
  fullName: 'Admin',
  role: Role.SUPER_ADMIN,
  departmentId: null,
};
const mentor: AuthUser = {
  id: 'mentor-1',
  email: 'mentor1.cse@rec.edu.in',
  fullName: 'Mentor',
  role: Role.FACULTY_MENTOR,
  departmentId: CSE,
};
const student: AuthUser = {
  id: 'student-1',
  email: 'student1.cse@rec.edu.in',
  fullName: 'Student',
  role: Role.STUDENT,
  departmentId: CSE,
};

function build() {
  const prisma = {
    meeting: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(2),
    },
    meetingParticipant: { count: jest.fn().mockResolvedValue(4) },
    session: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(1),
    },
    mentorAllocation: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(2),
    },
    rescheduleRequest: { count: jest.fn().mockResolvedValue(1) },
    notification: { count: jest.fn().mockResolvedValue(1) },
    user: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'mentor-idle',
          fullName: 'Idle Mentor',
          email: 'idle@rec.edu.in',
          _count: { mentorAllocations: 2, sessionsAsMentor: 0 },
        },
      ]),
    },
  };
  return { service: new DashboardService(prisma as never), prisma };
}

describe('DashboardService scoping', () => {
  it('pins HOD dashboard to the HOD own department, ignoring a requested departmentId', async () => {
    const { service, prisma } = build();
    const res = await service.getHodDashboard(hodCse, ECE);

    expect(res.departmentId).toBe(CSE);
    expect(res.mentorsWithNoSessions).toHaveLength(1);
    const firstMeetingCountWhere = prisma.meeting.count.mock.calls[0][0].where;
    expect(firstMeetingCountWhere.departmentId).toBe(CSE);
  });

  it('allows SUPER_ADMIN to filter by department or view institution-wide', async () => {
    const { service } = build();
    const filtered = await service.getHodDashboard(admin, ECE);
    expect(filtered.departmentId).toBe(ECE);

    const all = await service.getHodDashboard(admin);
    expect(all.departmentId).toBeNull();
  });

  it('enforces role boundaries on student, mentor, and HOD dashboards', async () => {
    const { service } = build();
    await expect(service.getStudentDashboard(mentor)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getMentorDashboard(student)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getHodDashboard(student)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getHodDashboard(mentor)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
