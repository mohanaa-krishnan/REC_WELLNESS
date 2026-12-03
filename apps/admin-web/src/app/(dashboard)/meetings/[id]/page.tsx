'use client';

import {
  AttendanceStatus,
  AvailabilityStatus,
  MeetingMode,
  MeetingStatus,
  RescheduleStatus,
} from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ApiError,
  decideReschedule,
  getMeetingDetail,
  updateMeeting,
} from '@/lib/api-client';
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
    return <p className="text-sm text-muted-foreground">Loading meeting details...</p>;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-destructive">Unable to load meeting detail.</p>
        <Button asChild variant="outline">
          <Link href="/meetings">← Back to Meetings</Link>
        </Button>
      </div>
    );
  }

  const meeting = detailQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/meetings" className="text-xs text-muted-foreground hover:underline">
            ← Back to Meetings
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{meeting.title}</h1>
          <p className="text-sm text-muted-foreground">
            {meeting.department ? `${meeting.department.name} (${meeting.department.code}) · ` : ''}
            {formatIstSlot(meeting.scheduledStart, meeting.scheduledEnd)} ·{' '}
            {meeting.mode === MeetingMode.IN_PERSON ? 'In Person' : 'Online'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="default">{meeting.status}</Badge>
          {meeting.status !== MeetingStatus.COMPLETED ? (
            <Button
              size="sm"
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate(MeetingStatus.COMPLETED)}
            >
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
            require an explicit override.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {meeting.rescheduleRequests.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reschedule requests for this meeting.</p>
          ) : (
            meeting.rescheduleRequests.map((req) => (
              <div key={req.id} className="rounded-md border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium">
                      Requested by {req.requestedBy.fullName} ({req.requestedBy.email})
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Proposed: {formatIstSlot(req.proposedStart, req.proposedEnd)} ·{' '}
                      {req.mode === MeetingMode.IN_PERSON ? 'In Person' : 'Online'}
                    </div>
                  </div>
                  <Badge
                    variant={
                      req.status === RescheduleStatus.PENDING
                        ? 'destructive'
                        : req.status === RescheduleStatus.APPROVED
                          ? 'default'
                          : 'secondary'
                    }
                  >
                    {req.status}
                  </Badge>
                </div>

                <p className="text-sm">{req.reason}</p>

                {req.decidedAt ? (
                  <p className="text-xs text-muted-foreground">
                    Decided by {req.decidedBy?.fullName ?? 'Admin'} on{' '}
                    {formatIstDateTime(req.decidedAt)}
                    {req.decidedNote ? ` — Note: ${req.decidedNote}` : ''}
                  </p>
                ) : (
                  <div className="space-y-3 border-t pt-3">
                    <div className="space-y-1">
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
                        checked={allowOutsideWeek}
                        onChange={(e) => setAllowOutsideWeek(e.target.checked)}
                      />
                      Explicitly allow moving outside the original meeting week (HOD/Admin override)
                    </label>
                    {decisionError ? (
                      <p className="text-sm text-destructive">{decisionError}</p>
                    ) : null}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={decideMutation.isPending}
                        onClick={() =>
                          decideMutation.mutate({ requestId: req.id, decision: 'APPROVED' })
                        }
                      >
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
            Student availability acknowledgements and mentor-marked attendance (kept separate).
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No participants in this meeting.
                  </TableCell>
                </TableRow>
              ) : (
                meeting.participants.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium">{p.student.fullName}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.student.rollNumber ?? p.student.email}
                      </div>
                    </TableCell>
                    <TableCell>{p.mentor.fullName}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.availability === AvailabilityStatus.AVAILABLE
                            ? 'secondary'
                            : p.availability === AvailabilityStatus.UNAVAILABLE
                              ? 'destructive'
                              : 'outline'
                        }
                      >
                        {p.availability}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.unavailableReason ? `${p.unavailableReason}` : ''}
                      {p.unavailableReason && p.availabilityNote ? ' — ' : ''}
                      {p.availabilityNote ?? (!p.unavailableReason ? '—' : '')}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={p.status === AttendanceStatus.ATTENDED ? 'default' : 'outline'}
                      >
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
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
        <CardContent>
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
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No sessions started for this meeting yet.
                  </TableCell>
                </TableRow>
              ) : (
                meeting.sessions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.student.fullName}</TableCell>
                    <TableCell>{s.mentor.fullName}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{s.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatIstDateTime(s.startedAt)}
                    </TableCell>
                    <TableCell className="max-w-md text-xs">
                      {s.mentorRemark?.trim() || (
                        <span className="text-muted-foreground">No remark</span>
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
