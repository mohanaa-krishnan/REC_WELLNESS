'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type LoginInput, loginSchema } from '@rec/validation';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { API_URL, ApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage(): React.JSX.Element {
  const { status, signIn } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace('/dashboard');
    }
  }, [status, router]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await signIn(values.email, values.password);
      router.replace('/dashboard');
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(
          error.status === 429 ? 'Too many login attempts. Please wait a minute.' : error.message,
        );
      } else {
        setServerError(`Cannot reach the API at ${API_URL}. Verify the backend server is running.`);
      }
    }
  });

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left institutional panel */}
      <div className="flex flex-col justify-between bg-primary p-8 text-primary-foreground lg:col-span-5 lg:p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L4 7v5c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V7l-8-4z" strokeLinejoin="round" />
              <path d="M8.5 12.5h2l1.2-2.4 1.6 4.2 1.2-1.8h1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight">REC Student Wellness</div>
            <div className="text-xs text-primary-foreground/75">
              Rajalakshmi Engineering College, Chennai
            </div>
          </div>
        </div>

        <div className="my-10 space-y-5">
          <h1 className="text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">
            Department &amp; Institutional Mentoring Administration
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-primary-foreground/85">
            Manage weekly mentor-mentee schedules, monitor attendance and session completion, and
            approve reschedule requests within your authorized scope.
          </p>
          <ul className="space-y-2.5 pt-2 text-sm text-primary-foreground/90">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-200" />
              <span>HODs manage students, mentors, and weekly meetings in their department</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-200" />
              <span>Super Admins oversee institution-wide departments and mentoring metrics</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-200" />
              <span>Every access check and write operation is enforced and audited server-side</span>
            </li>
          </ul>
        </div>

        <div className="flex items-center gap-2 text-xs text-primary-foreground/70">
          <Lock className="h-3.5 w-3.5" />
          <span>Students, mentors, and counsellors sign in via the mobile app.</span>
        </div>
      </div>

      {/* Right sign-in form */}
      <div className="flex items-center justify-center bg-background p-6 sm:p-10 lg:col-span-7">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-[0_2px_8px_rgba(23,26,31,0.05)] sm:p-8">
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Sign in to Admin Portal
            </h2>
            <p className="text-sm text-muted-foreground">
              Enter your REC Super Admin or Head of Department credentials.
            </p>
          </div>

          <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">College email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="hod.cse@rec.edu.in"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              ) : null}
            </div>

            {serverError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
