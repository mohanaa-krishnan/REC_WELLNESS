import React from 'react';

import { Badge, type BadgeProps } from '@/components/ui/badge';

const LABEL_OVERRIDES: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  HOD: 'HOD',
  FACULTY_MENTOR: 'Faculty Mentor',
  COUNSELLOR: 'Counsellor',
  STUDENT: 'Student',
  IN_PERSON: 'In Person',
  ONLINE: 'Online',
  ON_DUTY: 'On Duty',
  IN_PROGRESS: 'In Progress',
  AWAITING_SUMMARY: 'Awaiting Summary',
};

function formatStatusLabel(value: string): string {
  if (LABEL_OVERRIDES[value]) return LABEL_OVERRIDES[value];
  return value
    .toLowerCase()
    .split('_')
    .map((p) => (p[0] ? p[0].toUpperCase() + p.slice(1) : ''))
    .join(' ');
}

function variantForStatus(value: string): BadgeProps['variant'] {
  switch (value) {
    case 'ATTENDED':
    case 'AVAILABLE':
    case 'APPROVED':
    case 'ACTIVE':
    case 'COMPLETED':
      return 'success';
    case 'PENDING':
    case 'RESCHEDULED':
    case 'ON_DUTY':
    case 'IN_PROGRESS':
      return 'warning';
    case 'ABSENT':
    case 'UNAVAILABLE':
    case 'REJECTED':
    case 'CANCELLED':
    case 'SUSPENDED':
      return 'danger';
    case 'ONLINE':
    case 'LEAVE':
    case 'SCHEDULED':
    case 'SUPER_ADMIN':
      return 'info';
    default:
      return 'neutral';
  }
}

export function StatusBadge({
  value,
  label,
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}): React.JSX.Element {
  return (
    <Badge variant={variantForStatus(value)} className={className}>
      {label ?? formatStatusLabel(value)}
    </Badge>
  );
}
