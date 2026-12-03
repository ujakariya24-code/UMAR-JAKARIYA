import type {
  AdminProfileDTO,
  PublicItineraryDTO,
  TripAgendaDTO,
  TripDetailDTO,
  TripDTO,
  TripStatus,
} from '../shared/types.ts';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const message =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Permintaan gagal (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return payload as T;
}

function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// =========================================================================
// Public Customer API
// =========================================================================
export async function fetchPublicItinerary(slug: string): Promise<PublicItineraryDTO> {
  const res = await fetch(`/api/public/trips/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });
  return parseResponse<PublicItineraryDTO>(res);
}

// =========================================================================
// Admin Authentication API (Server-verified scrypt + Bearer session tokens)
// =========================================================================
export interface AuthSessionResponse {
  token: string;
  user: AdminProfileDTO;
}

export async function fetchAdminAuthStatus(): Promise<{
  needsSetup: boolean;
  envOverrideActive: boolean;
}> {
  const res = await fetch('/api/admin/auth/status', {
    cache: 'no-store',
  });
  return parseResponse<{ needsSetup: boolean; envOverrideActive: boolean }>(res);
}

export async function loginAdminWithPassword(
  username: string,
  password: string
): Promise<AuthSessionResponse> {
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseResponse<AuthSessionResponse>(res);
}

export async function setupInitialAdmin(
  username: string,
  password: string,
  name?: string
): Promise<AuthSessionResponse> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, name }),
  });
  return parseResponse<AuthSessionResponse>(res);
}

export async function logoutAdminSession(token: string): Promise<void> {
  await fetch('/api/admin/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function changeAdminPasswordApi(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{ updated: boolean }> {
  const res = await fetch('/api/admin/auth/change-password', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseResponse<{ updated: boolean }>(res);
}

// =========================================================================
// Admin Authenticated API
// =========================================================================
export async function fetchAdminProfile(token: string): Promise<AdminProfileDTO> {
  const res = await fetch('/api/admin/me', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseResponse<AdminProfileDTO>(res);
}

export async function fetchAdminTrips(
  token: string,
  params?: { status?: string; search?: string }
): Promise<TripDTO[]> {
  const query = new URLSearchParams();
  if (params?.status && params.status !== 'all') {
    query.set('status', params.status);
  }
  if (params?.search && params.search.trim()) {
    query.set('q', params.search.trim());
  }
  const qs = query.toString();
  const res = await fetch(`/api/admin/trips${qs ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseResponse<TripDTO[]>(res);
}

export async function fetchAdminTripDetail(
  token: string,
  tripId: number
): Promise<TripDetailDTO> {
  const res = await fetch(`/api/admin/trips/${tripId}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  return parseResponse<TripDetailDTO>(res);
}

export interface TripPayload {
  tripName: string;
  customerName: string;
  groupName: string;
  startDate: string;
  endDate: string;
  status?: TripStatus;
}

export async function createAdminTrip(
  token: string,
  payload: TripPayload
): Promise<TripDTO> {
  const res = await fetch('/api/admin/trips', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse<TripDTO>(res);
}

export async function updateAdminTrip(
  token: string,
  tripId: number,
  payload: TripPayload
): Promise<TripDTO> {
  const res = await fetch(`/api/admin/trips/${tripId}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse<TripDTO>(res);
}

export async function updateAdminTripStatus(
  token: string,
  tripId: number,
  status: TripStatus
): Promise<TripDTO> {
  const res = await fetch(`/api/admin/trips/${tripId}/status`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ status }),
  });
  return parseResponse<TripDTO>(res);
}

export async function regenerateAdminTripSlug(
  token: string,
  tripId: number
): Promise<TripDTO> {
  const res = await fetch(`/api/admin/trips/${tripId}/regenerate-slug`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseResponse<TripDTO>(res);
}

export async function deleteAdminTrip(
  token: string,
  tripId: number
): Promise<{ deleted: boolean }> {
  const res = await fetch(`/api/admin/trips/${tripId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse<{ deleted: boolean }>(res);
}

export interface AgendaPayload {
  activityDate: string;
  startTime: string;
  endTime?: string | null;
  activityName: string;
  activityDescription?: string | null;
  activityNote?: string | null;
}

export async function createAdminAgenda(
  token: string,
  tripId: number,
  payload: AgendaPayload
): Promise<TripAgendaDTO> {
  const res = await fetch(`/api/admin/trips/${tripId}/agendas`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse<TripAgendaDTO>(res);
}

export async function updateAdminAgenda(
  token: string,
  tripId: number,
  agendaId: number,
  payload: AgendaPayload
): Promise<TripAgendaDTO> {
  const res = await fetch(`/api/admin/trips/${tripId}/agendas/${agendaId}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseResponse<TripAgendaDTO>(res);
}

export async function deleteAdminAgenda(
  token: string,
  tripId: number,
  agendaId: number
): Promise<{ deleted: boolean }> {
  const res = await fetch(`/api/admin/trips/${tripId}/agendas/${agendaId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse<{ deleted: boolean }>(res);
}

export async function reorderAdminAgendas(
  token: string,
  tripId: number,
  orderedAgendaIds: number[]
): Promise<{ reordered: boolean }> {
  const res = await fetch(`/api/admin/trips/${tripId}/agendas/reorder`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ orderedAgendaIds }),
  });
  return parseResponse<{ reordered: boolean }>(res);
}

export function buildPublicItineraryUrl(publicSlug: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/j/${publicSlug}`;
}
