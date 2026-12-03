import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Permission, type SessionView } from '@rec/shared-types';

import { Audited, CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { CreateSessionDto, UpdateSessionDto } from './sessions.dto';
import { SessionsService } from './sessions.service';

@ApiTags('sessions')
@ApiBearerAuth()
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get('my')
  @RequirePermissions(Permission.SESSION_LIST)
  @ApiOperation({ summary: 'List sessions for the current user (student: own; mentor: conducted)' })
  @ApiOkResponse({ description: 'Sessions' })
  listMy(@CurrentUser() actor: AuthUser): Promise<SessionView[]> {
    return this.sessions.listMy(actor);
  }

  @Post()
  @RequirePermissions(Permission.SESSION_MANAGE)
  @Audited({ entityType: 'Session', action: 'session.create' })
  @ApiOperation({
    summary: 'Start a session for an ATTENDED participant (rejects duplicates & future meetings)',
  })
  @ApiCreatedResponse({ description: 'Started session' })
  @ApiForbiddenResponse({ description: 'Not authorized for this student' })
  @ApiConflictResponse({ description: 'A session already exists for this meeting and student' })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateSessionDto): Promise<SessionView> {
    return this.sessions.create(actor, dto);
  }

  @Get(':id')
  @RequirePermissions(Permission.SESSION_READ)
  @Audited({ entityType: 'Session', action: 'session.read' })
  @ApiOperation({ summary: 'Get a session by id (scoped to participant, mentor, HOD or admin)' })
  @ApiOkResponse({ description: 'Session detail' })
  @ApiForbiddenResponse({ description: 'Caller may not view this session' })
  getById(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SessionView> {
    return this.sessions.getById(actor, id);
  }

  @Patch(':id')
  @RequirePermissions(Permission.SESSION_MANAGE)
  @Audited({ entityType: 'Session', action: 'session.update' })
  @ApiOperation({ summary: 'Update mentor remark, status or endedAt; completes session' })
  @ApiOkResponse({ description: 'Updated session' })
  @ApiForbiddenResponse({ description: 'Caller may not update this session' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSessionDto,
  ): Promise<SessionView> {
    return this.sessions.update(actor, id, dto);
  }
}
