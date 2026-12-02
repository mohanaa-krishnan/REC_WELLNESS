import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';

import { getMe } from '../api/client';
import { useAuth } from '../auth/AuthContext';

import { ROLE_LABELS } from './roleLabels';

/** Shared profile tab: loads GET /auth/me via TanStack Query and offers logout. */
export function ProfileScreen(): React.JSX.Element {
  const { signOut } = useAuth();
  const { data, isLoading, error } = useQuery({ queryKey: ['me'], queryFn: getMe });

  return (
    <View style={styles.container}>
      <Card>
        <Card.Content>
          {isLoading ? <ActivityIndicator /> : null}
          {error ? <Text variant="bodyMedium">Could not load profile: {error.message}</Text> : null}
          {data ? (
            <>
              <Text variant="titleLarge">{data.fullName}</Text>
              <Text variant="bodyMedium">{data.email}</Text>
              <Text variant="bodyMedium" style={styles.row}>
                Role: {ROLE_LABELS[data.role]}
              </Text>
              {data.department ? (
                <Text variant="bodyMedium">
                  Department: {data.department.name} ({data.department.code})
                </Text>
              ) : null}
              {data.studentProfile ? (
                <Text variant="bodyMedium">
                  Roll no: {data.studentProfile.rollNumber} - Year {data.studentProfile.year},
                  Section {data.studentProfile.section}
                </Text>
              ) : null}
              {data.facultyProfile ? (
                <Text variant="bodyMedium">Employee id: {data.facultyProfile.employeeId}</Text>
              ) : null}
            </>
          ) : null}
        </Card.Content>
      </Card>
      <Button mode="outlined" style={styles.logout} onPress={() => void signOut()}>
        Log out
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  row: { marginTop: 8 },
  logout: { marginTop: 24 },
});
