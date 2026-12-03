import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import { ApiError } from '../api/client';
import { palette, radius } from '../theme';

import type { IconName } from './icons';

export function isOfflineError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof ApiError) return false;
  return true;
}

/** Skeleton loading blocks instead of a floating spinner in the middle of content. */
export function LoadingState({ message }: { message?: string }): React.JSX.Element {
  return (
    <View style={styles.page}>
      <View style={styles.inner}>
        <View style={[styles.skelLine, { width: '55%', height: 22 }]} />
        <View style={[styles.skelLine, { width: '38%', height: 14, marginTop: 8 }]} />
        <View style={styles.skelCard}>
          <View style={[styles.skelLine, { width: '65%', height: 16 }]} />
          <View style={[styles.skelLine, { width: '90%', height: 13, marginTop: 10 }]} />
          <View style={[styles.skelLine, { width: '45%', height: 13, marginTop: 8 }]} />
        </View>
        <View style={styles.skelCard}>
          <View style={[styles.skelLine, { width: '50%', height: 16 }]} />
          <View style={[styles.skelLine, { width: '80%', height: 13, marginTop: 10 }]} />
        </View>
        {message ? <Text style={styles.loadingHint}>{message}</Text> : null}
      </View>
    </View>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}): React.JSX.Element {
  const offline = isOfflineError(error);
  const detail =
    error instanceof ApiError
      ? error.message
      : 'You appear to be offline or the server is unreachable. Check your connection and try again.';

  return (
    <View style={styles.page}>
      <View style={styles.inner}>
        <View style={styles.errorCard}>
          <View style={styles.iconCircleError}>
            <MaterialCommunityIcons
              name={offline ? 'wifi-off' : 'alert-circle-outline'}
              size={22}
              color={palette.dangerInk}
            />
          </View>
          <Text variant="titleMedium" style={styles.title}>
            {offline ? 'Connection unavailable' : 'Could not load this screen'}
          </Text>
          <Text variant="bodyMedium" style={styles.desc}>
            {detail}
          </Text>
          <Button mode="contained" style={styles.button} onPress={onRetry}>
            Try again
          </Button>
        </View>
      </View>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  icon = 'calendar-blank-outline',
}: {
  title: string;
  description: string;
  icon?: IconName;
}): React.JSX.Element {
  return (
    <View style={styles.emptyCard}>
      <View style={styles.iconCircleNeutral}>
        <MaterialCommunityIcons name={icon} size={20} color={palette.primary} />
      </View>
      <Text variant="titleSmall" style={styles.title}>
        {title}
      </Text>
      <Text variant="bodySmall" style={styles.desc}>
        {description}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: palette.bg,
    padding: 16,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 680,
  },
  skelCard: {
    marginTop: 14,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
  },
  skelLine: {
    backgroundColor: palette.surfaceSubtle,
    borderRadius: 6,
  },
  loadingHint: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 12,
    color: palette.inkMuted,
  },
  errorCard: {
    marginTop: 24,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.dangerBorder,
    padding: 20,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 20,
    alignItems: 'center',
    marginVertical: 4,
  },
  iconCircleError: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: palette.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  iconCircleNeutral: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    color: palette.ink,
    fontWeight: '600',
    textAlign: 'center',
  },
  desc: {
    marginTop: 6,
    color: palette.inkSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  button: {
    marginTop: 16,
  },
});
