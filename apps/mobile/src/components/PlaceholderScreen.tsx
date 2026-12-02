import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';

interface Props {
  title: string;
  description: string;
}

/** Screen shell for features that are intentionally not built yet (no meeting/AI features in the base). */
export function PlaceholderScreen({ title, description }: Props): React.JSX.Element {
  return (
    <View style={styles.container}>
      <Card>
        <Card.Content>
          <Text variant="titleLarge">{title}</Text>
          <Text variant="bodyMedium" style={styles.body}>
            {description}
          </Text>
          <Text variant="labelSmall" style={styles.note}>
            Placeholder - this feature arrives in a later phase.
          </Text>
        </Card.Content>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  body: { marginTop: 8 },
  note: { marginTop: 16, opacity: 0.6 },
});
