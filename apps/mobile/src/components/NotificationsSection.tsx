import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';

import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/client';
import { formatIstDateTime } from '../lib/format';
import { palette, radius } from '../theme';

/** Flat matte bento panel for in-app notifications. */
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
    <View style={styles.surface}>
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <View style={styles.darkIconBadge}>
            <MaterialCommunityIcons name="bell-outline" size={16} color={palette.white} />
          </View>
          <Text variant="titleMedium" style={styles.heading}>
            Notifications
          </Text>
          {unreadCount > 0 ? (
            <View style={styles.unreadPill}>
              <Text style={styles.unreadText}>{unreadCount}</Text>
            </View>
          ) : null}
        </View>
        {unreadCount > 0 ? (
          <Pressable
            disabled={markAllMutation.isPending}
            onPress={() => markAllMutation.mutate()}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Text style={styles.actionLink}>Mark all read</Text>
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <Text variant="bodySmall" style={styles.muted}>
          Loading notifications...
        </Text>
      ) : items.length === 0 ? (
        <Text variant="bodySmall" style={styles.muted}>
          You are all caught up. Updates on meetings, attendance, and reschedules will appear here.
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
                <View style={styles.footerRow}>
                  <Text style={styles.timestamp}>{formatIstDateTime(item.createdAt)}</Text>
                  {!item.readAt ? (
                    <Pressable
                      disabled={markOneMutation.isPending}
                      onPress={() => markOneMutation.mutate(item.id)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <Text style={styles.actionLink}>Mark read</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  darkIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: palette.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { color: palette.ink, fontWeight: '600' },
  unreadPill: {
    backgroundColor: palette.tileLavenderBg,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unreadText: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.primarySoftInk,
    fontVariant: ['tabular-nums'],
  },
  divider: { marginVertical: 12, backgroundColor: palette.border },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  dotUnread: { backgroundColor: palette.primary },
  dotRead: { backgroundColor: palette.borderStrong },
  rowText: { flex: 1 },
  itemTitle: { color: palette.ink, fontWeight: '500' },
  unreadTitle: { fontWeight: '700' },
  body: { marginTop: 2, color: palette.inkSecondary, lineHeight: 18 },
  footerRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timestamp: { fontSize: 11, color: palette.inkMuted, fontVariant: ['tabular-nums'] },
  actionLink: { fontSize: 12, fontWeight: '600', color: palette.primary },
  muted: { color: palette.inkSecondary, lineHeight: 18 },
  pressed: { opacity: 0.72 },
});
