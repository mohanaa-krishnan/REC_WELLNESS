import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type HodDashboardView,
  type MentorDashboardView,
  Permission,
  type StudentDashboardView,
} from '@rec/shared-types';

import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { HodDashboardQueryDto } from './dashboard.dto';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('student')
  @RequirePermissions(Permission.DASHBOARD_READ)
  @ApiOperation({ summary: 'Student dashboard summary (own upcoming meeting, sessions, remarks)' })
  @ApiOkResponse({ description: 'Student dashboard counts and details' })
  @ApiForbiddenResponse({ description: 'Only students may access this endpoint' })
  student(@CurrentUser() actor: AuthUser): Promise<StudentDashboardView> {
    return this.dashboard.getStudentDashboard(actor);
  }

  @Get('mentor')
  @RequirePermissions(Permission.DASHBOARD_READ)
  @ApiOperation({ summary: 'Mentor dashboard summary (this week meetings, pending attendance & remarks)' })
  @ApiOkResponse({ description: 'Mentor dashboard counts and meetings' })
  @ApiForbiddenResponse({ description: 'Only faculty mentors may access this endpoint' })
  mentor(@CurrentUser() actor: AuthUser): Promise<MentorDashboardView> {
    return this.dashboard.getMentorDashboard(actor);
  }

  @Get('hod')
  @RequirePermissions(Permission.DASHBOARD_READ)
  @ApiOperation({
    summary: 'HOD / Super Admin dashboard (meeting completion, attendance rate, mentors with no sessions)',
  })
  @ApiOkResponse({ description: 'Department or institution mentoring metrics' })
  @ApiForbiddenResponse({ description: 'Only HOD and Super Admin may access this endpoint' })
  hod(
    @CurrentUser() actor: AuthUser,
    @Query() query: HodDashboardQueryDto,
  ): Promise<HodDashboardView> {
    return this.dashboard.getHodDashboard(actor, query.departmentId);
  }
}
