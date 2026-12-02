import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import type { IconName } from './icons';

export interface TabDef {
  name: string;
  title: string;
  icon: IconName;
}

/** Renders a bottom-tab navigator for a role. Tab `name` must match a file in the same folder. */
export function RoleTabs({ tabs }: { tabs: TabDef[] }): React.JSX.Element {
  return (
    <Tabs screenOptions={{ headerTitleAlign: 'center' }}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name={tab.icon} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
