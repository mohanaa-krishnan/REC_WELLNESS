import { Injectable } from '@nestjs/common';
import { Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

export interface UserTarget {
  id: string;
  role: Role;
  departmentId: string | null;
}

export interface MeetingTarget {
  id: string;
  departmentId: string | null;
}

export interface SessionTarget {
  id: string;
  mentorId: string;
  studentId: string;
  studentDepartmentId: string | null;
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

  // ───────────────────── Phase 3: Core mentoring policies ─────────────────────

  /** Can the actor view this meeting? */
  async canReadMeeting(actor: AuthUser, meeting: MeetingTarget): Promise<boolean> {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return true;
      case Role.HOD:
        return actor.departmentId !== null && meeting.departmentId === actor.departmentId;
      case Role.FACULTY_MENTOR: {
        const participant = await this.prisma.meetingParticipant.findFirst({
          where: { meetingId: meeting.id, mentorId: actor.id },
          select: { id: true },
        });
        return participant !== null;
      }
      case Role.STUDENT: {
        const participant = await this.prisma.meetingParticipant.findUnique({
          where: { meetingId_studentId: { meetingId: meeting.id, studentId: actor.id } },
          select: { id: true },
        });
        return participant !== null;
      }
      default:
        return false;
    }
  }

  /** Can the actor create or edit a meeting in this department? */
  canManageMeeting(actor: AuthUser, departmentId: string | null): boolean {
    if (actor.role === Role.SUPER_ADMIN) {
      return true;
    }
    if (actor.role === Role.HOD) {
      return actor.departmentId !== null && departmentId === actor.departmentId;
    }
    return false;
  }

  /**
   * Can the actor mark attendance for a specific student in a meeting?
   * - SUPER_ADMIN: any
   * - HOD: students in their own department
   * - FACULTY_MENTOR: ONLY students actively allocated to them
   */
  async canMarkAttendance(
    actor: AuthUser,
    studentId: string,
    meetingDepartmentId: string | null,
  ): Promise<boolean> {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return true;
      case Role.HOD:
        return actor.departmentId !== null && meetingDepartmentId === actor.departmentId;
      case Role.FACULTY_MENTOR:
        return this.isActiveMentorOf(actor.id, studentId);
      default:
        return false;
    }
  }

  /**
   * Can the actor request a reschedule for this meeting?
   * - SUPER_ADMIN: all
   * - HOD: own department
   * - FACULTY_MENTOR: only meetings containing at least one of their actively allocated mentees (never another department)
   * - STUDENT: only meetings they participate in
   */
  async canRequestReschedule(actor: AuthUser, meeting: MeetingTarget): Promise<boolean> {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return true;
      case Role.HOD:
        return actor.departmentId !== null && meeting.departmentId === actor.departmentId;
      case Role.FACULTY_MENTOR: {
        if (
          meeting.departmentId !== null &&
          actor.departmentId !== null &&
          meeting.departmentId !== actor.departmentId
        ) {
          return false;
        }
        const participant = await this.prisma.meetingParticipant.findFirst({
          where: {
            meetingId: meeting.id,
            mentorId: actor.id,
            student: {
              studentAllocations: {
                some: { mentorId: actor.id, isActive: true },
              },
            },
          },
          select: { id: true },
        });
        return participant !== null;
      }
      case Role.STUDENT: {
        const participant = await this.prisma.meetingParticipant.findUnique({
          where: { meetingId_studentId: { meetingId: meeting.id, studentId: actor.id } },
          select: { id: true },
        });
        return participant !== null;
      }
      default:
        return false;
    }
  }

  /** Can the actor approve or reject a reschedule request? HOD (own department) and SUPER_ADMIN only. */
  canDecideReschedule(actor: AuthUser, meetingDepartmentId: string | null): boolean {
    if (actor.role === Role.SUPER_ADMIN) {
      return true;
    }
    if (actor.role === Role.HOD) {
      return actor.departmentId !== null && meetingDepartmentId === actor.departmentId;
    }
    return false;
  }

  /** Can the actor read this session record? Never allows a student to view another student's session. */
  canReadSession(actor: AuthUser, session: SessionTarget): boolean {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return true;
      case Role.HOD:
        return actor.departmentId !== null && session.studentDepartmentId === actor.departmentId;
      case Role.FACULTY_MENTOR:
        return session.mentorId === actor.id;
      case Role.STUDENT:
        return session.studentId === actor.id;
      default:
        return false;
    }
  }

  /** Can the actor update/complete this session record? */
  canManageSession(actor: AuthUser, session: SessionTarget): boolean {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return true;
      case Role.HOD:
        return actor.departmentId !== null && session.studentDepartmentId === actor.departmentId;
      case Role.FACULTY_MENTOR:
        return session.mentorId === actor.id;
      default:
        return false;
    }
  }
}
