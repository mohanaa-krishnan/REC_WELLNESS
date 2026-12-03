import type {
  AllocationView,
  DepartmentView,
  ErrorEnvelope,
  LoginResponse,
  MeetingDetailView,
  MeetingParticipantView,
  MeetingView,
  MentorDashboardView,
  NotificationView,
  Paginated,
  RefreshResponse,
  RescheduleRequestView,
  SessionView,
  StudentDashboardView,
  UserView,
} from '@rec/shared-types';
import type {
  AcknowledgeMeetingInput,
  CreateRescheduleInput,
  CreateSessionInput,
  MarkAttendanceInput,
  UpdateSessionInput,
} from '@rec/validation';

import { API_URL } from '../config';
import { clearTokens, loadTokens, saveTokens } from '../storage/tokens';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: string[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type SessionExpiredListener = () => void;
let sessionExpiredListener: SessionExpiredListener | null = null;

/** The auth provider registers here so a failed refresh logs the user out of the UI. */
export function onSessionExpired(listener: SessionExpiredListener | null): void {
  sessionExpiredListener = listener;
}

// In-memory copy of the tokens (SecureStore remains the source of truth across launches).
let memoryTokens: { accessToken: string; refreshToken: string } | null = null;
let refreshInFlight: Promise<boolean> | null = null;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Set false for public endpoints (login/refresh/logout). */
  auth?: boolean;
}

async function rawRequest(
  path: string,
  options: RequestOptions,
  accessToken?: string,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

async function parse<T>(response: Response): Promise<T> {
  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
  let message = `Request failed (${response.status})`;
  let details: string[] | undefined;
  try {
    const envelope = (await response.json()) as Partial<ErrorEnvelope>;
    if (envelope.message) message = envelope.message;
    details = envelope.details;
  } catch {
    // Non-JSON error body; keep the generic message.
  }
  throw new ApiError(response.status, message, details);
}

/** Exchanges the stored refresh token for a new pair. Single-flight so parallel 401s refresh once. */
async function refreshTokens(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const stored = memoryTokens ?? (await loadTokens());
      if (!stored) return false;
      const response = await rawRequest('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: stored.refreshToken },
      });
      if (!response.ok) {
        await clearSession();
        sessionExpiredListener?.();
        return false;
      }
      const next = (await response.json()) as RefreshResponse;
      memoryTokens = { accessToken: next.accessToken, refreshToken: next.refreshToken };
      await saveTokens(memoryTokens);
      return true;
    } catch {
      // Network failure: keep the session; the caller sees the original 401.
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false;

  if (useAuth && !memoryTokens) {
    memoryTokens = await loadTokens();
  }

  let response = await rawRequest(path, options, useAuth ? memoryTokens?.accessToken : undefined);

  if (useAuth && response.status === 401 && (await refreshTokens())) {
    response = await rawRequest(path, options, memoryTokens?.accessToken);
  }
  return parse<T>(response);
}

export async function clearSession(): Promise<void> {
  memoryTokens = null;
  await clearTokens();
}

export async function hasStoredSession(): Promise<boolean> {
  return (await loadTokens()) !== null;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const result = await request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
  memoryTokens = { accessToken: result.accessToken, refreshToken: result.refreshToken };
  await saveTokens(memoryTokens);
  return result;
}

export async function logout(): Promise<void> {
  const stored = memoryTokens ?? (await loadTokens());
  try {
    if (stored) {
      await request('/auth/logout', {
        method: 'POST',
        body: { refreshToken: stored.refreshToken },
        auth: false,
      });
    }
  } catch {
    // Best effort: even if the server is unreachable we still drop local credentials.
  } finally {
    await clearSession();
  }
}

export function getMe(): Promise<UserView> {
  return request<UserView>('/auth/me');
}

// ───────────────────── Phase 3: Core mentoring endpoints ─────────────────────

export function getStudentDashboard(): Promise<StudentDashboardView> {
  return request<StudentDashboardView>('/dashboard/student');
}

export function getMentorDashboard(): Promise<MentorDashboardView> {
  return request<MentorDashboardView>('/dashboard/mentor');
}

export function listMyMeetings(): Promise<MeetingView[]> {
  return request<MeetingView[]>('/meetings/my');
}

export function getMeetingDetail(id: string): Promise<MeetingDetailView> {
  return request<MeetingDetailView>(`/meetings/${id}`);
}

export function acknowledgeMeeting(
  meetingId: string,
  input: AcknowledgeMeetingInput,
): Promise<MeetingParticipantView> {
  return request<MeetingParticipantView>(`/meetings/${meetingId}/acknowledge`, {
    method: 'POST',
    body: input,
  });
}

export function markAttendance(
  meetingId: string,
  input: MarkAttendanceInput,
): Promise<MeetingParticipantView[]> {
  return request<MeetingParticipantView[]>(`/meetings/${meetingId}/attendance`, {
    method: 'POST',
    body: input,
  });
}

export function requestReschedule(
  meetingId: string,
  input: CreateRescheduleInput,
): Promise<RescheduleRequestView> {
  return request<RescheduleRequestView>(`/meetings/${meetingId}/reschedule`, {
    method: 'POST',
    body: input,
  });
}

export function listMySessions(): Promise<SessionView[]> {
  return request<SessionView[]>('/sessions/my');
}

export function createSession(input: CreateSessionInput): Promise<SessionView> {
  return request<SessionView>('/sessions', {
    method: 'POST',
    body: input,
  });
}

export function getSessionDetail(id: string): Promise<SessionView> {
  return request<SessionView>(`/sessions/${id}`);
}

export function updateSession(id: string, input: UpdateSessionInput): Promise<SessionView> {
  return request<SessionView>(`/sessions/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function listMyAllocations(): Promise<Paginated<AllocationView>> {
  return request<Paginated<AllocationView>>('/allocations?isActive=true&pageSize=100');
}

export function listNotifications(page = 1, pageSize = 20): Promise<Paginated<NotificationView>> {
  return request<Paginated<NotificationView>>(
    `/notifications?page=${page}&pageSize=${pageSize}`,
  );
}

export function markNotificationRead(id: string): Promise<NotificationView> {
  return request<NotificationView>(`/notifications/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead(): Promise<{ updatedCount: number }> {
  return request<{ updatedCount: number }>('/notifications/read-all', { method: 'PATCH' });
}

export function listDepartments(): Promise<DepartmentView[]> {
  return request<DepartmentView[]>('/departments');
}
