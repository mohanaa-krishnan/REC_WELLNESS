import React from 'react';

import { RoleTabs, type TabDef } from '../../../src/components/RoleTabs';

const TABS: TabDef[] = [
  { name: 'index', title: 'Home', icon: 'home-outline' },
  { name: 'schedule', title: 'Schedule', icon: 'calendar-clock-outline' },
  { name: 'sessions', title: 'Sessions', icon: 'account-voice' },
  { name: 'summary', title: 'Summary', icon: 'file-document-check-outline' },
  { name: 'profile', title: 'Profile', icon: 'account-circle-outline' },
];

export default function StudentTabsLayout(): React.JSX.Element {
  return <RoleTabs tabs={TABS} />;
}
