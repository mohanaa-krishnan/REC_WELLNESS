import { AttendanceStatus, SessionStatus, type SessionView } from '@rec/shared-types';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, Text, TextInput } from 'react-native-paper';

import {
  ApiError,
  createSession,
  getMeetingDetail,
  listMyMeetings,
  listMySessions,
  updateSession,
} from '../../../src/api/client';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstDateTime, formatIstSlot } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

export default function MentorSessionsScreen(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<SessionView | null>(null);
  const [remark, setRemark] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['sessions', 'my'],
    queryFn: listMySessions,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'my'],
    queryFn: listMyMeetings,
  });

  const recentMeetings = (meetingsQuery.data ?? []).slice(0, 5);
  const detailQueries = useQueries({
    queries: recentMeetings.map((m) => ({
      queryKey: ['meetings', m.id],
      queryFn: () => getMeetingDetail(m.id),
    })),
  });

  const startMutation = useMutation({
    mutationFn: createSession,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'mentor'] });
      setActionError(null);
      setEditing(created);
      setRemark(created.mentorRemark ?? '');
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to start session. Check your network.',
      );
    },
  });

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      mentorRemark,
      complete,
    }: {
      id: string;
      mentorRemark: string;
      complete: boolean;
    }) =>
      updateSession(id, {
        mentorRemark,
        ...(complete ? { status: SessionStatus.COMPLETED } : {}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'mentor'] });
      setEditing(null);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to update session. Check your network.',
      );
    },
  });

  const handleRefresh = () => {
    void sessionsQuery.refetch();
    void meetingsQuery.refetch();
    for (const q of detailQueries) {
      void q.refetch();
    }
  };

  if (sessionsQuery.isLoading || meetingsQuery.isLoading) {
    return <LoadingState message="Loading sessions..." />;
  }

  const err = sessionsQuery.error ?? meetingsQuery.error;
  if (err) {
    return <ErrorState error={err} onRetry={handleRefresh} />;
  }

  const sessions = sessionsQuery.data ?? [];
  const existingKeys = new Set(sessions.map((s) => `${s.meetingId}:${s.studentId}`));

  const readyToStart = detailQueries.flatMap((q) => {
    const m = q.data;
    if (!m) return [];
    return m.participants
      .filter(
        (p) =>
          p.status === AttendanceStatus.ATTENDED && !existingKeys.has(`${m.id}:${p.studentId}`),
      )
      .map((p) => ({ meeting: m, participant: p }));
  });

  const openSessions = sessions.filter((s) => s.status !== SessionStatus.COMPLETED);
  const completedSessions = sessions.filter((s) => s.status === SessionStatus.COMPLETED);

  const openEditor = (session: SessionView) => {
    setActionError(null);
    setRemark(session.mentorRemark ?? '');
    setEditing(session);
  };

  return (
    <>
      <PageScroll
        refreshing={sessionsQuery.isRefetching || meetingsQuery.isRefetching}
        onRefresh={handleRefresh}
      >
        {actionError && !editing ? (
          <View style={styles.errorBox}>
            <Text variant="bodySmall" style={styles.errorText}>
              {actionError}
            </Text>
          </View>
        ) : null}

        <Text variant="titleMedium" style={styles.firstSectionTitle}>
          Ready to Start ({readyToStart.length})
        </Text>
        {readyToStart.length === 0 ? (
          <EmptyState
            icon="clipboard-check-outline"
            title="No attended mentees waiting"
            description="Mark a mentee as Attended on a meeting scheduled today or earlier to begin a session."
          />
        ) : (
          readyToStart.map(({ meeting, participant }) => (
            <View key={`${meeting.id}:${participant.studentId}`} style={styles.card}>
              <Text variant="titleSmall" style={styles.cardTitle}>
                {participant.student.fullName}
              </Text>
              <Text variant="bodySmall" style={styles.metaText}>
                {meeting.title} · {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
              </Text>
              <View style={styles.actionRow}>
                <Button
                  mode="contained"
                  compact
                  loading={startMutation.isPending}
                  disabled={startMutation.isPending}
                  onPress={() =>
                    startMutation.mutate({
                      meetingId: meeting.id,
                      studentId: participant.studentId,
                    })
                  }
                >
                  Start Session
                </Button>
              </View>
            </View>
          ))
        )}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          In Progress ({openSessions.length})
        </Text>
        {openSessions.length === 0 ? (
          <View style={styles.quietBox}>
            <Text variant="bodySmall" style={styles.metaText}>
              No sessions currently in progress.
            </Text>
          </View>
        ) : (
          openSessions.map((session) => (
            <Pressable
              key={session.id}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              onPress={() => openEditor(session)}
            >
              <View style={styles.cardTop}>
                <Text variant="titleSmall" style={styles.cardTitle}>
                  {session.student.fullName}
                </Text>
                <StatusPill value={session.status} />
              </View>
              <Text variant="bodySmall" style={styles.metaText}>
                {session.meeting.title} · Started {formatIstDateTime(session.startedAt)}
              </Text>
              <View style={styles.pillsRow}>
                <StatusPill
                  value={session.mentorRemark ? 'AVAILABLE' : 'PENDING'}
                  label={session.mentorRemark ? 'Remark saved' : 'Missing remark'}
                />
              </View>
              <View style={styles.actionRow}>
                <Button mode="contained" compact onPress={() => openEditor(session)}>
                  Add Remark &amp; Complete
                </Button>
              </View>
            </Pressable>
          ))
        )}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Completed ({completedSessions.length})
        </Text>
        {completedSessions.length === 0 ? (
          <View style={styles.quietBox}>
            <Text variant="bodySmall" style={styles.metaText}>
              No completed sessions yet.
            </Text>
          </View>
        ) : (
          completedSessions.map((session) => (
            <Pressable
              key={session.id}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              onPress={() => openEditor(session)}
            >
              <View style={styles.cardTop}>
                <Text variant="titleSmall" style={styles.cardTitle}>
                  {session.student.fullName}
                </Text>
                <StatusPill value={session.status} />
              </View>
              <Text variant="bodySmall" style={styles.metaText}>
                {session.meeting.title} · {formatIstDateTime(session.startedAt)}
              </Text>
              <View style={styles.remarkBox}>
                <Text variant="bodySmall" style={styles.remarkText} numberOfLines={3}>
                  {session.mentorRemark?.trim() || 'No remark recorded.'}
                </Text>
              </View>
              <View style={styles.actionRow}>
                <Button mode="outlined" compact onPress={() => openEditor(session)}>
                  Edit Remark
                </Button>
              </View>
            </Pressable>
          ))
        )}
      </PageScroll>

      <Portal>
        <Dialog
          visible={Boolean(editing)}
          onDismiss={() => setEditing(null)}
          style={styles.dialog}
        >
          <Dialog.Title>{editing?.student.fullName ?? 'Session'}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodySmall" style={styles.metaText}>
              {editing?.meeting.title}
            </Text>
            <TextInput
              label="Mentor remark"
              mode="outlined"
              multiline
              numberOfLines={4}
              value={remark}
              onChangeText={setRemark}
              style={styles.mt12}
            />
            {actionError ? (
              <HelperText type="error" visible>
                {actionError}
              </HelperText>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditing(null)}>Cancel</Button>
            <Button
              disabled={saveMutation.isPending || !editing}
              onPress={() =>
                editing &&
                saveMutation.mutate({ id: editing.id, mentorRemark: remark, complete: false })
              }
            >
              Save Draft
            </Button>
            <Button
              mode="contained"
              loading={saveMutation.isPending}
              disabled={saveMutation.isPending || !editing}
              onPress={() =>
                editing &&
                saveMutation.mutate({ id: editing.id, mentorRemark: remark, complete: true })
              }
            >
              Complete
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  firstSectionTitle: { marginBottom: 8, color: palette.ink, fontWeight: '600' },
  sectionTitle: { marginTop: 22, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 15,
    marginBottom: 10,
  },
  cardPressed: { opacity: 0.92 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: { color: palette.ink, fontWeight: '600', flex: 1 },
  metaText: { color: palette.inkSecondary, marginTop: 4 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  actionRow: { marginTop: 12, alignItems: 'flex-start' },
  remarkBox: {
    marginTop: 10,
    backgroundColor: palette.surfaceSubtle,
    borderRadius: radius.sm,
    padding: 10,
  },
  remarkText: { color: palette.ink, lineHeight: 19 },
  quietBox: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 14,
  },
  errorBox: {
    backgroundColor: palette.dangerBg,
    borderWidth: 1,
    borderColor: palette.dangerBorder,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: palette.dangerInk },
  dialog: { backgroundColor: palette.surface, maxWidth: 520, alignSelf: 'center', width: '92%' },
  mt12: { marginTop: 12 },
});
