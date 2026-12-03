import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';

import { getStudentDashboard } from '../../../src/api/client';
import { useAuth } from '../../../src/auth/AuthContext';
import { NotificationsSection } from '../../../src/components/NotificationsSection';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstDate, formatIstSlot } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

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
    <PageScroll refreshing={isRefetching} onRefresh={handleRefresh}>
      <Text variant="headlineSmall" style={styles.greeting}>
        Welcome, {user?.fullName ?? 'Student'}
      </Text>
      <Text variant="bodySmall" style={styles.subtitle}>
        Weekly mentoring schedule, attendance, and remarks
      </Text>

      {data.pendingAcknowledgement ? (
        <View style={styles.promptBanner}>
          <View style={styles.promptTop}>
            <MaterialCommunityIcons
              name="calendar-alert"
              size={20}
              color={palette.warningInk}
            />
            <View style={styles.flex1}>
              <Text variant="titleSmall" style={styles.promptTitle}>
                Confirm your availability
              </Text>
              <Text variant="bodySmall" style={styles.promptBody}>
                {data.pendingAcknowledgement.title} ·{' '}
                {formatIstSlot(
                  data.pendingAcknowledgement.scheduledStart,
                  data.pendingAcknowledgement.scheduledEnd,
                )}
              </Text>
            </View>
          </View>
          <Button
            mode="contained"
            compact
            style={styles.promptBtn}
            onPress={() => router.push('/student/schedule')}
          >
            Respond Now
          </Button>
        </View>
      ) : null}

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Next Mentoring Meeting
      </Text>
      {upcoming ? (
        <View style={styles.card}>
          <Text variant="titleMedium" style={styles.cardTitle}>
            {upcoming.title}
          </Text>
          <View style={styles.metaRow}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={15}
              color={palette.inkSecondary}
            />
            <Text variant="bodySmall" style={styles.metaText}>
              {formatIstSlot(upcoming.scheduledStart, upcoming.scheduledEnd)}
            </Text>
          </View>
          <View style={styles.pillsRow}>
            <StatusPill value={upcoming.mode} />
            <StatusPill value={upcoming.status} />
            {upcoming.myParticipation ? (
              <StatusPill
                value={upcoming.myParticipation.availability}
                label={`Availability: ${upcoming.myParticipation.availability.toLowerCase()}`}
              />
            ) : null}
          </View>
          {data.mentor ? (
            <View style={styles.mentorLine}>
              <MaterialCommunityIcons
                name="account-tie-outline"
                size={15}
                color={palette.inkSecondary}
              />
              <Text variant="bodySmall" style={styles.metaText}>
                Mentor: {data.mentor.fullName}
              </Text>
            </View>
          ) : null}
          <View style={styles.cardFooter}>
            <Button mode="outlined" compact onPress={() => router.push('/student/schedule')}>
              Open Schedule
            </Button>
          </View>
        </View>
      ) : (
        <EmptyState
          icon="calendar-check-outline"
          title="No upcoming meeting"
          description="Your department has not scheduled an upcoming mentor-mentee slot yet."
        />
      )}

      {/* Unified 3-column summary strip (single bordered surface) */}
      <View style={styles.metricsStrip}>
        <View style={styles.metricCell}>
          <Text variant="labelSmall" style={styles.metricLabel}>
            Attended
          </Text>
          <Text variant="headlineSmall" style={styles.metricValue}>
            {data.attendedSessionsCount}
          </Text>
        </View>
        <View style={[styles.metricCell, styles.metricDivider]}>
          <Text variant="labelSmall" style={styles.metricLabel}>
            Completed
          </Text>
          <Text variant="headlineSmall" style={styles.metricValue}>
            {data.completedSessionsCount}
          </Text>
        </View>
        <View style={[styles.metricCell, styles.metricDivider]}>
          <Text variant="labelSmall" style={styles.metricLabel}>
            Pending
          </Text>
          <Text variant="headlineSmall" style={styles.metricValue}>
            {data.pendingSessionsCount}
          </Text>
        </View>
      </View>

      {data.mentor ? (
        <>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Your Faculty Mentor
          </Text>
          <View style={styles.mentorCard}>
            <View style={styles.mentorIcon}>
              <MaterialCommunityIcons name="account-tie" size={20} color={palette.primary} />
            </View>
            <View style={styles.flex1}>
              <Text variant="titleSmall" style={styles.cardTitle}>
                {data.mentor.fullName}
              </Text>
              <Text variant="bodySmall" style={styles.metaText}>
                {data.mentor.designation ?? 'Faculty Mentor'} · {data.mentor.email}
              </Text>
            </View>
          </View>
        </>
      ) : null}

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Recent Mentor Remarks
      </Text>
      <View style={styles.card}>
        {data.recentRemarks.length === 0 ? (
          <Text variant="bodySmall" style={styles.metaText}>
            Remarks from completed mentoring sessions will appear here.
          </Text>
        ) : (
          data.recentRemarks.map((item, idx) => (
            <View key={item.sessionId}>
              {idx > 0 ? <Divider style={styles.divider} /> : null}
              <Text variant="titleSmall" style={styles.cardTitle}>
                {item.meetingTitle}
              </Text>
              <Text variant="bodyMedium" style={styles.remarkBody}>
                {item.mentorRemark}
              </Text>
              <Text variant="labelSmall" style={styles.timestamp}>
                {item.mentorName} · {formatIstDate(item.startedAt)}
              </Text>
            </View>
          ))
        )}
      </View>

      <NotificationsSection />
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  greeting: { color: palette.ink, fontWeight: '700' },
  subtitle: { color: palette.inkSecondary, marginTop: 2 },
  sectionTitle: { marginTop: 22, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  flex1: { flex: 1 },
  promptBanner: {
    marginTop: 14,
    backgroundColor: palette.warningBg,
    borderWidth: 1,
    borderColor: palette.warningBorder,
    borderRadius: radius.lg,
    padding: 14,
  },
  promptTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  promptTitle: { color: palette.warningInk, fontWeight: '700' },
  promptBody: { color: palette.warningInk, marginTop: 2, lineHeight: 18 },
  promptBtn: { marginTop: 12, alignSelf: 'flex-start' },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
  },
  cardTitle: { color: palette.ink, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  mentorLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  metaText: { color: palette.inkSecondary, lineHeight: 18 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  cardFooter: { marginTop: 14, alignItems: 'flex-start' },
  metricsStrip: {
    marginTop: 16,
    flexDirection: 'row',
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  metricCell: { flex: 1, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center' },
  metricDivider: { borderLeftWidth: 1, borderLeftColor: palette.border },
  metricLabel: { color: palette.inkSecondary },
  metricValue: { color: palette.ink, fontWeight: '700', marginTop: 2 },
  mentorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 14,
  },
  mentorIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { marginVertical: 12, backgroundColor: palette.border },
  remarkBody: { color: palette.ink, marginTop: 4, lineHeight: 20 },
  timestamp: { color: palette.inkMuted, marginTop: 4 },
});
