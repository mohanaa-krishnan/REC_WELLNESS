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
      maxWidth={840}
      refreshing={deptsQuery.isRefetching}
      onRefresh={() => void deptsQuery.refetch()}
    >
      <Text variant="headlineSmall" style={styles.greeting}>
        {user?.fullName ?? 'Counsellor'}
      </Text>
      <Text variant="bodySmall" style={styles.subtitle}>
        Student Counselling Cell · Cross-department support
      </Text>

      {/* Flat Matte Summary Tiles */}
      <View style={styles.tilesRow}>
        <View style={[styles.matteTile, styles.tileLavender]}>
          <Text style={[styles.tileLabel, { color: palette.tileLavenderInk }]}>
            Departments Covered
          </Text>
          <Text style={[styles.tileValue, { color: palette.tileLavenderInk }]}>
            {departments.length}
          </Text>
        </View>
        <View style={[styles.matteTile, styles.tileSand]}>
          <Text style={[styles.tileLabel, { color: palette.tileSandInk }]}>
            Active Referrals
          </Text>
          <Text style={[styles.tileValue, { color: palette.tileSandInk }]}>0</Text>
        </View>
      </View>

      {/* Emergency protocol panel */}
      <View style={styles.protocolBox}>
        <View style={styles.protocolRow}>
          <View style={styles.protocolBadge}>
            <MaterialCommunityIcons
              name="shield-alert-outline"
              size={18}
              color={palette.white}
            />
          </View>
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
          mode="contained"
          compact
          style={styles.mt12}
          onPress={() => router.push('/counsellor/cases')}
        >
          Open Flagged Cases
        </Button>
      </View>

      <View style={styles.bentoPanel}>
        <View style={styles.panelHeader}>
          <View style={styles.darkIconBadge}>
            <MaterialCommunityIcons name="domain" size={16} color={palette.white} />
          </View>
          <Text variant="titleMedium" style={styles.panelTitle}>
            Departments in Scope ({departments.length})
          </Text>
        </View>

        {departments.length === 0 ? (
          <EmptyState
            icon="domain"
            title="No departments configured"
            description="Departments visible to the Student Counselling Cell will appear here."
          />
        ) : (
          departments.map((dept, idx) => (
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
          ))
        )}
      </View>
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  greeting: { color: palette.ink, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { color: palette.inkSecondary, marginTop: 3 },
  flex1: { flex: 1 },
  tilesRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 12,
  },
  matteTile: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  tileLavender: {
    backgroundColor: palette.tileLavenderBg,
    borderColor: palette.tileLavenderBorder,
  },
  tileSand: {
    backgroundColor: palette.tileSandBg,
    borderColor: palette.tileSandBorder,
  },
  tileLabel: { fontSize: 12, fontWeight: '600' },
  tileValue: {
    marginTop: 6,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  protocolBox: {
    marginTop: 16,
    backgroundColor: palette.primarySoft,
    borderWidth: 1,
    borderColor: palette.primarySoftBorder,
    borderRadius: radius.xl,
    padding: 18,
  },
  protocolRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  protocolBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  protocolTitle: { color: palette.primarySoftInk, fontWeight: '700' },
  protocolBody: { color: palette.primarySoftInk, marginTop: 4, lineHeight: 19 },
  mt12: { marginTop: 14, alignSelf: 'flex-start' },
  bentoPanel: {
    marginTop: 18,
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 18,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  darkIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: palette.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: { color: palette.ink, fontWeight: '600' },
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
