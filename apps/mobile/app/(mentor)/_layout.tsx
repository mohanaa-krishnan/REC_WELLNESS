import { Stack } from 'expo-router';
import React from 'react';

import { palette } from '../../src/theme';

export default function MentorGroupLayout(): React.JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: palette.surface },
        headerTintColor: palette.primary,
        headerTitleStyle: { color: palette.ink, fontSize: 16, fontWeight: '600' },
      }}
    >
      <Stack.Screen name="mentor" options={{ headerShown: false }} />
      <Stack.Screen
        name="meeting/[id]"
        options={{ headerShown: true, title: 'Meeting Attendance & Reschedule' }}
      />
    </Stack>
  );
}
