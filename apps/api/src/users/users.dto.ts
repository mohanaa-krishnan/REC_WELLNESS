import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN_SOURCE,
  PASSWORD_POLICY_MESSAGE,
  Role,
  UserStatus,
} from '@rec/shared-types';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { PaginationQueryDto } from '../common/pagination';

const trimLower = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ description: 'Department id (ignored for HODs, who are scoped to their own)' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: 'Case-insensitive match on name or email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class StudentProfileInputDto {
  @ApiProperty({ example: '2116230701001' })
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  rollNumber!: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 6 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  year!: number;

  @ApiProperty({ example: 'A' })
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  section!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  phone?: string;
}

export class FacultyProfileInputDto {
  @ApiProperty({ example: 'EMP1001' })
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  employeeId!: string;

  @ApiPropertyOptional({ example: 'Assistant Professor' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  designation?: string;
}

export class CreateUserDto {
  @ApiProperty({ example: 'new.student@rec.edu.in' })
  @Transform(trimLower)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ description: PASSWORD_POLICY_MESSAGE })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, { message: PASSWORD_POLICY_MESSAGE })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: PASSWORD_POLICY_MESSAGE })
  @Matches(new RegExp(PASSWORD_PATTERN_SOURCE), { message: PASSWORD_POLICY_MESSAGE })
  password!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ enum: Role })
  @IsEnum(Role)
  role!: Role;

  @ApiPropertyOptional({ description: 'Required for every role except SUPER_ADMIN and COUNSELLOR' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ type: StudentProfileInputDto, description: 'Required when role is STUDENT' })
  @IsOptional()
  @ValidateNested()
  @Type(() => StudentProfileInputDto)
  studentProfile?: StudentProfileInputDto;

  @ApiPropertyOptional({
    type: FacultyProfileInputDto,
    description: 'Required when role is FACULTY_MENTOR or HOD',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => FacultyProfileInputDto)
  facultyProfile?: FacultyProfileInputDto;
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ApiPropertyOptional({ description: 'SUPER_ADMIN only. Pass null to clear.', nullable: true })
  @IsOptional()
  @ValidateIf((_obj, value) => value !== null)
  @IsUUID()
  departmentId?: string | null;

  @ApiPropertyOptional({ description: 'Student phone number' })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Faculty designation' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  designation?: string;
}
