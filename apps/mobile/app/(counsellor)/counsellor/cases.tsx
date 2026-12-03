import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';

import { PageScroll } from '../../../src/components/PageContainer';
import { EmptyState } from '../../../src/components/ScreenState';
import { StatusPill } from '../../../src/components/StatusPill';
import { palette, radius } from '../../../src/theme';

export default function CounsellorCasesScreen(): React.JSX.Element {
  return (
    <PageScroll>
      <Text variant="headlineSmall" style={styles.title}>
        Flagged Cases
      </Text>
      <Text variant="bodySmall" style={styles.subtitle}>
        Counselling referrals and follow-up tracking across all REC departments
      </Text>

      <View style={styles.mt14}>
        <EmptyState
          icon="heart-pulse"
          title="No active counselling referrals yet"
          description="Referral intake and follow-up case management arrive in Phase 5 (Acknowledgement & Escalation). Only flagged cases referred to the Student Counselling Cell appear here."
        />
      </View>

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Case Routing Overview
      </Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <MaterialCommunityIcons name="account-heart-outline" size={20} color={palette.primary} />
          <View style={styles.flex1}>
            <Text variant="titleSmall" style={styles.itemTitle}>
              Routine &amp; Priority Referrals
            </Text>
            <Text variant="bodySmall" style={styles.metaText}>
              Mentor referrals for stress, anxiety, or emotional support enter this queue with
              department and student context.
            </Text>
          </View>
          <StatusPill value="SCHEDULED" label="Phase 5" />
        </View>
        <Divider style={styles.divider} />
        <View style={styles.row}>
          <MaterialCommunityIcons name="lock-outline" size={20} color={palette.primary} />
          <View style={styles.flex1}>
            <Text variant="titleSmall" style={styles.itemTitle}>
              Strict Access Isolation
            </Text>
            <Text variant="bodySmall" style={styles.metaText}>
              Case notes and follow-ups are isolated to authorized counselling staff and audited on
              every read and update.
            </Text>
          </View>
        </View>
      </View>
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  title: { color: palette.ink, fontWeight: '700' },
  subtitle: { color: palette.inkSecondary, marginTop: 2 },
  mt14: { marginTop: 14 },
  sectionTitle: { marginTop: 22, marginBottom: 8, color: palette.ink, fontWeight: '600' },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex1: { flex: 1 },
  itemTitle: { color: palette.ink, fontWeight: '600' },
  metaText: { color: palette.inkSecondary, marginTop: 2, lineHeight: 18 },
  divider: { marginVertical: 14, backgroundColor: palette.border },
});
