import { MOBILE_APP_ROLES, type Role, type UserSummary } from '@rec/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  ApiError,
  clearSession,
  getMe,
  hasStoredSession,
  login as apiLogin,
  logout as apiLogout,
  onSessionExpired,
} from '../api/client';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: UserSummary | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Route group that holds each role's screens. */
export function groupForRole(role: Role): '(student)' | '(mentor)' | '(counsellor)' | null {
  switch (role) {
    case 'STUDENT':
      return '(student)';
    case 'FACULTY_MENTOR':
      return '(mentor)';
    case 'COUNSELLOR':
      return '(counsellor)';
    default:
      return null;
  }
}

/** Absolute path of each role's home tab. */
export function homePathForRole(role: Role): string {
  switch (role) {
    case 'STUDENT':
      return '/student';
    case 'FACULTY_MENTOR':
      return '/mentor';
    case 'COUNSELLOR':
      return '/counsellor';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserSummary | null>(null);

  const resetLocalState = useCallback(() => {
    setUser(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [queryClient]);

  // Restore a previous session (refresh-on-401 happens inside the API client).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!(await hasStoredSession())) {
          if (!cancelled) setStatus('unauthenticated');
          return;
        }
        const me = await getMe();
        if (cancelled) return;
        if (!MOBILE_APP_ROLES.includes(me.role)) {
          await apiLogout();
          setStatus('unauthenticated');
          return;
        }
        setUser({
          id: me.id,
          email: me.email,
          fullName: me.fullName,
          role: me.role,
          departmentId: me.departmentId,
        });
        setStatus('authenticated');
      } catch (error) {
        // 401 -> tokens already cleared by the client. Network error -> stay signed out but keep tokens.
        if (error instanceof ApiError && error.status === 401) {
          await clearSession();
        }
        if (!cancelled) setStatus('unauthenticated');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // A failed token refresh anywhere in the app signs the user out.
  useEffect(() => {
    onSessionExpired(resetLocalState);
    return () => onSessionExpired(null);
  }, [resetLocalState]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    if (!MOBILE_APP_ROLES.includes(result.user.role)) {
      await apiLogout();
      throw new ApiError(403, 'This account is for the admin web portal. Please sign in there.');
    }
    setUser(result.user);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    await apiLogout();
    resetLocalState();
  }, [resetLocalState]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, signOut }),
    [status, user, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
