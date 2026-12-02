import type { Role } from '@rec/shared-types';

/** The authenticated principal attached to `request.user` by JwtAuthGuard. Freshly loaded from the DB on every request. */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  departmentId: string | null;
}

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

export interface RequestWithUser {
  user?: AuthUser;
  ip?: string;
  method: string;
  originalUrl: string;
  url: string;
  params: Record<string, string>;
  headers: Record<string, string | string[] | undefined>;
  route?: { path?: string };
}
