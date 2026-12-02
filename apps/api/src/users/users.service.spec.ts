import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { ListUsersQueryDto } from './users.dto';
import { UsersService } from './users.service';

jest.mock('../auth/password', () => ({
  hashPassword: jest.fn().mockResolvedValue('hashed'),
  verifyPassword: jest.fn(),
}));

const CSE = 'dept-cse';

function query(overrides: Partial<ListUsersQueryDto> = {}): ListUsersQueryDto {
  return Object.assign(new ListUsersQueryDto(), overrides);
}

function build(findUnique?: jest.Mock) {
  const prisma = {
    $transaction: jest.fn((ops: Array<Promise<unknown>>) => Promise.all(ops)),
    user: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: findUnique ?? jest.fn(),
    },
    mentorAllocation: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const policy = new AccessPolicyService(prisma as never);
  return { service: new UsersService(prisma as never, policy), prisma };
}

const hod: AuthUser = { id: 'h1', email: 'h@rec.edu.in', fullName: 'H', role: Role.HOD, departmentId: CSE };
const student: AuthUser = { id: 's1', email: 's@rec.edu.in', fullName: 'S', role: Role.STUDENT, departmentId: CSE };

describe('UsersService scoping', () => {
  it('pins a HOD list query to their own department, ignoring a requested one', async () => {
    const { service, prisma } = build();

    await service.list(hod, query({ departmentId: 'dept-ece' }));

    const where = prisma.user.findMany.mock.calls[0][0].where;
    expect(where.departmentId).toBe(CSE);
  });

  it('does not constrain a super admin list query', async () => {
    const { service, prisma } = build();
    const admin: AuthUser = { ...hod, id: 'a1', role: Role.SUPER_ADMIN, departmentId: null };

    await service.list(admin, query({ departmentId: 'dept-ece' }));

    expect(prisma.user.findMany.mock.calls[0][0].where.departmentId).toBe('dept-ece');
  });

  it('forbids a student from reading another student (403)', async () => {
    const other = { id: 's2', role: Role.STUDENT, departmentId: CSE };
    const { service } = build(jest.fn().mockResolvedValue(other));

    await expect(service.getById(student, 's2')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('forbids a HOD from reading a user in another department (403)', async () => {
    const other = { id: 's9', role: Role.STUDENT, departmentId: 'dept-ece' };
    const { service } = build(jest.fn().mockResolvedValue(other));

    await expect(service.getById(hod, 's9')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 404 for a missing user', async () => {
    const { service } = build(jest.fn().mockResolvedValue(null));

    await expect(service.getById(hod, 'missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('forbids a HOD from creating a user in another department', async () => {
    const { service } = build();

    await expect(
      service.create(hod, {
        email: 'x@rec.edu.in',
        password: 'RecDemo@2025',
        fullName: 'X Student',
        role: Role.STUDENT,
        departmentId: 'dept-ece',
        studentProfile: { rollNumber: 'R1', year: 1, section: 'A' },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('forbids a HOD from creating another HOD or an admin', async () => {
    const { service } = build();

    await expect(
      service.create(hod, {
        email: 'y@rec.edu.in',
        password: 'RecDemo@2025',
        fullName: 'Y Head',
        role: Role.HOD,
        facultyProfile: { employeeId: 'E1' },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
