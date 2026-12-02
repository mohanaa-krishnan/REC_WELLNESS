import React from 'react';

import { RoleTabs, type TabDef } from '../../../src/components/RoleTabs';

const TABS: TabDef[] = [
  { name: 'index', title: 'Home', icon: 'home-outline' },
  { name: 'cases', title: 'Cases', icon: 'heart-pulse' },
  { name: 'profile', title: 'Profile', icon: 'account-circle-outline' },
];

export default function CounsellorTabsLayout(): React.JSX.Element {
  return <RoleTabs tabs={TABS} />;
}
