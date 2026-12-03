import { Stack } from 'expo-router';
import React from 'react';

export default function MentorGroupLayout(): React.JSX.Element {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="mentor" options={{ headerShown: false }} />
      <Stack.Screen
        name="meeting/[id]"
        options={{ headerShown: true, title: 'Meeting Attendance & Reschedule' }}
      />
    </Stack>
  );
}
