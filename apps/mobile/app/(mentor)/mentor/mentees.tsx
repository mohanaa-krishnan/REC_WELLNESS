import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';

import { getMeetingDetail, listMyAllocations, listMyMeetings } from '../../../src/api/client';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstDate, formatIstSlot, humanizeEnum } from '../../../src/lib/format';

export default function MentorMenteesScreen(): React.JSX.Element {
  const router = useRouter();
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);

  const allocationsQuery = useQuery({
    queryKey: ['allocations', 'my'],
    queryFn: listMyAllocations,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'my'],
    queryFn: listMyMeetings,
  });

  useEffect(() => {
    const first = meetingsQuery.data?.[0];
    if (!selectedMeetingId && first) {
      setSelectedMeetingId(first.id);
    }
  }, [meetingsQuery.data, selectedMeetingId]);

  const detailQuery = useQuery({
    queryKey: ['meetings', selectedMeetingId],
    queryFn: () => getMeetingDetail(selectedMeetingId!),
    enabled: Boolean(selectedMeetingId),
  });

  const handleRefresh = () => {
    void allocationsQuery.refetch();
    void meetingsQuery.refetch();
    if (selectedMeetingId) {
      void detailQuery.refetch();
    }
  };

  if (allocationsQuery.isLoading || meetingsQuery.isLoading) {
    return <LoadingState message="Loading your mentees..." />;
  }

  const err = allocationsQuery.error ?? meetingsQuery.error ?? detailQuery.error;
  if (err) {
    return <ErrorState error={err} onRetry={handleRefresh} />;
  }

  const allocations = allocationsQuery.data?.items ?? [];
  const meetings = meetingsQuery.data ?? [];
  const participantByStudent = new Map(
    (detailQuery.data?.participants ?? []).map((p) => [p.studentId, p]),
  );

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={
            allocationsQuery.isRefetching ||
            meetingsQuery.isRefetching ||
            detailQuery.isRefetching
          }
          onRefresh={handleRefresh}
        />
      }
    >
      {meetings.length > 0 ? (
        <View style={styles.section}>
          <Text variant="labelLarge" style={styles.mb8}>
            Select meeting for attendance status
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipsRow}>
              {meetings.map((m) => (
                <Chip
                  key={m.id}
                  selected={m.id === selectedMeetingId}
                  onPress={() => setSelectedMeetingId(m.id)}
                >
                  {formatIstDate(m.scheduledStart)}
                </Chip>
              ))}
            </View>
          </ScrollView>
          {detailQuery.data ? (
            <View style={styles.meetingBanner}>
              <Text variant="bodySmall" style={styles.muted}>
                {detailQuery.data.title} ·{' '}
                {formatIstSlot(detailQuery.data.scheduledStart, detailQuery.data.scheduledEnd)}
              </Text>
              <Button
                compact
                mode="outlined"
                style={styles.mt8}
                onPress={() => router.push(`/meeting/${detailQuery.data!.id}`)}
              >
                Open Meeting Attendance
              </Button>
            </View>
          ) : null}
        </View>
      ) : null}

      {allocations.length === 0 ? (
        <EmptyState
          title="No active mentees"
          description="You do not currently have any actively allocated mentees."
        />
      ) : (
        allocations.map((allocation) => {
          const p = participantByStudent.get(allocation.studentId);
          return (
            <Card key={allocation.id} style={styles.card}>
              <Card.Content>
                <Text variant="titleMedium">{allocation.student.fullName}</Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {allocation.student.email}
                  {p?.student.rollNumber ? ` · ${p.student.rollNumber}` : ''}
                </Text>
                <View style={styles.chipsWrap}>
                  <Chip compact>AY {allocation.academicYear}</Chip>
                  {p ? (
                    <>
                      <Chip compact>Availability: {humanizeEnum(p.availability)}</Chip>
                      <Chip compact>Attendance: {humanizeEnum(p.status)}</Chip>
                    </>
                  ) : (
                    <Chip compact>Not in selected meeting</Chip>
                  )}
                </View>
                {p?.unavailableReason ? (
                  <Text variant="bodySmall" style={styles.muted}>
                    Unavailable ({humanizeEnum(p.unavailableReason)})
                    {p.availabilityNote ? `: ${p.availabilityNote}` : ''}
                  </Text>
                ) : null}
              </Card.Content>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  section: { marginBottom: 16 },
  mb8: { marginBottom: 8 },
  mt8: { marginTop: 8, alignSelf: 'flex-start' },
  meetingBanner: { marginTop: 8 },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  card: { marginBottom: 12 },
  muted: { opacity: 0.7, marginTop: 2 },
});
