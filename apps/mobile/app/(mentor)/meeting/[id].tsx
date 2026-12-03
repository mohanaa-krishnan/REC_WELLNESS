import {
  AttendanceStatus,
  MeetingMode,
  MeetingStatus,
  RescheduleStatus,
} from '@rec/shared-types';
import { createRescheduleSchema } from '@rec/validation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Dialog,
  HelperText,
  Portal,
  RadioButton,
  Text,
  TextInput,
} from 'react-native-paper';

import {
  ApiError,
  getMeetingDetail,
  markAttendance,
  requestReschedule,
} from '../../../src/api/client';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstSlot, humanizeEnum, istDateTimeToUtcIso } from '../../../src/lib/format';

type MarkableStatus = 'ATTENDED' | 'ABSENT' | 'ON_DUTY' | 'LEAVE';

const ATTENDANCE_OPTIONS: MarkableStatus[] = [
  AttendanceStatus.ATTENDED,
  AttendanceStatus.ABSENT,
  AttendanceStatus.ON_DUTY,
  AttendanceStatus.LEAVE,
];

export default function MentorMeetingDetailScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const meetingId = Array.isArray(id) ? id[0] : id;
  const queryClient = useQueryClient();

  const [draftStatuses, setDraftStatuses] = useState<Record<string, MarkableStatus>>({});
  const [attendanceFeedback, setAttendanceFeedback] = useState<string | null>(null);

  // Reschedule modal state
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [dateStr, setDateStr] = useState('');
  const [startTimeStr, setStartTimeStr] = useState('10:00');
  const [endTimeStr, setEndTimeStr] = useState('12:00');
  const [mode, setMode] = useState<MeetingMode>(MeetingMode.ONLINE);
  const [reason, setReason] = useState('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['meetings', meetingId],
    queryFn: () => getMeetingDetail(meetingId!),
    enabled: Boolean(meetingId),
  });

  useEffect(() => {
    if (!detailQuery.data) return;
    const next: Record<string, MarkableStatus> = {};
    for (const p of detailQuery.data.participants) {
      if (
        p.status === AttendanceStatus.ATTENDED ||
        p.status === AttendanceStatus.ABSENT ||
        p.status === AttendanceStatus.ON_DUTY ||
        p.status === AttendanceStatus.LEAVE
      ) {
        next[p.studentId] = p.status;
      }
    }
    setDraftStatuses(next);
  }, [detailQuery.data]);

  const attendanceMutation = useMutation({
    mutationFn: (records: Array<{ studentId: string; status: MarkableStatus }>) =>
      markAttendance(meetingId!, { records }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'mentor'] });
      setAttendanceFeedback('Attendance saved.');
    },
    onError: (err) => {
      setAttendanceFeedback(
        err instanceof ApiError ? err.message : 'Unable to save attendance. Check your network.',
      );
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: (input: {
      reason: string;
      proposedStart: string;
      proposedEnd: string;
      mode: MeetingMode;
    }) => requestReschedule(meetingId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      setRescheduleOpen(false);
      setReason('');
      setRescheduleError(null);
    },
    onError: (err) => {
      setRescheduleError(
        err instanceof ApiError ? err.message : 'Unable to request reschedule. Check your network.',
      );
    },
  });

  if (!meetingId) {
    return <EmptyState title="Meeting not found" description="Missing meeting identifier." />;
  }

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading meeting..." />;
  }

  if (detailQuery.error || !detailQuery.data) {
    return <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />;
  }

  const meeting = detailQuery.data;
  const hasPendingReschedule = meeting.rescheduleRequests.some(
    (r) => r.status === RescheduleStatus.PENDING,
  );
  const canReschedule =
    !hasPendingReschedule &&
    meeting.status !== MeetingStatus.COMPLETED &&
    meeting.status !== MeetingStatus.CANCELLED;

  const handleSaveAttendance = () => {
    setAttendanceFeedback(null);
    const records = Object.entries(draftStatuses).map(([studentId, status]) => ({
      studentId,
      status,
    }));
    if (records.length === 0) {
      setAttendanceFeedback('Select attendance for at least one student first.');
      return;
    }
    attendanceMutation.mutate(records);
  };

  const handleSubmitReschedule = () => {
    setRescheduleError(null);
    const proposedStart = istDateTimeToUtcIso(dateStr, startTimeStr);
    const proposedEnd = istDateTimeToUtcIso(dateStr, endTimeStr);
    if (!proposedStart || !proposedEnd) {
      setRescheduleError('Enter date as YYYY-MM-DD and times as HH:mm (24h IST).');
      return;
    }
    const parsed = createRescheduleSchema.safeParse({
      reason,
      proposedStart,
      proposedEnd,
      mode,
    });
    if (!parsed.success) {
      setRescheduleError(parsed.error.issues[0]?.message ?? 'Invalid reschedule details.');
      return;
    }
    rescheduleMutation.mutate(parsed.data);
  };

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={detailQuery.isRefetching}
            onRefresh={() => void detailQuery.refetch()}
          />
        }
      >
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleLarge">{meeting.title}</Text>
            <Text variant="bodyMedium" style={styles.mt4}>
              {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
            </Text>
            <View style={styles.chips}>
              <Chip compact>{humanizeEnum(meeting.mode)}</Chip>
              <Chip compact>{humanizeEnum(meeting.status)}</Chip>
              <Chip compact>
                Attended: {meeting.attendedCount}/{meeting.participantCount}
              </Chip>
            </View>
          </Card.Content>
          <Card.Actions>
            <Button
              disabled={!canReschedule}
              onPress={() => {
                setRescheduleError(null);
                setDateStr(meeting.scheduledStart.slice(0, 10));
                setRescheduleOpen(true);
              }}
            >
              {hasPendingReschedule ? 'Reschedule Pending' : 'Request Reschedule'}
            </Button>
          </Card.Actions>
        </Card>

        {meeting.rescheduleRequests.length > 0 ? (
          <Card style={styles.card}>
            <Card.Title title="Reschedule Requests" />
            <Card.Content>
              {meeting.rescheduleRequests.map((req) => (
                <View key={req.id} style={styles.mb8}>
                  <Text variant="titleSmall">
                    {humanizeEnum(req.status)} · {formatIstSlot(req.proposedStart, req.proposedEnd)}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    {humanizeEnum(req.mode)} — {req.reason}
                  </Text>
                </View>
              ))}
            </Card.Content>
          </Card>
        ) : null}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Participants &amp; Attendance ({meeting.participants.length})
        </Text>

        {meeting.participants.length === 0 ? (
          <EmptyState
            title="No mentees in this meeting"
            description="No active mentees assigned to you are linked to this meeting."
          />
        ) : (
          <>
            {meeting.participants.map((p) => {
              const chosen = draftStatuses[p.studentId];
              return (
                <Card key={p.id} style={styles.card}>
                  <Card.Content>
                    <Text variant="titleMedium">{p.student.fullName}</Text>
                    <Text variant="bodySmall" style={styles.muted}>
                      {p.student.rollNumber ?? p.student.email} · Availability:{' '}
                      {humanizeEnum(p.availability)}
                      {p.unavailableReason ? ` (${humanizeEnum(p.unavailableReason)})` : ''}
                    </Text>
                    {p.availabilityNote ? (
                      <Text variant="bodySmall" style={styles.muted}>
                        Note: {p.availabilityNote}
                      </Text>
                    ) : null}
                    <View style={styles.chips}>
                      {ATTENDANCE_OPTIONS.map((opt) => (
                        <Chip
                          key={opt}
                          compact
                          selected={chosen === opt}
                          onPress={() =>
                            setDraftStatuses((prev) => ({ ...prev, [p.studentId]: opt }))
                          }
                        >
                          {humanizeEnum(opt)}
                        </Chip>
                      ))}
                    </View>
                  </Card.Content>
                </Card>
              );
            })}

            {attendanceFeedback ? (
              <Text variant="bodySmall" style={styles.feedback}>
                {attendanceFeedback}
              </Text>
            ) : null}

            <Button
              mode="contained"
              style={styles.mt8}
              loading={attendanceMutation.isPending}
              disabled={attendanceMutation.isPending}
              onPress={handleSaveAttendance}
            >
              Save Attendance
            </Button>
          </>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={rescheduleOpen} onDismiss={() => setRescheduleOpen(false)}>
          <Dialog.Title>Request Reschedule</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Date (YYYY-MM-DD, IST)"
              mode="outlined"
              value={dateStr}
              onChangeText={setDateStr}
              style={styles.mb8}
            />
            <View style={styles.timeRow}>
              <TextInput
                label="Start (HH:mm)"
                mode="outlined"
                value={startTimeStr}
                onChangeText={setStartTimeStr}
                style={styles.flex1}
              />
              <TextInput
                label="End (HH:mm)"
                mode="outlined"
                value={endTimeStr}
                onChangeText={setEndTimeStr}
                style={styles.flex1}
              />
            </View>
            <RadioButton.Group
              value={mode}
              onValueChange={(v) => setMode(v as MeetingMode)}
            >
              <View style={styles.radioRow}>
                <RadioButton.Item label="Online" value={MeetingMode.ONLINE} />
                <RadioButton.Item label="In Person" value={MeetingMode.IN_PERSON} />
              </View>
            </RadioButton.Group>
            <TextInput
              label="Reason"
              mode="outlined"
              multiline
              value={reason}
              onChangeText={setReason}
            />
            {rescheduleError ? (
              <HelperText type="error" visible>
                {rescheduleError}
              </HelperText>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setRescheduleOpen(false)}>Cancel</Button>
            <Button
              mode="contained"
              loading={rescheduleMutation.isPending}
              disabled={rescheduleMutation.isPending}
              onPress={handleSubmitReschedule}
            >
              Submit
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
  card: { marginBottom: 12 },
  sectionTitle: { marginTop: 8, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mb8: { marginBottom: 8 },
  muted: { opacity: 0.7, marginTop: 2 },
  feedback: { marginVertical: 6, fontWeight: '600' },
  timeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  flex1: { flex: 1 },
  radioRow: { flexDirection: 'row', justifyContent: 'space-around' },
});
