import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Permission } from '@rec/shared-types';

import type { AuthUser, RequestWithUser } from './types';

export const IS_PUBLIC_KEY = 'isPublic';
/** Marks an endpoint as not requiring authentication (login, refresh, health). */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

export const PERMISSIONS_KEY = 'requiredPermissions';
/** Requires the caller's role to hold ALL listed permissions. */
export const RequirePermissions = (...permissions: Permission[]): MethodDecorator & ClassDecorator =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export interface AuditOptions {
  entityType: string;
  action: string;
}
export const AUDIT_KEY = 'auditOptions';
/** Records an audit entry for this handler (needed for sensitive reads; all writes are audited anyway). */
export const Audited = (options: AuditOptions): MethodDecorator => SetMetadata(AUDIT_KEY, options);

export const SKIP_AUDIT_KEY = 'skipAudit';
/** Skips the generic audit interceptor (handler writes its own audit entries). */
export const SkipAudit = (): MethodDecorator & ClassDecorator => SetMetadata(SKIP_AUDIT_KEY, true);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const request = ctx.switchToHttp().getRequest<RequestWithUser>();
  if (!request.user) {
    throw new Error('CurrentUser used on a route without authentication');
  }
  return request.user;
});
