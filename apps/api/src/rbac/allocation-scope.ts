import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';

export interface AllocationParty {
  id: string;
  role: Role;
  departmentId: string | null;
  status?: string;
}

/**
 * Pure scope/validity check for creating or reassigning a mentor allocation.
 *
 * - SUPER_ADMIN: any mentor/student pair, but both must still belong to the same department.
 * - HOD: mentor AND student must belong to the HOD's own department.
 * - Anyone else: forbidden.
 */
export function assertAllocationScope(
  actor: AuthUser,
  mentor: AllocationParty,
  student: AllocationParty,
): void {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.HOD) {
    throw new ForbiddenException('Only a HOD or Super Admin can manage allocations');
  }
  if (mentor.role !== Role.FACULTY_MENTOR) {
    throw new BadRequestException('The selected mentor is not a faculty mentor');
  }
  if (student.role !== Role.STUDENT) {
    throw new BadRequestException('The selected mentee is not a student');
  }
  if (mentor.status !== undefined && mentor.status !== 'ACTIVE') {
    throw new BadRequestException('The selected mentor account is not active');
  }
  if (student.status !== undefined && student.status !== 'ACTIVE') {
    throw new BadRequestException('The selected student account is not active');
  }
  if (!mentor.departmentId || mentor.departmentId !== student.departmentId) {
    throw new BadRequestException('Mentor and student must belong to the same department');
  }
  if (actor.role === Role.HOD && actor.departmentId !== mentor.departmentId) {
    throw new ForbiddenException('You can only manage allocations within your own department');
  }
}
