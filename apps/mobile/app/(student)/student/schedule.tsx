import { MaterialCommunityIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AvailabilityStatus,
  MeetingStatus,
  type MeetingView,
  UnavailabilityReason,
} from '@rec/shared-types';
import { type AcknowledgeMeetingInput, acknowledgeMeetingSchema } from '@rec/validation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
  acknowledgeMeeting,
  ApiError,
  getMeetingDetail,
  listMyMeetings,
} from '../../../src/api/client';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstSlot, humanizeEnum } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

const REASONS: UnavailabilityReason[] = [
  UnavailabilityReason.ON_DUTY,
  UnavailabilityReason.LEAVE,
  UnavailabilityReason.ABSENT,
  UnavailabilityReason.OTHER,
];

export default function StudentScheduleScreen(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'my'],
    queryFn: listMyMeetings,
  });

  const detailQuery = useQuery({
    queryKey: ['meetings', selectedId],
    queryFn: () => getMeetingDetail(selectedId!),
    enabled: Boolean(selectedId),
  });

  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<AcknowledgeMeetingInput>({
    resolver: zodResolver(acknowledgeMeetingSchema),
    defaultValues: {
      availability: AvailabilityStatus.AVAILABLE,
      unavailableReason: undefined,
      availabilityNote: '',
    },
  });

  const selectedAvailability = watch('availability');

  const ackMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AcknowledgeMeetingInput }) =>
      acknowledgeMeeting(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', 'student'] });
      setSelectedId(null);
      setSubmitError(null);
    },
    onError: (err) => {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Unable to save availability. Check your network.',
      );
    },
  });

  const openMeeting = (meeting: MeetingView) => {
    setSubmitError(null);
    const current = meeting.myParticipation;
    reset({
      availability:
        current?.availability === AvailabilityStatus.UNAVAILABLE
          ? AvailabilityStatus.UNAVAILABLE
          : AvailabilityStatus.AVAILABLE,
      unavailableReason: current?.unavailableReason ?? undefined,
      availabilityNote: current?.availabilityNote ?? '',
    });
    setSelectedId(meeting.id);
  };

  const onSubmit = handleSubmit((values) => {
    if (!selectedId) return;
    setSubmitError(null);
    ackMutation.mutate({
      id: selectedId,
      input: {
        availability: values.availability,
        unavailableReason:
          values.availability === AvailabilityStatus.UNAVAILABLE
            ? values.unavailableReason
            : undefined,
        availabilityNote: values.availabilityNote?.trim() || undefined,
      },
    });
  });

  if (meetingsQuery.isLoading) {
    return <LoadingState message="Loading your schedule..." />;
  }

  if (meetingsQuery.error) {
    return <ErrorState error={meetingsQuery.error} onRetry={() => void meetingsQuery.refetch()} />;
  }

  const meetings = meetingsQuery.data ?? [];
  const activeDetail = detailQuery.data;
  const canRespond =
    activeDetail &&
    activeDetail.status !== MeetingStatus.COMPLETED &&
    activeDetail.status !== MeetingStatus.CANCELLED &&
    (activeDetail.myParticipation?.availability === AvailabilityStatus.PENDING ||
      Date.now() < new Date(activeDetail.scheduledStart).getTime());

  return (
    <>
      <PageScroll
        refreshing={meetingsQuery.isRefetching}
        onRefresh={() => void meetingsQuery.refetch()}
      >
        {meetings.length === 0 ? (
          <EmptyState
            icon="calendar-clock-outline"
            title="No meetings scheduled"
            description="Once your department schedules a weekly mentor-mentee slot, it will appear here."
          />
        ) : (
          meetings.map((meeting) => {
            const p = meeting.myParticipation;
            const pendingAck = p?.availability === AvailabilityStatus.PENDING;
            return (
              <Pressable
                key={meeting.id}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                onPress={() => openMeeting(meeting)}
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
                  {p ? (
                    <>
                      <StatusPill
                        value={p.availability}
                        label={`Availability: ${humanizeEnum(p.availability)}`}
                      />
                      <StatusPill
                        value={p.status}
                        label={`Attendance: ${humanizeEnum(p.status)}`}
                      />
                    </>
                  ) : null}
                </View>

                {p?.unavailableReason ? (
                  <Text variant="bodySmall" style={styles.noteLine}>
                    Reason: {humanizeEnum(p.unavailableReason)}
                    {p.availabilityNote ? ` — ${p.availabilityNote}` : ''}
                  </Text>
                ) : null}

                {meeting.status === MeetingStatus.RESCHEDULED ? (
                  <View style={styles.rescheduleNotice}>
                    <MaterialCommunityIcons
                      name="calendar-sync"
                      size={14}
                      color={palette.warningInk}
                    />
                    <Text variant="labelSmall" style={styles.rescheduleText}>
                      Rescheduled — updated slot shown above
                    </Text>
                  </View>
                ) : null}

                <View style={styles.actionRow}>
                  <Button
                    mode={pendingAck ? 'contained' : 'outlined'}
                    compact
                    onPress={() => openMeeting(meeting)}
                  >
                    {pendingAck ? 'Confirm Availability' : 'View / Update Response'}
                  </Button>
                </View>
              </Pressable>
            );
          })
        )}
      </PageScroll>

      <Portal>
        <Dialog
          visible={Boolean(selectedId)}
          onDismiss={() => setSelectedId(null)}
          style={styles.dialog}
        >
          <Dialog.Title>{activeDetail?.title ?? 'Meeting details'}</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScroll}>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              {detailQuery.isLoading ? (
                <Text style={styles.metaText}>Loading details...</Text>
              ) : activeDetail ? (
                <>
                  <Text variant="bodyMedium" style={styles.cardTitle}>
                    {formatIstSlot(activeDetail.scheduledStart, activeDetail.scheduledEnd)}
                  </Text>
                  <View style={styles.pillsRow}>
                    <StatusPill value={activeDetail.mode} />
                    <StatusPill value={activeDetail.status} />
                  </View>
                  {activeDetail.myParticipation ? (
                    <Text variant="bodySmall" style={styles.mt8}>
                      Mentor: {activeDetail.myParticipation.mentor.fullName}
                    </Text>
                  ) : null}

                  {activeDetail.rescheduleRequests.length > 0 ? (
                    <View style={styles.infoBox}>
                      <Text variant="labelLarge" style={styles.cardTitle}>
                        Reschedule updates
                      </Text>
                      {activeDetail.rescheduleRequests.map((req) => (
                        <Text key={req.id} variant="bodySmall" style={styles.metaText}>
                          {humanizeEnum(req.status)} ·{' '}
                          {formatIstSlot(req.proposedStart, req.proposedEnd)} (
                          {humanizeEnum(req.mode)}) — {req.reason}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  {canRespond ? (
                    <View style={styles.mt12}>
                      <Text variant="titleSmall" style={styles.cardTitle}>
                        Your Availability
                      </Text>
                      <Controller
                        control={control}
                        name="availability"
                        render={({ field: { value, onChange } }) => (
                          <RadioButton.Group value={value} onValueChange={onChange}>
                            <RadioButton.Item label="Available" value={AvailabilityStatus.AVAILABLE} />
                            <RadioButton.Item
                              label="Unavailable"
                              value={AvailabilityStatus.UNAVAILABLE}
                            />
                          </RadioButton.Group>
                        )}
                      />

                      {selectedAvailability === AvailabilityStatus.UNAVAILABLE ? (
                        <>
                          <Text variant="labelLarge" style={styles.mt8}>
                            Reason
                          </Text>
                          <Controller
                            control={control}
                            name="unavailableReason"
                            render={({ field: { value, onChange } }) => (
                              <View style={styles.pillsRow}>
                                {REASONS.map((r) => (
                                  <Chip
                                    key={r}
                                    selected={value === r}
                                    onPress={() => onChange(r)}
                                  >
                                    {humanizeEnum(r)}
                                  </Chip>
                                ))}
                              </View>
                            )}
                          />
                          <HelperText type="error" visible={Boolean(errors.unavailableReason)}>
                            {errors.unavailableReason?.message}
                          </HelperText>
                        </>
                      ) : null}

                      <Controller
                        control={control}
                        name="availabilityNote"
                        render={({ field: { value, onChange, onBlur } }) => (
                          <TextInput
                            label="Note (optional)"
                            mode="outlined"
                            multiline
                            value={value ?? ''}
                            onChangeText={onChange}
                            onBlur={onBlur}
                            style={styles.mt8}
                          />
                        )}
                      />
                    </View>
                  ) : (
                    <Text variant="bodySmall" style={styles.mt12}>
                      Availability responses are locked for completed, cancelled, or started
                      meetings.
                    </Text>
                  )}

                  {submitError ? (
                    <HelperText type="error" visible>
                      {submitError}
                    </HelperText>
                  ) : null}
                </>
              ) : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setSelectedId(null)}>Close</Button>
            {canRespond ? (
              <Button
                mode="contained"
                onPress={() => void onSubmit()}
                loading={ackMutation.isPending}
                disabled={ackMutation.isPending}
              >
                Save
              </Button>
            ) : null}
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
  metaText: { color: palette.inkSecondary, lineHeight: 18 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  noteLine: { color: palette.inkSecondary, marginTop: 8, lineHeight: 18 },
  rescheduleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: palette.warningBg,
    borderWidth: 1,
    borderColor: palette.warningBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rescheduleText: { color: palette.warningInk, fontWeight: '600' },
  actionRow: { marginTop: 12, alignItems: 'flex-start' },
  dialog: { backgroundColor: palette.surface, maxWidth: 520, alignSelf: 'center', width: '92%' },
  dialogScroll: { maxHeight: 420 },
  dialogContent: { paddingVertical: 8 },
  infoBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: palette.surfaceSubtle,
    gap: 4,
  },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
});
