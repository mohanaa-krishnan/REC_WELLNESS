import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type DepartmentDetailView, type DepartmentView, Permission } from '@rec/shared-types';

import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { CreateDepartmentDto } from './departments.dto';
import { DepartmentsService } from './departments.service';

@ApiTags('departments')
@ApiBearerAuth()
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  @RequirePermissions(Permission.DEPARTMENT_LIST)
  @ApiOperation({ summary: 'List departments visible to the caller' })
  @ApiOkResponse({ description: 'Departments' })
  list(@CurrentUser() actor: AuthUser): Promise<DepartmentView[]> {
    return this.departments.list(actor);
  }

  @Post()
  @RequirePermissions(Permission.DEPARTMENT_CREATE)
  @ApiOperation({ summary: 'Create a department (SUPER_ADMIN)' })
  @ApiCreatedResponse({ description: 'The created department' })
  @ApiForbiddenResponse({ description: 'Only SUPER_ADMIN may create departments' })
  create(@Body() dto: CreateDepartmentDto): Promise<DepartmentView> {
    return this.departments.create(dto);
  }

  @Get(':id')
  @RequirePermissions(Permission.DEPARTMENT_READ)
  @ApiOperation({ summary: 'Department detail with member and allocation counts' })
  @ApiOkResponse({ description: 'Department with counts' })
  @ApiForbiddenResponse({ description: 'Caller may not view this department' })
  getById(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DepartmentDetailView> {
    return this.departments.getById(actor, id);
  }
}
