import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { NotificationsService } from './notifications.service';

function build() {
  const prisma = {
    notification: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(1),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    $transaction: jest.fn((ops: Array<Promise<unknown>>) => Promise.all(ops)),
  };
  return { service: new NotificationsService(prisma as never), prisma };
}

describe('NotificationsService', () => {
  it('marks own notification as read', async () => {
    const { service, prisma } = build();
    const now = new Date();
    prisma.notification.findUnique.mockResolvedValue({
      id: 'n-1',
      userId: 'user-1',
      type: 'MEETING_CREATED',
      title: 'Meeting',
      body: 'Body',
      data: {},
      readAt: null,
      sentAt: now,
      createdAt: now,
    });
    prisma.notification.update.mockResolvedValue({
      id: 'n-1',
      userId: 'user-1',
      type: 'MEETING_CREATED',
      title: 'Meeting',
      body: 'Body',
      data: {},
      readAt: now,
      sentAt: now,
      createdAt: now,
    });

    const res = await service.markRead('user-1', 'n-1');
    expect(res.readAt).toBe(now.toISOString());
  });

  it('forbids marking another user notification as read (403)', async () => {
    const { service, prisma } = build();
    prisma.notification.findUnique.mockResolvedValue({ id: 'n-1', userId: 'user-2' });

    await expect(service.markRead('user-1', 'n-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns 404 for unknown notification id', async () => {
    const { service, prisma } = build();
    prisma.notification.findUnique.mockResolvedValue(null);

    await expect(service.markRead('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marks all unread notifications for the user as read', async () => {
    const { service, prisma } = build();
    const res = await service.markAllRead('user-1');
    expect(res).toEqual({ updatedCount: 2 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});
