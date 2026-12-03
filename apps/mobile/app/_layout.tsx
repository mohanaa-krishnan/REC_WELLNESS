import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { PaperProvider } from 'react-native-paper';

import { AuthProvider, groupForRole, homePathForRole, useAuth } from '../src/auth/AuthContext';
import { palette, recPaperTheme } from '../src/theme';

/** Redirects based on auth state and role. The server still enforces every permission. */
function AuthGate({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { status, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (!navigationState?.key || status === 'loading') {
      return;
    }
    const current = segments[0] as string | undefined;

    if (status === 'unauthenticated' || !user) {
      if (current !== '(auth)') {
        router.replace('/login');
      }
      return;
    }

    const ownGroup = groupForRole(user.role);
    if (current !== ownGroup) {
      router.replace(homePathForRole(user.role));
    }
  }, [navigationState?.key, status, user, segments, router]);

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }
  return <View style={styles.root}>{children}</View>;
}

export default function RootLayout(): React.JSX.Element {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false } },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <PaperProvider theme={recPaperTheme}>
        <AuthProvider>
          <StatusBar style="dark" />
          <AuthGate>
            <Slot />
          </AuthGate>
        </AuthProvider>
      </PaperProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.bg },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.bg,
  },
});
