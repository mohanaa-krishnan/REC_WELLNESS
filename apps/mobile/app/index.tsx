import React from 'react';
import { ActivityIndicator, View } from 'react-native';

/** Entry route "/". The root AuthGate immediately redirects to /login or the role's home. */
export default function Index(): React.JSX.Element {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator />
    </View>
  );
}
