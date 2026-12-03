import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type CreateMeetingResponse,
  type MeetingDetailView,
  type MeetingParticipantView,
  type MeetingView,
  type Paginated,
  Permission,
} from '@rec/shared-types';

import { Audited, CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import {
  AcknowledgeMeetingDto,
  CreateMeetingDto,
  ListMeetingsQueryDto,
  MarkAttendanceDto,
  UpdateMeetingDto,
} from './meetings.dto';
import { MeetingsService } from './meetings.service';

@ApiTags('meetings')
@ApiBearerAuth()
@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  @Get('my')
  @RequirePermissions(Permission.MEETING_LIST)
  @ApiOperation({ summary: 'Role-aware list of meetings for the current user' })
  @ApiOkResponse({ description: 'Meetings visible to the caller' })
  listMy(@CurrentUser() actor: AuthUser): Promise<MeetingView[]> {
    return this.meetings.listMy(actor);
  }

  @Get()
  @RequirePermissions(Permission.MEETING_LIST)
  @ApiOperation({ summary: 'Paginated meetings list with week, department, and status filters' })
  @ApiOkResponse({ description: 'Paginated meetings' })
  list(
    @CurrentUser() actor: AuthUser,
    @Query() query: ListMeetingsQueryDto,
  ): Promise<Paginated<MeetingView>> {
    return this.meetings.list(actor, query);
  }

  @Post()
  @RequirePermissions(Permission.MEETING_CREATE)
  @Audited({ entityType: 'Meeting', action: 'meeting.create' })
  @ApiOperation({
    summary:
      'Create a department meeting and auto-populate participants from active mentor allocations',
  })
  @ApiCreatedResponse({
    description: 'Created meeting detail with unallocatedStudentCount',
  })
  @ApiForbiddenResponse({ description: 'Outside caller department scope' })
  create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateMeetingDto,
  ): Promise<CreateMeetingResponse> {
    return this.meetings.create(actor, dto);
  }

  @Get(':id')
  @RequirePermissions(Permission.MEETING_READ)
  @Audited({ entityType: 'Meeting', action: 'meeting.read' })
  @ApiOperation({ summary: 'Get meeting detail with scoped participants, sessions and reschedules' })
  @ApiOkResponse({ description: 'Meeting detail' })
  @ApiForbiddenResponse({ description: 'Caller does not have access to this meeting' })
  getById(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MeetingDetailView> {
    return this.meetings.getById(actor, id);
  }

  @Patch(':id')
  @RequirePermissions(Permission.MEETING_MANAGE)
  @Audited({ entityType: 'Meeting', action: 'meeting.update' })
  @ApiOperation({ summary: 'Edit meeting schedule, mode or status (HOD own dept / SUPER_ADMIN)' })
  @ApiOkResponse({ description: 'Updated meeting detail' })
  @ApiForbiddenResponse({ description: 'Outside caller department scope' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMeetingDto,
  ): Promise<MeetingDetailView> {
    return this.meetings.update(actor, id, dto);
  }

  @Post(':id/acknowledge')
  @HttpCode(200)
  @RequirePermissions(Permission.MEETING_READ)
  @Audited({ entityType: 'MeetingParticipant', action: 'meeting.acknowledge' })
  @ApiOperation({
    summary: 'Student acknowledges availability (AVAILABLE / UNAVAILABLE) for their own row',
  })
  @ApiOkResponse({ description: 'Updated participant availability' })
  @ApiForbiddenResponse({ description: 'Not a student participant of this meeting' })
  @ApiConflictResponse({ description: 'Already acknowledged and meeting has already started' })
  acknowledge(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AcknowledgeMeetingDto,
  ): Promise<MeetingParticipantView> {
    return this.meetings.acknowledge(actor, id, dto);
  }

  @Post(':id/attendance')
  @HttpCode(200)
  @RequirePermissions(Permission.ATTENDANCE_MARK)
  @Audited({ entityType: 'MeetingParticipant', action: 'attendance.mark' })
  @ApiOperation({
    summary: 'Mark attendance (ATTENDED | ABSENT | ON_DUTY | LEAVE) for meeting participants',
  })
  @ApiOkResponse({ description: 'Updated participant records' })
  @ApiForbiddenResponse({ description: 'Mentor is not actively allocated to one or more students' })
  markAttendance(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarkAttendanceDto,
  ): Promise<MeetingParticipantView[]> {
    return this.meetings.markAttendance(actor, id, dto);
  }
}
