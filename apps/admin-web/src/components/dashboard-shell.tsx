'use client';

import { Role } from '@rec/shared-types';
import {
  Building2,
  CalendarDays,
  GitFork,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useState } from 'react';

import { StatusBadge } from '@/components/status-badge';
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
    href: '/meetings',
    label: 'Meetings',
    icon: CalendarDays,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/allocations',
    label: 'Allocations',
    icon: GitFork,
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
];

function BrandMark(): React.JSX.Element {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 3L4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4z" strokeLinejoin="round" />
        <path d="M8.5 12.5h2l1.2-2.4 1.6 4.2 1.2-1.8h1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return (parts[0]?.[0] ?? 'U').toUpperCase();
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function DashboardShell({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  const sidebarContent = (
    <>
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          onClick={() => setMobileMenuOpen(false)}
        >
          <BrandMark />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-foreground">REC Wellness</div>
            <div className="text-xs text-muted-foreground">
              {user?.role === Role.HOD ? 'HOD Portal' : 'Admin Portal'}
            </div>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-card hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        {user ? (
          <div className="mb-2 flex items-center gap-2.5 rounded-lg bg-card px-2.5 py-2 border border-border/80">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
              {initials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">{user.fullName}</div>
              <div className="truncate text-[11px] text-muted-foreground">{user.email}</div>
            </div>
          </div>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={() => void handleLogout()}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-secondary/55 lg:flex">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-secondary shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-secondary lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-muted-foreground truncate">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate">
                {user?.role === Role.HOD && user.department
                  ? `${user.department.name} (${user.department.code})`
                  : 'Institution-wide access — Rajalakshmi Engineering College'}
              </span>
            </div>
          </div>
          {user ? (
            <div className="flex items-center gap-2.5 shrink-0">
              <StatusBadge
                value={user.role}
                label={user.role === Role.SUPER_ADMIN ? 'Super Admin' : 'Head of Department'}
              />
            </div>
          ) : null}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
