'use client';

import { ADMIN_PORTAL_ROLES, type UserView } from '@rec/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  ApiError,
  clearTokens,
  getMe,
  hasStoredSession,
  login as apiLogin,
  logout as apiLogout,
  onSessionExpired,
} from './api-client';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: UserView | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserView | null>(null);

  const reset = useCallback(() => {
    setUser(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!hasStoredSession()) {
        if (!cancelled) setStatus('unauthenticated');
        return;
      }
      try {
        const me = await getMe();
        if (cancelled) return;
        if (!ADMIN_PORTAL_ROLES.includes(me.role)) {
          await apiLogout();
          setStatus('unauthenticated');
          return;
        }
        setUser(me);
        setStatus('authenticated');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          clearTokens();
        }
        if (!cancelled) setStatus('unauthenticated');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    onSessionExpired(reset);
    return () => onSessionExpired(null);
  }, [reset]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiLogin(email, password);
    if (!ADMIN_PORTAL_ROLES.includes(result.user.role)) {
      await apiLogout();
      throw new ApiError(
        403,
        'Only Super Admins and Heads of Department can sign in to the admin portal.',
      );
    }
    const me = await getMe();
    setUser(me);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    await apiLogout();
    reset();
  }, [reset]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, signOut }),
    [status, user, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
