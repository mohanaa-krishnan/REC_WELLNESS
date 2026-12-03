import { Body, Controller, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Permission, type RescheduleRequestView } from '@rec/shared-types';

import { Audited, CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { CreateRescheduleDto, DecideRescheduleDto } from './reschedules.dto';
import { ReschedulesService } from './reschedules.service';

@ApiTags('reschedules')
@ApiBearerAuth()
@Controller()
export class ReschedulesController {
  constructor(private readonly reschedules: ReschedulesService) {}

  @Post('meetings/:id/reschedule')
  @RequirePermissions(Permission.RESCHEDULE_REQUEST)
  @Audited({ entityType: 'RescheduleRequest', action: 'reschedule.request' })
  @ApiOperation({
    summary:
      'Request a reschedule for a meeting (at most one PENDING request per meeting; 409 on duplicate)',
  })
  @ApiCreatedResponse({ description: 'Created reschedule request' })
  @ApiForbiddenResponse({ description: 'Caller cannot request reschedule for this meeting' })
  @ApiConflictResponse({ description: 'A pending reschedule request already exists' })
  request(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateRescheduleDto,
  ): Promise<RescheduleRequestView> {
    return this.reschedules.request(actor, id, dto);
  }

  @Patch('reschedules/:id')
  @RequirePermissions(Permission.RESCHEDULE_DECIDE)
  @Audited({ entityType: 'RescheduleRequest', action: 'reschedule.decide' })
  @ApiOperation({
    summary:
      'Approve or reject a reschedule request (HOD own dept / SUPER_ADMIN). Enforces same-week unless allowOutsideWeek=true.',
  })
  @ApiOkResponse({ description: 'Updated reschedule request' })
  @ApiForbiddenResponse({ description: 'Outside caller department scope' })
  @ApiConflictResponse({ description: 'Reschedule request already decided' })
  decide(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideRescheduleDto,
  ): Promise<RescheduleRequestView> {
    return this.reschedules.decide(actor, id, dto);
  }
}
