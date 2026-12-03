import { Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type NotificationView, type Paginated, Permission } from '@rec/shared-types';

import { CurrentUser, RequirePermissions } from '../common/decorators';
import { PaginationQueryDto } from '../common/pagination';
import type { AuthUser } from '../common/types';

import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @RequirePermissions(Permission.NOTIFICATION_READ)
  @ApiOperation({ summary: 'List in-app notifications for the current user (paginated)' })
  @ApiOkResponse({ description: 'Paginated notifications' })
  list(
    @CurrentUser() actor: AuthUser,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<NotificationView>> {
    return this.notifications.listForUser(actor.id, query);
  }

  @Patch('read-all')
  @RequirePermissions(Permission.NOTIFICATION_READ)
  @ApiOperation({ summary: 'Mark all unread notifications for the current user as read' })
  @ApiOkResponse({ description: 'Count of notifications marked as read' })
  markAllRead(@CurrentUser() actor: AuthUser): Promise<{ updatedCount: number }> {
    return this.notifications.markAllRead(actor.id);
  }

  @Patch(':id/read')
  @RequirePermissions(Permission.NOTIFICATION_READ)
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiOkResponse({ description: 'Updated notification' })
  @ApiForbiddenResponse({ description: 'Notification belongs to another user' })
  markRead(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationView> {
    return this.notifications.markRead(actor.id, id);
  }
}
