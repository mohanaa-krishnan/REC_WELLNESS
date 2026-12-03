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
  acknowledgeMeeting,
  ApiError,
  getMeetingDetail,
  listMyMeetings,
} from '../../../src/api/client';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { formatIstSlot, humanizeEnum } from '../../../src/lib/format';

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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={meetingsQuery.isRefetching}
            onRefresh={() => void meetingsQuery.refetch()}
          />
        }
      >
        {meetings.length === 0 ? (
          <EmptyState
            title="No meetings scheduled"
            description="Once your department schedules a weekly mentor-mentee slot, it will appear here."
          />
        ) : (
          meetings.map((meeting) => {
            const p = meeting.myParticipation;
            return (
              <Card key={meeting.id} style={styles.card} onPress={() => openMeeting(meeting)}>
                <Card.Content>
                  <Text variant="titleMedium">{meeting.title}</Text>
                  <Text variant="bodyMedium" style={styles.mt4}>
                    {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
                  </Text>
                  <View style={styles.chips}>
                    <Chip compact>{humanizeEnum(meeting.mode)}</Chip>
                    <Chip compact>{humanizeEnum(meeting.status)}</Chip>
                    {p ? (
                      <>
                        <Chip compact>Availability: {humanizeEnum(p.availability)}</Chip>
                        <Chip compact>Attendance: {humanizeEnum(p.status)}</Chip>
                      </>
                    ) : null}
                  </View>
                  {p?.unavailableReason ? (
                    <Text variant="bodySmall" style={styles.muted}>
                      Reason: {humanizeEnum(p.unavailableReason)}
                      {p.availabilityNote ? ` — ${p.availabilityNote}` : ''}
                    </Text>
                  ) : null}
                  {meeting.status === MeetingStatus.RESCHEDULED ? (
                    <Text variant="labelSmall" style={styles.rescheduled}>
                      Rescheduled — updated time shown above
                    </Text>
                  ) : null}
                </Card.Content>
                <Card.Actions>
                  <Button onPress={() => openMeeting(meeting)}>
                    {p?.availability === AvailabilityStatus.PENDING
                      ? 'Confirm Availability'
                      : 'View / Update'}
                  </Button>
                </Card.Actions>
              </Card>
            );
          })
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={Boolean(selectedId)} onDismiss={() => setSelectedId(null)}>
          <Dialog.Title>{activeDetail?.title ?? 'Meeting details'}</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScroll}>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              {detailQuery.isLoading ? (
                <Text>Loading details...</Text>
              ) : activeDetail ? (
                <>
                  <Text variant="bodyMedium">
                    {formatIstSlot(activeDetail.scheduledStart, activeDetail.scheduledEnd)}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Mode: {humanizeEnum(activeDetail.mode)} · Status:{' '}
                    {humanizeEnum(activeDetail.status)}
                  </Text>
                  {activeDetail.myParticipation ? (
                    <Text variant="bodySmall" style={styles.muted}>
                      Mentor: {activeDetail.myParticipation.mentor.fullName}
                    </Text>
                  ) : null}

                  {activeDetail.rescheduleRequests.length > 0 ? (
                    <View style={styles.mt12}>
                      <Text variant="titleSmall">Reschedule updates</Text>
                      {activeDetail.rescheduleRequests.map((req) => (
                        <Text key={req.id} variant="bodySmall" style={styles.muted}>
                          {humanizeEnum(req.status)}:{' '}
                          {formatIstSlot(req.proposedStart, req.proposedEnd)} (
                          {humanizeEnum(req.mode)}) — {req.reason}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  {canRespond ? (
                    <View style={styles.mt12}>
                      <Text variant="titleSmall">Your Availability</Text>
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
                              <View style={styles.chips}>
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
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  card: { marginBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  muted: { opacity: 0.7, marginTop: 4 },
  rescheduled: { color: '#b45309', marginTop: 6 },
  dialogScroll: { maxHeight: 420 },
  dialogContent: { paddingVertical: 8 },
});
