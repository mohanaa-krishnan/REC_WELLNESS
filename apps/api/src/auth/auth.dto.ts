import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@rec.edu.in' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'RecDemo@2025' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

export class RefreshDto {
  @ApiProperty({ description: 'The refresh token previously issued by login/refresh' })
  @IsString()
  @MinLength(20)
  @MaxLength(512)
  refreshToken!: string;
}

export class UserSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ enum: ['SUPER_ADMIN', 'HOD', 'FACULTY_MENTOR', 'COUNSELLOR', 'STUDENT'] })
  role!: string;
  @ApiProperty({ nullable: true, type: String }) departmentId!: string | null;
}

export class TokenPairDto {
  @ApiProperty() accessToken!: string;
  @ApiProperty() refreshToken!: string;
  @ApiProperty({ description: 'Access token lifetime in seconds', example: 900 })
  expiresIn!: number;
}

export class LoginResponseDto extends TokenPairDto {
  @ApiProperty({ type: UserSummaryDto }) user!: UserSummaryDto;
}

export class LogoutResponseDto {
  @ApiProperty({ example: true }) success!: boolean;
}
