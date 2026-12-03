import type {
  AllocationView,
  AuditLogView,
  CreateMeetingResponse,
  DepartmentDetailView,
  DepartmentView,
  ErrorEnvelope,
  HodDashboardView,
  LoginResponse,
  MeetingDetailView,
  MeetingStatus,
  MeetingView,
  Paginated,
  RefreshResponse,
  RescheduleRequestView,
  Role,
  UserStatus,
  UserView,
} from '@rec/shared-types';
import type {
  CreateAllocationInput,
  CreateDepartmentInput,
  CreateMeetingInput,
  CreateUserInput,
  DecideRescheduleInput,
  UpdateAllocationInput,
  UpdateMeetingInput,
  UpdateUserInput,
} from '@rec/validation';

export const API_URL: string = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/+$/, '');

const STORAGE_KEY = 'rec_admin_session';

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

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

type ExpiredListener = () => void;
let expiredListener: ExpiredListener | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function onSessionExpired(listener: ExpiredListener | null): void {
  expiredListener = listener;
}

function readTokens(): StoredTokens | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTokens>;
    if (typeof parsed.accessToken === 'string' && typeof parsed.refreshToken === 'string') {
      return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken };
    }
    return null;
  } catch {
    return null;
  }
}

function writeTokens(tokens: StoredTokens): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(STORAGE_KEY);
}

export function hasStoredSession(): boolean {
  return readTokens() !== null;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

async function rawRequest(path: string, options: RequestOptions, accessToken?: string): Promise<Response> {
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
    // Non-JSON response body
  }
  throw new ApiError(response.status, message, details);
}

async function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const tokens = readTokens();
      if (!tokens) return false;
      const response = await rawRequest('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: tokens.refreshToken },
      });
      if (!response.ok) {
        clearTokens();
        expiredListener?.();
        return false;
      }
      const next = (await response.json()) as RefreshResponse;
      writeTokens({ accessToken: next.accessToken, refreshToken: next.refreshToken });
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false;
  const tokens = useAuth ? readTokens() : null;

  let response = await rawRequest(path, options, tokens?.accessToken);
  if (useAuth && response.status === 401 && (await refreshSession())) {
    response = await rawRequest(path, options, readTokens()?.accessToken);
  }
  return parse<T>(response);
}

function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

// ───────────────────────── Auth ─────────────────────────

export async function login(email: string, password: string): Promise<LoginResponse> {
  const result = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
  writeTokens({ accessToken: result.accessToken, refreshToken: result.refreshToken });
  return result;
}

export async function logout(): Promise<void> {
  const tokens = readTokens();
  try {
    if (tokens) {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: { refreshToken: tokens.refreshToken },
        auth: false,
      });
    }
  } catch {
    // Best effort: clear local tokens regardless of server errors.
  } finally {
    clearTokens();
  }
}

export function getMe(): Promise<UserView> {
  return apiRequest<UserView>('/auth/me');
}

// ───────────────────────── Users ─────────────────────────

export interface ListUsersParams {
  page?: number;
  pageSize?: number;
  role?: Role | '';
  status?: UserStatus | '';
  departmentId?: string;
  search?: string;
}

export function listUsers(params: ListUsersParams = {}): Promise<Paginated<UserView>> {
  return apiRequest<Paginated<UserView>>(
    `/users${toQueryString({
      page: params.page,
      pageSize: params.pageSize,
      role: params.role || undefined,
      status: params.status || undefined,
      departmentId: params.departmentId || undefined,
      search: params.search || undefined,
    })}`,
  );
}

export function createUser(input: CreateUserInput): Promise<UserView> {
  return apiRequest<UserView>('/users', { method: 'POST', body: input });
}

export function updateUser(id: string, input: UpdateUserInput): Promise<UserView> {
  return apiRequest<UserView>(`/users/${id}`, { method: 'PATCH', body: input });
}

// ───────────────────────── Departments ─────────────────────────

export function listDepartments(): Promise<DepartmentView[]> {
  return apiRequest<DepartmentView[]>('/departments');
}

export function getDepartmentDetail(id: string): Promise<DepartmentDetailView> {
  return apiRequest<DepartmentDetailView>(`/departments/${id}`);
}

export function createDepartment(input: CreateDepartmentInput): Promise<DepartmentView> {
  return apiRequest<DepartmentView>('/departments', { method: 'POST', body: input });
}

// ───────────────────────── Allocations ─────────────────────────

export interface ListAllocationsParams {
  page?: number;
  pageSize?: number;
  mentorId?: string;
  studentId?: string;
  academicYear?: string;
  isActive?: boolean;
}

export function listAllocations(
  params: ListAllocationsParams = {},
): Promise<Paginated<AllocationView>> {
  return apiRequest<Paginated<AllocationView>>(
    `/allocations${toQueryString({
      page: params.page,
      pageSize: params.pageSize,
      mentorId: params.mentorId,
      studentId: params.studentId,
      academicYear: params.academicYear,
      isActive: params.isActive,
    })}`,
  );
}

export function createAllocation(input: CreateAllocationInput): Promise<AllocationView> {
  return apiRequest<AllocationView>('/allocations', { method: 'POST', body: input });
}

export function updateAllocation(id: string, input: UpdateAllocationInput): Promise<AllocationView> {
  return apiRequest<AllocationView>(`/allocations/${id}`, { method: 'PATCH', body: input });
}

// ───────────────────────── Audit Logs ─────────────────────────

export function listAuditLogs(page = 1, pageSize = 20): Promise<Paginated<AuditLogView>> {
  return apiRequest<Paginated<AuditLogView>>(
    `/audit-logs${toQueryString({ page, pageSize })}`,
  );
}

// ───────────────────────── Meetings & Reschedules ─────────────────────────

export interface ListMeetingsParams {
  page?: number;
  pageSize?: number;
  weekStart?: string;
  departmentId?: string;
  status?: MeetingStatus | '';
}

export function listMeetings(params: ListMeetingsParams = {}): Promise<Paginated<MeetingView>> {
  return apiRequest<Paginated<MeetingView>>(
    `/meetings${toQueryString({
      page: params.page,
      pageSize: params.pageSize,
      weekStart: params.weekStart || undefined,
      departmentId: params.departmentId || undefined,
      status: params.status || undefined,
    })}`,
  );
}

export function getMeetingDetail(id: string): Promise<MeetingDetailView> {
  return apiRequest<MeetingDetailView>(`/meetings/${id}`);
}

export function createMeeting(input: CreateMeetingInput): Promise<CreateMeetingResponse> {
  return apiRequest<CreateMeetingResponse>('/meetings', { method: 'POST', body: input });
}

export function updateMeeting(id: string, input: UpdateMeetingInput): Promise<MeetingDetailView> {
  return apiRequest<MeetingDetailView>(`/meetings/${id}`, { method: 'PATCH', body: input });
}

export function decideReschedule(
  id: string,
  input: DecideRescheduleInput,
): Promise<RescheduleRequestView> {
  return apiRequest<RescheduleRequestView>(`/reschedules/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

// ───────────────────────── Dashboard ─────────────────────────

export function getHodDashboard(departmentId?: string): Promise<HodDashboardView> {
  return apiRequest<HodDashboardView>(
    `/dashboard/hod${toQueryString({ departmentId: departmentId || undefined })}`,
  );
}
