import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AttendanceStatus,
  AvailabilityStatus,
  MeetingMode,
  MeetingStatus,
  UnavailabilityReason,
} from '@rec/shared-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { PaginationQueryDto } from '../common/pagination';

export class ListMeetingsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by week start ISO date (matches that 7-day week)' })
  @IsOptional()
  @IsDateString()
  weekStart?: string;

  @ApiPropertyOptional({ description: 'Department id (forced to own department for HOD)' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ enum: MeetingStatus })
  @IsOptional()
  @IsEnum(MeetingStatus)
  status?: MeetingStatus;
}

export class CreateMeetingDto {
  @ApiProperty({ example: 'CSE Weekly Mentor-Mentee Meeting' })
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional({
    description: 'Target department id (required for SUPER_ADMIN; forced to own department for HOD)',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiProperty({ example: '2026-11-30T00:00:00.000Z' })
  @IsDateString()
  weekStart!: string;

  @ApiProperty({ example: '2026-12-04T08:30:00.000Z' })
  @IsDateString()
  scheduledStart!: string;

  @ApiProperty({ example: '2026-12-04T10:30:00.000Z' })
  @IsDateString()
  scheduledEnd!: string;

  @ApiProperty({ enum: MeetingMode, example: MeetingMode.IN_PERSON })
  @IsEnum(MeetingMode)
  mode!: MeetingMode;
}

export class UpdateMeetingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  scheduledStart?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  scheduledEnd?: string;

  @ApiPropertyOptional({ enum: MeetingMode })
  @IsOptional()
  @IsEnum(MeetingMode)
  mode?: MeetingMode;

  @ApiPropertyOptional({ enum: MeetingStatus })
  @IsOptional()
  @IsEnum(MeetingStatus)
  status?: MeetingStatus;
}

export class AcknowledgeMeetingDto {
  @ApiProperty({ enum: [AvailabilityStatus.AVAILABLE, AvailabilityStatus.UNAVAILABLE] })
  @IsIn([AvailabilityStatus.AVAILABLE, AvailabilityStatus.UNAVAILABLE])
  availability!: 'AVAILABLE' | 'UNAVAILABLE';

  @ApiPropertyOptional({
    enum: UnavailabilityReason,
    description: 'Required when availability is UNAVAILABLE',
  })
  @IsOptional()
  @IsEnum(UnavailabilityReason)
  unavailableReason?: UnavailabilityReason;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  availabilityNote?: string;
}

export class MarkAttendanceItemDto {
  @ApiProperty({ description: 'Student user id' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({
    enum: [
      AttendanceStatus.ATTENDED,
      AttendanceStatus.ABSENT,
      AttendanceStatus.ON_DUTY,
      AttendanceStatus.LEAVE,
    ],
  })
  @IsIn([
    AttendanceStatus.ATTENDED,
    AttendanceStatus.ABSENT,
    AttendanceStatus.ON_DUTY,
    AttendanceStatus.LEAVE,
  ])
  status!: 'ATTENDED' | 'ABSENT' | 'ON_DUTY' | 'LEAVE';
}

export class MarkAttendanceDto {
  @ApiProperty({ type: [MarkAttendanceItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => MarkAttendanceItemDto)
  records!: MarkAttendanceItemDto[];
}
