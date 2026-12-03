/**
 * Idempotent demo seed. Safe to run repeatedly: every entity is upserted on unique keys
 * (department code, user email, activeKey, meetingId+studentId, deterministic seed UUIDs).
 *
 * Run with: pnpm db:seed   (from the repo root)
 */
import {
  AttendanceStatus,
  AvailabilityStatus,
  MeetingMode,
  MeetingStatus,
  PrismaClient,
  RescheduleStatus,
  Role,
  SessionStatus,
  UnavailabilityReason,
} from '@prisma/client';

import { hashPassword } from '../src/auth/password';

const prisma = new PrismaClient();

const ACADEMIC_YEAR = '2025-2026';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'RecDemo@2025';

// Deterministic UUIDs for seed-only operational rows so repeated runs never duplicate records.
const SEED_IDS = {
  rescheduleCse: '00000000-0000-4000-8000-000000000301',
  notifStudent1Meeting: '00000000-0000-4000-8000-000000000401',
  notifStudent1Session: '00000000-0000-4000-8000-000000000402',
  notifMentor1Meeting: '00000000-0000-4000-8000-000000000403',
  notifHodCseReschedule: '00000000-0000-4000-8000-000000000404',
} as const;

interface DeptSeed {
  code: string;
  name: string;
}

interface FacultySeed {
  email: string;
  fullName: string;
  role: 'HOD' | 'FACULTY_MENTOR';
  dept: string;
  employeeId: string;
  designation: string;
}

interface StudentSeed {
  email: string;
  fullName: string;
  dept: string;
  rollNumber: string;
  year: number;
  section: string;
  mentorEmail: string;
}

const DEPARTMENTS: DeptSeed[] = [
  { code: 'CSE', name: 'Computer Science and Engineering' },
  { code: 'ECE', name: 'Electronics and Communication Engineering' },
];

const FACULTY: FacultySeed[] = [
  { email: 'hod.cse@rec.edu.in', fullName: 'Demo HOD CSE', role: 'HOD', dept: 'CSE', employeeId: 'DEMO-EMP-001', designation: 'Professor & Head' },
  { email: 'hod.ece@rec.edu.in', fullName: 'Demo HOD ECE', role: 'HOD', dept: 'ECE', employeeId: 'DEMO-EMP-002', designation: 'Professor & Head' },
  { email: 'mentor1.cse@rec.edu.in', fullName: 'Demo Mentor CSE One', role: 'FACULTY_MENTOR', dept: 'CSE', employeeId: 'DEMO-EMP-101', designation: 'Assistant Professor' },
  { email: 'mentor2.cse@rec.edu.in', fullName: 'Demo Mentor CSE Two', role: 'FACULTY_MENTOR', dept: 'CSE', employeeId: 'DEMO-EMP-102', designation: 'Associate Professor' },
  { email: 'mentor1.ece@rec.edu.in', fullName: 'Demo Mentor ECE One', role: 'FACULTY_MENTOR', dept: 'ECE', employeeId: 'DEMO-EMP-201', designation: 'Assistant Professor' },
  { email: 'mentor2.ece@rec.edu.in', fullName: 'Demo Mentor ECE Two', role: 'FACULTY_MENTOR', dept: 'ECE', employeeId: 'DEMO-EMP-202', designation: 'Associate Professor' },
];

const STUDENTS: StudentSeed[] = ['CSE', 'ECE'].flatMap((dept) =>
  [1, 2, 3, 4].map((n): StudentSeed => {
    const lower = dept.toLowerCase();
    // Students 1-2 -> mentor 1, students 3-4 -> mentor 2 of the same department.
    const mentorNo = n <= 2 ? 1 : 2;
    return {
      email: `student${n}.${lower}@rec.edu.in`,
      fullName: `Demo Student ${dept} ${n}`,
      dept,
      rollNumber: `DEMO-${dept}-${String(n).padStart(3, '0')}`,
      year: 2,
      section: n % 2 === 0 ? 'B' : 'A',
      mentorEmail: `mentor${mentorNo}.${lower}@rec.edu.in`,
    };
  }),
);

