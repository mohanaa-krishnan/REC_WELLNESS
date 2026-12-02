import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateDepartmentDto {
  @ApiProperty({ example: 'CSE', description: '2-12 chars: letters, digits, "-" or "_"' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,12}$/, { message: 'code must be 2-12 letters, digits, "-" or "_"' })
  code!: string;

  @ApiProperty({ example: 'Computer Science and Engineering' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ description: 'User id of the HOD (must have role HOD)' })
  @IsOptional()
  @IsUUID()
  hodId?: string;
}
