import { SessionStatus, type SessionView } from '@rec/shared-types';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Text } from 'react-native-paper';

import { listMySessions } from '../../../src/api/client';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstDateTime, formatIstSlot, humanizeEnum } from '../../../src/lib/format';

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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={sessionsQuery.isRefetching}
            onRefresh={() => void sessionsQuery.refetch()}
          />
        }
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
            title="No sessions found"
            description="Your attended and completed mentor-mentee sessions will appear here."
          />
        ) : (
          filtered.map((session) => (
            <Card key={session.id} style={styles.card} onPress={() => setSelected(session)}>
              <Card.Content>
                <Text variant="titleMedium">{session.meeting.title}</Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {formatIstSlot(session.meeting.scheduledStart, session.meeting.scheduledEnd)}
                </Text>
                <View style={styles.chips}>
                  <Chip compact>{humanizeEnum(session.status)}</Chip>
                  <Chip compact>Mentor: {session.mentor.fullName}</Chip>
                </View>
                {session.mentorRemark ? (
                  <Text variant="bodyMedium" numberOfLines={2} style={styles.mt8}>
                    {session.mentorRemark}
                  </Text>
                ) : (
                  <Text variant="bodySmall" style={styles.muted}>
                    No mentor remark added yet.
                  </Text>
                )}
              </Card.Content>
            </Card>
          ))
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={Boolean(selected)} onDismiss={() => setSelected(null)}>
          <Dialog.Title>{selected?.meeting.title ?? 'Session detail'}</Dialog.Title>
          <Dialog.Content>
            {selected ? (
              <>
                <Text variant="bodyMedium">Status: {humanizeEnum(selected.status)}</Text>
                <Text variant="bodySmall" style={styles.muted}>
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
                <Text variant="titleSmall" style={styles.mt12}>
                  Mentor Remark
                </Text>
                <Text variant="bodyMedium" style={styles.mt4}>
                  {selected.mentorRemark?.trim() || 'No remark recorded yet.'}
                </Text>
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
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  card: { marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  muted: { opacity: 0.7, marginTop: 4 },
});
