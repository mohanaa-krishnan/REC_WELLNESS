import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MeetingMode } from '@rec/shared-types';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateRescheduleDto {
  @ApiProperty({ example: 'Department seminar conflicts with scheduled slot' })
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ example: '2026-12-05T04:30:00.000Z' })
  @IsDateString()
  proposedStart!: string;

  @ApiProperty({ example: '2026-12-05T06:30:00.000Z' })
  @IsDateString()
  proposedEnd!: string;

  @ApiProperty({ enum: MeetingMode, example: MeetingMode.ONLINE })
  @IsEnum(MeetingMode)
  mode!: MeetingMode;
}

export class DecideRescheduleDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  decidedNote?: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Must be explicitly set to true by HOD/SUPER_ADMIN to approve a slot outside the original meeting week',
  })
  @IsOptional()
  @IsBoolean()
  allowOutsideWeek?: boolean;
}
