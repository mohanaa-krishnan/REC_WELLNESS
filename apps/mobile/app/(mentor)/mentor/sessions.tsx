import {
  AttendanceStatus,
  SessionStatus,
  type SessionView,
} from '@rec/shared-types';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Dialog,
  HelperText,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';

import {
  ApiError,
  createSession,
  getMeetingDetail,
  listMyMeetings,
  listMySessions,
  updateSession,
} from '../../../src/api/client';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstDateTime, formatIstSlot, humanizeEnum } from '../../../src/lib/format';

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

  // Attended participants without a session yet (ready to start)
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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={sessionsQuery.isRefetching || meetingsQuery.isRefetching}
            onRefresh={handleRefresh}
          />
        }
      >
        {actionError && !editing ? (
          <HelperText type="error" visible>
            {actionError}
          </HelperText>
        ) : null}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Ready to Start ({readyToStart.length})
        </Text>
        {readyToStart.length === 0 ? (
          <EmptyState
            title="No attended mentees waiting"
            description="Mark a mentee as ATTENDED on a meeting scheduled today or earlier to start a session."
          />
        ) : (
          readyToStart.map(({ meeting, participant }) => (
            <Card key={`${meeting.id}:${participant.studentId}`} style={styles.card}>
              <Card.Content>
                <Text variant="titleMedium">{participant.student.fullName}</Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {meeting.title} · {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
                </Text>
              </Card.Content>
              <Card.Actions>
                <Button
                  mode="contained"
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
              </Card.Actions>
            </Card>
          ))
        )}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          In Progress / Pending ({openSessions.length})
        </Text>
        {openSessions.length === 0 ? (
          <Text variant="bodySmall" style={styles.muted}>
            No sessions currently in progress.
          </Text>
        ) : (
          openSessions.map((session) => (
            <Card key={session.id} style={styles.card} onPress={() => openEditor(session)}>
              <Card.Content>
                <Text variant="titleMedium">{session.student.fullName}</Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {session.meeting.title} · Started {formatIstDateTime(session.startedAt)}
                </Text>
                <View style={styles.chips}>
                  <Chip compact>{humanizeEnum(session.status)}</Chip>
                  <Chip compact>{session.mentorRemark ? 'Remark saved' : 'Missing remark'}</Chip>
                </View>
              </Card.Content>
              <Card.Actions>
                <Button onPress={() => openEditor(session)}>Add Remark / Complete</Button>
              </Card.Actions>
            </Card>
          ))
        )}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Completed ({completedSessions.length})
        </Text>
        {completedSessions.length === 0 ? (
          <Text variant="bodySmall" style={styles.muted}>
            No completed sessions yet.
          </Text>
        ) : (
          completedSessions.map((session) => (
            <Card key={session.id} style={styles.card} onPress={() => openEditor(session)}>
              <Card.Content>
                <Text variant="titleMedium">{session.student.fullName}</Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {session.meeting.title} · {formatIstDateTime(session.startedAt)}
                </Text>
                <Text variant="bodyMedium" style={styles.mt8} numberOfLines={3}>
                  {session.mentorRemark?.trim() || 'No remark recorded.'}
                </Text>
              </Card.Content>
              <Card.Actions>
                <Button onPress={() => openEditor(session)}>Edit Remark</Button>
              </Card.Actions>
            </Card>
          ))
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={Boolean(editing)} onDismiss={() => setEditing(null)}>
          <Dialog.Title>{editing?.student.fullName ?? 'Session'}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodySmall" style={styles.muted}>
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
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  sectionTitle: { marginTop: 12, marginBottom: 8 },
  card: { marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  muted: { opacity: 0.7, marginTop: 2 },
});
