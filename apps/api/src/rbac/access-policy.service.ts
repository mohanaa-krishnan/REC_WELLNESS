import { Injectable } from '@nestjs/common';
import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

export interface UserTarget {
  id: string;
  role: Role;
  departmentId: string | null;
}

/**
 * Resource-level authorization. Role/permission checks (PermissionsGuard) say what an endpoint
 * is *for*; this service says which *records* the caller may touch.
 */
@Injectable()
export class AccessPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /** True if the mentor has an active allocation to the student (any academic year). */
  async isActiveMentorOf(mentorId: string, studentId: string): Promise<boolean> {
    const allocation = await this.prisma.mentorAllocation.findFirst({
      where: { mentorId, studentId, isActive: true },
      select: { id: true },
    });
    return allocation !== null;
  }

  async canReadUser(actor: AuthUser, target: UserTarget): Promise<boolean> {
    if (actor.id === target.id) {
      return true;
    }

    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return true;

      case Role.HOD:
        // All faculty and student data within their own department only.
        return actor.departmentId !== null && target.departmentId === actor.departmentId;

      case Role.COUNSELLOR:
        // Student and mentor details across departments.
        return target.role === Role.STUDENT || target.role === Role.FACULTY_MENTOR;

      case Role.FACULTY_MENTOR:
        if (target.role === Role.STUDENT) {
          return this.isActiveMentorOf(actor.id, target.id);
        }
        // May view the department's mentor-mentee mapping (other mentors in the same department).
        return (
          target.role === Role.FACULTY_MENTOR &&
          actor.departmentId !== null &&
          target.departmentId === actor.departmentId
        );

      case Role.STUDENT:
        // Only self (handled above) and their own active mentor.
        return target.role === Role.FACULTY_MENTOR && this.isActiveMentorOf(target.id, actor.id);

      default:
        return false;
    }
  }

  /** Can the actor view a department's details? */
  canReadDepartment(actor: AuthUser, departmentId: string): boolean {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
      case Role.COUNSELLOR:
        return true;
      case Role.HOD:
      case Role.FACULTY_MENTOR:
        return actor.departmentId === departmentId;
      default:
        return false;
    }
  }

  /** Can the actor modify (update/deactivate) the target user? Role gate is enforced by the permission guard. */
  canManageUser(actor: AuthUser, target: UserTarget): boolean {
    if (actor.role === Role.SUPER_ADMIN) {
      return true;
    }
    if (actor.role === Role.HOD) {
      return (
        actor.departmentId !== null &&
        target.departmentId === actor.departmentId &&
        (target.role === Role.FACULTY_MENTOR || target.role === Role.STUDENT)
      );
    }
    return false;
  }
}
