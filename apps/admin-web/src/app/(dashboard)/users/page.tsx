'use client';

import { Role, UserStatus } from '@rec/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, UserPlus, Users as UsersIcon } from 'lucide-react';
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
import { ApiError, createUser, listDepartments, listUsers } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

const PAGE_SIZE = 10;

export default function UsersPage(): React.JSX.Element {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [search, setSearch] = useState('');

  // Create dialog state
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(Role.STUDENT);
  const [departmentId, setDepartmentId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [year, setYear] = useState('1');
  const [section, setSection] = useState('A');
  const [employeeId, setEmployeeId] = useState('');
  const [designation, setDesignation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', { page, roleFilter, statusFilter, search }],
    queryFn: () =>
      listUsers({
        page,
        pageSize: PAGE_SIZE,
        role: roleFilter,
        status: statusFilter,
        search: search.trim() || undefined,
      }),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: listDepartments,
  });

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      void queryClient.invalidateQueries({ queryKey: ['overview'] });
      setOpen(false);
      setEmail('');
      setFullName('');
      setPassword('');
      setRollNumber('');
      setEmployeeId('');
      setDesignation('');
      setFormError(null);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setFormError(err.details?.join(' ') ?? err.message);
      } else {
        setFormError('Failed to create user.');
      }
    },
  });

  const isHod = currentUser?.role === Role.HOD;
  const creatableRoles: Role[] = isHod
    ? [Role.STUDENT, Role.FACULTY_MENTOR]
    : [Role.STUDENT, Role.FACULTY_MENTOR, Role.HOD, Role.COUNSELLOR, Role.SUPER_ADMIN];
  const needsDept = role === Role.STUDENT || role === Role.FACULTY_MENTOR || role === Role.HOD;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const chosenDept = isHod ? (currentUser?.departmentId ?? undefined) : departmentId || undefined;
    createMutation.mutate({
      email,
      password,
      fullName,
      role,
      departmentId: needsDept ? chosenDept : undefined,
      studentProfile:
        role === Role.STUDENT ? { rollNumber, year: Number(year), section } : undefined,
      facultyProfile:
        role === Role.FACULTY_MENTOR || role === Role.HOD
          ? { employeeId, designation: designation || undefined }
          : undefined,
    });
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage students, faculty mentors, counsellors, and administrators within your scope.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create user</DialogTitle>
              <DialogDescription>
                {isHod
                  ? 'You can add students and faculty mentors in your own department.'
                  : 'Create an account in any department.'}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="u-name">Full name</Label>
                  <Input
                    id="u-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-email">Email</Label>
                  <Input
                    id="u-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="u-password">Initial password</Label>
                  <Input
                    id="u-password"
                    type="password"
                    required
                    placeholder="Min 10 chars, Aa1..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-role">Role</Label>
                  <Select
                    id="u-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                  >
                    {creatableRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {!isHod && needsDept ? (
                <div className="space-y-1.5">
                  <Label htmlFor="u-dept">Department</Label>
                  <Select
                    id="u-dept"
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
              ) : null}

              {role === Role.STUDENT ? (
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="u-roll">Roll number</Label>
                    <Input
                      id="u-roll"
                      required
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="u-year">Year</Label>
                    <Input
                      id="u-year"
                      type="number"
                      min={1}
                      max={6}
                      required
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="u-sec">Section</Label>
                    <Input
                      id="u-sec"
                      required
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                    />
                  </div>
                </div>
              ) : null}

              {role === Role.FACULTY_MENTOR || role === Role.HOD ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="u-emp">Employee ID</Label>
                    <Input
                      id="u-emp"
                      required
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="u-desig">Designation</Label>
                    <Input
                      id="u-desig"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                    />
                  </div>
                </div>
              ) : null}

              {formError ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create User'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search name or email..."
                className="pl-9"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select
              className="w-44"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as Role | '');
                setPage(1);
              }}
            >
              <option value="">All roles</option>
              {Object.values(Role).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            <Select
              className="w-40"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as UserStatus | '');
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {Object.values(UserStatus).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <CardTitle className="sr-only">Users table</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {usersQuery.isError ? (
            <div className="p-5 text-sm text-destructive">Failed to load users.</div>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Profile ID</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usersQuery.isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : usersQuery.data?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                      <UsersIcon className="h-6 w-6 text-muted-foreground" />
                      <div className="text-sm font-medium text-foreground">No matching users</div>
                      <p className="text-xs text-muted-foreground">
                        Try clearing your search or role filters.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                usersQuery.data?.items.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium text-foreground">{u.fullName}</TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell>
                      <StatusBadge value={u.role} />
                    </TableCell>
                    <TableCell>
                      {u.department ? (
                        <Badge variant="outline">{u.department.code}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {u.studentProfile
                        ? `${u.studentProfile.rollNumber} · Y${u.studentProfile.year}-${u.studentProfile.section}`
                        : u.facultyProfile
                          ? u.facultyProfile.employeeId
                          : '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={u.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {usersQuery.data ? (
            <div className="flex items-center justify-between border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Page {usersQuery.data.meta.page} of {usersQuery.data.meta.totalPages} (
                {usersQuery.data.meta.total} total)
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
                  disabled={page >= usersQuery.data.meta.totalPages}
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
