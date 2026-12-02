import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuditLogView, type Paginated, Permission } from '@rec/shared-types';

import { Audited, RequirePermissions } from '../common/decorators';
import { buildMeta, toSkipTake } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

import { AuditLogQueryDto } from './audit.dto';

@ApiTags('audit-logs')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions(Permission.AUDIT_READ)
  @Audited({ entityType: 'AuditLog', action: 'audit-log.list' })
  @ApiOperation({ summary: 'List audit log entries (SUPER_ADMIN only)' })
  @ApiOkResponse({ description: 'Paginated audit entries, newest first' })
  async list(@Query() query: AuditLogQueryDto): Promise<Paginated<AuditLogView>> {
    const where = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
      ...(query.actorId ? { actorId: query.actorId } : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, fullName: true, email: true } } },
        ...toSkipTake(query),
      }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        actor: row.actor,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        metadata: (row.metadata ?? {}) as Record<string, unknown>,
        ip: row.ip,
        createdAt: row.createdAt.toISOString(),
      })),
      meta: buildMeta(query, total),
    };
  }
}
