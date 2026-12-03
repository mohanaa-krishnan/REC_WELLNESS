'use client';

import { Role } from '@rec/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  GitFork,
  GraduationCap,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return (parts[0]?.[0] ?? 'U').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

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

  const pendingReschedules = hod?.pendingRescheduleRequests ?? 0;
  const completionPct = Math.min(100, hod?.meetingCompletionRate ?? 0);
  const attendancePct = Math.min(100, hod?.attendanceRate ?? 0);

  return (
    <div className="flex w-full flex-1 flex-col">
      {/* Full-width page header strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-card px-6 py-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {isHod && user?.department
              ? `${user.department.code} Mentoring Overview`
              : 'Institutional Overview'}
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

      {/* Full-breadth edge-to-edge 4-column flat matte KPI band (zero floating boxes) */}
      <div className="grid w-full divide-y divide-border border-b border-border sm:grid-cols-2 sm:divide-y-0 sm:divide-x xl:grid-cols-4">
        <Link
          href="/meetings"
          className="group flex flex-col justify-between bg-[#EAE0F7] px-6 py-5 transition-colors hover:bg-[#E2D3F4]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-[#3C145C]">
              <CalendarCheck2 className="h-4 w-4 text-[#681C98]" />
              Meeting Completion
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#4D246E] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-4">
            {hodDashboardQuery.isLoading ? (
              <Skeleton className="h-8 w-20 bg-[#D7C4EF]" />
            ) : (
              <div className="text-3xl font-bold tracking-tight text-[#1E0A2E] tabular-nums">
                {hod ? `${hod.meetingCompletionRate}%` : '—'}
              </div>
            )}
            <p className="mt-1 text-xs font-medium text-[#4D246E] tabular-nums">
              {hod ? `${hod.completedMeetings} of ${hod.totalMeetings} meetings completed` : '—'}
            </p>
          </div>
        </Link>

        <Link
          href="/meetings"
          className="group flex flex-col justify-between bg-[#DCEEE2] px-6 py-5 transition-colors hover:bg-[#D1E8D9]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-[#134227]">
              <CheckCircle2 className="h-4 w-4 text-[#1E6B3E]" />
              Attendance Rate
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#1D5233] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-4">
            {hodDashboardQuery.isLoading ? (
              <Skeleton className="h-8 w-20 bg-[#B8DEC4]" />
            ) : (
              <div className="text-3xl font-bold tracking-tight text-[#0D2E1B] tabular-nums">
                {hod ? `${hod.attendanceRate}%` : '—'}
              </div>
            )}
            <p className="mt-1 text-xs font-medium text-[#1D5233] tabular-nums">
              {hod
                ? `${hod.attendedParticipants} of ${hod.totalParticipants} participant slots attended`
                : '—'}
            </p>
          </div>
        </Link>

        <Link
          href="/meetings"
          className="group flex flex-col justify-between border-t border-border bg-[#F5E6C4] px-6 py-5 transition-colors hover:bg-[#EFE0B8] xl:border-t-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-[#543A07]">
              <UserCheck className="h-4 w-4 text-[#855B0A]" />
              Sessions Completed
            </span>
            <ArrowUpRight className="h-4 w-4 text-[#6B4A0B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <div className="mt-4">
            {hodDashboardQuery.isLoading ? (
              <Skeleton className="h-8 w-16 bg-[#E6CE97]" />
            ) : (
              <div className="text-3xl font-bold tracking-tight text-[#332204] tabular-nums">
                {hod?.sessionsCompleted ?? '—'}
              </div>
            )}
            <p className="mt-1 text-xs font-medium text-[#6B4A0B]">
              Mentoring sessions closed with remarks
            </p>
          </div>
        </Link>

        <Link
          href="/meetings"
          className={
            pendingReschedules > 0
              ? 'group flex flex-col justify-between border-t border-border bg-[#F6DDD8] px-6 py-5 transition-colors hover:bg-[#F0D1CA] xl:border-t-0'
              : 'group flex flex-col justify-between border-t border-border bg-[#EFECE4] px-6 py-5 transition-colors hover:bg-[#E7E3D9] xl:border-t-0'
          }
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={
                pendingReschedules > 0
                  ? 'flex items-center gap-2 text-xs font-semibold text-[#6E1D15]'
                  : 'flex items-center gap-2 text-xs font-semibold text-[#3C3845]'
              }
            >
              <Clock3 className="h-4 w-4" />
              Pending Reschedules
            </span>
            {pendingReschedules > 0 ? (
              <Badge variant="danger">Action needed</Badge>
            ) : (
              <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            )}
          </div>
          <div className="mt-4">
            {hodDashboardQuery.isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div
                className={
                  pendingReschedules > 0
                    ? 'text-3xl font-bold tracking-tight text-[#4D120C] tabular-nums'
                    : 'text-3xl font-bold tracking-tight text-foreground tabular-nums'
                }
              >
                {hod?.pendingRescheduleRequests ?? '—'}
              </div>
            )}
            <p
              className={
                pendingReschedules > 0
                  ? 'mt-1 text-xs font-medium text-[#7A2319]'
                  : 'mt-1 text-xs font-medium text-muted-foreground'
              }
            >
              {pendingReschedules > 0
                ? 'Review reschedule requests in Meetings'
                : 'All reschedule requests resolved'}
            </p>
          </div>
        </Link>
      </div>

      {/* Full-length, full-breadth split operational grid filling remaining screen height */}
      <div className="grid w-full flex-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left 8 Columns: Full-bleed progress benchmarks + Mentor follow-up table */}
        <div className="flex flex-col divide-y divide-border lg:col-span-8">
          <section className="bg-background/60 px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Weekly Mentoring Progress
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Completion benchmarks across your active scope.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/meetings">
                  View Meetings
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              <div>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-foreground">Meetings Completed</span>
                  <span className="font-semibold text-[#681C98] tabular-nums">
                    {hod ? `${completionPct}%` : '—'}
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E6E0D3]">
                  <div
                    className="h-full rounded-full bg-[#681C98] transition-all duration-300"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-foreground">Student Attendance</span>
                  <span className="font-semibold text-[#1E6B3E] tabular-nums">
                    {hod ? `${attendancePct}%` : '—'}
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E6E0D3]">
                  <div
                    className="h-full rounded-full bg-[#247A48] transition-all duration-300"
                    style={{ width: `${attendancePct}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="flex flex-1 flex-col bg-card">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Mentors Without Completed Sessions
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Active faculty mentors in scope who have not completed a mentoring session yet.
              </p>
            </div>

            <div className="flex-1">
              {hodDashboardQuery.isLoading ? (
                <div className="space-y-3 p-6">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (hod?.mentorsWithNoSessions.length ?? 0) === 0 ? (
                <div className="flex items-center gap-3 border-b border-[#B8DEC4] bg-[#DCEEE2] px-6 py-4 text-sm font-medium text-[#14472A]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1E6B3E]" />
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
                        <TableCell className="font-medium text-foreground">{m.fullName}</TableCell>
                        <TableCell className="text-muted-foreground">{m.email}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          <Badge variant="info">{m.menteeCount}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Flush full-height Account Scope + Directory Snapshot rail */}
        <div className="flex flex-col divide-y divide-border bg-[#FAF8F3] lg:col-span-4">
          <section className="px-6 py-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-[#EAE0F7] bg-[#681C98] text-base font-bold text-white">
                {initials(user?.fullName ?? 'REC')}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold tracking-tight text-foreground">
                  {user?.fullName ?? 'Administrator'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {isHod && user?.department
                    ? `Head of Department · ${user.department.code}`
                    : 'Super Admin · REC Chennai'}
                </p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <Link
                href="/meetings"
                className="flex items-center justify-center gap-2 border border-[#D7C4EF] bg-[#EAE0F7] px-3 py-2 text-xs font-semibold text-[#4B1370] transition-colors hover:bg-[#DFCEF5]"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Meetings
              </Link>
              <Link
                href="/allocations"
                className="flex items-center justify-center gap-2 border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
              >
                <GitFork className="h-3.5 w-3.5" />
                Allocations
              </Link>
              <Link
                href="/users"
                className="flex items-center justify-center gap-2 border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
              >
                <Users className="h-3.5 w-3.5" />
                Users
              </Link>
              <Link
                href="/departments"
                className="flex items-center justify-center gap-2 border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
              >
                <Building2 className="h-3.5 w-3.5" />
                Departments
              </Link>
            </div>
          </section>

          <section className="flex flex-1 flex-col">
            <div className="border-b border-border px-6 py-4">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Directory Snapshot
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Accounts and allocations in your active scope.
              </p>
            </div>

            <div className="divide-y divide-border">
              {directoryRows.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.label}
                    href={row.href}
                    className="group flex items-center justify-between px-6 py-3.5 text-sm transition-colors hover:bg-[#F2EEE4]"
                  >
                    <span className="flex items-center gap-3 text-muted-foreground group-hover:text-foreground">
                      <Icon className="h-4 w-4 shrink-0 text-[#681C98]" />
                      <span className="font-medium">{row.label}</span>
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
          </section>
        </div>
      </div>
    </div>
  );
}
