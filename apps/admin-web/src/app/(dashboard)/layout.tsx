'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect } from 'react';

import { DashboardShell } from '@/components/dashboard-shell';
import { useAuth } from '@/lib/auth-context';

export default function ProtectedDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const { status, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  if (status === 'loading' || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Checking session...
      </div>
    );
  }

  return <DashboardShell>{children}</DashboardShell>;
}
