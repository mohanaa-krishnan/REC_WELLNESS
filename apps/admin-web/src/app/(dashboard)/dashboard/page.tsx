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
  LayoutGrid,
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
    <div className="space-y-6">
      {/* Page Title Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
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
        <Button asChild className="rounded-full px-5">
          <Link href="/meetings">
            <CalendarPlus className="h-4 w-4" />
            Manage Weekly Meetings
          </Link>
        </Button>
      </div>

      {/* 12-Column Asymmetric Matte Bento Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left 8 Columns: Mentoring Summary Matte Tiles + Progress & Follow-up */}
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-[22px] border border-border bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#16151A] text-white">
                  <LayoutGrid className="h-4 w-4" />
                </span>
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Mentoring Summary
                </h2>
              </div>
              <Link
                href="/meetings"
                className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-[#E5DFD2]"
              >
                Open schedule
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* 2x2 Flat Matte Pastel Metric Tiles (Zero Glassmorphism, High-Contrast Ink) */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Link
                href="/meetings"
                className="group flex flex-col justify-between rounded-2xl border border-[#D7C4EF] bg-[#EAE0F7] p-4 transition-colors hover:bg-[#E2D3F4]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#3C145C]">
                    <CalendarCheck2 className="h-4 w-4 text-[#681C98]" />
                    Meeting Completion
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-[#3C145C]">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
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
                    {hod
                      ? `${hod.completedMeetings} of ${hod.totalMeetings} meetings completed`
                      : '—'}
                  </p>
                </div>
              </Link>

              <Link
                href="/meetings"
                className="group flex flex-col justify-between rounded-2xl border border-[#B8DEC4] bg-[#DCEEE2] p-4 transition-colors hover:bg-[#D1E8D9]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#134227]">
                    <CheckCircle2 className="h-4 w-4 text-[#1E6B3E]" />
                    Attendance Rate
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-[#134227]">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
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
                className="group flex flex-col justify-between rounded-2xl border border-[#E6CE97] bg-[#F5E6C4] p-4 transition-colors hover:bg-[#EFE0B8]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#543A07]">
                    <UserCheck className="h-4 w-4 text-[#855B0A]" />
                    Sessions Completed
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-[#543A07]">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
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
                    ? 'group flex flex-col justify-between rounded-2xl border border-[#E8BCB3] bg-[#F6DDD8] p-4 transition-colors hover:bg-[#F0D1CA]'
                    : 'group flex flex-col justify-between rounded-2xl border border-[#DFD9CC] bg-[#EFECE4] p-4 transition-colors hover:bg-[#E7E3D9]'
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
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-[#3C3845]">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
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
          </section>

          {/* Horizontal Progress Breakdown + Mentor Follow-up Table */}
          <section className="rounded-[22px] border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Weekly Mentoring Progress
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Completion benchmarks and active mentors awaiting their first completed session.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="rounded-full">
                <Link href="/meetings">
                  View Meetings
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            {/* Clean horizontal metric bars */}
            <div className="mt-5 grid gap-4 rounded-2xl bg-[#F5F2EA] p-4 sm:grid-cols-2">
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

            <div className="mt-6">
              <h3 className="mb-3 text-sm font-semibold text-foreground">
                Mentors Without Completed Sessions
              </h3>
              {hodDashboardQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ) : (hod?.mentorsWithNoSessions.length ?? 0) === 0 ? (
                <div className="flex items-center gap-3 rounded-2xl border border-[#B8DEC4] bg-[#DCEEE2] px-4 py-3.5 text-sm font-medium text-[#14472A]">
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

        {/* Right 4 Columns: Identity Card + Directory Breakdown Rail */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-[22px] border border-border bg-card p-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#681C98] text-lg font-bold text-white border-4 border-[#EAE0F7]">
              {initials(user?.fullName ?? 'REC')}
            </div>
            <h2 className="mt-3.5 text-base font-semibold tracking-tight text-foreground">
              {user?.fullName ?? 'Administrator'}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isHod && user?.department
                ? `Head of Department · ${user.department.code}`
                : 'Super Admin · REC Chennai'}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{user?.email}</p>

            {/* Circular Quick-Action Dock */}
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <Link
                href="/meetings"
                title="Meetings"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAE0F7] text-[#4B1370] transition-colors hover:bg-[#DFCEF5]"
              >
                <CalendarPlus className="h-4 w-4" />
              </Link>
              <Link
                href="/allocations"
                title="Allocations"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-[#E5DFD2]"
              >
                <GitFork className="h-4 w-4" />
              </Link>
              <Link
                href="/users"
                title="Users"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-[#E5DFD2]"
              >
                <Users className="h-4 w-4" />
              </Link>
              <Link
                href="/departments"
                title="Departments"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-[#E5DFD2]"
              >
                <Building2 className="h-4 w-4" />
              </Link>
            </div>
          </section>

          <section className="rounded-[22px] border border-border bg-card p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#16151A] text-white">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Directory Snapshot
                </h2>
                <p className="text-xs text-muted-foreground">Records in your active scope</p>
              </div>
            </div>

            <div className="divide-y divide-border">
              {directoryRows.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.label}
                    href={row.href}
                    className="group flex items-center justify-between py-3 text-sm transition-colors"
                  >
                    <span className="flex items-center gap-3 text-muted-foreground group-hover:text-foreground">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2EEE4] text-foreground group-hover:bg-[#EAE0F7] group-hover:text-[#681C98]">
                        <Icon className="h-4 w-4 shrink-0" />
                      </span>
                      <span className="font-medium">{row.label}</span>
                    </span>
                    {row.loading ? (
                      <Skeleton className="h-5 w-10 rounded-full" />
                    ) : (
                      <span className="rounded-full bg-[#F5F2EA] px-2.5 py-0.5 text-sm font-semibold text-foreground tabular-nums group-hover:bg-[#EAE0F7] group-hover:text-[#4B1370]">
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
