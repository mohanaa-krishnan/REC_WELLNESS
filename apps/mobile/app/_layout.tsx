import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { PaperProvider } from 'react-native-paper';

import { AuthProvider, groupForRole, homePathForRole, useAuth } from '../src/auth/AuthContext';
import { palette, recPaperTheme } from '../src/theme';

interface MinimalDomElement {
  id: string;
  rel?: string;
  href?: string;
  textContent?: string;
}

interface MinimalDomDocument {
  getElementById(id: string): MinimalDomElement | null;
  createElement(tag: string): MinimalDomElement;
  head: { appendChild(node: MinimalDomElement): void };
}

/** Loads Inter on Expo Web (SPA dev mode) so typography matches the Next.js Admin Portal identically. */
function useWebInterFont(): void {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const doc = (globalThis as unknown as { document?: MinimalDomDocument }).document;
    if (!doc) return;

    if (!doc.getElementById('rec-inter-font')) {
      const link = doc.createElement('link');
      link.id = 'rec-inter-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
      doc.head.appendChild(link);
    }

    if (!doc.getElementById('rec-web-base-style')) {
      const style = doc.createElement('style');
      style.id = 'rec-web-base-style';
      style.textContent = `
        html, body, #root {
          background-color: #F8F7F4;
          color: #171A1F;
          font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          font-feature-settings: "cv02", "cv03", "cv04", "cv11";
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          caret-color: #0F5C5B;
        }
        ::selection { background-color: #D0ECEA; color: #0B3F3E; }
        input, textarea, button { font-family: 'Inter', system-ui, -apple-system, sans-serif; }
        input:focus, textarea:focus { outline: none; }
      `;
      doc.head.appendChild(style);
    }
  }, []);
}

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
  useWebInterFont();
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
