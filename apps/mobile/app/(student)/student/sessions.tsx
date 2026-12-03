import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SessionStatus, type SessionView } from '@rec/shared-types';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, Portal, Text } from 'react-native-paper';

import { listMySessions } from '../../../src/api/client';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstDateTime, formatIstSlot } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

type Filter = 'ALL' | 'COMPLETED' | 'PENDING';

export default function StudentSessionsScreen(): React.JSX.Element {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [selected, setSelected] = useState<SessionView | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['sessions', 'my'],
    queryFn: listMySessions,
  });

  if (sessionsQuery.isLoading) {
    return <LoadingState message="Loading your sessions..." />;
  }

  if (sessionsQuery.error) {
    return <ErrorState error={sessionsQuery.error} onRetry={() => void sessionsQuery.refetch()} />;
  }

  const all = sessionsQuery.data ?? [];
  const filtered = all.filter((s) => {
    if (filter === 'COMPLETED') return s.status === SessionStatus.COMPLETED;
    if (filter === 'PENDING') return s.status !== SessionStatus.COMPLETED;
    return true;
  });

  return (
    <>
      <PageScroll
        refreshing={sessionsQuery.isRefetching}
        onRefresh={() => void sessionsQuery.refetch()}
      >
        <View style={styles.filters}>
          {(['ALL', 'COMPLETED', 'PENDING'] as const).map((item) => (
            <Chip key={item} selected={filter === item} onPress={() => setFilter(item)}>
              {item === 'ALL' ? 'All' : item === 'COMPLETED' ? 'Completed' : 'In Progress'}
            </Chip>
          ))}
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="account-voice"
            title="No sessions found"
            description="Your attended and completed mentor-mentee sessions and mentor remarks will appear here."
          />
        ) : (
          filtered.map((session) => (
            <Pressable
              key={session.id}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              onPress={() => setSelected(session)}
            >
              <View style={styles.cardTop}>
                <Text variant="titleMedium" style={styles.cardTitle}>
                  {session.meeting.title}
                </Text>
                <StatusPill value={session.status} />
              </View>
              <View style={styles.metaRow}>
                <MaterialCommunityIcons
                  name="clock-outline"
                  size={14}
                  color={palette.inkSecondary}
                />
                <Text variant="bodySmall" style={styles.metaText}>
                  {formatIstSlot(session.meeting.scheduledStart, session.meeting.scheduledEnd)}
                </Text>
              </View>
              <Text variant="bodySmall" style={styles.mentorLine}>
                Mentor: {session.mentor.fullName}
              </Text>
              {session.mentorRemark ? (
                <View style={styles.remarkPreview}>
                  <Text variant="bodySmall" style={styles.remarkText} numberOfLines={2}>
                    {session.mentorRemark}
                  </Text>
                </View>
              ) : (
                <Text variant="bodySmall" style={styles.muted}>
                  No mentor remark recorded yet.
                </Text>
              )}
            </Pressable>
          ))
        )}
      </PageScroll>

      <Portal>
        <Dialog
          visible={Boolean(selected)}
          onDismiss={() => setSelected(null)}
          style={styles.dialog}
        >
          <Dialog.Title>{selected?.meeting.title ?? 'Session detail'}</Dialog.Title>
          <Dialog.Content>
            {selected ? (
              <>
                <StatusPill value={selected.status} />
                <Text variant="bodySmall" style={styles.mt8}>
                  Mentor: {selected.mentor.fullName} ({selected.mentor.email})
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Started: {formatIstDateTime(selected.startedAt)}
                </Text>
                {selected.endedAt ? (
                  <Text variant="bodySmall" style={styles.muted}>
                    Ended: {formatIstDateTime(selected.endedAt)}
                  </Text>
                ) : null}
                <Text variant="titleSmall" style={styles.remarkHeading}>
                  Mentor Remark
                </Text>
                <View style={styles.remarkBox}>
                  <Text variant="bodyMedium" style={styles.remarkText}>
                    {selected.mentorRemark?.trim() || 'No remark recorded yet.'}
                  </Text>
                </View>
              </>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setSelected(null)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
    marginBottom: 12,
  },
  cardPressed: { opacity: 0.92 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: { color: palette.ink, fontWeight: '600', flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { color: palette.inkSecondary },
  mentorLine: { color: palette.inkSecondary, marginTop: 4 },
  remarkPreview: {
    marginTop: 10,
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radius.sm,
    padding: 10,
  },
  remarkText: { color: palette.ink, lineHeight: 20 },
  muted: { color: palette.inkMuted, marginTop: 6 },
  dialog: { backgroundColor: palette.surface, maxWidth: 520, alignSelf: 'center', width: '92%' },
  mt8: { marginTop: 8, color: palette.inkSecondary },
  remarkHeading: { marginTop: 14, marginBottom: 6, color: palette.ink, fontWeight: '600' },
  remarkBox: {
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radius.md,
    padding: 12,
  },
});
