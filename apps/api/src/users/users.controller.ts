import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type Paginated, Permission, type UserView } from '@rec/shared-types';

import { Audited, CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { CreateUserDto, ListUsersQueryDto, UpdateUserDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions(Permission.USER_LIST)
  @ApiOperation({ summary: 'List users (SUPER_ADMIN: all; HOD: own department only)' })
  @ApiOkResponse({ description: 'Paginated users' })
  @ApiForbiddenResponse({ description: 'Role may not list users' })
  list(@CurrentUser() actor: AuthUser, @Query() query: ListUsersQueryDto): Promise<Paginated<UserView>> {
    return this.users.list(actor, query);
  }

  @Get(':id')
  @RequirePermissions(Permission.USER_READ)
  @Audited({ entityType: 'User', action: 'user.read' })
  @ApiOperation({ summary: 'Get a user. Resource-level authorization applies.' })
  @ApiOkResponse({ description: 'The user' })
  @ApiForbiddenResponse({ description: 'Caller is not allowed to view this user' })
  getById(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<UserView> {
    return this.users.getById(actor, id);
  }

  @Post()
  @RequirePermissions(Permission.USER_CREATE)
  @ApiOperation({ summary: 'Create a user (SUPER_ADMIN: any; HOD: mentors/students in own department)' })
  @ApiCreatedResponse({ description: 'The created user' })
  @ApiForbiddenResponse({ description: 'Outside the caller\'s permitted scope' })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateUserDto): Promise<UserView> {
    return this.users.create(actor, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.USER_UPDATE)
  @ApiOperation({ summary: 'Update a user profile or status' })
  @ApiOkResponse({ description: 'The updated user' })
  @ApiForbiddenResponse({ description: 'Outside the caller\'s permitted scope' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserView> {
    return this.users.update(actor, id, dto);
  }
}
