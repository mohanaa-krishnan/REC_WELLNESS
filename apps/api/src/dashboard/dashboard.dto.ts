import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class HodDashboardQueryDto {
  @ApiPropertyOptional({
    description: 'Department filter (SUPER_ADMIN only; HOD is always scoped to own department)',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;
}
