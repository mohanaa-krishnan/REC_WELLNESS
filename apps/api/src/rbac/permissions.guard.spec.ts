import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission, Role } from '@rec/shared-types';

import { Public, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/types';

import { PermissionsGuard } from './permissions.guard';

class TestController {
  @RequirePermissions(Permission.USER_LIST)
  list(): void {}

  @RequirePermissions(Permission.AUDIT_READ)
  audit(): void {}

  @RequirePermissions(Permission.USER_READ, Permission.USER_UPDATE)
  both(): void {}

  @Public()
  open(): void {}

  undecorated(): void {}
}

function user(role: Role): AuthUser {
  return { id: `${role}-id`, email: `${role}@rec.edu.in`, fullName: role, role, departmentId: null };
}

function context(handler: () => void, actor?: AuthUser): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => ({ user: actor }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  const guard = new PermissionsGuard(new Reflector());
  const proto = TestController.prototype;

  it.each([Role.SUPER_ADMIN, Role.HOD])('allows %s to list users', (role) => {
    expect(guard.canActivate(context(proto.list, user(role)))).toBe(true);
  });

  it.each([Role.FACULTY_MENTOR, Role.COUNSELLOR, Role.STUDENT])(
    'forbids %s from listing users',
    (role) => {
      expect(() => guard.canActivate(context(proto.list, user(role)))).toThrow(ForbiddenException);
    },
  );

  it('restricts audit logs to SUPER_ADMIN', () => {
    expect(guard.canActivate(context(proto.audit, user(Role.SUPER_ADMIN)))).toBe(true);
    for (const role of [Role.HOD, Role.FACULTY_MENTOR, Role.COUNSELLOR, Role.STUDENT]) {
      expect(() => guard.canActivate(context(proto.audit, user(role)))).toThrow(ForbiddenException);
    }
  });

  it('requires ALL listed permissions', () => {
    expect(guard.canActivate(context(proto.both, user(Role.HOD)))).toBe(true);
    expect(() => guard.canActivate(context(proto.both, user(Role.STUDENT)))).toThrow(
      ForbiddenException,
    );
  });

  it('lets public endpoints through without a user', () => {
    expect(guard.canActivate(context(proto.open))).toBe(true);
  });

  it('lets authenticated users reach endpoints with no declared permission', () => {
    expect(guard.canActivate(context(proto.undecorated, user(Role.STUDENT)))).toBe(true);
  });

  it('forbids a protected endpoint when no user is attached', () => {
    expect(() => guard.canActivate(context(proto.list))).toThrow(ForbiddenException);
  });
});
