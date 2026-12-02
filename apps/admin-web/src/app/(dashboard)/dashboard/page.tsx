'use client';

import { Role } from '@rec/shared-types';
import { useQuery } from '@tanstack/react-query';
import React from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { listAllocations, listDepartments, listUsers } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function OverviewPage(): React.JSX.Element {
  const { user } = useAuth();

  const usersQuery = useQuery({
    queryKey: ['overview', 'users'],
    queryFn: () => listUsers({ page: 1, pageSize: 1 }),
  });

  const studentsQuery = useQuery({
    queryKey: ['overview', 'students'],
    queryFn: () => listUsers({ page: 1, pageSize: 1, role: Role.STUDENT }),
  });

  const mentorsQuery = useQuery({
    queryKey: ['overview', 'mentors'],
    queryFn: () => listUsers({ page: 1, pageSize: 1, role: Role.FACULTY_MENTOR }),
  });

  const departmentsQuery = useQuery({
    queryKey: ['overview', 'departments'],
    queryFn: listDepartments,
  });

  const allocationsQuery = useQuery({
    queryKey: ['overview', 'allocations'],
    queryFn: () => listAllocations({ page: 1, pageSize: 1, isActive: true }),
  });

  const stats = [
    {
      label: 'Total Users',
      value: usersQuery.data?.meta.total,
      loading: usersQuery.isLoading,
      description: 'Accounts visible in your scope',
    },
    {
      label: 'Students',
      value: studentsQuery.data?.meta.total,
      loading: studentsQuery.isLoading,
      description: 'Active and inactive student records',
    },
    {
      label: 'Faculty Mentors',
      value: mentorsQuery.data?.meta.total,
      loading: mentorsQuery.isLoading,
      description: 'Mentors in your scope',
    },
    {
      label: 'Departments',
      value: departmentsQuery.data?.length,
      loading: departmentsQuery.isLoading,
      description: user?.role === Role.HOD ? 'Your department' : 'Across REC',
    },
    {
      label: 'Active Allocations',
      value: allocationsQuery.data?.meta.total,
      loading: allocationsQuery.isLoading,
      description: 'Current mentor-mentee pairings',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">
          Live directory and allocation counts for{' '}
          {user?.role === Role.HOD && user.department
            ? `${user.department.name} (${user.department.code})`
            : 'all departments'}
          .
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-3xl">
                {stat.loading ? '...' : (stat.value ?? '—')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Analytics &amp; Trends</CardTitle>
          <CardDescription>
            Attendance completion, weekly session summaries and escalation charts (Recharts) will be
            connected in Phases 3 and 5.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
