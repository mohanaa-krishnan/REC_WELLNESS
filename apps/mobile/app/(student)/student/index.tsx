import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AvailabilityStatus, MeetingMode, MeetingStatus } from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import {
  acknowledgeMeeting,
  ApiError,
  getMe,
  getStudentDashboard,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../../src/api/client';
import { useAuth } from '../../../src/auth/AuthContext';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import {
  formatIstDate,
  formatIstDateTime,
  formatIstSlot,
  formatIstTimeRange,
  formatIstToday,
  getIstCalendarBadge,
  humanizeEnum,
} from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return (parts[0]?.[0] ?? 'M').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export default function StudentHomeScreen(): React.JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [quickError, setQuickError] = useState<string | null>(null);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard', 'student'],
    queryFn: getStudentDashboard,
  });

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => listNotifications(1, 5),
  });

  const quickConfirmMutation = useMutation({
    mutationFn: (meetingId: string) =>
      acknowledgeMeeting(meetingId, { availability: AvailabilityStatus.AVAILABLE }),
    onSuccess: () => {
      setQuickError(null);
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'student'] });
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
    },
    onError: (err) => {
      setQuickError(
        err instanceof ApiError ? err.message : 'Unable to confirm availability. Check connection.',
      );
    },
  });

  const markOneReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'student'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'student'] });
    },
  });

  const handleRefresh = () => {
    void dashboardQuery.refetch();
    void meQuery.refetch();
    void notificationsQuery.refetch();
  };

  if (dashboardQuery.isLoading) {
    return <LoadingState message="Loading your schedule and mentoring record..." />;
  }

  if (dashboardQuery.error || !dashboardQuery.data) {
    return (
      <ErrorState error={dashboardQuery.error} onRetry={() => void dashboardQuery.refetch()} />
    );
  }

  const data = dashboardQuery.data;
  const me = meQuery.data;
  const upcoming = data.upcomingMeeting;
  const upcomingBadge = upcoming ? getIstCalendarBadge(upcoming.scheduledStart) : null;
  const upcomingParticipation = upcoming?.myParticipation ?? null;
  const upcomingNeedsAck =
    Boolean(upcoming) &&
    upcomingParticipation?.availability === AvailabilityStatus.PENDING &&
    upcoming?.status !== MeetingStatus.COMPLETED &&
    upcoming?.status !== MeetingStatus.CANCELLED;

  const separatePendingAck =
    data.pendingAcknowledgement && data.pendingAcknowledgement.id !== upcoming?.id
      ? data.pendingAcknowledgement
      : null;

  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const totalSessions = data.completedSessionsCount + data.pendingSessionsCount;
  const completionPct =
    totalSessions > 0 ? Math.round((data.completedSessionsCount / totalSessions) * 100) : 0;

  const identityChips: string[] = [formatIstToday()];
  if (me?.department?.code) identityChips.push(me.department.code);
  if (me?.studentProfile) {
    identityChips.push(`Year ${me.studentProfile.year}-${me.studentProfile.section}`);
    identityChips.push(me.studentProfile.rollNumber);
  }

  const primaryColumn = (
    <View style={isWide ? styles.mainCol : styles.fullCol}>
      {/* Focal Next Session Bento Panel */}
      <View style={styles.bentoPanel}>
        <View style={styles.panelHeader}>
          <View style={styles.panelTitleGroup}>
            <View style={styles.darkIconBadge}>
              <MaterialCommunityIcons name="calendar-clock-outline" size={16} color={palette.white} />
            </View>
            <Text variant="titleMedium" style={styles.panelTitle}>
              Next Mentoring Session
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/student/schedule')}
            style={({ pressed }) => [styles.chipLink, pressed && styles.pressed]}
          >
            <Text style={styles.chipLinkText}>Schedule</Text>
            <MaterialCommunityIcons name="arrow-top-right" size={14} color={palette.ink} />
          </Pressable>
        </View>

        {upcoming && upcomingBadge ? (
          <View style={styles.focalContent}>
            <View style={styles.focalTop}>
              <View style={styles.dateTile}>
                <Text style={styles.dateTileWeekday}>{upcomingBadge.weekday}</Text>
                <Text style={styles.dateTileDay}>{upcomingBadge.day}</Text>
                <Text style={styles.dateTileMonth}>{upcomingBadge.month}</Text>
              </View>

              <View style={styles.focalInfo}>
                <Text variant="titleMedium" style={styles.focalTitle}>
                  {upcoming.title}
                </Text>

                <View style={styles.inlineMetaRow}>
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={15}
                    color={palette.inkSecondary}
                  />
                  <Text variant="bodySmall" style={styles.metaText}>
                    {formatIstTimeRange(upcoming.scheduledStart, upcoming.scheduledEnd)}
                  </Text>
                </View>

                <View style={styles.inlineMetaRow}>
                  <MaterialCommunityIcons
                    name={
                      upcoming.mode === MeetingMode.ONLINE ? 'video-outline' : 'map-marker-outline'
                    }
                    size={15}
                    color={palette.inkSecondary}
                  />
                  <Text variant="bodySmall" style={styles.metaText}>
                    {upcoming.mode === MeetingMode.ONLINE ? 'Online session' : 'In-person on campus'}
                    {upcoming.status === MeetingStatus.RESCHEDULED ? ' · Rescheduled' : ''}
                  </Text>
                </View>
              </View>
            </View>

            {data.mentor ? (
              <View style={styles.mentorStrip}>
                <View style={styles.mentorAvatar}>
                  <Text style={styles.mentorAvatarText}>{initials(data.mentor.fullName)}</Text>
                </View>
                <View style={styles.flex1}>
                  <Text variant="titleSmall" style={styles.mentorName}>
                    {data.mentor.fullName}
                  </Text>
                  <Text variant="bodySmall" style={styles.mentorRole}>
                    {data.mentor.designation ?? 'Faculty Mentor'} · {data.mentor.email}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Flat matte availability response bar */}
            <View style={styles.focalActionBar}>
              {upcomingNeedsAck ? (
                <>
                  <View style={styles.ackHeaderRow}>
                    <MaterialCommunityIcons
                      name="calendar-check-outline"
                      size={16}
                      color={palette.warningInk}
                    />
                    <Text variant="bodySmall" style={styles.ackPromptText}>
                      Please confirm your availability before the session starts.
                    </Text>
                  </View>
                  {quickError ? (
                    <Text variant="bodySmall" style={styles.errorInline}>
                      {quickError}
                    </Text>
                  ) : null}
                  <View style={styles.actionButtons}>
                    <Button
                      mode="contained"
                      compact
                      loading={quickConfirmMutation.isPending}
                      disabled={quickConfirmMutation.isPending}
                      onPress={() => quickConfirmMutation.mutate(upcoming.id)}
                    >
                      Confirm Available
                    </Button>
                    <Button
                      mode="outlined"
                      compact
                      onPress={() => router.push('/student/schedule')}
                    >
                      Unable to Attend
                    </Button>
                  </View>
                </>
              ) : upcomingParticipation ? (
                <View style={styles.confirmedRow}>
                  <StatusPill
                    value={upcomingParticipation.availability}
                    label={
                      upcomingParticipation.availability === AvailabilityStatus.AVAILABLE
                        ? 'Confirmed Available'
                        : upcomingParticipation.unavailableReason
                          ? `Unavailable · ${humanizeEnum(upcomingParticipation.unavailableReason)}`
                          : 'Marked Unavailable'
                    }
                  />
                  <Pressable
                    onPress={() => router.push('/student/schedule')}
                    style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}
                  >
                    <Text style={styles.textLinkLabel}>Update response</Text>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={16}
                      color={palette.primary}
                    />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => router.push('/student/schedule')}
                  style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}
                >
                  <Text style={styles.textLinkLabel}>View full schedule</Text>
                  <MaterialCommunityIcons name="chevron-right" size={16} color={palette.primary} />
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <EmptyState
            icon="calendar-check-outline"
            title="No upcoming meeting scheduled"
            description="When your department schedules the weekly mentor-mentee slot, it will appear here."
          />
        )}
      </View>

      {separatePendingAck ? (
        <Pressable
          onPress={() => router.push('/student/schedule')}
          style={({ pressed }) => [styles.secondaryNotice, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="calendar-alert" size={18} color={palette.warningInk} />
          <View style={styles.flex1}>
            <Text variant="labelLarge" style={styles.noticeTitle}>
              Another session awaits your response
            </Text>
            <Text variant="bodySmall" style={styles.noticeBody}>
              {separatePendingAck.title} ·{' '}
              {formatIstSlot(separatePendingAck.scheduledStart, separatePendingAck.scheduledEnd)}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={18} color={palette.warningInk} />
        </Pressable>
      ) : null}

      {/* Recent Mentor Remarks Panel */}
      <View style={[styles.bentoPanel, styles.sectionGap]}>
        <View style={styles.panelHeader}>
          <View style={styles.panelTitleGroup}>
            <View style={styles.darkIconBadge}>
              <MaterialCommunityIcons name="note-text-outline" size={16} color={palette.white} />
            </View>
            <Text variant="titleMedium" style={styles.panelTitle}>
              Recent Mentor Remarks
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/student/sessions')}
            style={({ pressed }) => [styles.chipLink, pressed && styles.pressed]}
          >
            <Text style={styles.chipLinkText}>All sessions</Text>
            <MaterialCommunityIcons name="arrow-top-right" size={14} color={palette.ink} />
          </Pressable>
        </View>

        {data.recentRemarks.length === 0 ? (
          <View style={styles.quietEmpty}>
            <Text variant="bodySmall" style={styles.metaText}>
              Remarks recorded by your mentor after completed sessions will appear here.
            </Text>
          </View>
        ) : (
          data.recentRemarks.map((item, idx) => (
            <Pressable
              key={item.sessionId}
              onPress={() => router.push('/student/sessions')}
              style={({ pressed }) => [
                styles.remarkRow,
                idx > 0 && styles.rowTopBorder,
                pressed && styles.rowPressed,
              ]}
            >
              <View style={styles.remarkMetaTop}>
                <Text variant="titleSmall" style={styles.remarkMeetingTitle} numberOfLines={1}>
                  {item.meetingTitle}
                </Text>
                <View style={styles.datePill}>
                  <Text style={styles.datePillText}>{formatIstDate(item.startedAt)}</Text>
                </View>
              </View>
              <Text style={styles.remarkProse}>{item.mentorRemark}</Text>
              <Text variant="labelSmall" style={styles.remarkAuthor}>
                {item.mentorName}
              </Text>
            </Pressable>
          ))
        )}
      </View>
    </View>
  );

  const secondaryColumn = (
    <View style={isWide ? styles.sideCol : styles.fullCol}>
      {/* Flat Matte Pastel Summary Tiles + Completion Bar */}
      <View style={[styles.bentoPanel, !isWide && styles.sectionGap]}>
        <View style={styles.panelHeader}>
          <View style={styles.panelTitleGroup}>
            <View style={styles.darkIconBadge}>
              <MaterialCommunityIcons name="chart-box-outline" size={16} color={palette.white} />
            </View>
            <Text variant="titleMedium" style={styles.panelTitle}>
              Mentoring Record
            </Text>
          </View>
        </View>

        <View style={styles.tilesGrid}>
          <View style={[styles.matteTile, styles.tileSage]}>
            <Text style={[styles.tileLabel, { color: palette.tileSageInk }]}>Attended</Text>
            <Text style={[styles.tileValue, { color: palette.tileSageInk }]}>
              {data.attendedSessionsCount}
            </Text>
          </View>

          <View style={[styles.matteTile, styles.tileLavender]}>
            <Text style={[styles.tileLabel, { color: palette.tileLavenderInk }]}>Completed</Text>
            <Text style={[styles.tileValue, { color: palette.tileLavenderInk }]}>
              {data.completedSessionsCount}
            </Text>
          </View>

          <View style={[styles.matteTile, styles.tileSand]}>
            <Text style={[styles.tileLabel, { color: palette.tileSandInk }]}>Pending</Text>
            <Text style={[styles.tileValue, { color: palette.tileSandInk }]}>
              {data.pendingSessionsCount}
            </Text>
          </View>
        </View>

        <View style={styles.progressBox}>
          <View style={styles.progressTop}>
            <Text style={styles.progressLabel}>Session Completion</Text>
            <Text style={styles.progressPct}>{completionPct}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${completionPct}%` }]} />
          </View>
        </View>
      </View>

      {/* Updates Feed Panel */}
      <View style={[styles.bentoPanel, styles.sectionGap]}>
        <View style={styles.panelHeader}>
          <View style={styles.panelTitleGroup}>
            <View style={styles.darkIconBadge}>
              <MaterialCommunityIcons name="bell-outline" size={16} color={palette.white} />
            </View>
            <Text variant="titleMedium" style={styles.panelTitle}>
              Updates
            </Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadCountPill}>
                <Text style={styles.unreadCountText}>{unreadCount}</Text>
              </View>
            ) : null}
          </View>
          {unreadCount > 0 ? (
            <Pressable
              disabled={markAllReadMutation.isPending}
              onPress={() => markAllReadMutation.mutate()}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Text style={styles.textLinkLabel}>Mark all read</Text>
            </Pressable>
          ) : null}
        </View>

        {notificationsQuery.isLoading ? (
          <View style={styles.quietEmpty}>
            <Text variant="bodySmall" style={styles.metaText}>
              Loading updates...
            </Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.quietEmpty}>
            <Text variant="bodySmall" style={styles.metaText}>
              No notifications yet. Meeting schedules, attendance, and reschedule updates will show
              here.
            </Text>
          </View>
        ) : (
          notifications.map((item, idx) => (
            <View key={item.id} style={[styles.updateRow, idx > 0 && styles.rowTopBorder]}>
              <View style={[styles.dot, item.readAt ? styles.dotRead : styles.dotUnread]} />
              <View style={styles.flex1}>
                <Text
                  variant="bodyMedium"
                  style={[styles.updateTitle, !item.readAt && styles.updateTitleUnread]}
                >
                  {item.title}
                </Text>
                <Text variant="bodySmall" style={styles.updateBody}>
                  {item.body}
                </Text>
                <View style={styles.updateFooter}>
                  <Text style={styles.updateTime}>{formatIstDateTime(item.createdAt)}</Text>
                  {!item.readAt ? (
                    <Pressable
                      disabled={markOneReadMutation.isPending}
                      onPress={() => markOneReadMutation.mutate(item.id)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <Text style={styles.markReadLink}>Mark read</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );

  return (
    <PageScroll
      maxWidth={1040}
      refreshing={
        dashboardQuery.isRefetching || meQuery.isRefetching || notificationsQuery.isRefetching
      }
      onRefresh={handleRefresh}
    >
      {/* Clean Identity Header Strip */}
      <View style={styles.headerBlock}>
        <View style={styles.headerNameRow}>
          <View style={styles.studentAvatar}>
            <Text style={styles.studentAvatarText}>{initials(user?.fullName ?? 'S')}</Text>
          </View>
          <View style={styles.flex1}>
            <Text variant="headlineSmall" style={styles.greeting}>
              {user?.fullName ?? 'Student'}
            </Text>
            <View style={styles.chipRow}>
              {identityChips.map((chip) => (
                <View key={chip} style={styles.metaChip}>
                  <Text style={styles.metaChipText}>{chip}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>

      <View style={isWide ? styles.twoColGrid : styles.singleColStack}>
        {primaryColumn}
        {secondaryColumn}
      </View>
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    marginBottom: 18,
  },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  studentAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: palette.primary,
    borderWidth: 3,
    borderColor: palette.tileLavenderBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: palette.white,
  },
  greeting: {
    color: palette.ink,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  metaChip: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: palette.inkSecondary,
    fontVariant: ['tabular-nums'],
  },

  twoColGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  singleColStack: {
    flexDirection: 'column',
  },
  mainCol: { flex: 7, minWidth: 0 },
  sideCol: { flex: 5, minWidth: 0 },
  fullCol: { width: '100%' },
  sectionGap: { marginTop: 18 },

  /* Bento Matte Panel */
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
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  panelTitleGroup: {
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
  panelTitle: {
    color: palette.ink,
    fontWeight: '600',
  },
  chipLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.ink,
  },

  /* Focal Next Meeting */
  focalContent: {
    gap: 14,
  },
  focalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  dateTile: {
    width: 64,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTileWeekday: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: palette.goldLight,
  },
  dateTileDay: {
    fontSize: 22,
    fontWeight: '700',
    color: palette.white,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
  dateTileMonth: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: 'rgba(255,255,255,0.8)',
  },
  focalInfo: { flex: 1, minWidth: 0 },
  focalTitle: {
    color: palette.ink,
    fontWeight: '600',
    lineHeight: 22,
  },
  inlineMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  metaText: {
    color: palette.inkSecondary,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  mentorStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  mentorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: palette.tileLavenderBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mentorAvatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: palette.primarySoftInk,
  },
  mentorName: { color: palette.ink, fontWeight: '600' },
  mentorRole: { color: palette.inkSecondary, marginTop: 1 },

  focalActionBar: {
    backgroundColor: palette.bg,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ackPromptText: {
    color: palette.warningInk,
    fontWeight: '500',
    flex: 1,
  },
  errorInline: {
    color: palette.dangerInk,
    marginTop: 6,
  },
  actionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },

  secondaryNotice: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.tileSandBg,
    borderWidth: 1,
    borderColor: palette.tileSandBorder,
    borderRadius: radius.lg,
    padding: 14,
  },
  noticeTitle: { color: palette.tileSandInk, fontWeight: '600' },
  noticeBody: { color: palette.tileSandInk, marginTop: 1 },

  /* Matte Pastel Tiles */
  tilesGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  matteTile: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  tileSage: {
    backgroundColor: palette.tileSageBg,
    borderColor: palette.tileSageBorder,
  },
  tileLavender: {
    backgroundColor: palette.tileLavenderBg,
    borderColor: palette.tileLavenderBorder,
  },
  tileSand: {
    backgroundColor: palette.tileSandBg,
    borderColor: palette.tileSandBorder,
  },
  tileLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  tileValue: {
    marginTop: 6,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressBox: {
    marginTop: 14,
    backgroundColor: palette.bg,
    borderRadius: radius.md,
    padding: 12,
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: palette.ink,
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '700',
    color: palette.primary,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    marginTop: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: palette.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: palette.primary,
  },

  /* Remarks */
  quietEmpty: { paddingVertical: 6 },
  rowTopBorder: { borderTopWidth: 1, borderTopColor: palette.border },
  rowPressed: { backgroundColor: palette.bg },
  pressed: { opacity: 0.72 },
  remarkRow: { paddingVertical: 12 },
  remarkMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  remarkMeetingTitle: { color: palette.ink, fontWeight: '600', flex: 1 },
  datePill: {
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  datePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: palette.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  remarkProse: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 21,
    color: palette.ink,
  },
  remarkAuthor: {
    marginTop: 6,
    color: palette.inkMuted,
  },

  /* Updates Feed */
  unreadCountPill: {
    backgroundColor: palette.tileLavenderBg,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unreadCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.primarySoftInk,
    fontVariant: ['tabular-nums'],
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
  },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  dotUnread: { backgroundColor: palette.primary },
  dotRead: { backgroundColor: palette.borderStrong },
  updateTitle: { color: palette.ink, fontWeight: '500', lineHeight: 19 },
  updateTitleUnread: { fontWeight: '700' },
  updateBody: { color: palette.inkSecondary, marginTop: 2, lineHeight: 18 },
  updateFooter: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  updateTime: { fontSize: 11, color: palette.inkMuted, fontVariant: ['tabular-nums'] },
  markReadLink: { fontSize: 12, fontWeight: '600', color: palette.primary },

  textLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  textLinkLabel: { fontSize: 13, fontWeight: '600', color: palette.primary },
  flex1: { flex: 1 },
});
