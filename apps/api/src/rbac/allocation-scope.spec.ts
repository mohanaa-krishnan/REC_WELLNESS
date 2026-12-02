import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';

import { AllocationParty, assertAllocationScope } from './allocation-scope';

const CSE = 'dept-cse';
const ECE = 'dept-ece';

const hod: AuthUser = { id: 'h1', email: 'h@rec.edu.in', fullName: 'H', role: Role.HOD, departmentId: CSE };
const admin: AuthUser = { id: 'a1', email: 'a@rec.edu.in', fullName: 'A', role: Role.SUPER_ADMIN, departmentId: null };
const mentorUser: AuthUser = { id: 'm1', email: 'm@rec.edu.in', fullName: 'M', role: Role.FACULTY_MENTOR, departmentId: CSE };

const mentor = (departmentId: string | null = CSE): AllocationParty => ({
  id: 'm1',
  role: Role.FACULTY_MENTOR,
  departmentId,
  status: 'ACTIVE',
});
const student = (departmentId: string | null = CSE): AllocationParty => ({
  id: 's1',
  role: Role.STUDENT,
  departmentId,
  status: 'ACTIVE',
});

describe('assertAllocationScope', () => {
  it('allows a HOD to allocate within their own department', () => {
    expect(() => assertAllocationScope(hod, mentor(), student())).not.toThrow();
  });

  it('forbids a HOD from allocating in another department', () => {
    expect(() => assertAllocationScope(hod, mentor(ECE), student(ECE))).toThrow(ForbiddenException);
  });

  it('rejects a mentor/student pair from different departments', () => {
    expect(() => assertAllocationScope(admin, mentor(CSE), student(ECE))).toThrow(BadRequestException);
    expect(() => assertAllocationScope(hod, mentor(CSE), student(ECE))).toThrow(BadRequestException);
  });

  it('allows a super admin to allocate in any department', () => {
    expect(() => assertAllocationScope(admin, mentor(ECE), student(ECE))).not.toThrow();
  });

  it('forbids roles other than HOD / SUPER_ADMIN', () => {
    expect(() => assertAllocationScope(mentorUser, mentor(), student())).toThrow(ForbiddenException);
  });

  it('requires the mentor to be a faculty mentor and the mentee a student', () => {
    expect(() =>
      assertAllocationScope(admin, { ...mentor(), role: Role.COUNSELLOR }, student()),
    ).toThrow(BadRequestException);
    expect(() =>
      assertAllocationScope(admin, mentor(), { ...student(), role: Role.FACULTY_MENTOR }),
    ).toThrow(BadRequestException);
  });

  it('rejects inactive accounts', () => {
    expect(() => assertAllocationScope(admin, { ...mentor(), status: 'SUSPENDED' }, student())).toThrow(
      BadRequestException,
    );
    expect(() => assertAllocationScope(admin, mentor(), { ...student(), status: 'INACTIVE' })).toThrow(
      BadRequestException,
    );
  });

  it('rejects parties without a department', () => {
    expect(() => assertAllocationScope(admin, mentor(null), student(null))).toThrow(BadRequestException);
  });
});
