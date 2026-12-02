import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type AllocationView,
  DEFAULT_MENTOR_CAPACITY,
  type Paginated,
  Role,
} from '@rec/shared-types';

import { buildMeta, toSkipTake } from '../common/pagination';
import type { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { assertAllocationScope } from '../rbac/allocation-scope';

import { CreateAllocationDto, ListAllocationsQueryDto, UpdateAllocationDto } from './allocations.dto';

const personSelect = { id: true, fullName: true, email: true, departmentId: true } as const;

const allocationInclude = {
  mentor: { select: personSelect },
  student: { select: personSelect },
} satisfies Prisma.MentorAllocationInclude;

type AllocationRow = Prisma.MentorAllocationGetPayload<{ include: typeof allocationInclude }>;

export function toAllocationView(row: AllocationRow): AllocationView {
  return {
    id: row.id,
    mentorId: row.mentorId,
    studentId: row.studentId,
    academicYear: row.academicYear,
    isActive: row.isActive,
    assignedById: row.assignedById,
    assignedAt: row.assignedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    mentor: row.mentor,
    student: row.student,
  };
}

export function activeKeyFor(studentId: string, academicYear: string): string {
  return `${studentId}:${academicYear}`;
}

@Injectable()
export class AllocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AuthUser, query: ListAllocationsQueryDto): Promise<Paginated<AllocationView>> {
    const scope = this.scopeFor(actor);
    const where: Prisma.MentorAllocationWhereInput = {
      AND: [
        scope,
        {
          ...(query.mentorId ? { mentorId: query.mentorId } : {}),
          ...(query.studentId ? { studentId: query.studentId } : {}),
          ...(query.academicYear ? { academicYear: query.academicYear } : {}),
          ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
        },
      ],
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.mentorAllocation.count({ where }),
      this.prisma.mentorAllocation.findMany({
        where,
        include: allocationInclude,
        orderBy: [{ isActive: 'desc' }, { assignedAt: 'desc' }],
        ...toSkipTake(query),
      }),
    ]);
    return { items: rows.map(toAllocationView), meta: buildMeta(query, total) };
  }

  async create(actor: AuthUser, dto: CreateAllocationDto): Promise<AllocationView> {
    const [mentor, student] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: dto.mentorId } }),
      this.prisma.user.findUnique({ where: { id: dto.studentId } }),
    ]);
    if (!mentor || !student) {
      throw new NotFoundException('Mentor or student not found');
    }
    assertAllocationScope(actor, mentor, student);
    await this.assertCapacity(mentor.id, dto.academicYear);

    try {
      const row = await this.prisma.mentorAllocation.create({
        data: {
          mentorId: mentor.id,
          studentId: student.id,
          academicYear: dto.academicYear,
          assignedById: actor.id,
          isActive: true,
          activeKey: activeKeyFor(student.id, dto.academicYear),
        },
        include: allocationInclude,
      });
      return toAllocationView(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This student already has an active mentor for that academic year');
      }
      throw error;
    }
  }

  async update(actor: AuthUser, id: string, dto: UpdateAllocationDto): Promise<AllocationView> {
    if (!dto.end && !dto.mentorId) {
      throw new BadRequestException('Provide mentorId to reassign, or end=true to end the allocation');
    }
    if (dto.end && dto.mentorId) {
      throw new BadRequestException('Provide either mentorId or end=true, not both');
    }

    const current = await this.prisma.mentorAllocation.findUnique({
      where: { id },
      include: { mentor: true, student: true },
    });
    if (!current) {
      throw new NotFoundException('Allocation not found');
    }
    // Ending / reassigning must stay possible for a resigned or inactive mentor, so only department scope is checked here.
    if (actor.role === Role.HOD && actor.departmentId !== current.mentor.departmentId) {
      throw new ForbiddenException('You can only manage allocations within your own department');
    }
    if (!current.isActive) {
      throw new ConflictException('This allocation has already ended');
    }

    if (dto.end) {
      const ended = await this.prisma.mentorAllocation.update({
        where: { id },
        data: { isActive: false, endedAt: new Date(), activeKey: null },
        include: allocationInclude,
      });
      return toAllocationView(ended);
    }

    // Reassignment: end the current allocation and open a new one for the same student/year.
    const newMentorId = dto.mentorId;
    if (!newMentorId) {
      throw new BadRequestException('mentorId is required to reassign');
    }
    const newMentor = await this.prisma.user.findUnique({ where: { id: newMentorId } });
    if (!newMentor) {
      throw new NotFoundException('New mentor not found');
    }
    if (newMentor.id === current.mentorId) {
      throw new BadRequestException('The student is already allocated to this mentor');
    }
    assertAllocationScope(actor, newMentor, current.student);
    await this.assertCapacity(newMentor.id, current.academicYear);

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.mentorAllocation.update({
        where: { id },
        data: { isActive: false, endedAt: new Date(), activeKey: null },
      });
      return tx.mentorAllocation.create({
        data: {
          mentorId: newMentor.id,
          studentId: current.studentId,
          academicYear: current.academicYear,
          assignedById: actor.id,
          isActive: true,
          activeKey: activeKeyFor(current.studentId, current.academicYear),
        },
        include: allocationInclude,
      });
    });
    return toAllocationView(created);
  }

  private scopeFor(actor: AuthUser): Prisma.MentorAllocationWhereInput {
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return {};
      case Role.HOD:
        return { mentor: { departmentId: actor.departmentId ?? '00000000-0000-0000-0000-000000000000' } };
      case Role.FACULTY_MENTOR:
        return { mentorId: actor.id };
      case Role.STUDENT:
        return { studentId: actor.id };
      default:
        // COUNSELLOR has no allocation access in the base scope.
        throw new ForbiddenException('Your role cannot view allocations');
    }
  }

  private async assertCapacity(mentorId: string, academicYear: string): Promise<void> {
    const active = await this.prisma.mentorAllocation.count({
      where: { mentorId, academicYear, isActive: true },
    });
    if (active >= DEFAULT_MENTOR_CAPACITY) {
      throw new ConflictException(
        `This mentor already has ${DEFAULT_MENTOR_CAPACITY} active mentees for ${academicYear}`,
      );
    }
  }
}
