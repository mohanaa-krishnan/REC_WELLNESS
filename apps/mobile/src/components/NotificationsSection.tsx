import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';

import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/client';
import { formatIstDateTime } from '../lib/format';
import { palette, radius } from '../theme';

/** Clean in-app notifications surface (no nested cards). */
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
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text variant="titleMedium" style={styles.heading}>
          Notifications
        </Text>
        {unreadCount > 0 ? (
          <Button
            compact
            mode="text"
            onPress={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
          >
            Mark all read
          </Button>
        ) : null}
      </View>

      <View style={styles.surface}>
        {isLoading ? (
          <Text variant="bodySmall" style={styles.muted}>
            Loading notifications...
          </Text>
        ) : items.length === 0 ? (
          <Text variant="bodySmall" style={styles.muted}>
            You are all caught up. Updates on meetings, attendance, and reschedules will appear
            here.
          </Text>
        ) : (
          items.map((item, idx) => (
            <View key={item.id}>
              {idx > 0 ? <Divider style={styles.divider} /> : null}
              <View style={styles.row}>
                <View style={[styles.dot, item.readAt ? styles.dotRead : styles.dotUnread]} />
                <View style={styles.rowText}>
                  <Text
                    variant="titleSmall"
                    style={[styles.itemTitle, !item.readAt && styles.unreadTitle]}
                  >
                    {item.title}
                  </Text>
                  <Text variant="bodySmall" style={styles.body}>
                    {item.body}
                  </Text>
                  <Text variant="labelSmall" style={styles.timestamp}>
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
                    Mark read
                  </Button>
                ) : null}
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 22 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heading: { color: palette.ink, fontWeight: '600' },
  surface: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
  },
  divider: { marginVertical: 12, backgroundColor: palette.border },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  dotUnread: { backgroundColor: palette.primary },
  dotRead: { backgroundColor: palette.border },
  rowText: { flex: 1 },
  itemTitle: { color: palette.ink, fontWeight: '500' },
  unreadTitle: { fontWeight: '700' },
  body: { marginTop: 2, color: palette.inkSecondary, lineHeight: 18 },
  timestamp: { marginTop: 4, color: palette.inkMuted },
  muted: { color: palette.inkSecondary, lineHeight: 18 },
});
