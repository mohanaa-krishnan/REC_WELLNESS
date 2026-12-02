import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

import { PaginationQueryDto } from '../common/pagination';

const ACADEMIC_YEAR = /^\d{4}-\d{4}$/;

export class ListAllocationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  mentorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ example: '2025-2026' })
  @IsOptional()
  @Matches(ACADEMIC_YEAR, { message: 'academicYear must look like 2025-2026' })
  academicYear?: string;

  @ApiPropertyOptional({ description: 'Filter by active (true) or ended (false) allocations' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;
}

export class CreateAllocationDto {
  @ApiProperty({ description: 'Faculty mentor user id' })
  @IsUUID()
  mentorId!: string;

  @ApiProperty({ description: 'Student user id' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ example: '2025-2026' })
  @IsString()
  @Matches(ACADEMIC_YEAR, { message: 'academicYear must look like 2025-2026' })
  academicYear!: string;
}

export class UpdateAllocationDto {
  @ApiPropertyOptional({ description: 'Reassign the student to this mentor (ends the current allocation)' })
  @IsOptional()
  @IsUUID()
  mentorId?: string;

  @ApiPropertyOptional({ description: 'Set true to end the allocation without reassigning' })
  @IsOptional()
  @IsBoolean()
  end?: boolean;
}
