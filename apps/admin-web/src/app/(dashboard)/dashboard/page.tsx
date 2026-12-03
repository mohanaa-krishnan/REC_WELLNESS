'use client';

import { Role } from '@rec/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  CheckCircle2,
  GitFork,
  GraduationCap,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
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
  const isHod = user?.role === Role.HOD;

  const directoryRows = [
    {
      label: 'Total Accounts',
      value: usersQuery.data?.meta.total,
      loading: usersQuery.isLoading,
      icon: Users,
      href: '/users',
    },
    {
      label: 'Students',
      value: studentsQuery.data?.meta.total,
      loading: studentsQuery.isLoading,
      icon: GraduationCap,
      href: '/users',
    },
    {
      label: 'Faculty Mentors',
      value: mentorsQuery.data?.meta.total,
      loading: mentorsQuery.isLoading,
      icon: UserCheck,
      href: '/users',
    },
    {
      label: 'Departments',
      value: departmentsQuery.data?.length,
      loading: departmentsQuery.isLoading,
      icon: Building2,
      href: '/departments',
    },
    {
      label: 'Active Allocations',
      value: allocationsQuery.data?.meta.total,
      loading: allocationsQuery.isLoading,
      icon: GitFork,
      href: '/allocations',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {isHod && user?.department ? `${user.department.code} Mentoring Overview` : 'Institutional Overview'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live meeting completion, attendance, and directory status for{' '}
            {isHod && user?.department ? user.department.name : 'all REC departments'}.
          </p>
        </div>
        <Button asChild>
          <Link href="/meetings">
            <CalendarPlus className="h-4 w-4" />
            Manage Weekly Meetings
          </Link>
        </Button>
      </div>

      {/* Unified Mentoring Metrics Bar */}
      <div className="grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(23,26,31,0.04)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-muted-foreground">Meeting Completion</div>
          {hodDashboardQuery.isLoading ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {hod ? `${hod.meetingCompletionRate}%` : '—'}
            </div>
          )}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${Math.min(100, hod?.meetingCompletionRate ?? 0)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {hod ? `${hod.completedMeetings} of ${hod.totalMeetings} meetings completed` : '—'}
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-border lg:border-l-0">
          <div className="text-xs font-medium text-muted-foreground">Attendance Rate</div>
          {hodDashboardQuery.isLoading ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {hod ? `${hod.attendanceRate}%` : '—'}
            </div>
          )}
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${Math.min(100, hod?.attendanceRate ?? 0)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            {hod
              ? `${hod.attendedParticipants} of ${hod.totalParticipants} participant slots attended`
              : '—'}
          </p>
        </div>

        <div className="p-5 sm:border-t sm:border-border lg:border-t-0">
          <div className="text-xs font-medium text-muted-foreground">Sessions Completed</div>
          {hodDashboardQuery.isLoading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">
              {hod?.sessionsCompleted ?? '—'}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Mentoring sessions closed with remarks
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-t sm:border-border lg:border-l-0 lg:border-t-0">
          <div className="text-xs font-medium text-muted-foreground">Pending Reschedules</div>
          {hodDashboardQuery.isLoading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">
                {hod?.pendingRescheduleRequests ?? '—'}
              </span>
              {(hod?.pendingRescheduleRequests ?? 0) > 0 ? (
                <Badge variant="warning">Action needed</Badge>
              ) : null}
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {(hod?.pendingRescheduleRequests ?? 0) > 0 ? (
              <Link href="/meetings" className="font-medium text-primary hover:underline">
                Review requests in Meetings
              </Link>
            ) : (
              'All reschedule requests resolved'
            )}
          </p>
        </div>
      </div>

      {/* Main two-column operational breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Mentors Without Completed Sessions</CardTitle>
              <CardDescription>
                Active faculty mentors in scope who have not completed a mentoring session yet.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/meetings">
                Meetings
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {hodDashboardQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (hod?.mentorsWithNoSessions.length ?? 0) === 0 ? (
              <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Every active mentor in your scope has completed at least one session.</span>
              </div>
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
                      <TableCell className="text-muted-foreground">{m.email}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Badge variant="neutral">{m.menteeCount}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Directory Snapshot</CardTitle>
            <CardDescription>Accounts and allocations in your scope.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              {directoryRows.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.label}
                    href={row.href}
                    className="flex items-center justify-between py-3 text-sm transition-colors hover:text-primary"
                  >
                    <span className="flex items-center gap-2.5 text-muted-foreground">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{row.label}</span>
                    </span>
                    {row.loading ? (
                      <Skeleton className="h-5 w-10" />
                    ) : (
                      <span className="font-semibold text-foreground tabular-nums">
                        {row.value ?? '—'}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
