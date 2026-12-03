import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
 * Creates Notification rows inside PostgreSQL.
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
}
