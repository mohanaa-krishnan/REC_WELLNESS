'use client';

import { MeetingMode, MeetingStatus, Role } from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CalendarDays, CalendarPlus, CheckCircle2, X } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';

import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError, createMeeting, listDepartments, listMeetings } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatIstSlot, istDateTimeToUtcIso, weekStartUtcIso } from '@/lib/format';

const PAGE_SIZE = 10;

function todayIstDateString(): string {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return nowIst.toISOString().slice(0, 10);
}

export default function MeetingsPage(): React.JSX.Element {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isHod = user?.role === Role.HOD;

  const [page, setPage] = useState(1);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<MeetingStatus | ''>('');
  const [weekDateFilter, setWeekDateFilter] = useState('');

  // Create meeting dialog state
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [dateStr, setDateStr] = useState(todayIstDateString);
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('16:00');
  const [mode, setMode] = useState<MeetingMode>(MeetingMode.IN_PERSON);
  const [formError, setFormError] = useState<string | null>(null);
  const [createNotice, setCreateNotice] = useState<{ kind: 'success' | 'warning'; text: string } | null>(null);

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: listDepartments,
  });

  const meetingsQuery = useQuery({
    queryKey: ['meetings', { page, departmentFilter, statusFilter, weekDateFilter }],
    queryFn: () =>
      listMeetings({
        page,
        pageSize: PAGE_SIZE,
        departmentId: isHod ? undefined : departmentFilter || undefined,
        status: statusFilter,
        weekStart: weekDateFilter ? weekStartUtcIso(weekDateFilter) : undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: createMeeting,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setOpen(false);
      setTitle('');
      setFormError(null);
      if (created.unallocatedStudentCount > 0) {
        setCreateNotice({
          kind: 'warning',
          text: `Meeting created with ${created.participantCount} participant(s). ${created.unallocatedStudentCount} active student(s) in this department had no active mentor allocation and were excluded.`,
        });
      } else {
        setCreateNotice({
          kind: 'success',
          text: `Meeting created with ${created.participantCount} active allocated participant(s).`,
        });
      }
    },
    onError: (err) => {
      setFormError(
        err instanceof ApiError
          ? (err.details?.join(' ') ?? err.message)
          : 'Failed to create meeting.',
      );
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const chosenDept = isHod ? (user?.departmentId ?? undefined) : departmentId || undefined;
    if (!chosenDept) {
      setFormError('Please select a department.');
      return;
    }
    const scheduledStart = istDateTimeToUtcIso(dateStr, startTime);
    const scheduledEnd = istDateTimeToUtcIso(dateStr, endTime);
    if (new Date(scheduledEnd).getTime() <= new Date(scheduledStart).getTime()) {
      setFormError('End time must be after start time.');
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      departmentId: chosenDept,
      weekStart: weekStartUtcIso(dateStr),
      scheduledStart,
      scheduledEnd,
      mode,
    });
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Weekly Meetings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schedule two-hour department mentor-mentee slots, monitor attendance, and review
            reschedule requests.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <CalendarPlus className="h-4 w-4" />
              Create Meeting
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Schedule Weekly Meeting</DialogTitle>
              <DialogDescription>
                Active students with an active mentor allocation in the selected department are
                added automatically. Times are entered in IST.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="m-title">Title</Label>
                <Input
                  id="m-title"
                  required
                  placeholder="CSE Weekly Mentor-Mentee Meeting"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {!isHod ? (
                <div className="space-y-1.5">
                  <Label htmlFor="m-dept">Department</Label>
                  <Select
                    id="m-dept"
                    required
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                  >
                    <option value="">Select department</option>
                    {departmentsQuery.data?.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
                  Department scope: <span className="font-medium text-foreground">{user?.department?.name ?? 'Own department'}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="m-date">Date (IST)</Label>
                  <Input
                    id="m-date"
                    type="date"
                    required
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-start">Start (IST)</Label>
                  <Input
                    id="m-start"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-end">End (IST)</Label>
                  <Input
                    id="m-end"
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="m-mode">Mode</Label>
                <Select
                  id="m-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as MeetingMode)}
                >
                  <option value={MeetingMode.IN_PERSON}>In Person</option>
                  <option value={MeetingMode.ONLINE}>Online</option>
                </Select>
              </div>

              {formError ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Meeting'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {createNotice ? (
        <div
          className={
            createNotice.kind === 'warning'
              ? 'flex items-start justify-between gap-3 border-t border-[#E6CE97] bg-[#F5E6C4] px-6 py-3 text-sm text-[#543A07]'
              : 'flex items-start justify-between gap-3 border-t border-[#B8DEC4] bg-[#DCEEE2] px-6 py-3 text-sm text-[#14472A]'
          }
        >
          <div className="flex items-start gap-2.5">
            {createNotice.kind === 'warning' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{createNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setCreateNotice(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="week-filter" className="text-xs text-muted-foreground">
                Week of
              </Label>
              <Input
                id="week-filter"
                type="date"
                className="w-40"
                value={weekDateFilter}
                onChange={(e) => {
                  setWeekDateFilter(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            {!isHod ? (
              <Select
                className="w-48"
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All departments</option>
                {departmentsQuery.data?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </Select>
            ) : null}

            <Select
              className="w-44"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as MeetingStatus | '');
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {Object.values(MeetingStatus).map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>

            {weekDateFilter || departmentFilter || statusFilter ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWeekDateFilter('');
                  setDepartmentFilter('');
                  setStatusFilter('');
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
          <CardTitle className="sr-only">Meetings table</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {meetingsQuery.isError ? (
            <div className="p-5 text-sm text-destructive">Failed to load meetings.</div>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Scheduled Slot (IST)</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Attendance</TableHead>
                <TableHead className="text-right">Reschedules</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {meetingsQuery.isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={8}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : meetingsQuery.data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                      <CalendarDays className="h-6 w-6 text-muted-foreground" />
                      <div className="text-sm font-medium text-foreground">No meetings found</div>
                      <p className="text-xs text-muted-foreground">
                        Adjust your filters or schedule a new weekly mentor-mentee slot above.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                meetingsQuery.data?.items.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium text-foreground">{m.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{m.department?.code ?? '—'}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {formatIstSlot(m.scheduledStart, m.scheduledEnd)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={m.mode} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={m.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {m.attendedCount}/{m.participantCount}
                    </TableCell>
                    <TableCell className="text-right">
                      {m.pendingRescheduleCount > 0 ? (
                        <Badge variant="warning">{m.pendingRescheduleCount} pending</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground tabular-nums">0</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/meetings/${m.id}`}>Inspect</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {meetingsQuery.data ? (
            <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Page {meetingsQuery.data.meta.page} of {meetingsQuery.data.meta.totalPages} (
                {meetingsQuery.data.meta.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= meetingsQuery.data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
