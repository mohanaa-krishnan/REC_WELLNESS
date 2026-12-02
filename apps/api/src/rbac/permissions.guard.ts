import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission, roleHasPermission } from '@rec/shared-types';

import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from '../common/decorators';
import type { RequestWithUser } from '../common/types';

/**
 * Role -> permission enforcement (runs after JwtAuthGuard).
 * Non-public endpoints WITHOUT @RequirePermissions are allowed for any authenticated user
 * (e.g. /auth/me); every data endpoint in this API declares its permission explicitly.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const user = context.switchToHttp().getRequest<RequestWithUser>().user;
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const allowed = required.every((permission) => roleHasPermission(user.role, permission));
    if (!allowed) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }
    return true;
  }
}
