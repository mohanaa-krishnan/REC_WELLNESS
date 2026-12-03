import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AvailabilityStatus, MeetingMode, MeetingStatus } from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';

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
  const isWide = width >= 768;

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

  // Only show a separate notice if a DIFFERENT meeting also awaits acknowledgement
  const separatePendingAck =
    data.pendingAcknowledgement && data.pendingAcknowledgement.id !== upcoming?.id
      ? data.pendingAcknowledgement
      : null;

  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const metaParts: string[] = [formatIstToday()];
  if (me?.department?.code) metaParts.push(me.department.code);
  if (me?.studentProfile) {
    metaParts.push(`Year ${me.studentProfile.year}-${me.studentProfile.section}`);
    metaParts.push(me.studentProfile.rollNumber);
  }

  const primaryColumn = (
    <View style={isWide ? styles.mainCol : styles.fullCol}>
      {/* Focal Appointment Surface: single source of truth for the next session + availability action */}
      <Text variant="titleMedium" style={styles.firstSectionHeading}>
        Next Mentoring Session
      </Text>

      {upcoming && upcomingBadge ? (
        <View style={styles.focalPanel}>
          <View style={styles.focalTop}>
            <View style={styles.dateTile}>
              <Text style={styles.dateTileWeekday}>{upcomingBadge.weekday}</Text>
              <Text style={styles.dateTileDay}>{upcomingBadge.day}</Text>
              <Text style={styles.dateTileMonth}>{upcomingBadge.month}</Text>
            </View>

            <View style={styles.focalInfo}>
              <View style={styles.titleStatusRow}>
                <Text variant="titleMedium" style={styles.focalTitle}>
                  {upcoming.title}
                </Text>
              </View>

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
            <View style={styles.focalMentorStrip}>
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

          {/* Integrated availability response bar */}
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
                <View style={styles.confirmedStatus}>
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
                </View>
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

      {/* Editorial Mentor Remarks section (clean reading rhythm, hairline dividers, no card-on-card) */}
      <View style={styles.sectionHeaderRow}>
        <Text variant="titleMedium" style={styles.sectionHeading}>
          Recent Mentor Remarks
        </Text>
        <Pressable
          onPress={() => router.push('/student/sessions')}
          style={({ pressed }) => [styles.textLink, pressed && styles.pressed]}
        >
          <Text style={styles.textLinkLabel}>All sessions</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color={palette.primary} />
        </Pressable>
      </View>

      <View style={styles.cleanSurface}>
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
                <Text style={styles.remarkDate}>{formatIstDate(item.startedAt)}</Text>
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
      {/* Compact Mentoring Record Ledger */}
      <Text
        variant="titleMedium"
        style={isWide ? styles.firstSectionHeading : styles.sectionHeadingStandalone}
      >
        Mentoring Record
      </Text>
      <View style={styles.cleanSurface}>
        <View style={styles.ledgerRow}>
          <Text style={styles.ledgerLabel}>Sessions Attended</Text>
          <Text style={styles.ledgerNumber}>{data.attendedSessionsCount}</Text>
        </View>
        <Divider style={styles.divider} />
        <View style={styles.ledgerRow}>
          <Text style={styles.ledgerLabel}>Completed with Remarks</Text>
          <Text style={styles.ledgerNumber}>{data.completedSessionsCount}</Text>
        </View>
        <Divider style={styles.divider} />
        <View style={styles.ledgerRow}>
          <Text style={styles.ledgerLabel}>Pending Sessions</Text>
          <Text style={styles.ledgerNumber}>{data.pendingSessionsCount}</Text>
        </View>
        <Divider style={styles.divider} />
        <Pressable
          onPress={() => router.push('/student/sessions')}
          style={({ pressed }) => [styles.ledgerLinkRow, pressed && styles.rowPressed]}
        >
          <Text style={styles.textLinkLabel}>View session history</Text>
          <MaterialCommunityIcons name="chevron-right" size={16} color={palette.primary} />
        </Pressable>
      </View>

      {/* Quiet Inline Updates Feed */}
      <View style={styles.sectionHeaderRow}>
        <View style={styles.updatesTitleWrap}>
          <Text variant="titleMedium" style={styles.sectionHeading}>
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

      <View style={styles.cleanSurface}>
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
            <View
              key={item.id}
              style={[styles.updateRow, idx > 0 && styles.rowTopBorder]}
            >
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
      maxWidth={960}
      refreshing={
        dashboardQuery.isRefetching || meQuery.isRefetching || notificationsQuery.isRefetching
      }
      onRefresh={handleRefresh}
    >
      {/* Composed Identity Header — real date & academic context, zero filler subtitle */}
      <View style={styles.headerBlock}>
        <Text variant="headlineSmall" style={styles.greeting}>
          {user?.fullName ?? 'Student'}
        </Text>
        <Text style={styles.contextLine}>{metaParts.join(' · ')}</Text>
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
    paddingBottom: 16,
    marginBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  greeting: {
    color: palette.ink,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  contextLine: {
    marginTop: 4,
    fontSize: 13,
    color: palette.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  twoColGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  singleColStack: {
    flexDirection: 'column',
  },
  mainCol: { flex: 7, minWidth: 0 },
  sideCol: { flex: 5, minWidth: 0 },
  fullCol: { width: '100%' },

  firstSectionHeading: {
    color: palette.ink,
    fontWeight: '600',
    marginBottom: 10,
  },
  sectionHeadingStandalone: {
    color: palette.ink,
    fontWeight: '600',
    marginTop: 26,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 26,
    marginBottom: 10,
  },
  sectionHeading: {
    color: palette.ink,
    fontWeight: '600',
  },

  /* Focal Next Meeting Panel */
  focalPanel: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  focalTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 18,
  },
  dateTile: {
    width: 60,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTileWeekday: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#CFE6E5',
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
    color: '#CFE6E5',
  },
  focalInfo: { flex: 1, minWidth: 0 },
  titleStatusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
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
  focalMentorStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
  },
  mentorAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.primarySoft,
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
    backgroundColor: palette.surfaceSubtle,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingHorizontal: 18,
    paddingVertical: 14,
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
    marginTop: 12,
  },
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  confirmedStatus: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  secondaryNotice: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: palette.warningBg,
    borderWidth: 1,
    borderColor: palette.warningBorder,
    borderRadius: radius.md,
    padding: 12,
  },
  noticeTitle: { color: palette.warningInk, fontWeight: '600' },
  noticeBody: { color: palette.warningInk, marginTop: 1 },

  /* Clean Shared Surface */
  cleanSurface: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  quietEmpty: { padding: 16 },
  divider: { backgroundColor: palette.border },
  rowTopBorder: { borderTopWidth: 1, borderTopColor: palette.border },
  rowPressed: { backgroundColor: palette.surfaceSubtle },
  pressed: { opacity: 0.7 },

  /* Remarks */
  remarkRow: { padding: 16 },
  remarkMetaTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  remarkMeetingTitle: { color: palette.ink, fontWeight: '600', flex: 1 },
  remarkDate: {
    fontSize: 12,
    color: palette.inkMuted,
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

  /* Mentoring Record Ledger */
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  ledgerLabel: { fontSize: 14, color: palette.inkSecondary },
  ledgerNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: palette.ink,
    fontVariant: ['tabular-nums'],
  },
  ledgerLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: palette.surfaceSubtle,
  },

  /* Updates Feed */
  updatesTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  unreadCountPill: {
    backgroundColor: palette.primarySoft,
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
    padding: 14,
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
