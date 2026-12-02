import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { type Paginated, Role, UserStatus, type UserView } from '@rec/shared-types';

import { hashPassword } from '../auth/password';
import { buildMeta, toSkipTake } from '../common/pagination';
import type { AuthUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { AccessPolicyService } from '../rbac/access-policy.service';

import { CreateUserDto, ListUsersQueryDto, UpdateUserDto } from './users.dto';
import { toUserView, userViewInclude } from './user.mapper';

/** Roles each creator may create. HODs can only create people inside their own department. */
const HOD_CREATABLE_ROLES: readonly Role[] = [Role.FACULTY_MENTOR, Role.STUDENT];
const DEPARTMENT_REQUIRED_ROLES: readonly Role[] = [Role.HOD, Role.FACULTY_MENTOR, Role.STUDENT];

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AccessPolicyService,
  ) {}

  async list(actor: AuthUser, query: ListUsersQueryDto): Promise<Paginated<UserView>> {
    // HODs are always pinned to their own department, whatever filter they send.
    let departmentId = query.departmentId;
    if (actor.role === Role.HOD) {
      if (!actor.departmentId) {
        throw new ForbiddenException('Your account is not linked to a department');
      }
      departmentId = actor.departmentId;
    }

    const where: Prisma.UserWhereInput = {
      ...(departmentId ? { departmentId } : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, users] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        include: userViewInclude,
        orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
        ...toSkipTake(query),
      }),
    ]);

    return { items: users.map(toUserView), meta: buildMeta(query, total) };
  }

  async getById(actor: AuthUser, id: string): Promise<UserView> {
    const user = await this.prisma.user.findUnique({ where: { id }, include: userViewInclude });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const allowed = await this.policy.canReadUser(actor, {
      id: user.id,
      role: user.role,
      departmentId: user.departmentId,
    });
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this user');
    }
    return toUserView(user);
  }

  async create(actor: AuthUser, dto: CreateUserDto): Promise<UserView> {
    let departmentId = dto.departmentId ?? null;

    if (actor.role === Role.HOD) {
      if (!HOD_CREATABLE_ROLES.includes(dto.role)) {
        throw new ForbiddenException('A HOD can only create faculty mentors and students');
      }
      if (!actor.departmentId) {
        throw new ForbiddenException('Your account is not linked to a department');
      }
      if (departmentId && departmentId !== actor.departmentId) {
        throw new ForbiddenException('You can only create users in your own department');
      }
      departmentId = actor.departmentId;
    }

    if (DEPARTMENT_REQUIRED_ROLES.includes(dto.role) && !departmentId) {
      throw new BadRequestException('departmentId is required for this role');
    }
    if (departmentId) {
      const department = await this.prisma.department.findUnique({ where: { id: departmentId } });
      if (!department) {
        throw new BadRequestException('Department does not exist');
      }
    }
    if (dto.role === Role.STUDENT && !dto.studentProfile) {
      throw new BadRequestException('studentProfile is required for students');
    }
    if ((dto.role === Role.FACULTY_MENTOR || dto.role === Role.HOD) && !dto.facultyProfile) {
      throw new BadRequestException('facultyProfile is required for faculty mentors and HODs');
    }

    const passwordHash = await hashPassword(dto.password);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: dto.email,
            passwordHash,
            fullName: dto.fullName,
            role: dto.role,
            status: UserStatus.ACTIVE,
            departmentId,
            ...(dto.role === Role.STUDENT && dto.studentProfile
              ? { studentProfile: { create: dto.studentProfile } }
              : {}),
            ...((dto.role === Role.FACULTY_MENTOR || dto.role === Role.HOD) && dto.facultyProfile
              ? { facultyProfile: { create: dto.facultyProfile } }
              : {}),
          },
          include: userViewInclude,
        });

        // A newly created HOD becomes the department head if the seat is vacant.
        if (dto.role === Role.HOD && departmentId) {
          await tx.department.updateMany({
            where: { id: departmentId, hodId: null },
            data: { hodId: user.id },
          });
        }
        return user;
      });
      return toUserView(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email, roll number or employee id already in use');
      }
      throw error;
    }
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto): Promise<UserView> {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (!this.policy.canManageUser(actor, target)) {
      throw new ForbiddenException('You cannot modify this user');
    }
    if (dto.departmentId !== undefined && actor.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Only a Super Admin can move a user between departments');
    }
    if (actor.id === id && dto.status !== undefined && dto.status !== UserStatus.ACTIVE) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    if (dto.phone !== undefined && target.role !== Role.STUDENT) {
      throw new BadRequestException('phone can only be set on students');
    }
    if (dto.designation !== undefined && target.role !== Role.FACULTY_MENTOR && target.role !== Role.HOD) {
      throw new BadRequestException('designation can only be set on faculty');
    }
    if (dto.departmentId) {
      const department = await this.prisma.department.findUnique({ where: { id: dto.departmentId } });
      if (!department) {
        throw new BadRequestException('Department does not exist');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.departmentId !== undefined ? { departmentId: dto.departmentId } : {}),
        ...(dto.phone !== undefined ? { studentProfile: { update: { phone: dto.phone } } } : {}),
        ...(dto.designation !== undefined
          ? { facultyProfile: { update: { designation: dto.designation } } }
          : {}),
      },
      include: userViewInclude,
    });

    if (dto.status !== undefined && dto.status !== UserStatus.ACTIVE) {
      // A deactivated/suspended user must not be able to refresh their session.
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return toUserView(updated);
  }
}
