import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';

import { getMe } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { palette, radius } from '../theme';

import { PageScroll } from './PageContainer';
import { ROLE_LABELS } from './roleLabels';
import { ErrorState, LoadingState } from './ScreenState';
import { StatusPill } from './StatusPill';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return (parts[0]?.[0] ?? 'U').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

function DetailRow({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <View style={styles.detailRow}>
      <Text variant="bodySmall" style={styles.detailLabel}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={styles.detailValue}>
        {value}
      </Text>
    </View>
  );
}

/** Shared profile tab across Student, Mentor, and Counsellor roles. */
export function ProfileScreen(): React.JSX.Element {
  const { signOut } = useAuth();
  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
  });

  if (isLoading) {
    return <LoadingState message="Loading your profile..." />;
  }

  if (error || !data) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  return (
    <PageScroll maxWidth={680} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={styles.headerCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(data.fullName)}</Text>
        </View>
        <Text variant="titleLarge" style={styles.name}>
          {data.fullName}
        </Text>
        <Text variant="bodySmall" style={styles.email}>
          {data.email}
        </Text>
        <View style={styles.badgeWrap}>
          <StatusPill value={data.role} label={ROLE_LABELS[data.role]} />
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.panelHeader}>
          <View style={styles.darkIconBadge}>
            <MaterialCommunityIcons name="card-account-details-outline" size={16} color={palette.white} />
          </View>
          <Text variant="titleMedium" style={styles.panelTitle}>
            Detailed Information
          </Text>
        </View>

        <DetailRow label="Institution" value="Rajalakshmi Engineering College" />
        <Divider style={styles.divider} />
        <DetailRow label="Role" value={ROLE_LABELS[data.role]} />
        {data.department ? (
          <>
            <Divider style={styles.divider} />
            <DetailRow
              label="Department"
              value={`${data.department.name} (${data.department.code})`}
            />
          </>
        ) : null}
        {data.studentProfile ? (
          <>
            <Divider style={styles.divider} />
            <DetailRow label="Roll Number" value={data.studentProfile.rollNumber} />
            <Divider style={styles.divider} />
            <DetailRow
              label="Academic Class"
              value={`Year ${data.studentProfile.year} · Section ${data.studentProfile.section}`}
            />
          </>
        ) : null}
        {data.facultyProfile ? (
          <>
            <Divider style={styles.divider} />
            <DetailRow label="Employee ID" value={data.facultyProfile.employeeId} />
            {data.facultyProfile.designation ? (
              <>
                <Divider style={styles.divider} />
                <DetailRow label="Designation" value={data.facultyProfile.designation} />
              </>
            ) : null}
          </>
        ) : null}
      </View>

      <Button
        mode="outlined"
        icon="logout"
        textColor={palette.dangerInk}
        style={styles.logout}
        onPress={() => void signOut()}
      >
        Sign out
      </Button>
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: palette.border,
    paddingVertical: 26,
    paddingHorizontal: 20,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: palette.primary,
    borderWidth: 4,
    borderColor: palette.tileLavenderBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: palette.white,
  },
  name: { color: palette.ink, fontWeight: '700', marginTop: 12 },
  email: { color: palette.inkSecondary, marginTop: 3 },
  badgeWrap: { marginTop: 10 },
  card: {
    marginTop: 16,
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
    marginBottom: 8,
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
  detailRow: {
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: { color: palette.inkSecondary },
  detailValue: { color: palette.ink, fontWeight: '500', textAlign: 'right', flexShrink: 1 },
  divider: { backgroundColor: palette.border },
  logout: {
    marginTop: 20,
    borderColor: palette.dangerBorder,
    backgroundColor: palette.surface,
    borderRadius: radius.md,
  },
});
