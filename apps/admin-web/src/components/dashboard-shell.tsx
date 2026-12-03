'use client';

import { Role } from '@rec/shared-types';
import { Building2, CalendarDays, GitFork, LayoutDashboard, LogOut, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: readonly Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Overview',
    icon: LayoutDashboard,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/users',
    label: 'Users',
    icon: Users,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/departments',
    label: 'Departments',
    icon: Building2,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/allocations',
    label: 'Allocations',
    icon: GitFork,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/meetings',
    label: 'Meetings',
    icon: CalendarDays,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
];

export function DashboardShell({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const visibleNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="flex w-64 flex-col border-r bg-background">
        <div className="flex h-16 items-center border-b px-6">
          <div>
            <div className="text-sm font-semibold tracking-tight">REC Wellness</div>
            <div className="text-xs text-muted-foreground">Admin Portal</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-4">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={() => void handleLogout()}
          >
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-background px-6">
          <div className="text-sm text-muted-foreground">
            {user?.role === Role.HOD && user.department
              ? `Department scope: ${user.department.name} (${user.department.code})`
              : 'Institution-wide scope'}
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-sm font-medium">{user.fullName}</div>
                <div className="text-xs text-muted-foreground">{user.email}</div>
              </div>
              <Badge variant={user.role === Role.SUPER_ADMIN ? 'default' : 'secondary'}>
                {user.role === Role.SUPER_ADMIN ? 'Super Admin' : 'HOD'}
              </Badge>
            </div>
          ) : null}
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
