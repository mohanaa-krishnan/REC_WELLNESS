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
  // Phase 3: Core mentoring flow
  MEETING_LIST: 'meeting:list',
  MEETING_READ: 'meeting:read',
  MEETING_CREATE: 'meeting:create',
  MEETING_MANAGE: 'meeting:manage',
  ATTENDANCE_MARK: 'attendance:mark',
  SESSION_LIST: 'session:list',
  SESSION_READ: 'session:read',
  SESSION_MANAGE: 'session:manage',
  RESCHEDULE_REQUEST: 'reschedule:request',
  RESCHEDULE_DECIDE: 'reschedule:decide',
  DASHBOARD_READ: 'dashboard:read',
  NOTIFICATION_READ: 'notification:read',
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
    Permission.MEETING_LIST,
    Permission.MEETING_READ,
    Permission.MEETING_CREATE,
    Permission.MEETING_MANAGE,
    Permission.ATTENDANCE_MARK,
    Permission.SESSION_LIST,
    Permission.SESSION_READ,
    Permission.SESSION_MANAGE,
    Permission.RESCHEDULE_REQUEST,
    Permission.RESCHEDULE_DECIDE,
    Permission.DASHBOARD_READ,
    Permission.NOTIFICATION_READ,
  ],
  [Role.FACULTY_MENTOR]: [
    Permission.USER_READ,
    Permission.DEPARTMENT_LIST,
    Permission.DEPARTMENT_READ,
    Permission.ALLOCATION_LIST,
    Permission.MEETING_LIST,
    Permission.MEETING_READ,
    Permission.ATTENDANCE_MARK,
    Permission.SESSION_LIST,
    Permission.SESSION_READ,
    Permission.SESSION_MANAGE,
    Permission.RESCHEDULE_REQUEST,
    Permission.DASHBOARD_READ,
    Permission.NOTIFICATION_READ,
  ],
  [Role.COUNSELLOR]: [Permission.USER_READ, Permission.DEPARTMENT_LIST, Permission.DEPARTMENT_READ],
  [Role.STUDENT]: [
    Permission.USER_READ,
    Permission.ALLOCATION_LIST,
    Permission.MEETING_LIST,
    Permission.MEETING_READ,
    Permission.SESSION_LIST,
    Permission.SESSION_READ,
    Permission.RESCHEDULE_REQUEST,
    Permission.DASHBOARD_READ,
    Permission.NOTIFICATION_READ,
  ],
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
