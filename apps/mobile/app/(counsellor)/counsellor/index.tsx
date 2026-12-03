import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';

import { listDepartments } from '../../../src/api/client';
import { useAuth } from '../../../src/auth/AuthContext';
import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState, ErrorState, LoadingState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { palette, radius } from '../../../src/theme';

export default function CounsellorHomeScreen(): React.JSX.Element {
  const { user } = useAuth();
  const router = useRouter();

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: listDepartments,
  });

  if (deptsQuery.isLoading) {
    return <LoadingState message="Loading counsellor workspace..." />;
  }

  if (deptsQuery.error) {
    return <ErrorState error={deptsQuery.error} onRetry={() => void deptsQuery.refetch()} />;
  }

  const departments = deptsQuery.data ?? [];

  return (
    <PageScroll
      refreshing={deptsQuery.isRefetching}
      onRefresh={() => void deptsQuery.refetch()}
    >
      <Text variant="headlineSmall" style={styles.greeting}>
        Welcome, {user?.fullName ?? 'Counsellor'}
      </Text>
      <Text variant="bodySmall" style={styles.subtitle}>
        Student Counselling Cell · Cross-department support
      </Text>

      {/* Summary strip */}
      <View style={styles.metricsStrip}>
        <View style={styles.metricCell}>
          <Text variant="labelSmall" style={styles.metricLabel}>
            Departments Covered
          </Text>
          <Text variant="headlineSmall" style={styles.metricValue}>
            {departments.length}
          </Text>
        </View>
        <View style={[styles.metricCell, styles.metricDivider]}>
          <Text variant="labelSmall" style={styles.metricLabel}>
            Active Referrals
          </Text>
          <Text variant="headlineSmall" style={styles.metricValue}>
            0
          </Text>
        </View>
      </View>

      {/* Emergency protocol card */}
      <View style={styles.protocolBox}>
        <View style={styles.protocolRow}>
          <MaterialCommunityIcons
            name="shield-alert-outline"
            size={20}
            color={palette.primary}
          />
          <View style={styles.flex1}>
            <Text variant="titleSmall" style={styles.protocolTitle}>
              Confidential Referral &amp; Safety Protocol
            </Text>
            <Text variant="bodySmall" style={styles.protocolBody}>
              Mild-to-moderate psychological referrals route to the Student Counselling Cell. Any
              immediate-risk concern involving self-harm follows REC&apos;s direct escalation
              procedure with the Dean of Student Affairs.
            </Text>
          </View>
        </View>
        <Button
          mode="outlined"
          compact
          style={styles.mt10}
          onPress={() => router.push('/counsellor/cases')}
        >
          Open Flagged Cases
        </Button>
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Departments in Scope ({departments.length})
      </Text>
      {departments.length === 0 ? (
        <EmptyState
          icon="domain"
          title="No departments configured"
          description="Departments visible to the Student Counselling Cell will appear here."
        />
      ) : (
        <View style={styles.card}>
          {departments.map((dept, idx) => (
            <View key={dept.id}>
              {idx > 0 ? <Divider style={styles.divider} /> : null}
              <View style={styles.deptRow}>
                <View style={styles.flex1}>
                  <Text variant="titleSmall" style={styles.cardTitle}>
                    {dept.name}
                  </Text>
                  <Text variant="bodySmall" style={styles.metaText}>
                    {dept.hod ? `HOD: ${dept.hod.fullName}` : 'HOD unassigned'}
                  </Text>
                </View>
                <StatusPill value="NEUTRAL" label={dept.code} />
              </View>
            </View>
          ))}
        </View>
      )}
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  greeting: { color: palette.ink, fontWeight: '700' },
  subtitle: { color: palette.inkSecondary, marginTop: 2 },
  sectionTitle: { marginTop: 22, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  flex1: { flex: 1 },
  metricsStrip: {
    marginTop: 14,
    flexDirection: 'row',
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    overflow: 'hidden',
  },
  metricCell: { flex: 1, paddingVertical: 14, paddingHorizontal: 16 },
  metricDivider: { borderLeftWidth: 1, borderLeftColor: palette.border },
  metricLabel: { color: palette.inkSecondary },
  metricValue: { color: palette.ink, fontWeight: '700', marginTop: 2 },
  protocolBox: {
    marginTop: 14,
    backgroundColor: palette.primarySoft,
    borderWidth: 1,
    borderColor: '#C5DFDD',
    borderRadius: radius.lg,
    padding: 15,
  },
  protocolRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  protocolTitle: { color: palette.primarySoftInk, fontWeight: '700' },
  protocolBody: { color: palette.primarySoftInk, marginTop: 3, lineHeight: 18 },
  mt10: { marginTop: 12, alignSelf: 'flex-start', backgroundColor: palette.surface },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: 16,
  },
  deptRow: {
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: { color: palette.ink, fontWeight: '600' },
  metaText: { color: palette.inkSecondary, marginTop: 2 },
  divider: { backgroundColor: palette.border },
});
