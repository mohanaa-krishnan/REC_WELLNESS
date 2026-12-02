import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type AllocationView, type Paginated, Permission } from '@rec/shared-types';

import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { CreateAllocationDto, ListAllocationsQueryDto, UpdateAllocationDto } from './allocations.dto';
import { AllocationsService } from './allocations.service';

@ApiTags('allocations')
@ApiBearerAuth()
@Controller('allocations')
export class AllocationsController {
  constructor(private readonly allocations: AllocationsService) {}

  @Get()
  @RequirePermissions(Permission.ALLOCATION_LIST)
  @ApiOperation({
    summary: 'List allocations (SUPER_ADMIN: all; HOD: own department; mentor/student: own)',
  })
  @ApiOkResponse({ description: 'Paginated allocations' })
  list(
    @CurrentUser() actor: AuthUser,
    @Query() query: ListAllocationsQueryDto,
  ): Promise<Paginated<AllocationView>> {
    return this.allocations.list(actor, query);
  }

  @Post()
  @RequirePermissions(Permission.ALLOCATION_MANAGE)
  @ApiOperation({ summary: 'Allocate a student to a mentor (HOD / SUPER_ADMIN)' })
  @ApiCreatedResponse({ description: 'The created allocation' })
  @ApiForbiddenResponse({ description: 'Outside the caller\'s department scope' })
  @ApiConflictResponse({ description: 'Student already allocated, or mentor at capacity' })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateAllocationDto): Promise<AllocationView> {
    return this.allocations.create(actor, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.ALLOCATION_MANAGE)
  @ApiOperation({ summary: 'Reassign the student to another mentor, or end the allocation' })
  @ApiOkResponse({ description: 'The ended allocation, or the new allocation after reassignment' })
  @ApiForbiddenResponse({ description: 'Outside the caller\'s department scope' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAllocationDto,
  ): Promise<AllocationView> {
    return this.allocations.update(actor, id, dto);
  }
}
