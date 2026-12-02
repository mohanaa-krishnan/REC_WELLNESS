import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';

import { AccessPolicyService } from './access-policy.service';

function actor(role: Role, id: string, departmentId: string | null): AuthUser {
  return { id, email: `${id}@rec.edu.in`, fullName: id, role, departmentId };
}

function build(activeAllocations: Array<{ mentorId: string; studentId: string }> = []) {
  const prisma = {
    mentorAllocation: {
      findFirst: jest.fn(({ where }: { where: { mentorId: string; studentId: string } }) =>
        Promise.resolve(
          activeAllocations.find(
            (a) => a.mentorId === where.mentorId && a.studentId === where.studentId,
          )
            ? { id: 'alloc' }
            : null,
        ),
      ),
    },
  };
  return new AccessPolicyService(prisma as never);
}

const CSE = 'dept-cse';
const ECE = 'dept-ece';

describe('AccessPolicyService.canReadUser', () => {
  const student1 = actor(Role.STUDENT, 's1', CSE);
  const student2 = { id: 's2', role: Role.STUDENT, departmentId: CSE };

  it('lets a user read themselves', async () => {
    expect(await build().canReadUser(student1, student1)).toBe(true);
  });

  it("forbids a student from reading another student (acceptance criterion: 403)", async () => {
    expect(await build().canReadUser(student1, student2)).toBe(false);
  });

  it('lets a student read their own active mentor only', async () => {
    const policy = build([{ mentorId: 'm1', studentId: 's1' }]);
    expect(await policy.canReadUser(student1, { id: 'm1', role: Role.FACULTY_MENTOR, departmentId: CSE })).toBe(true);
    expect(await policy.canReadUser(student1, { id: 'm2', role: Role.FACULTY_MENTOR, departmentId: CSE })).toBe(false);
  });

  it('lets a HOD read users in their own department but not another department', async () => {
    const hod = actor(Role.HOD, 'h1', CSE);
    const policy = build();
    expect(await policy.canReadUser(hod, { id: 'x', role: Role.STUDENT, departmentId: CSE })).toBe(true);
    expect(await policy.canReadUser(hod, { id: 'y', role: Role.STUDENT, departmentId: ECE })).toBe(false);
    expect(await policy.canReadUser(hod, { id: 'z', role: Role.SUPER_ADMIN, departmentId: null })).toBe(false);
  });

  it('lets a mentor read only actively allocated students', async () => {
    const mentor = actor(Role.FACULTY_MENTOR, 'm1', CSE);
    const policy = build([{ mentorId: 'm1', studentId: 's1' }]);
    expect(await policy.canReadUser(mentor, { id: 's1', role: Role.STUDENT, departmentId: CSE })).toBe(true);
    expect(await policy.canReadUser(mentor, { id: 's2', role: Role.STUDENT, departmentId: CSE })).toBe(false);
  });

  it('lets a mentor see same-department mentors but not other departments', async () => {
    const mentor = actor(Role.FACULTY_MENTOR, 'm1', CSE);
    const policy = build();
    expect(await policy.canReadUser(mentor, { id: 'm2', role: Role.FACULTY_MENTOR, departmentId: CSE })).toBe(true);
    expect(await policy.canReadUser(mentor, { id: 'm3', role: Role.FACULTY_MENTOR, departmentId: ECE })).toBe(false);
  });

  it('lets a counsellor read students and mentors across departments, but not HODs or admins', async () => {
    const counsellor = actor(Role.COUNSELLOR, 'c1', null);
    const policy = build();
    expect(await policy.canReadUser(counsellor, { id: 'a', role: Role.STUDENT, departmentId: ECE })).toBe(true);
    expect(await policy.canReadUser(counsellor, { id: 'b', role: Role.FACULTY_MENTOR, departmentId: CSE })).toBe(true);
    expect(await policy.canReadUser(counsellor, { id: 'c', role: Role.HOD, departmentId: CSE })).toBe(false);
    expect(await policy.canReadUser(counsellor, { id: 'd', role: Role.SUPER_ADMIN, departmentId: null })).toBe(false);
  });

  it('lets a super admin read anyone', async () => {
    const admin = actor(Role.SUPER_ADMIN, 'a1', null);
    expect(await build().canReadUser(admin, { id: 'x', role: Role.STUDENT, departmentId: ECE })).toBe(true);
  });
});

describe('AccessPolicyService.canManageUser / canReadDepartment', () => {
  const policy = build();

  it('limits a HOD to mentors and students of their own department', () => {
    const hod = actor(Role.HOD, 'h1', CSE);
    expect(policy.canManageUser(hod, { id: 'a', role: Role.STUDENT, departmentId: CSE })).toBe(true);
    expect(policy.canManageUser(hod, { id: 'b', role: Role.STUDENT, departmentId: ECE })).toBe(false);
    expect(policy.canManageUser(hod, { id: 'c', role: Role.HOD, departmentId: CSE })).toBe(false);
  });

  it('denies management to non-admin roles', () => {
    const mentor = actor(Role.FACULTY_MENTOR, 'm1', CSE);
    expect(policy.canManageUser(mentor, { id: 'a', role: Role.STUDENT, departmentId: CSE })).toBe(false);
  });

  it('scopes department visibility', () => {
    expect(policy.canReadDepartment(actor(Role.HOD, 'h', CSE), CSE)).toBe(true);
    expect(policy.canReadDepartment(actor(Role.HOD, 'h', CSE), ECE)).toBe(false);
    expect(policy.canReadDepartment(actor(Role.STUDENT, 's', CSE), CSE)).toBe(false);
    expect(policy.canReadDepartment(actor(Role.COUNSELLOR, 'c', null), ECE)).toBe(true);
  });
});
