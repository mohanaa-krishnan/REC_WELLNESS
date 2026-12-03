import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { NotificationView, Paginated } from '@rec/shared-types';

import { buildMeta, PaginationQueryDto, toSkipTake } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationDraft {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * In-app notifications only (no FCM push, no email, no cron in Phase 3).
 * Creates and reads Notification rows inside PostgreSQL.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createMany(
    drafts: NotificationDraft[],
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    if (drafts.length === 0) return;
    const now = new Date();
    const client = tx ?? this.prisma;
    try {
      await client.notification.createMany({
        data: drafts.map((d) => ({
          userId: d.userId,
          type: d.type,
          title: d.title,
          body: d.body,
          data: (d.data ?? {}) as Prisma.InputJsonValue,
          sentAt: now,
        })),
      });
    } catch (error) {
      this.logger.error(
        `Failed to create ${drafts.length} notification(s): ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  async listForUser(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<Paginated<NotificationView>> {
    const where: Prisma.NotificationWhereInput = { userId };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        type: row.type,
        title: row.title,
        body: row.body,
        data: (row.data ?? {}) as Record<string, unknown>,
        readAt: row.readAt ? row.readAt.toISOString() : null,
        sentAt: row.sentAt ? row.sentAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      })),
      meta: buildMeta(query, total),
    };
  }

  async markRead(userId: string, id: string): Promise<NotificationView> {
    const existing = await this.prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('You can only mark your own notifications as read');
    }
    const updated = existing.readAt
      ? existing
      : await this.prisma.notification.update({
          where: { id },
          data: { readAt: new Date() },
        });

    return {
      id: updated.id,
      userId: updated.userId,
      type: updated.type,
      title: updated.title,
      body: updated.body,
      data: (updated.data ?? {}) as Record<string, unknown>,
      readAt: updated.readAt ? updated.readAt.toISOString() : null,
      sentAt: updated.sentAt ? updated.sentAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async markAllRead(userId: string): Promise<{ updatedCount: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updatedCount: result.count };
  }
}
