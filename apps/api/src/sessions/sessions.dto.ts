import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SessionStatus } from '@rec/shared-types';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSessionDto {
  @ApiProperty({ description: 'Meeting id' })
  @IsUUID()
  meetingId!: string;

  @ApiProperty({ description: 'Attended student user id' })
  @IsUUID()
  studentId!: string;
}

export class UpdateSessionDto {
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  mentorRemark?: string;

  @ApiPropertyOptional({ enum: SessionStatus })
  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;

  @ApiPropertyOptional({ description: 'ISO timestamp when the session ended' })
  @IsOptional()
  @IsDateString()
  endedAt?: string;
}
