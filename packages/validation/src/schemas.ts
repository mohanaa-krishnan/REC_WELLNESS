import {
  AttendanceStatus,
  AvailabilityStatus,
  MAX_PAGE_SIZE,
  MeetingMode,
  MeetingStatus,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN_SOURCE,
  PASSWORD_POLICY_MESSAGE,
  Role,
  SessionStatus,
  UnavailabilityReason,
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

// ───────────────────── Phase 3: Core mentoring flow ─────────────────────

const isoDateTime = z.string().datetime({ offset: true });

export const createMeetingSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    departmentId: uuid.optional(),
    weekStart: isoDateTime,
    scheduledStart: isoDateTime,
    scheduledEnd: isoDateTime,
    mode: z.nativeEnum(MeetingMode),
  })
  .refine((v) => new Date(v.scheduledEnd).getTime() > new Date(v.scheduledStart).getTime(), {
    path: ['scheduledEnd'],
    message: 'scheduledEnd must be after scheduledStart',
  });
export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;

export const updateMeetingSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    scheduledStart: isoDateTime.optional(),
    scheduledEnd: isoDateTime.optional(),
    mode: z.nativeEnum(MeetingMode).optional(),
    status: z.nativeEnum(MeetingStatus).optional(),
  })
  .refine(
    (v) =>
      !(v.scheduledStart && v.scheduledEnd) ||
      new Date(v.scheduledEnd).getTime() > new Date(v.scheduledStart).getTime(),
    {
      path: ['scheduledEnd'],
      message: 'scheduledEnd must be after scheduledStart',
    },
  );
export type UpdateMeetingInput = z.infer<typeof updateMeetingSchema>;

export const acknowledgeMeetingSchema = z
  .object({
    availability: z.enum([AvailabilityStatus.AVAILABLE, AvailabilityStatus.UNAVAILABLE]),
    unavailableReason: z.nativeEnum(UnavailabilityReason).optional(),
    availabilityNote: z.string().trim().max(500).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.availability === AvailabilityStatus.UNAVAILABLE && !v.unavailableReason) {
      ctx.addIssue({
        code: 'custom',
        path: ['unavailableReason'],
        message: 'Select a reason when marking yourself unavailable',
      });
    }
  });
export type AcknowledgeMeetingInput = z.infer<typeof acknowledgeMeetingSchema>;

export const markAttendanceItemSchema = z.object({
  studentId: uuid,
  status: z.enum([
    AttendanceStatus.ATTENDED,
    AttendanceStatus.ABSENT,
    AttendanceStatus.ON_DUTY,
    AttendanceStatus.LEAVE,
  ]),
});

export const markAttendanceSchema = z.object({
  records: z.array(markAttendanceItemSchema).min(1).max(200),
});
export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;

export const createSessionSchema = z.object({
  meetingId: uuid,
  studentId: uuid,
});
export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export const updateSessionSchema = z.object({
  mentorRemark: z.string().trim().max(2000).optional(),
  status: z.nativeEnum(SessionStatus).optional(),
  endedAt: isoDateTime.optional(),
});
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;

export const createRescheduleSchema = z
  .object({
    reason: z.string().trim().min(5, 'Please explain the reason (min 5 characters)').max(500),
    proposedStart: isoDateTime,
    proposedEnd: isoDateTime,
    mode: z.nativeEnum(MeetingMode),
  })
  .refine((v) => new Date(v.proposedEnd).getTime() > new Date(v.proposedStart).getTime(), {
    path: ['proposedEnd'],
    message: 'proposedEnd must be after proposedStart',
  });
export type CreateRescheduleInput = z.infer<typeof createRescheduleSchema>;

export const decideRescheduleSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  decidedNote: z.string().trim().max(500).optional(),
  allowOutsideWeek: z.boolean().optional(),
});
export type DecideRescheduleInput = z.infer<typeof decideRescheduleSchema>;
