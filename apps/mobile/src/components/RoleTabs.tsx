import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import { palette } from '../theme';

import type { IconName } from './icons';

export interface TabDef {
  name: string;
  title: string;
  icon: IconName;
}

/** Renders a clean flat bottom-tab navigator themed to REC Royal Purple + Warm Linen. */
export function RoleTabs({ tabs }: { tabs: TabDef[] }): React.JSX.Element {
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: 'center',
        headerStyle: {
          backgroundColor: palette.surface,
          borderBottomWidth: 1,
          borderBottomColor: palette.border,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTitleStyle: {
          color: palette.ink,
          fontSize: 16,
          fontWeight: '600',
        },
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.inkMuted,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopWidth: 1,
          borderTopColor: palette.border,
          height: 62,
          paddingBottom: 7,
          paddingTop: 7,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            headerTitle: tab.name === 'index' ? 'REC Student Wellness' : tab.title,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name={tab.icon} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
