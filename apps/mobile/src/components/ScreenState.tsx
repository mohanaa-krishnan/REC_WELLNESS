import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Card, Text } from 'react-native-paper';

import { ApiError } from '../api/client';

export function isOfflineError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof ApiError) return false;
  return true;
}

export function LoadingState({ message = 'Loading...' }: { message?: string }): React.JSX.Element {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" />
      <Text variant="bodyMedium" style={styles.spaced}>
        {message}
      </Text>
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
    <View style={styles.padded}>
      <Card>
        <Card.Content>
          <Text variant="titleMedium">{offline ? 'Offline / Connection Issue' : 'Something went wrong'}</Text>
          <Text variant="bodyMedium" style={styles.spaced}>
            {detail}
          </Text>
          <Button mode="contained" style={styles.button} onPress={onRetry}>
            Retry
          </Button>
        </Card.Content>
      </Card>
    </View>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}): React.JSX.Element {
  return (
    <Card style={styles.emptyCard}>
      <Card.Content>
        <Text variant="titleMedium">{title}</Text>
        <Text variant="bodyMedium" style={styles.spaced}>
          {description}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  padded: { flex: 1, padding: 16, justifyContent: 'center' },
  emptyCard: { marginVertical: 8 },
  spaced: { marginTop: 8, opacity: 0.75 },
  button: { marginTop: 16 },
});
