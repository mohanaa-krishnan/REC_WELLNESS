import React from 'react';

import { RoleTabs, type TabDef } from '../../../src/components/RoleTabs';

const TABS: TabDef[] = [
  { name: 'index', title: 'Home', icon: 'home-outline' },
  { name: 'mentees', title: 'Mentees', icon: 'account-group-outline' },
  { name: 'sessions', title: 'Sessions', icon: 'clipboard-text-outline' },
  { name: 'profile', title: 'Profile', icon: 'account-circle-outline' },
];

export default function MentorTabsLayout(): React.JSX.Element {
  return <RoleTabs tabs={TABS} />;
}