async function upsertUser(params: {
  email: string;
  fullName: string;
  role: Role;
  departmentId: string | null;
  student?: { rollNumber: string; year: number; section: string };
  faculty?: { employeeId: string; designation: string };
}): Promise<string> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const base = {
    fullName: params.fullName,
    role: params.role,
    status: 'ACTIVE' as const,
    departmentId: params.departmentId,
    passwordHash,
  };

  const user = await prisma.user.upsert({
    where: { email: params.email },
    create: {
      email: params.email,
      ...base,
      ...(params.student ? { studentProfile: { create: params.student } } : {}),
      ...(params.faculty ? { facultyProfile: { create: params.faculty } } : {}),
    },
    update: {
      ...base,
      ...(params.student
        ? { studentProfile: { upsert: { create: params.student, update: params.student } } }
        : {}),
      ...(params.faculty
        ? { facultyProfile: { upsert: { create: params.faculty, update: params.faculty } } }
        : {}),
    },
    select: { id: true },
  });
  return user.id;
}

/** Monday 00:00:00.000 UTC of the week containing `date`. */
function startOfWeekUtc(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
  return d;
}

function addDaysAndHoursUtc(base: Date, days: number, hours: number, minutes = 0): Date {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hours, minutes, 0, 0);
  return d;
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
    throw new Error('Refusing to seed demo data in production (set ALLOW_SEED=true to override).');
  }

  // 1. Departments
  const deptIds = new Map<string, string>();
  for (const dept of DEPARTMENTS) {
    const row = await prisma.department.upsert({
      where: { code: dept.code },
      create: dept,
      update: { name: dept.name },
      select: { id: true },
    });
    deptIds.set(dept.code, row.id);
  }

  // 2. Users
  const userIds = new Map<string, string>();
  const credentials: Array<{ role: string; email: string }> = [];

  userIds.set(
    'admin@rec.edu.in',
    await upsertUser({
      email: 'admin@rec.edu.in',
      fullName: 'Demo Super Admin',
      role: Role.SUPER_ADMIN,
      departmentId: null,
    }),
  );
  credentials.push({ role: 'SUPER_ADMIN', email: 'admin@rec.edu.in' });

  for (const f of FACULTY) {
    const id = await upsertUser({
      email: f.email,
      fullName: f.fullName,
      role: f.role,
      departmentId: deptIds.get(f.dept) ?? null,
      faculty: { employeeId: f.employeeId, designation: f.designation },
    });
    userIds.set(f.email, id);
    credentials.push({ role: f.role, email: f.email });
  }

  userIds.set(
    'counsellor@rec.edu.in',
    await upsertUser({
      email: 'counsellor@rec.edu.in',
      fullName: 'Demo Counsellor',
      role: Role.COUNSELLOR,
      departmentId: null,
    }),
  );
  credentials.push({ role: 'COUNSELLOR', email: 'counsellor@rec.edu.in' });

  for (const s of STUDENTS) {
    const id = await upsertUser({
      email: s.email,
      fullName: s.fullName,
      role: Role.STUDENT,
      departmentId: deptIds.get(s.dept) ?? null,
      student: { rollNumber: s.rollNumber, year: s.year, section: s.section },
    });
    userIds.set(s.email, id);
    credentials.push({ role: 'STUDENT', email: s.email });
  }

  // 3. Department heads
  for (const f of FACULTY.filter((x) => x.role === 'HOD')) {
    const deptId = deptIds.get(f.dept);
    const hodId = userIds.get(f.email);
    if (deptId && hodId) {
      await prisma.department.update({ where: { id: deptId }, data: { hodId } });
    }
  }

  // 4. Mentor allocations (activeKey makes the upsert idempotent)
  const adminId = userIds.get('admin@rec.edu.in');
  if (!adminId) throw new Error('Admin user missing after seed');
  for (const s of STUDENTS) {
    const studentId = userIds.get(s.email);
    const mentorId = userIds.get(s.mentorEmail);
    const hodEmail = `hod.${s.dept.toLowerCase()}@rec.edu.in`;
    const assignedById = userIds.get(hodEmail) ?? adminId;
    if (!studentId || !mentorId) throw new Error(`Missing ids for ${s.email}`);
    const activeKey = `${studentId}:${ACADEMIC_YEAR}`;
    await prisma.mentorAllocation.upsert({
      where: { activeKey },
      create: {
        mentorId,
        studentId,
        academicYear: ACADEMIC_YEAR,
        assignedById,
        isActive: true,
        activeKey,
      },
      update: {},
    });
  }

  // 5. Meetings, participants, attendance, and sessions (idempotent via unique keys)
  const thisWeek = startOfWeekUtc(new Date());
  const weekOffsets = [-1, 0]; // last week (completed) and this week (scheduled)
  const attendanceCycle: AttendanceStatus[] = [
    AttendanceStatus.ATTENDED,
    AttendanceStatus.ABSENT,
    AttendanceStatus.ON_DUTY,
    AttendanceStatus.ATTENDED,
  ];
  const availabilityCycle: Array<{
    availability: AvailabilityStatus;
    unavailableReason: UnavailabilityReason | null;
    availabilityNote: string | null;
  }> = [
    { availability: AvailabilityStatus.AVAILABLE, unavailableReason: null, availabilityNote: 'Will join on time.' },
    {
      availability: AvailabilityStatus.UNAVAILABLE,
      unavailableReason: UnavailabilityReason.ON_DUTY,
      availabilityNote: 'Attending inter-college hackathon (OD approved).',
    },
    { availability: AvailabilityStatus.PENDING, unavailableReason: null, availabilityNote: null },
    { availability: AvailabilityStatus.AVAILABLE, unavailableReason: null, availabilityNote: null },
  ];

  const meetingIds = new Map<string, string>();

  for (const dept of DEPARTMENTS) {
    const departmentId = deptIds.get(dept.code) ?? null;
    const hodId = userIds.get(`hod.${dept.code.toLowerCase()}@rec.edu.in`);
    if (!hodId || !departmentId) continue;
    const deptStudents = STUDENTS.filter((s) => s.dept === dept.code);

    for (const offset of weekOffsets) {
      const weekStart = addDaysAndHoursUtc(thisWeek, offset * 7, 0);
      const completed = offset < 0;
      // 08:30-10:30 UTC == 14:00-16:00 IST. Place this week's slot on Friday (day +4) so it is upcoming.
      const dayOffset = completed ? 2 : 4;
      const start = addDaysAndHoursUtc(weekStart, dayOffset, 8, 30);
      const end = addDaysAndHoursUtc(weekStart, dayOffset, 10, 30);
      const title = `[Seed] ${dept.code} weekly mentor-mentee meeting (week ${completed ? '-1' : '0'})`;

      const existing = await prisma.meeting.findFirst({ where: { title } });
      const meeting = existing
        ? await prisma.meeting.update({
            where: { id: existing.id },
            data: {
              departmentId,
              weekStart,
              scheduledStart: start,
              scheduledEnd: end,
              mode: MeetingMode.IN_PERSON,
              status: completed ? MeetingStatus.COMPLETED : MeetingStatus.SCHEDULED,
            },
          })
        : await prisma.meeting.create({
            data: {
              departmentId,
              title,
              weekStart,
              scheduledStart: start,
              scheduledEnd: end,
              mode: MeetingMode.IN_PERSON,
              status: completed ? MeetingStatus.COMPLETED : MeetingStatus.SCHEDULED,
              createdById: hodId,
            },
          });

      meetingIds.set(`${dept.code}:${offset}`, meeting.id);

      for (let index = 0; index < deptStudents.length; index += 1) {
        const s = deptStudents[index];
        if (!s) continue;
        const studentId = userIds.get(s.email);
        const mentorId = userIds.get(s.mentorEmail);
        if (!studentId || !mentorId) continue;

        const attendanceStatus = completed
          ? (attendanceCycle[index % attendanceCycle.length] ?? AttendanceStatus.ATTENDED)
          : AttendanceStatus.INVITED;
        const avail = completed
          ? {
              availability:
                attendanceStatus === AttendanceStatus.ATTENDED
                  ? AvailabilityStatus.AVAILABLE
                  : AvailabilityStatus.UNAVAILABLE,
              unavailableReason:
                attendanceStatus === AttendanceStatus.ON_DUTY
                  ? UnavailabilityReason.ON_DUTY
                  : attendanceStatus === AttendanceStatus.ABSENT
                    ? UnavailabilityReason.ABSENT
                    : null,
              availabilityNote: null,
            }
          : (availabilityCycle[index % availabilityCycle.length] ?? {
              availability: AvailabilityStatus.PENDING,
              unavailableReason: null,
              availabilityNote: null,
            });

        await prisma.meetingParticipant.upsert({
          where: { meetingId_studentId: { meetingId: meeting.id, studentId } },
          create: {
            meetingId: meeting.id,
            studentId,
            mentorId,
            status: attendanceStatus,
            availability: avail.availability,
            unavailableReason: avail.unavailableReason,
            availabilityNote: avail.availabilityNote,
            respondedAt: avail.availability !== AvailabilityStatus.PENDING ? start : null,
            attendanceMarkedAt: completed ? end : null,
            attendanceMarkedById: completed ? mentorId : null,
          },
          update: {
            mentorId,
            status: attendanceStatus,
            availability: avail.availability,
            unavailableReason: avail.unavailableReason,
            availabilityNote: avail.availabilityNote,
            respondedAt: avail.availability !== AvailabilityStatus.PENDING ? start : null,
            attendanceMarkedAt: completed ? end : null,
            attendanceMarkedById: completed ? mentorId : null,
          },
        });

        // Create session records for attended participants in last week's meeting
        if (completed && attendanceStatus === AttendanceStatus.ATTENDED) {
          const leaveOpenForDemo = dept.code === 'ECE' && index === 3;
          const remark = leaveOpenForDemo
            ? null
            : `Discussed semester coursework, lab preparation and weekly study routine with ${s.fullName}. Follow-up planned for next week.`;
          await prisma.session.upsert({
            where: { meetingId_studentId: { meetingId: meeting.id, studentId } },
            create: {
              meetingId: meeting.id,
              mentorId,
              studentId,
              startedAt: start,
              endedAt: leaveOpenForDemo ? null : end,
              status: leaveOpenForDemo ? SessionStatus.IN_PROGRESS : SessionStatus.COMPLETED,
              mentorRemark: remark,
            },
            update: {
              mentorId,
              startedAt: start,
              endedAt: leaveOpenForDemo ? null : end,
              status: leaveOpenForDemo ? SessionStatus.IN_PROGRESS : SessionStatus.COMPLETED,
              mentorRemark: remark,
            },
          });
        }
      }
    }
  }

  // 6. One pending reschedule request (this week's CSE meeting, same week Saturday 10:00-12:00 IST)
  const cseThisWeekId = meetingIds.get('CSE:0');
  const mentor1CseId = userIds.get('mentor1.cse@rec.edu.in');
  const hodCseId = userIds.get('hod.cse@rec.edu.in');
  const student1CseId = userIds.get('student1.cse@rec.edu.in');

  if (cseThisWeekId && mentor1CseId) {
    const proposedStart = addDaysAndHoursUtc(thisWeek, 5, 4, 30); // Saturday 10:00 IST
    const proposedEnd = addDaysAndHoursUtc(thisWeek, 5, 6, 30); // Saturday 12:00 IST
    const existingPending = await prisma.rescheduleRequest.findFirst({
      where: { OR: [{ id: SEED_IDS.rescheduleCse }, { pendingKey: cseThisWeekId }] },
    });
    if (existingPending) {
      await prisma.rescheduleRequest.update({
        where: { id: existingPending.id },
        data: {
          meetingId: cseThisWeekId,
          requestedById: mentor1CseId,
          reason: 'Department workshop overlaps with Friday afternoon slot; proposing Saturday morning online.',
          proposedStart,
          proposedEnd,
          mode: MeetingMode.ONLINE,
          status: RescheduleStatus.PENDING,
          pendingKey: cseThisWeekId,
          decidedById: null,
          decidedAt: null,
          decidedNote: null,
        },
      });
    } else {
      await prisma.rescheduleRequest.create({
        data: {
          id: SEED_IDS.rescheduleCse,
          meetingId: cseThisWeekId,
          requestedById: mentor1CseId,
          reason: 'Department workshop overlaps with Friday afternoon slot; proposing Saturday morning online.',
          proposedStart,
          proposedEnd,
          mode: MeetingMode.ONLINE,
          status: RescheduleStatus.PENDING,
          pendingKey: cseThisWeekId,
        },
      });
    }
  }

  // 7. In-app notifications for student, mentor, and HOD (deterministic UUIDs -> idempotent)
  if (student1CseId && cseThisWeekId) {
    await prisma.notification.upsert({
      where: { id: SEED_IDS.notifStudent1Meeting },
      create: {
        id: SEED_IDS.notifStudent1Meeting,
        userId: student1CseId,
        type: 'MEETING_CREATED',
        title: 'Weekly mentor-mentee meeting scheduled',
        body: 'Your CSE weekly mentor-mentee meeting is scheduled this week. Please confirm your availability.',
        data: { meetingId: cseThisWeekId },
        sentAt: new Date(),
      },
      update: {
        userId: student1CseId,
        data: { meetingId: cseThisWeekId },
      },
    });

    const cseLastWeekId = meetingIds.get('CSE:-1');
    await prisma.notification.upsert({
      where: { id: SEED_IDS.notifStudent1Session },
      create: {
        id: SEED_IDS.notifStudent1Session,
        userId: student1CseId,
        type: 'SESSION_COMPLETED',
        title: 'Mentoring session completed',
        body: 'Your mentor added remarks for last week’s mentoring session.',
        data: { meetingId: cseLastWeekId ?? '' },
        sentAt: new Date(),
      },
      update: {
        userId: student1CseId,
        data: { meetingId: cseLastWeekId ?? '' },
      },
    });
  }

  if (mentor1CseId && cseThisWeekId) {
    await prisma.notification.upsert({
      where: { id: SEED_IDS.notifMentor1Meeting },
      create: {
        id: SEED_IDS.notifMentor1Meeting,
        userId: mentor1CseId,
        type: 'MEETING_CREATED',
        title: 'Weekly meeting ready for your mentees',
        body: 'This week’s CSE mentoring slot has been scheduled. Track mentee availability before the session.',
        data: { meetingId: cseThisWeekId },
        sentAt: new Date(),
      },
      update: {
        userId: mentor1CseId,
        data: { meetingId: cseThisWeekId },
      },
    });
  }

  if (hodCseId && cseThisWeekId) {
    await prisma.notification.upsert({
      where: { id: SEED_IDS.notifHodCseReschedule },
      create: {
        id: SEED_IDS.notifHodCseReschedule,
        userId: hodCseId,
        type: 'RESCHEDULE_REQUESTED',
        title: 'Reschedule request awaiting approval',
        body: 'Demo Mentor CSE One requested to move this week’s CSE meeting to Saturday morning (Online).',
        data: { meetingId: cseThisWeekId, rescheduleId: SEED_IDS.rescheduleCse },
        sentAt: new Date(),
      },
      update: {
        userId: hodCseId,
        data: { meetingId: cseThisWeekId, rescheduleId: SEED_IDS.rescheduleCse },
      },
    });
  }

  // 8. Credentials table
  console.log('\nSeed complete. Demo credentials (password is the same for every account):\n');
  console.table(credentials.map((c) => ({ Role: c.role, Email: c.email, Password: DEMO_PASSWORD })));
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
