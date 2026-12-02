import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { UserView } from '@rec/shared-types';
import type { Request } from 'express';

import { CurrentUser, Public, SkipAudit } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { LoginDto, LoginResponseDto, LogoutResponseDto, RefreshDto, TokenPairDto } from './auth.dto';
import { AuthService, ClientMeta } from './auth.service';

function clientMeta(request: Request): ClientMeta {
  const userAgent = request.headers['user-agent'];
  return { ip: request.ip ?? null, userAgent: Array.isArray(userAgent) ? userAgent[0] : userAgent };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @SkipAudit() // AuthService writes its own audit entries (no actor exists on the request yet).
  @Post('login')
  @HttpCode(200)
  // Limit is resolved per request so it can come from LOGIN_RATE_LIMIT after ConfigModule loaded .env.
  @Throttle({
    default: {
      limit: () => Number(process.env.LOGIN_RATE_LIMIT ?? 5),
      ttl: () => 60_000,
    },
  })
  @ApiOperation({ summary: 'Sign in with email and password' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @ApiTooManyRequestsResponse({ description: 'Too many login attempts' })
  login(@Body() dto: LoginDto, @Req() request: Request): Promise<LoginResponseDto> {
    return this.auth.login(dto.email, dto.password, clientMeta(request)) as Promise<LoginResponseDto>;
  }

  @Public()
  @SkipAudit()
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rotate the refresh token and obtain a new access token' })
  @ApiOkResponse({ type: TokenPairDto })
  @ApiUnauthorizedResponse({ description: 'Refresh token invalid, expired or revoked' })
  refresh(@Body() dto: RefreshDto, @Req() request: Request): Promise<TokenPairDto> {
    return this.auth.refresh(dto.refreshToken, clientMeta(request));
  }

  @Public()
  @SkipAudit()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke a refresh token (idempotent)' })
  @ApiOkResponse({ type: LogoutResponseDto })
  logout(@Body() dto: RefreshDto, @Req() request: Request): Promise<LogoutResponseDto> {
    return this.auth.logout(dto.refreshToken, clientMeta(request));
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current user with profile and role' })
  @ApiOkResponse({ description: 'The authenticated user' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  me(@CurrentUser() user: AuthUser): Promise<UserView> {
    return this.auth.me(user.id);
  }
}
