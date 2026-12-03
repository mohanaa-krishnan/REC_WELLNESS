import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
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
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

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
    <PageScroll maxWidth={1040} refreshing={isRefetching} onRefresh={handleRefresh}>
      <View style={styles.headerBlock}>
        <Text variant="headlineSmall" style={styles.greeting}>
          {user?.fullName ?? 'Mentor'}
        </Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          Faculty Mentor · Weekly attendance, sessions, and mentee follow-ups
        </Text>
      </View>

      <View style={isWide ? styles.twoColGrid : styles.singleColStack}>
        {/* Primary Column: Matte Summary Tiles + This Week's Meetings */}
        <View style={isWide ? styles.mainCol : styles.fullCol}>
          <View style={styles.bentoPanel}>
            <View style={styles.panelHeader}>
              <View style={styles.darkIconBadge}>
                <MaterialCommunityIcons name="view-grid-outline" size={16} color={palette.white} />
              </View>
              <Text variant="titleMedium" style={styles.panelTitle}>
                Mentoring Summary
              </Text>
            </View>

            <View style={styles.tilesWrap}>
              <View style={[styles.matteTile, styles.tileLavender]}>
                <Text style={[styles.tileLabel, { color: palette.tileLavenderInk }]}>
                  Active Mentees
                </Text>
                <Text style={[styles.tileValue, { color: palette.tileLavenderInk }]}>
                  {data.menteeCount}
                </Text>
              </View>

              <View style={[styles.matteTile, styles.tileSand]}>
                <Text style={[styles.tileLabel, { color: palette.tileSandInk }]}>
                  Ack. Follow-up
                </Text>
                <Text style={[styles.tileValue, { color: palette.tileSandInk }]}>
                  {data.acknowledgementPendingCount}
                </Text>
              </View>

              <View
                style={[
                  styles.matteTile,
                  data.attendancePendingCount > 0 ? styles.tileCoral : styles.tileSage,
                ]}
              >
                <Text
                  style={[
                    styles.tileLabel,
                    {
                      color:
                        data.attendancePendingCount > 0
                          ? palette.tileCoralInk
                          : palette.tileSageInk,
                    },
                  ]}
                >
                  Attendance Pending
                </Text>
                <Text
                  style={[
                    styles.tileValue,
                    {
                      color:
                        data.attendancePendingCount > 0
                          ? palette.tileCoralInk
                          : palette.tileSageInk,
                    },
                  ]}
                >
                  {data.attendancePendingCount}
                </Text>
              </View>

              <View style={[styles.matteTile, styles.tileBlue]}>
                <Text style={[styles.tileLabel, { color: palette.tileBlueInk }]}>
                  Missing Remarks
                </Text>
                <Text style={[styles.tileValue, { color: palette.tileBlueInk }]}>
                  {data.missingRemarksCount}
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.bentoPanel, styles.sectionGap]}>
            <View style={styles.panelHeader}>
              <View style={styles.darkIconBadge}>
                <MaterialCommunityIcons name="calendar-week" size={16} color={palette.white} />
              </View>
              <Text variant="titleMedium" style={styles.panelTitle}>
                This Week&apos;s Meetings
              </Text>
            </View>

            {data.thisWeekMeetings.length === 0 ? (
              <EmptyState
                icon="calendar-blank-outline"
                title="No meetings scheduled this week"
                description="Weekly mentoring slots scheduled by your HOD will appear here."
              />
            ) : (
              data.thisWeekMeetings.map((meeting, idx) => {
                const attendedPct =
                  meeting.participantCount > 0
                    ? Math.round((meeting.attendedCount / meeting.participantCount) * 100)
                    : 0;
                return (
                  <Pressable
                    key={meeting.id}
                    style={({ pressed }) => [
                      styles.meetingRow,
                      idx > 0 && styles.rowTopBorder,
                      pressed && styles.rowPressed,
                    ]}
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

                    <View style={styles.progressWrap}>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${attendedPct}%` }]} />
                      </View>
                      <Text style={styles.progressCount}>
                        {meeting.attendedCount}/{meeting.participantCount} attended
                      </Text>
                    </View>

                    <View style={styles.pillsRow}>
                      <StatusPill value={meeting.mode} />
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
                );
              })
            )}
          </View>
        </View>

        {/* Secondary Column: Notifications */}
        <View style={[isWide ? styles.sideCol : styles.fullCol, !isWide && styles.sectionGap]}>
          <NotificationsSection />
        </View>
      </View>
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  headerBlock: { marginBottom: 18 },
  greeting: { color: palette.ink, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { color: palette.inkSecondary, marginTop: 3 },
  twoColGrid: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  singleColStack: { flexDirection: 'column' },
  mainCol: { flex: 7, minWidth: 0 },
  sideCol: { flex: 5, minWidth: 0 },
  fullCol: { width: '100%' },
  sectionGap: { marginTop: 18 },

  bentoPanel: {
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 18,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  darkIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: palette.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: { color: palette.ink, fontWeight: '600' },

  tilesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  matteTile: {
    width: '48%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  tileLavender: {
    backgroundColor: palette.tileLavenderBg,
    borderColor: palette.tileLavenderBorder,
  },
  tileSand: {
    backgroundColor: palette.tileSandBg,
    borderColor: palette.tileSandBorder,
  },
  tileCoral: {
    backgroundColor: palette.tileCoralBg,
    borderColor: palette.tileCoralBorder,
  },
  tileSage: {
    backgroundColor: palette.tileSageBg,
    borderColor: palette.tileSageBorder,
  },
  tileBlue: {
    backgroundColor: palette.tileBlueBg,
    borderColor: palette.tileBlueBorder,
  },
  tileLabel: { fontSize: 12, fontWeight: '600' },
  tileValue: {
    marginTop: 6,
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

  meetingRow: { paddingVertical: 14 },
  rowTopBorder: { borderTopWidth: 1, borderTopColor: palette.border },
  rowPressed: { opacity: 0.85 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: { color: palette.ink, fontWeight: '600', flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { color: palette.inkSecondary, fontVariant: ['tabular-nums'] },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: palette.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: palette.primary,
  },
  progressCount: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  cardFooter: { marginTop: 12, alignItems: 'flex-start' },
});
