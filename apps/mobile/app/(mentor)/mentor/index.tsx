import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import { getMentorDashboard } from '../../../src/api/client';
import { useAuth } from '../../../src/auth/AuthContext';
import { NotificationsSection } from '../../../src/components/NotificationsSection';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstSlot } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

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
    <PageScroll refreshing={isRefetching} onRefresh={handleRefresh}>
      <Text variant="headlineSmall" style={styles.greeting}>
        Welcome, {user?.fullName ?? 'Mentor'}
      </Text>
      <Text variant="bodySmall" style={styles.subtitle}>
        Faculty Mentor · Weekly attendance, sessions, and follow-ups
      </Text>

      {/* Unified 2x2 operational summary surface (no card walls) */}
      <View style={styles.metricsGrid}>
        <View style={styles.metricsRow}>
          <View style={styles.metricCell}>
            <Text variant="labelSmall" style={styles.metricLabel}>
              Active Mentees
            </Text>
            <Text variant="headlineSmall" style={styles.metricValue}>
              {data.menteeCount}
            </Text>
          </View>
          <View style={[styles.metricCell, styles.borderLeft]}>
            <Text variant="labelSmall" style={styles.metricLabel}>
              Ack. Follow-up
            </Text>
            <Text
              variant="headlineSmall"
              style={[
                styles.metricValue,
                data.acknowledgementPendingCount > 0 && styles.metricWarn,
              ]}
            >
              {data.acknowledgementPendingCount}
            </Text>
          </View>
        </View>
        <View style={[styles.metricsRow, styles.borderTop]}>
          <View style={styles.metricCell}>
            <Text variant="labelSmall" style={styles.metricLabel}>
              Attendance Pending
            </Text>
            <Text
              variant="headlineSmall"
              style={[
                styles.metricValue,
                data.attendancePendingCount > 0 && styles.metricWarn,
              ]}
            >
              {data.attendancePendingCount}
            </Text>
          </View>
          <View style={[styles.metricCell, styles.borderLeft]}>
            <Text variant="labelSmall" style={styles.metricLabel}>
              Missing Remarks
            </Text>
            <Text
              variant="headlineSmall"
              style={[
                styles.metricValue,
                data.missingRemarksCount > 0 && styles.metricWarn,
              ]}
            >
              {data.missingRemarksCount}
            </Text>
          </View>
        </View>
      </View>

      {/* Flat meeting items under section heading (no nested cards) */}
      <Text variant="titleMedium" style={styles.sectionTitle}>
        This Week&apos;s Meetings
      </Text>
      {data.thisWeekMeetings.length === 0 ? (
        <EmptyState
          icon="calendar-blank-outline"
          title="No meetings scheduled this week"
          description="Weekly mentoring slots scheduled by your HOD will appear here."
        />
      ) : (
        data.thisWeekMeetings.map((meeting) => (
          <Pressable
            key={meeting.id}
            style={({ pressed }) => [styles.meetingCard, pressed && styles.cardPressed]}
            onPress={() => router.push(`/meeting/${meeting.id}`)}
          >
            <View style={styles.cardTop}>
              <Text variant="titleMedium" style={styles.cardTitle}>
                {meeting.title}
              </Text>
              <StatusPill value={meeting.status} />
            </View>
            <View style={styles.metaRow}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={15}
                color={palette.inkSecondary}
              />
              <Text variant="bodySmall" style={styles.metaText}>
                {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
              </Text>
            </View>
            <View style={styles.pillsRow}>
              <StatusPill value={meeting.mode} />
              <StatusPill
                value={meeting.attendedCount === meeting.participantCount ? 'ATTENDED' : 'INVITED'}
                label={`Attended: ${meeting.attendedCount}/${meeting.participantCount}`}
              />
              {meeting.pendingAvailabilityCount > 0 ? (
                <StatusPill
                  value="PENDING"
                  label={`${meeting.pendingAvailabilityCount} ack pending`}
                />
              ) : null}
            </View>
            <View style={styles.cardFooter}>
              <Button
                mode="contained"
                compact
                onPress={() => router.push(`/meeting/${meeting.id}`)}
              >
                Mark Attendance &amp; Reschedule
              </Button>
            </View>
          </Pressable>
        ))
      )}

      <NotificationsSection />
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  greeting: { color: palette.ink, fontWeight: '700' },
  subtitle: { color: palette.inkSecondary, marginTop: 2 },
  sectionTitle: { marginTop: 22, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  metricsGrid: {
    marginTop: 14,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  metricsRow: { flexDirection: 'row' },
  metricCell: { flex: 1, paddingVertical: 14, paddingHorizontal: 16 },
  borderLeft: { borderLeftWidth: 1, borderLeftColor: palette.border },
  borderTop: { borderTopWidth: 1, borderTopColor: palette.border },
  metricLabel: { color: palette.inkSecondary },
  metricValue: { color: palette.ink, fontWeight: '700', marginTop: 2 },
  metricWarn: { color: palette.warningInk },
  meetingCard: {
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
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  cardFooter: { marginTop: 14, alignItems: 'flex-start' },
});
