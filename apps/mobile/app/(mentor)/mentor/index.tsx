import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';

import { getMentorDashboard } from '../../../src/api/client';
import { useAuth } from '../../../src/auth/AuthContext';
import { NotificationsSection } from '../../../src/components/NotificationsSection';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstSlot, humanizeEnum } from '../../../src/lib/format';

export default function MentorHomeScreen(): React.JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['dashboard', 'mentor'],
    queryFn: getMentorDashboard,
  });

  const handleRefresh = () => {
    void refetch();
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  if (isLoading) {
    return <LoadingState message="Loading mentor dashboard..." />;
  }

  if (error || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={handleRefresh} />}
    >
      <Text variant="headlineSmall">Welcome, {user?.fullName ?? 'Mentor'}</Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Faculty Mentor Dashboard
      </Text>

      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Active Mentees</Text>
            <Text variant="headlineMedium">{data.menteeCount}</Text>
          </Card.Content>
        </Card>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Ack. Follow-up</Text>
            <Text variant="headlineMedium">{data.acknowledgementPendingCount}</Text>
          </Card.Content>
        </Card>
      </View>

      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Attendance Pending</Text>
            <Text variant="headlineMedium">{data.attendancePendingCount}</Text>
          </Card.Content>
        </Card>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Missing Remarks</Text>
            <Text variant="headlineMedium">{data.missingRemarksCount}</Text>
          </Card.Content>
        </Card>
      </View>

      <Card style={styles.card}>
        <Card.Title title="This Week's Meetings" />
        <Card.Content>
          {data.thisWeekMeetings.length === 0 ? (
            <EmptyState
              title="No meetings this week"
              description="Scheduled weekly mentoring slots for your mentees will appear here."
            />
          ) : (
            data.thisWeekMeetings.map((meeting) => (
              <Card
                key={meeting.id}
                mode="outlined"
                style={styles.innerCard}
                onPress={() => router.push(`/meeting/${meeting.id}`)}
              >
                <Card.Content>
                  <Text variant="titleMedium">{meeting.title}</Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
                  </Text>
                  <View style={styles.chips}>
                    <Chip compact>{humanizeEnum(meeting.mode)}</Chip>
                    <Chip compact>{humanizeEnum(meeting.status)}</Chip>
                    <Chip compact>
                      Attended: {meeting.attendedCount}/{meeting.participantCount}
                    </Chip>
                    <Chip compact>Ack pending: {meeting.pendingAvailabilityCount}</Chip>
                  </View>
                </Card.Content>
                <Card.Actions>
                  <Button onPress={() => router.push(`/meeting/${meeting.id}`)}>
                    Mark Attendance / Reschedule
                  </Button>
                </Card.Actions>
              </Card>
            ))
          )}
        </Card.Content>
      </Card>

      <NotificationsSection />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  subtitle: { opacity: 0.7, marginBottom: 8 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  statCard: { flex: 1 },
  card: { marginTop: 12 },
  innerCard: { marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  muted: { opacity: 0.7, marginTop: 4 },
});
