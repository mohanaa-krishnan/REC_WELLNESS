import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';

import { getStudentDashboard } from '../../../src/api/client';
import { useAuth } from '../../../src/auth/AuthContext';
import { NotificationsSection } from '../../../src/components/NotificationsSection';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstDate, formatIstSlot, humanizeEnum } from '../../../src/lib/format';

export default function StudentHomeScreen(): React.JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['dashboard', 'student'],
    queryFn: getStudentDashboard,
  });

  const handleRefresh = () => {
    void refetch();
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  if (isLoading) {
    return <LoadingState message="Loading your dashboard..." />;
  }

  if (error || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  const upcoming = data.upcomingMeeting;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={handleRefresh} />}
    >
      <Text variant="headlineSmall">Welcome, {user?.fullName ?? 'Student'}</Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Student Wellness Dashboard
      </Text>

      {data.pendingAcknowledgement ? (
        <Card style={styles.alertCard}>
          <Card.Content>
            <Text variant="titleMedium">Availability confirmation needed</Text>
            <Text variant="bodyMedium" style={styles.mt4}>
              {data.pendingAcknowledgement.title} ·{' '}
              {formatIstSlot(
                data.pendingAcknowledgement.scheduledStart,
                data.pendingAcknowledgement.scheduledEnd,
              )}
            </Text>
            <Button
              mode="contained"
              style={styles.mt12}
              onPress={() => router.push('/student/schedule')}
            >
              Confirm Availability
            </Button>
          </Card.Content>
        </Card>
      ) : null}

      {upcoming ? (
        <Card style={styles.card}>
          <Card.Title title="Next Mentoring Meeting" />
          <Card.Content>
            <Text variant="titleMedium">{upcoming.title}</Text>
            <Text variant="bodyMedium" style={styles.mt4}>
              {formatIstSlot(upcoming.scheduledStart, upcoming.scheduledEnd)}
            </Text>
            <View style={styles.chips}>
              <Chip compact>{humanizeEnum(upcoming.mode)}</Chip>
              <Chip compact>{humanizeEnum(upcoming.status)}</Chip>
              {upcoming.myParticipation ? (
                <Chip compact>
                  Availability: {humanizeEnum(upcoming.myParticipation.availability)}
                </Chip>
              ) : null}
            </View>
            {data.mentor ? (
              <Text variant="bodySmall" style={styles.mt8}>
                Mentor: {data.mentor.fullName} ({data.mentor.email})
              </Text>
            ) : null}
          </Card.Content>
          <Card.Actions>
            <Button onPress={() => router.push('/student/schedule')}>Open Schedule</Button>
          </Card.Actions>
        </Card>
      ) : (
        <EmptyState
          title="No upcoming meeting"
          description="Your department has not scheduled an upcoming mentor-mentee slot yet."
        />
      )}

      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Attended</Text>
            <Text variant="headlineMedium">{data.attendedSessionsCount}</Text>
          </Card.Content>
        </Card>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Completed</Text>
            <Text variant="headlineMedium">{data.completedSessionsCount}</Text>
          </Card.Content>
        </Card>
        <Card style={styles.statCard}>
          <Card.Content>
            <Text variant="labelMedium">Pending</Text>
            <Text variant="headlineMedium">{data.pendingSessionsCount}</Text>
          </Card.Content>
        </Card>
      </View>

      {data.mentor ? (
        <Card style={styles.card}>
          <Card.Title title="Your Faculty Mentor" />
          <Card.Content>
            <Text variant="titleMedium">{data.mentor.fullName}</Text>
            <Text variant="bodySmall" style={styles.muted}>
              {data.mentor.designation ?? 'Faculty Mentor'} · {data.mentor.email}
            </Text>
          </Card.Content>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Card.Title title="Recent Mentor Remarks" />
        <Card.Content>
          {data.recentRemarks.length === 0 ? (
            <Text variant="bodySmall" style={styles.muted}>
              No session remarks recorded yet.
            </Text>
          ) : (
            data.recentRemarks.map((item) => (
              <View key={item.sessionId} style={styles.remarkItem}>
                <Text variant="titleSmall">{item.meetingTitle}</Text>
                <Text variant="bodyMedium" style={styles.mt4}>
                  {item.mentorRemark}
                </Text>
                <Text variant="labelSmall" style={styles.muted}>
                  {item.mentorName} · {formatIstDate(item.startedAt)}
                </Text>
              </View>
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
  subtitle: { opacity: 0.7, marginBottom: 12 },
  card: { marginTop: 12 },
  alertCard: { marginTop: 8, borderWidth: 1, borderColor: '#f59e0b' },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  statCard: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  remarkItem: { marginBottom: 12 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  muted: { opacity: 0.65, marginTop: 2 },
});
