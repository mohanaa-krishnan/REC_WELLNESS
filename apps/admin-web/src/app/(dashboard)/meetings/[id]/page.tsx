'use client';

import { MeetingMode, MeetingStatus, RescheduleStatus } from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Clock, X } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError, decideReschedule, getMeetingDetail, updateMeeting } from '@/lib/api-client';
import { formatIstDateTime, formatIstSlot } from '@/lib/format';

export default function MeetingDetailPage(): React.JSX.Element {
  const params = useParams<{ id: string }>();
  const meetingId = Array.isArray(params.id) ? params.id[0] : params.id;
  const queryClient = useQueryClient();

  const [decidedNote, setDecidedNote] = useState('');
  const [allowOutsideWeek, setAllowOutsideWeek] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['meetings', meetingId],
    queryFn: () => getMeetingDetail(meetingId!),
    enabled: Boolean(meetingId),
  });

  const decideMutation = useMutation({
    mutationFn: ({
      requestId,
      decision,
    }: {
      requestId: string;
      decision: 'APPROVED' | 'REJECTED';
    }) =>
      decideReschedule(requestId, {
        decision,
        decidedNote: decidedNote.trim() || undefined,
        allowOutsideWeek,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setDecidedNote('');
      setAllowOutsideWeek(false);
      setDecisionError(null);
    },
    onError: (err) => {
      setDecisionError(err instanceof ApiError ? err.message : 'Failed to decide reschedule.');
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: MeetingStatus) => updateMeeting(meetingId!, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  if (detailQuery.isLoading) {
    return (
      <div className="w-full space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="w-full space-y-4 p-6">
        <p className="text-sm text-destructive">Unable to load meeting detail.</p>
        <Button asChild variant="outline">
          <Link href="/meetings">
            <ArrowLeft className="h-4 w-4" />
            Back to Meetings
          </Link>
        </Button>
      </div>
    );
  }

  const meeting = detailQuery.data;

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
        <div>
          <Link
            href="/meetings"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Meetings
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{meeting.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {meeting.department ? (
              <span>
                {meeting.department.name} ({meeting.department.code})
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)}
            </span>
            <StatusBadge value={meeting.mode} />
            <StatusBadge value={meeting.status} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {meeting.status !== MeetingStatus.COMPLETED ? (
            <Button
              size="sm"
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate(MeetingStatus.COMPLETED)}
            >
              <Check className="h-3.5 w-3.5" />
              Mark Completed
            </Button>
          ) : null}
          {meeting.status !== MeetingStatus.CANCELLED &&
          meeting.status !== MeetingStatus.COMPLETED ? (
            <Button
              size="sm"
              variant="destructive"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate(MeetingStatus.CANCELLED)}
            >
              <X className="h-3.5 w-3.5" />
              Cancel Meeting
            </Button>
          ) : null}
        </div>
      </div>

      {/* Reschedule Requests */}
      <Card>
        <CardHeader>
          <CardTitle>Reschedule Requests ({meeting.rescheduleRequests.length})</CardTitle>
          <CardDescription>
            Approve or reject reschedule proposals. Proposals outside the original meeting week
            require an explicit HOD/Admin override.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {meeting.rescheduleRequests.length === 0 ? (
            <p className="border-t border-border px-6 py-4 text-sm text-muted-foreground">
              No reschedule requests for this meeting.
            </p>
          ) : (
            meeting.rescheduleRequests.map((req) => (
              <div
                key={req.id}
                className="space-y-3 border-t border-border bg-background/40 px-6 py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Requested by {req.requestedBy.fullName}
                      <span className="ml-1.5 font-normal text-muted-foreground">
                        ({req.requestedBy.email})
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      Proposed: {formatIstSlot(req.proposedStart, req.proposedEnd)} ·{' '}
                      {req.mode === MeetingMode.IN_PERSON ? 'In Person' : 'Online'}
                    </div>
                  </div>
                  <StatusBadge value={req.status} />
                </div>

                <p className="text-sm text-foreground/90">{req.reason}</p>

                {req.decidedAt || req.status !== RescheduleStatus.PENDING ? (
                  <p className="text-xs text-muted-foreground">
                    Decided by {req.decidedBy?.fullName ?? 'Admin'} on{' '}
                    {req.decidedAt ? formatIstDateTime(req.decidedAt) : '—'}
                    {req.decidedNote ? ` — Note: ${req.decidedNote}` : ''}
                  </p>
                ) : (
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`note-${req.id}`}>Decision note (optional)</Label>
                      <Input
                        id={`note-${req.id}`}
                        placeholder="Add an approval or rejection note..."
                        value={decidedNote}
                        onChange={(e) => setDecidedNote(e.target.value)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input accent-primary"
                        checked={allowOutsideWeek}
                        onChange={(e) => setAllowOutsideWeek(e.target.checked)}
                      />
                      Explicitly allow moving outside the original meeting week (HOD/Admin override)
                    </label>
                    {decisionError ? (
                      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                        {decisionError}
                      </p>
                    ) : null}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={decideMutation.isPending}
                        onClick={() =>
                          decideMutation.mutate({ requestId: req.id, decision: 'APPROVED' })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={decideMutation.isPending}
                        onClick={() =>
                          decideMutation.mutate({ requestId: req.id, decision: 'REJECTED' })
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Participants */}
      <Card>
        <CardHeader>
          <CardTitle>Participants ({meeting.participants.length})</CardTitle>
          <CardDescription>
            Student availability responses and mentor-recorded attendance are tracked independently.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Mentor</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead>Reason / Note</TableHead>
                <TableHead>Attendance</TableHead>
                <TableHead>Marked At (IST)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {meeting.participants.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No participants in this meeting.
                  </TableCell>
                </TableRow>
              ) : (
                meeting.participants.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium">{p.student.fullName}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {p.student.rollNumber ?? p.student.email}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{p.mentor.fullName}</TableCell>
                    <TableCell>
                      <StatusBadge value={p.availability} />
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-muted-foreground">
                      {p.unavailableReason ? (
                        <StatusBadge value={p.unavailableReason} className="mr-1.5" />
                      ) : null}
                      {p.availabilityNote ?? (!p.unavailableReason ? '—' : '')}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={p.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {p.attendanceMarkedAt ? formatIstDateTime(p.attendanceMarkedAt) : '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Sessions */}
      <Card>
        <CardHeader>
          <CardTitle>Sessions ({meeting.sessions.length})</CardTitle>
          <CardDescription>Individual mentoring sessions recorded for this meeting.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Mentor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started (IST)</TableHead>
                <TableHead>Mentor Remark</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {meeting.sessions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    No sessions started for this meeting yet.
                  </TableCell>
                </TableRow>
              ) : (
                meeting.sessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.student.fullName}</TableCell>
                    <TableCell className="text-muted-foreground">{s.mentor.fullName}</TableCell>
                    <TableCell>
                      <StatusBadge value={s.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {formatIstDateTime(s.startedAt)}
                    </TableCell>
                    <TableCell className="max-w-md text-xs leading-relaxed">
                      {s.mentorRemark?.trim() || (
                        <span className="text-muted-foreground">No remark recorded</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
