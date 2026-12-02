/**
 * Idempotent demo seed. Safe to run repeatedly: everything is keyed on unique fields
 * (department code, user email, student/year activeKey, meeting title).
 *
 * Run with: pnpm db:seed   (from the repo root)
 */
import { PrismaClient, AttendanceStatus, MeetingMode, MeetingStatus, Role } from '@prisma/client';

import { hashPassword } from '../src/auth/password';

const prisma = new PrismaClient();

const ACADEMIC_YEAR = '2025-2026';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'RecDemo@2025';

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

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - ((day + 6) % 7)); // back to Monday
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
    await upsertUser({ email: 'admin@rec.edu.in', fullName: 'Demo Super Admin', role: Role.SUPER_ADMIN, departmentId: null }),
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
    await upsertUser({ email: 'counsellor@rec.edu.in', fullName: 'Demo Counsellor', role: Role.COUNSELLOR, departmentId: null }),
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
      create: { mentorId, studentId, academicYear: ACADEMIC_YEAR, assignedById, isActive: true, activeKey },
      update: {},
    });
  }

  // 5. Sample meetings + attendance (for dashboard counts). Keyed on title for idempotency.
  const thisWeek = startOfWeek(new Date());
  const weekOffsets = [-1, 0]; // last week (completed) and this week (scheduled)
  const statusCycle: AttendanceStatus[] = [
    AttendanceStatus.ATTENDED,
    AttendanceStatus.ABSENT,
    AttendanceStatus.ON_DUTY,
    AttendanceStatus.ATTENDED,
  ];

  for (const dept of DEPARTMENTS) {
    const hodId = userIds.get(`hod.${dept.code.toLowerCase()}@rec.edu.in`);
    if (!hodId) continue;
    const deptStudents = STUDENTS.filter((s) => s.dept === dept.code);

    for (const offset of weekOffsets) {
      const weekStart = new Date(thisWeek);
      weekStart.setDate(weekStart.getDate() + offset * 7);
      const start = new Date(weekStart);
      start.setDate(start.getDate() + 2); // Wednesday
      start.setHours(14, 0, 0, 0);
      const end = new Date(start);
      end.setHours(16, 0, 0, 0);
      const completed = offset < 0;
      const title = `[Seed] ${dept.code} weekly mentor-mentee meeting (week ${offset < 0 ? '-1' : '0'})`;

      let meeting = await prisma.meeting.findFirst({ where: { title } });
      if (!meeting) {
        meeting = await prisma.meeting.create({
          data: {
            title,
            weekStart,
            scheduledStart: start,
            scheduledEnd: end,
            mode: MeetingMode.IN_PERSON,
            status: completed ? MeetingStatus.COMPLETED : MeetingStatus.SCHEDULED,
            createdById: hodId,
          },
        });
      }

      const participants = deptStudents.flatMap((s, index) => {
        const studentId = userIds.get(s.email);
        const mentorId = userIds.get(s.mentorEmail);
        if (!studentId || !mentorId) return [];
        return [
          {
            meetingId: meeting.id,
            studentId,
            mentorId,
            status: completed ? (statusCycle[index % statusCycle.length] ?? AttendanceStatus.ATTENDED) : AttendanceStatus.INVITED,
            respondedAt: completed ? end : null,
          },
        ];
      });
      await prisma.meetingParticipant.createMany({ data: participants, skipDuplicates: true });
    }
  }

  // 6. Credentials table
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
