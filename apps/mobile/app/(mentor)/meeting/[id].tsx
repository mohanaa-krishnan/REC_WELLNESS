import { MaterialCommunityIcons } from '@expo/vector-icons';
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
import { StyleSheet, View } from 'react-native';
import {
  Button,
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
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstSlot, humanizeEnum, istDateTimeToUtcIso } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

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
  const [attendanceFeedback, setAttendanceFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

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
      setAttendanceFeedback({ kind: 'success', text: 'Attendance saved and students notified.' });
    },
    onError: (err) => {
      setAttendanceFeedback({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to save attendance. Check your network.',
      });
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
      setAttendanceFeedback({
        kind: 'error',
        text: 'Select an attendance status for at least one student first.',
      });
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
      <PageScroll
        refreshing={detailQuery.isRefetching}
        onRefresh={() => void detailQuery.refetch()}
      >
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text variant="titleLarge" style={styles.cardTitle}>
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
          </View>
          <View style={styles.actionRow}>
            <Button
              mode="outlined"
              compact
              disabled={!canReschedule}
              onPress={() => {
                setRescheduleError(null);
                setDateStr(meeting.scheduledStart.slice(0, 10));
                setRescheduleOpen(true);
              }}
            >
              {hasPendingReschedule ? 'Reschedule Request Pending' : 'Request Reschedule'}
            </Button>
          </View>
        </View>

        {meeting.rescheduleRequests.length > 0 ? (
          <>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Reschedule Requests
            </Text>
            {meeting.rescheduleRequests.map((req) => (
              <View key={req.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text variant="titleSmall" style={styles.cardTitle}>
                    {formatIstSlot(req.proposedStart, req.proposedEnd)}
                  </Text>
                  <StatusPill value={req.status} />
                </View>
                <Text variant="bodySmall" style={styles.metaText}>
                  {humanizeEnum(req.mode)} — {req.reason}
                </Text>
              </View>
            ))}
          </>
        ) : null}

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Participants &amp; Attendance ({meeting.participants.length})
        </Text>

        {meeting.participants.length === 0 ? (
          <EmptyState
            icon="account-group-outline"
            title="No mentees in this meeting"
            description="No active mentees assigned to you are linked to this meeting."
          />
        ) : (
          <>
            {meeting.participants.map((p) => {
              const chosen = draftStatuses[p.studentId];
              return (
                <View key={p.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text variant="titleSmall" style={styles.cardTitle}>
                      {p.student.fullName}
                    </Text>
                    <StatusPill
                      value={p.availability}
                      label={`Avail: ${humanizeEnum(p.availability)}`}
                    />
                  </View>
                  <Text variant="bodySmall" style={styles.metaText}>
                    {p.student.rollNumber ?? p.student.email}
                    {p.unavailableReason ? ` · Reason: ${humanizeEnum(p.unavailableReason)}` : ''}
                  </Text>
                  {p.availabilityNote ? (
                    <Text variant="bodySmall" style={styles.noteLine}>
                      Note: {p.availabilityNote}
                    </Text>
                  ) : null}
                  <View style={styles.pillsRow}>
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
                </View>
              );
            })}

            {attendanceFeedback ? (
              <View
                style={
                  attendanceFeedback.kind === 'success' ? styles.successBanner : styles.errorBanner
                }
              >
                <Text
                  variant="bodySmall"
                  style={
                    attendanceFeedback.kind === 'success' ? styles.successText : styles.errorText
                  }
                >
                  {attendanceFeedback.text}
                </Text>
              </View>
            ) : null}

            <Button
              mode="contained"
              style={styles.saveBtn}
              contentStyle={styles.saveBtnContent}
              loading={attendanceMutation.isPending}
              disabled={attendanceMutation.isPending}
              onPress={handleSaveAttendance}
            >
              Save Attendance
            </Button>
          </>
        )}
      </PageScroll>

      <Portal>
        <Dialog
          visible={rescheduleOpen}
          onDismiss={() => setRescheduleOpen(false)}
          style={styles.dialog}
        >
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
            <RadioButton.Group value={mode} onValueChange={(v) => setMode(v as MeetingMode)}>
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
              Submit Request
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: { color: palette.ink, fontWeight: '600', flex: 1 },
  sectionTitle: { marginTop: 18, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { color: palette.inkSecondary, marginTop: 2 },
  noteLine: { color: palette.inkSecondary, marginTop: 4, fontStyle: 'italic' },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  actionRow: { marginTop: 12, alignItems: 'flex-start' },
  successBanner: {
    backgroundColor: palette.successBg,
    borderWidth: 1,
    borderColor: palette.successBorder,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  successText: { color: palette.successInk, fontWeight: '600' },
  errorBanner: {
    backgroundColor: palette.dangerBg,
    borderWidth: 1,
    borderColor: palette.dangerBorder,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  errorText: { color: palette.dangerInk, fontWeight: '600' },
  saveBtn: { marginTop: 6, borderRadius: radius.md },
  saveBtnContent: { height: 46 },
  dialog: { backgroundColor: palette.surface, maxWidth: 520, alignSelf: 'center', width: '92%' },
  mb8: { marginBottom: 8 },
  timeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  flex1: { flex: 1 },
  radioRow: { flexDirection: 'row', justifyContent: 'space-around' },
});
