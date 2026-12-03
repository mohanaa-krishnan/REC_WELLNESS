'use client';

import { Role } from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitFork, Plus } from 'lucide-react';
import React, { useState } from 'react';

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
import {
  ApiError,
  createAllocation,
  listAllocations,
  listUsers,
  updateAllocation,
} from '@/lib/api-client';

const PAGE_SIZE = 10;

export default function AllocationsPage(): React.JSX.Element {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'ended'>('active');
  const [academicYearFilter, setAcademicYearFilter] = useState('');

  // Create dialog state
  const [open, setOpen] = useState(false);
  const [mentorId, setMentorId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [academicYear, setAcademicYear] = useState('2025-2026');
  const [formError, setFormError] = useState<string | null>(null);

  const isActiveParam =
    statusFilter === 'active' ? true : statusFilter === 'ended' ? false : undefined;

  const trimmedYear = academicYearFilter.trim();
  const validYearFilter = /^\d{4}-\d{4}$/.test(trimmedYear) ? trimmedYear : undefined;

  const allocationsQuery = useQuery({
    queryKey: ['allocations', { page, statusFilter, academicYearFilter: validYearFilter }],
    queryFn: () =>
      listAllocations({
        page,
        pageSize: PAGE_SIZE,
        isActive: isActiveParam,
        academicYear: validYearFilter,
      }),
  });

  const mentorsQuery = useQuery({
    queryKey: ['users', 'mentors-picker'],
    queryFn: () => listUsers({ page: 1, pageSize: 100, role: Role.FACULTY_MENTOR }),
    enabled: open,
  });

  const studentsQuery = useQuery({
    queryKey: ['users', 'students-picker'],
    queryFn: () => listUsers({ page: 1, pageSize: 100, role: Role.STUDENT }),
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: createAllocation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['allocations'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setOpen(false);
      setMentorId('');
      setStudentId('');
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to create allocation.');
    },
  });

  const endMutation = useMutation({
    mutationFn: (id: string) => updateAllocation(id, { end: true }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['allocations'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({ mentorId, studentId, academicYear: academicYear.trim() });
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mentor Allocations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            One active mentor per student per academic year. Mentor and student must belong to the
            same department.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              New Allocation
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Allocate student to mentor</DialogTitle>
              <DialogDescription>
                Select an active faculty mentor and student from the same department.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="a-mentor">Faculty Mentor</Label>
                <Select
                  id="a-mentor"
                  required
                  value={mentorId}
                  onChange={(e) => setMentorId(e.target.value)}
                >
                  <option value="">Select mentor</option>
                  {mentorsQuery.data?.items.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.department?.code ?? 'No dept'})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="a-student">Student</Label>
                <Select
                  id="a-student"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                >
                  <option value="">Select student</option>
                  {studentsQuery.data?.items.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.department?.code ?? 'No dept'} —{' '}
                      {s.studentProfile?.rollNumber ?? s.email})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="a-year">Academic year</Label>
                <Input
                  id="a-year"
                  required
                  placeholder="2025-2026"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                />
              </div>

              {formError ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Saving...' : 'Create Allocation'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              className="w-44"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'ended');
                setPage(1);
              }}
            >
              <option value="active">Active only</option>
              <option value="ended">Ended only</option>
              <option value="all">All</option>
            </Select>
            <Input
              className="w-48"
              placeholder="Academic year (2025-2026)"
              value={academicYearFilter}
              onChange={(e) => {
                setAcademicYearFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <CardTitle className="sr-only">Allocations table</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {allocationsQuery.isError ? (
            <div className="p-5 text-sm text-destructive">Failed to load allocations.</div>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Mentor</TableHead>
                <TableHead>Academic Year</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allocationsQuery.isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : allocationsQuery.data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                      <GitFork className="h-6 w-6 text-muted-foreground" />
                      <div className="text-sm font-medium text-foreground">No allocations found</div>
                      <p className="text-xs text-muted-foreground">
                        Pair students with department faculty mentors using New Allocation above.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                allocationsQuery.data?.items.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="font-medium text-foreground">{a.student.fullName}</div>
                      <div className="text-xs text-muted-foreground">{a.student.email}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{a.mentor.fullName}</div>
                      <div className="text-xs text-muted-foreground">{a.mentor.email}</div>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {a.academicYear}
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.isActive ? 'success' : 'neutral'}>
                        {a.isActive ? 'Active' : 'Ended'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {a.isActive ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={endMutation.isPending}
                          onClick={() => endMutation.mutate(a.id)}
                        >
                          End
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {allocationsQuery.data ? (
            <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Page {allocationsQuery.data.meta.page} of {allocationsQuery.data.meta.totalPages} (
                {allocationsQuery.data.meta.total} total)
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
                  disabled={page >= allocationsQuery.data.meta.totalPages}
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
