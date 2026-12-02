import {
  MAX_PAGE_SIZE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN_SOURCE,
  PASSWORD_POLICY_MESSAGE,
  Role,
  UserStatus,
} from '@rec/shared-types';
import { z } from 'zod';

const uuid = z.string().uuid();

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

/** Used when creating/changing a password. NOT used on login (so policy changes never lock users out). */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, PASSWORD_POLICY_MESSAGE)
  .max(PASSWORD_MAX_LENGTH, PASSWORD_POLICY_MESSAGE)
  .regex(new RegExp(PASSWORD_PATTERN_SOURCE), PASSWORD_POLICY_MESSAGE);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const roleSchema = z.nativeEnum(Role);
export const userStatusSchema = z.nativeEnum(UserStatus);

export const studentProfileSchema = z.object({
  rollNumber: z.string().trim().min(3).max(30),
  year: z.coerce.number().int().min(1).max(6),
  section: z.string().trim().min(1).max(10),
  phone: z.string().trim().min(6).max(20).optional(),
});

export const facultyProfileSchema = z.object({
  employeeId: z.string().trim().min(2).max(30),
  designation: z.string().trim().max(100).optional(),
});

export const createUserSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    fullName: z.string().trim().min(2).max(120),
    role: roleSchema,
    departmentId: uuid.optional(),
    studentProfile: studentProfileSchema.optional(),
    facultyProfile: facultyProfileSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === Role.STUDENT && !value.studentProfile) {
      ctx.addIssue({ code: 'custom', path: ['studentProfile'], message: 'Student profile is required' });
    }
    if (
      (value.role === Role.FACULTY_MENTOR || value.role === Role.HOD) &&
      !value.facultyProfile
    ) {
      ctx.addIssue({ code: 'custom', path: ['facultyProfile'], message: 'Faculty profile is required' });
    }
  });
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  status: userStatusSchema.optional(),
  departmentId: uuid.nullable().optional(),
  phone: z.string().trim().min(6).max(20).optional(),
  designation: z.string().trim().max(100).optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const createDepartmentSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,12}$/, 'Code must be 2-12 letters, digits, "-" or "_"'),
  name: z.string().trim().min(2).max(120),
  hodId: uuid.optional(),
});
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;

const academicYearSchema = z.string().regex(/^\d{4}-\d{4}$/, 'Use the format 2025-2026');

export const createAllocationSchema = z.object({
  mentorId: uuid,
  studentId: uuid,
  academicYear: academicYearSchema,
});
export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;

export const updateAllocationSchema = z
  .object({
    mentorId: uuid.optional(),
    end: z.boolean().optional(),
  })
  .refine((v) => v.end === true || v.mentorId !== undefined, {
    message: 'Provide a new mentorId to reassign, or end=true to end the allocation',
  });
export type UpdateAllocationInput = z.infer<typeof updateAllocationSchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
