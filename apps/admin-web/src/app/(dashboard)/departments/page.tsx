'use client';

import { Role } from '@rec/shared-types';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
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
  createDepartment,
  getDepartmentDetail,
  listDepartments,
} from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function DepartmentsPage(): React.JSX.Element {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = user?.role === Role.SUPER_ADMIN;

  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: listDepartments,
  });

  const detailQueries = useQueries({
    queries: (departmentsQuery.data ?? []).map((dept) => ({
      queryKey: ['departments', dept.id],
      queryFn: () => getDepartmentDetail(dept.id),
    })),
  });

  const createMutation = useMutation({
    mutationFn: createDepartment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setOpen(false);
      setCode('');
      setName('');
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to create department.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({ code: code.trim().toUpperCase(), name: name.trim() });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Departments</h1>
          <p className="text-sm text-muted-foreground">
            Academic departments, assigned HODs and active mentorship counts.
          </p>
        </div>

        {isSuperAdmin ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>Add Department</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create department</DialogTitle>
                <DialogDescription>
                  Add a new academic department. You can assign a HOD when creating the HOD account.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="d-code">Code</Label>
                  <Input
                    id="d-code"
                    required
                    placeholder="MECH"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="d-name">Department name</Label>
                  <Input
                    id="d-name"
                    required
                    placeholder="Mechanical Engineering"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                {formError ? <p className="text-sm text-destructive">{formError}</p> : null}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? 'Creating...' : 'Create'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="sr-only">Departments table</CardTitle>
        </CardHeader>
        <CardContent>
          {departmentsQuery.isError ? (
            <p className="text-sm text-destructive">Failed to load departments.</p>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Head of Department</TableHead>
                <TableHead className="text-right">Mentors</TableHead>
                <TableHead className="text-right">Students</TableHead>
                <TableHead className="text-right">Active Allocations</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departmentsQuery.isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Loading departments...
                  </TableCell>
                </TableRow>
              ) : (departmentsQuery.data ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No departments found.
                  </TableCell>
                </TableRow>
              ) : (
                (departmentsQuery.data ?? []).map((dept, index) => {
                  const counts = detailQueries[index]?.data?.counts;
                  return (
                    <TableRow key={dept.id}>
                      <TableCell>
                        <Badge variant="outline">{dept.code}</Badge>
                      </TableCell>
                      <TableCell className="font-medium">{dept.name}</TableCell>
                      <TableCell>
                        {dept.hod ? (
                          <div>
                            <div className="text-sm">{dept.hod.fullName}</div>
                            <div className="text-xs text-muted-foreground">{dept.hod.email}</div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{counts?.mentors ?? '...'}</TableCell>
                      <TableCell className="text-right">{counts?.students ?? '...'}</TableCell>
                      <TableCell className="text-right">
                        {counts?.activeAllocations ?? '...'}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
