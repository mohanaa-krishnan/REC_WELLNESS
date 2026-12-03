'use client';

import { Role } from '@rec/shared-types';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import React from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  getHodDashboard,
  listAllocations,
  listDepartments,
  listUsers,
} from '@/lib/api-client';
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

  const hodDashboardQuery = useQuery({
    queryKey: ['overview', 'hod-dashboard'],
    queryFn: () => getHodDashboard(),
  });

  const hod = hodDashboardQuery.data;

  const directoryStats = [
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

  const mentoringStats = [
    {
      label: 'Meeting Completion',
      value: hod ? `${hod.meetingCompletionRate}%` : undefined,
      loading: hodDashboardQuery.isLoading,
      description: hod
        ? `${hod.completedMeetings} of ${hod.totalMeetings} meetings completed`
        : 'Department meeting progress',
    },
    {
      label: 'Attendance Rate',
      value: hod ? `${hod.attendanceRate}%` : undefined,
      loading: hodDashboardQuery.isLoading,
      description: hod
        ? `${hod.attendedParticipants} of ${hod.totalParticipants} participant slots attended`
        : 'Recorded meeting attendance',
    },
    {
      label: 'Sessions Completed',
      value: hod?.sessionsCompleted,
      loading: hodDashboardQuery.isLoading,
      description: 'Completed mentor-mentee sessions',
    },
    {
      label: 'Pending Reschedules',
      value: hod?.pendingRescheduleRequests,
      loading: hodDashboardQuery.isLoading,
      description: 'Awaiting HOD / Super Admin decision',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">
          Live directory, allocation and mentoring metrics for{' '}
          {user?.role === Role.HOD && user.department
            ? `${user.department.name} (${user.department.code})`
            : 'all departments'}
          .
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {mentoringStats.map((stat) => (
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {directoryStats.map((stat) => (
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
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Mentors Without Completed Sessions</CardTitle>
            <CardDescription>
              Active mentors in your scope who have not completed a mentoring session yet.
            </CardDescription>
          </div>
          <Link href="/meetings" className="text-sm font-medium text-primary hover:underline">
            View Meetings →
          </Link>
        </CardHeader>
        <CardContent>
          {hodDashboardQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading mentoring metrics...</p>
          ) : (hod?.mentorsWithNoSessions.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">
              All active mentors have completed at least one session.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mentor</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Active Mentees</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {hod?.mentorsWithNoSessions.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">{m.fullName}</TableCell>
                    <TableCell>{m.email}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="secondary">{m.menteeCount}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
