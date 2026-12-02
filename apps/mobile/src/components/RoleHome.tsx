import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { useAuth } from '../auth/AuthContext';

import { ROLE_LABELS } from './roleLabels';

interface Props {
  blurb: string;
}

/** Role-specific placeholder home: greets the user by name and role. */
export function RoleHome({ blurb }: Props): React.JSX.Element {
  const { user } = useAuth();
  if (!user) {
    return <View />;
  }
  return (
    <View style={styles.container}>
      <Card>
        <Card.Content>
          <Text variant="headlineSmall">Welcome, {user.fullName}</Text>
          <Text variant="titleMedium" style={styles.role}>
            {ROLE_LABELS[user.role]}
          </Text>
          <Text variant="bodyMedium" style={styles.blurb}>
            {blurb}
          </Text>
        </Card.Content>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  role: { marginTop: 4, opacity: 0.8 },
  blurb: { marginTop: 16 },
});
