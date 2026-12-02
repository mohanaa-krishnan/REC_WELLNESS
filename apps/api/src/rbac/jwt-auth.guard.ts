import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role as PrismaRole, UserStatus } from '@prisma/client';

import { IS_PUBLIC_KEY } from '../common/decorators';
import type { AccessTokenPayload, AuthUser, RequestWithUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

/** Verifies the Bearer access token and loads a fresh principal (so suspended users lose access immediately). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const header = request.headers.authorization;
    const raw = Array.isArray(header) ? header[0] : header;
    const [scheme, token] = raw?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Missing or malformed Authorization header');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, fullName: true, role: true, status: true, departmentId: true },
    });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is not active');
    }

    const principal: AuthUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as PrismaRole,
      departmentId: user.departmentId,
    };
    request.user = principal;
    return true;
  }
}
