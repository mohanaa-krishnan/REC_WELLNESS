import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Text } from 'react-native-paper';

import { getMeetingDetail, listMyAllocations, listMyMeetings } from '../../../src/api/client';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { formatIstDate, formatIstSlot, humanizeEnum } from '../../../src/lib/format';
import { palette, radius } from '../../../src/theme';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return (parts[0]?.[0] ?? 'S').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export default function MentorMenteesScreen(): React.JSX.Element {
  const router = useRouter();
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);

  const allocationsQuery = useQuery({
    queryKey: ['allocations', 'my'],
    queryFn: listMyAllocations,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', 'my'],
    queryFn: listMyMeetings,
  });

  useEffect(() => {
    const first = meetingsQuery.data?.[0];
    if (!selectedMeetingId && first) {
      setSelectedMeetingId(first.id);
    }
  }, [meetingsQuery.data, selectedMeetingId]);

  const detailQuery = useQuery({
    queryKey: ['meetings', selectedMeetingId],
    queryFn: () => getMeetingDetail(selectedMeetingId!),
    enabled: Boolean(selectedMeetingId),
  });

  const handleRefresh = () => {
    void allocationsQuery.refetch();
    void meetingsQuery.refetch();
    if (selectedMeetingId) {
      void detailQuery.refetch();
    }
  };

  if (allocationsQuery.isLoading || meetingsQuery.isLoading) {
    return <LoadingState message="Loading your mentees..." />;
  }

  const err = allocationsQuery.error ?? meetingsQuery.error ?? detailQuery.error;
  if (err) {
    return <ErrorState error={err} onRetry={handleRefresh} />;
  }

  const allocations = allocationsQuery.data?.items ?? [];
  const meetings = meetingsQuery.data ?? [];
  const participantByStudent = new Map(
    (detailQuery.data?.participants ?? []).map((p) => [p.studentId, p]),
  );

  return (
    <PageScroll
      refreshing={
        allocationsQuery.isRefetching || meetingsQuery.isRefetching || detailQuery.isRefetching
      }
      onRefresh={handleRefresh}
    >
      {meetings.length > 0 ? (
        <View style={styles.selectorBox}>
          <Text variant="labelLarge" style={styles.selectorLabel}>
            Meeting roster
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipsRow}>
              {meetings.map((m) => (
                <Chip
                  key={m.id}
                  selected={m.id === selectedMeetingId}
                  onPress={() => setSelectedMeetingId(m.id)}
                >
                  {formatIstDate(m.scheduledStart)}
                </Chip>
              ))}
            </View>
          </ScrollView>
          {detailQuery.data ? (
            <View style={styles.meetingBar}>
              <View style={styles.flex1}>
                <Text variant="titleSmall" style={styles.cardTitle}>
                  {detailQuery.data.title}
                </Text>
                <View style={styles.metaRow}>
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={14}
                    color={palette.inkSecondary}
                  />
                  <Text variant="bodySmall" style={styles.metaText}>
                    {formatIstSlot(detailQuery.data.scheduledStart, detailQuery.data.scheduledEnd)}
                  </Text>
                </View>
              </View>
              <Button
                compact
                mode="outlined"
                onPress={() => router.push(`/meeting/${detailQuery.data!.id}`)}
              >
                Attendance
              </Button>
            </View>
          ) : null}
        </View>
      ) : null}

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Assigned Mentees ({allocations.length})
      </Text>

      {allocations.length === 0 ? (
        <EmptyState
          icon="account-group-outline"
          title="No active mentees"
          description="Mentees allocated to you by your HOD will appear here."
        />
      ) : (
        allocations.map((allocation) => {
          const p = participantByStudent.get(allocation.studentId);
          return (
            <View key={allocation.id} style={styles.card}>
              <View style={styles.menteeHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(allocation.student.fullName)}</Text>
                </View>
                <View style={styles.flex1}>
                  <Text variant="titleSmall" style={styles.cardTitle}>
                    {allocation.student.fullName}
                  </Text>
                  <Text variant="bodySmall" style={styles.metaText}>
                    {p?.student.rollNumber ? `${p.student.rollNumber} · ` : ''}
                    {allocation.student.email}
                  </Text>
                </View>
              </View>

              <View style={styles.pillsRow}>
                <StatusPill value="NEUTRAL" label={`AY ${allocation.academicYear}`} />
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
                ) : (
                  <StatusPill value="NEUTRAL" label="Not in selected meeting" />
                )}
              </View>

              {p?.unavailableReason ? (
                <Text variant="bodySmall" style={styles.noteLine}>
                  Unavailable ({humanizeEnum(p.unavailableReason)})
                  {p.availabilityNote ? `: ${p.availabilityNote}` : ''}
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  selectorBox: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 14,
  },
  selectorLabel: { color: palette.ink, fontWeight: '600', marginBottom: 8 },
  chipsRow: { flexDirection: 'row', gap: 8 },
  meetingBar: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  flex1: { flex: 1 },
  sectionTitle: { marginTop: 20, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 14,
    marginBottom: 10,
  },
  menteeHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '700', color: palette.primarySoftInk },
  cardTitle: { color: palette.ink, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  metaText: { color: palette.inkSecondary },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  noteLine: { color: palette.dangerInk, marginTop: 8, lineHeight: 18 },
});
