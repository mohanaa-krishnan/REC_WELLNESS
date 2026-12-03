import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';

import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/client';
import { formatIstDateTime } from '../lib/format';

/** Compact in-app notifications card shown on Student and Mentor Home screens. */
export function NotificationsSection(): React.JSX.Element {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => listNotifications(1, 5),
  });

  const markOneMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const items = data?.items ?? [];
  const unreadCount = items.filter((n) => !n.readAt).length;

  return (
    <Card style={styles.card}>
      <Card.Title
        title="Recent Notifications"
        right={() =>
          unreadCount > 0 ? (
            <Button
              compact
              onPress={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
            >
              Mark all read
            </Button>
          ) : null
        }
      />
      <Card.Content>
        {isLoading ? (
          <Text variant="bodySmall" style={styles.muted}>
            Loading notifications...
          </Text>
        ) : items.length === 0 ? (
          <Text variant="bodySmall" style={styles.muted}>
            No notifications yet.
          </Text>
        ) : (
          items.map((item, idx) => (
            <View key={item.id}>
              {idx > 0 ? <Divider style={styles.divider} /> : null}
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text variant="titleSmall" style={!item.readAt ? styles.unread : undefined}>
                    {item.title}
                  </Text>
                  <Text variant="bodySmall" style={styles.body}>
                    {item.body}
                  </Text>
                  <Text variant="labelSmall" style={styles.muted}>
                    {formatIstDateTime(item.createdAt)}
                  </Text>
                </View>
                {!item.readAt ? (
                  <Button
                    compact
                    mode="text"
                    onPress={() => markOneMutation.mutate(item.id)}
                    disabled={markOneMutation.isPending}
                  >
                    Read
                  </Button>
                ) : null}
              </View>
            </View>
          ))
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12 },
  divider: { marginVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowText: { flex: 1 },
  unread: { fontWeight: '700' },
  body: { marginTop: 2 },
  muted: { marginTop: 2, opacity: 0.65 },
});
