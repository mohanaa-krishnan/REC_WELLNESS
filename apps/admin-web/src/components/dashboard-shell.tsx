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
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  section: 'General' | 'Directory';
  icon: React.ComponentType<{ className?: string }>;
  roles: readonly Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Overview',
    section: 'General',
    icon: LayoutDashboard,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/meetings',
    label: 'Meetings',
    section: 'General',
    icon: CalendarDays,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/allocations',
    label: 'Allocations',
    section: 'General',
    icon: GitFork,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/users',
    label: 'Users',
    section: 'Directory',
    icon: Users,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
  {
    href: '/departments',
    label: 'Departments',
    section: 'Directory',
    icon: Building2,
    roles: [Role.SUPER_ADMIN, Role.HOD],
  },
];

function RecBrandMark(): React.JSX.Element {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#681C98] border border-[#F0C040]/70 text-white">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <path
          d="M6.5 19V5.5h5.8c2.6 0 4.2 1.3 4.2 3.6 0 1.8-1 3.1-2.8 3.5L17.2 19h-2.9l-3.1-6H9.2V19H6.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M11.6 8.2c.5-.8 1.2-1.1 1.7-.4.4.6.1 1.4-.5 1.8-.6-.3-1.4-.6-1.2-1.4Z"
          fill="#F0C040"
        />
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
  const generalNav = visibleNav.filter((i) => i.section === 'General');
  const directoryNav = visibleNav.filter((i) => i.section === 'Directory');

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  const renderNavList = (items: NavItem[]) =>
    items.map((item) => {
      const Icon = item.icon;
      const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setMobileMenuOpen(false)}
          className={cn(
            'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0C040]',
            active
              ? 'bg-[#681C98] text-white'
              : 'text-[#A8A3B5] hover:bg-[#23212A] hover:text-white',
          )}
        >
          <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-[#F4D06F]' : 'text-[#8C879B]')} />
          <span>{item.label}</span>
        </Link>
      );
    });

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-1 pb-6 pt-1">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0C040]"
            onClick={() => setMobileMenuOpen(false)}
          >
            <RecBrandMark />
            <div className="leading-tight">
              <div className="text-[15px] font-semibold tracking-tight text-white">
                REC Wellness
              </div>
              <div className="text-[11px] text-[#A8A3B5]">
                {user?.role === Role.HOD ? 'HOD Workspace' : 'Admin Workspace'}
              </div>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-full p-1.5 text-[#A8A3B5] hover:bg-[#23212A] hover:text-white lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-5" aria-label="Primary navigation">
          <div className="space-y-1">
            <div className="px-3.5 pb-1.5 text-[11px] font-medium text-[#757084]">General</div>
            {renderNavList(generalNav)}
          </div>
          <div className="space-y-1">
            <div className="px-3.5 pb-1.5 text-[11px] font-medium text-[#757084]">Directory</div>
            {renderNavList(directoryNav)}
          </div>
        </nav>
      </div>

      <div className="space-y-2.5 border-t border-[#26242E] pt-4">
        {user ? (
          <div className="flex items-center gap-2.5 rounded-2xl bg-[#222029] px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAE0F7] text-xs font-bold text-[#4B1370]">
              {initials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white">{user.fullName}</div>
              <div className="truncate text-[11px] text-[#9E99AC]">{user.email}</div>
            </div>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#B5B0C2] transition-colors hover:bg-[#23212A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0C040]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop floating obsidian rail */}
      <div className="hidden shrink-0 p-3 lg:block">
        <aside className="sticky top-3 flex h-[calc(100vh-1.5rem)] w-60 flex-col rounded-[24px] bg-[#16151A] text-white">
          {sidebarContent}
        </aside>
      </div>

      {/* Mobile slide-over obsidian rail */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#16151A]/55"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 m-3 flex w-64 flex-col rounded-[24px] bg-[#16151A] text-white">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Flat matte utility bar matching warm linen ground (zero glassmorphism) */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 bg-background px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-secondary lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2.5 rounded-full border border-border bg-card px-4 py-2 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFE6F8] text-[#681C98]">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <span className="truncate font-medium text-foreground">
                {user?.role === Role.HOD && user.department
                  ? `${user.department.name} (${user.department.code})`
                  : 'Rajalakshmi Engineering College — All Departments'}
              </span>
            </div>

            <div className="hidden items-center gap-1.5 xl:flex">
              {visibleNav.slice(1, 4).map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'border-[#D7C4EF] bg-[#EAE0F7] text-[#4B1370]'
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {user ? (
            <div className="flex shrink-0 items-center gap-2.5">
              <StatusBadge
                value={user.role}
                label={user.role === Role.SUPER_ADMIN ? 'Super Admin' : 'Head of Department'}
              />
              <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#16151A] text-xs font-semibold text-white sm:flex">
                {initials(user.fullName)}
              </div>
            </div>
          ) : null}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-2 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
