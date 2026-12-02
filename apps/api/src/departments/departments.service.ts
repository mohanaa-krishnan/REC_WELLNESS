import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { type DepartmentDetailView, type DepartmentView, Role } from '@rec/shared-types';

import type { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { CreateDepartmentDto } from './departments.dto';

const departmentInclude = {
  hod: { select: { id: true, fullName: true, email: true } },
} satisfies Prisma.DepartmentInclude;

type DepartmentRow = Prisma.DepartmentGetPayload<{ include: typeof departmentInclude }>;

function toDepartmentView(row: DepartmentRow): DepartmentView {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    hodId: row.hodId,
    hod: row.hod,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicyService,
  ) {}

  /** SUPER_ADMIN/COUNSELLOR: all departments. HOD/FACULTY_MENTOR: only their own. */
  async list(actor: AuthUser): Promise<DepartmentView[]> {
    const where: Prisma.DepartmentWhereInput =
      actor.role === Role.SUPER_ADMIN || actor.role === Role.COUNSELLOR
        ? {}
        : { id: actor.departmentId ?? '00000000-0000-0000-0000-000000000000' };

    const rows = await this.prisma.department.findMany({
      where,
      include: departmentInclude,
      orderBy: { code: 'asc' },
    });
    return rows.map(toDepartmentView);
  }

  async getById(actor: AuthUser, id: string): Promise<DepartmentDetailView> {
    const row = await this.prisma.department.findUnique({ where: { id }, include: departmentInclude });
    if (!row) {
      throw new NotFoundException('Department not found');
    }
    if (!this.policy.canReadDepartment(actor, id)) {
      throw new ForbiddenException('You do not have access to this department');
    }

    const [students, mentors, activeAllocations] = await this.prisma.$transaction([
      this.prisma.user.count({ where: { departmentId: id, role: Role.STUDENT } }),
      this.prisma.user.count({ where: { departmentId: id, role: Role.FACULTY_MENTOR } }),
      this.prisma.mentorAllocation.count({ where: { isActive: true, mentor: { departmentId: id } } }),
    ]);

    return { ...toDepartmentView(row), counts: { students, mentors, activeAllocations } };
  }

  async create(dto: CreateDepartmentDto): Promise<DepartmentView> {
    if (dto.hodId) {
      const hod = await this.prisma.user.findUnique({ where: { id: dto.hodId } });
      if (!hod || hod.role !== Role.HOD) {
        throw new BadRequestException('hodId must reference a user with the HOD role');
      }
    }

    try {
      const row = await this.prisma.department.create({
        data: { code: dto.code, name: dto.name, hodId: dto.hodId ?? null },
        include: departmentInclude,
      });
      return toDepartmentView(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A department with this code (or HOD) already exists');
      }
      throw error;
    }
  }
}
