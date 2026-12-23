import type {
  ActivityLogRow,
  AuthResponse,
  Equipment,
  EquipmentInput,
  HealthStatus,
  User,
} from '../types/equipment.ts';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

function parseErrorDetail(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const detail = (body as {detail?: unknown}).detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as {msg?: unknown};
    if (first && typeof first.msg === 'string') return first.msg;
  }
  return fallback;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
    throw new ApiError(
      response.status,
      parseErrorDetail(parsed, `Request failed with status ${response.status}`)
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export interface EquipmentFilters {
  status?: string;
  type?: string;
  search?: string;
}

export const api = {
  health(): Promise<HealthStatus> {
    return request<HealthStatus>('/api/health');
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({email, password}),
    });
  },

  register(email: string, full_name: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({email, full_name, password}),
    });
  },

  me(token: string): Promise<User> {
    return request<User>('/api/auth/me', {method: 'GET'}, token);
  },

  listEquipment(filters?: EquipmentFilters): Promise<Equipment[]> {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters?.type && filters.type !== 'All') params.set('type', filters.type);
    if (filters?.search && filters.search.trim()) params.set('search', filters.search.trim());
    const query = params.toString();
    return request<Equipment[]>(`/api/equipment${query ? `?${query}` : ''}`);
  },

  listActivity(): Promise<ActivityLogRow[]> {
    return request<ActivityLogRow[]>('/api/activity');
  },

  getEquipment(id: number): Promise<Equipment> {
    return request<Equipment>(`/api/equipment/${id}`);
  },

  createEquipment(input: EquipmentInput, token: string): Promise<Equipment> {
    return request<Equipment>(
      '/api/equipment',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      token
    );
  },

  updateEquipment(
    id: number,
    input: Partial<EquipmentInput>,
    token: string
  ): Promise<Equipment> {
    return request<Equipment>(
      `/api/equipment/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
      token
    );
  },

  deleteEquipment(id: number, token: string): Promise<{deleted: boolean; id: number}> {
    return request<{deleted: boolean; id: number}>(
      `/api/equipment/${id}`,
      {method: 'DELETE'},
      token
    );
  },
};
