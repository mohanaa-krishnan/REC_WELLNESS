import { Role } from './enums';

/**
 * Typed in-code permission map (no ABAC engine).
 *
 * A permission grants the *capability* to call an endpoint. Resource-level scoping
 * (own department, assigned mentees, self only) is enforced separately by the API's
 * AccessPolicyService, so holding a permission is necessary but never sufficient.
 */
export const Permission = {
  USER_LIST: 'user:list',
  USER_READ: 'user:read',
  USER_CREATE: 'user:create',
  USER_UPDATE: 'user:update',
  DEPARTMENT_LIST: 'department:list',
  DEPARTMENT_READ: 'department:read',
  DEPARTMENT_CREATE: 'department:create',
  ALLOCATION_LIST: 'allocation:list',
  ALLOCATION_MANAGE: 'allocation:manage',
  AUDIT_READ: 'audit:read',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [Role.SUPER_ADMIN]: Object.values(Permission),
  [Role.HOD]: [
    Permission.USER_LIST,
    Permission.USER_READ,
    Permission.USER_CREATE,
    Permission.USER_UPDATE,
    Permission.DEPARTMENT_LIST,
    Permission.DEPARTMENT_READ,
    Permission.ALLOCATION_LIST,
    Permission.ALLOCATION_MANAGE,
  ],
  [Role.FACULTY_MENTOR]: [
    Permission.USER_READ,
    Permission.DEPARTMENT_LIST,
    Permission.DEPARTMENT_READ,
    Permission.ALLOCATION_LIST,
  ],
  [Role.COUNSELLOR]: [Permission.USER_READ, Permission.DEPARTMENT_LIST, Permission.DEPARTMENT_READ],
  [Role.STUDENT]: [Permission.USER_READ, Permission.ALLOCATION_LIST],
};

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Roles that may sign in to the admin web portal. */
export const ADMIN_PORTAL_ROLES: readonly Role[] = [Role.SUPER_ADMIN, Role.HOD];

/** Roles that may sign in to the mobile app. */
export const MOBILE_APP_ROLES: readonly Role[] = [
  Role.STUDENT,
  Role.FACULTY_MENTOR,
  Role.COUNSELLOR,
];
