import { Prisma } from '@prisma/client';
import type { UserSummary, UserView } from '@rec/shared-types';

/** Prisma `include` that loads everything toUserView needs. Never selects token tables. */
export const userViewInclude = {
  department: { select: { id: true, code: true, name: true } },
  studentProfile: true,
  facultyProfile: true,
} satisfies Prisma.UserInclude;

export type UserWithRelations = Prisma.UserGetPayload<{ include: typeof userViewInclude }>;

/** Maps a DB user to the API view. Deliberately omits passwordHash. */
export function toUserView(user: UserWithRelations): UserView {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    departmentId: user.departmentId,
    department: user.department,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    studentProfile: user.studentProfile
      ? {
          rollNumber: user.studentProfile.rollNumber,
          year: user.studentProfile.year,
          section: user.studentProfile.section,
          phone: user.studentProfile.phone,
        }
      : null,
    facultyProfile: user.facultyProfile
      ? {
          employeeId: user.facultyProfile.employeeId,
          designation: user.facultyProfile.designation,
        }
      : null,
  };
}

export function toUserSummary(user: {
  id: string;
  email: string;
  fullName: string;
  role: UserSummary['role'];
  departmentId: string | null;
}): UserSummary {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    departmentId: user.departmentId,
  };
}
