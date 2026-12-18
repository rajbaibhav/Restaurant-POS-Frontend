import { MenuStatus, OrderItem, Transaction } from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface AuthUserProfile {
  _id: string;
  name: string;
  role: string;
  status: 'approved' | 'pending';
}

export interface LoginResponse {
  _id: string;
  name: string;
  role: string;
  token: string;
}

export interface RegisterResponse {
  _id: string;
  name: string;
  role: string;
  status: string;
  message: string;
}

export interface RunningBillItem {
  name: string;
  pricePerItem: number;
  quantity: number;
  totalPrice: number;
}

export interface RunningBillResponse {
  tableId: number;
  items: RunningBillItem[];
  subtotal: number;
  total: number;
}

export interface BillRegistryResponse {
  date: string;
  summary: {
    totalRevenue: number;
    totalBills: number;
    totalItemsServed: number;
  };
  transactions: Record<string, unknown>[];
}

export type AddMenuItemResponse = {
  _id: string;
  name: string;
  price: number | string;
  category: string;
  isVeg: boolean;
  image?: string;
  status?: MenuStatus;
} & Record<string, unknown>;

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  fallbackMsg = 'Request failed'
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { message?: string };
    throw new ApiError(res.status, errBody.message || fallbackMsg);
  }
  return res.json() as Promise<T>;
}

const authHeaders = (token: string): HeadersInit => ({
  Authorization: `Bearer ${token}`,
});

const authJsonHeaders = (token: string): HeadersInit => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token}`,
});

// ── Identity ──────────────────────────────────────────────────
// Called on mount to restore role when the user has an existing token (page refresh)
export const fetchCurrentUser = (token: string): Promise<AuthUserProfile> =>
  requestJson<AuthUserProfile>('/auth/me', { headers: authHeaders(token) }, 'Session expired');

// ── Billing ───────────────────────────────────────────────────
// Returns server-calculated bill totals (prevents display/charge mismatch)
export const fetchRunningBill = (tableId: number, token: string): Promise<RunningBillResponse> =>
  requestJson<RunningBillResponse>(
    `/tables/${tableId}/bill`,
    { headers: authHeaders(token) },
    'Failed to fetch running bill'
  );

// Backend reads { name, pin } — not userId/password/role
export const login = (name: string, pin: string): Promise<LoginResponse> =>
  requestJson<LoginResponse>(
    '/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, pin }),
    },
    'Login failed'
  );

export const register = (name: string, pin: string): Promise<RegisterResponse> =>
  requestJson<RegisterResponse>(
    '/auth/register',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, pin }),
    },
    'Registration failed'
  );

export const fetchMenu = (token: string): Promise<Record<string, unknown>[]> =>
  requestJson<Record<string, unknown>[]>('/menu', { headers: authHeaders(token) }, 'Failed to fetch menu');

export interface CreateTablesBatchPayload {
  count: number;
  label?: string;
  status?: 'AVAILABLE' | 'RESERVED';
}

export interface CreateTablesBatchResponse {
  message: string;
  tables: Record<string, unknown>[];
}

export const fetchTables = (token: string): Promise<Record<string, unknown>[]> =>
  requestJson<Record<string, unknown>[]>('/tables', { headers: authHeaders(token) }, 'Failed to fetch tables');

export const createTablesBatch = (
  payload: CreateTablesBatchPayload,
  token: string
): Promise<CreateTablesBatchResponse> =>
  requestJson<CreateTablesBatchResponse>(
    '/tables/batch',
    {
      method: 'POST',
      headers: authJsonHeaders(token),
      body: JSON.stringify(payload),
    },
    'Failed to create tables'
  );

export const deleteTableApi = (
  tableId: number,
  token: string
): Promise<{ message: string }> =>
  requestJson<{ message: string }>(
    `/tables/${tableId}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
    'Failed to delete table'
  );

export const updateTableOrder = (
  tableId: number,
  items: OrderItem[],
  token: string
): Promise<Record<string, unknown>> =>
  requestJson<Record<string, unknown>>(
    `/tables/${tableId}/order`,
    {
      method: 'PUT',
      headers: authJsonHeaders(token),
      body: JSON.stringify({ items }),
    },
    'Failed to update table order'
  );

// Backend only needs tableId and paymentMethod (plus optional customerName) — it re-calculates the total securely
export const finalizeTransaction = (
  tableId: number,
  paymentMethod: Transaction['paymentMethod'],
  token: string,
  customerName?: string
): Promise<{ message: string; transaction: Record<string, unknown> }> => {
  const trimmedName = typeof customerName === 'string' ? customerName.trim() : '';
  return requestJson<{ message: string; transaction: Record<string, unknown> }>(
    '/transactions',
    {
      method: 'POST',
      headers: authJsonHeaders(token),
      body: JSON.stringify({
        tableId,
        paymentMethod,
        ...(trimmedName ? { customerName: trimmedName } : {}),
      }),
    },
    'Failed to finalize transaction'
  );
};

// ── Staff Management ─────────────────────────────────────────
export const fetchAllUsers = (token: string): Promise<AuthUserProfile[]> =>
  requestJson<AuthUserProfile[]>('/auth/all-users', { headers: authHeaders(token) }, 'Failed to fetch users');

export const updateUser = (
  id: string,
  body: Record<string, unknown>,
  token: string
): Promise<AuthUserProfile & { message?: string }> =>
  requestJson<AuthUserProfile & { message?: string }>(
    `/auth/update/${id}`,
    {
      method: 'PUT',
      headers: authJsonHeaders(token),
      body: JSON.stringify(body),
    },
    'Failed to update user'
  );

export const deleteUser = (id: string, token: string): Promise<{ message: string }> =>
  requestJson<{ message: string }>(
    `/auth/delete/${id}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    },
    'Failed to delete user'
  );

// ── Menu Management ──────────────────────────────────────────
export const updateMenuItemStatus = (
  id: string,
  status: MenuStatus,
  token: string
): Promise<Record<string, unknown>> =>
  requestJson<Record<string, unknown>>(
    `/menu/${id}`,
    {
      method: 'PUT',
      headers: authJsonHeaders(token),
      body: JSON.stringify({ status }),
    },
    'Failed to update menu item status'
  );

export const addMenuItemApi = (formData: FormData, token: string): Promise<AddMenuItemResponse> =>
  requestJson<AddMenuItemResponse>(
    '/menu',
    {
      method: 'POST',
      headers: authHeaders(token), // No Content-Type — browser sets multipart boundary
      body: formData,
    },
    'Failed to add menu item'
  );

export const fetchTransactions = (token: string): Promise<Record<string, unknown>[]> =>
  requestJson<Record<string, unknown>[]>(
    '/transactions',
    { headers: authHeaders(token) },
    'Failed to fetch transactions'
  );

export const fetchBillRegistry = (token: string): Promise<BillRegistryResponse> =>
  requestJson<BillRegistryResponse>(
    '/transactions/registry',
    { headers: authHeaders(token) },
    'Failed to fetch bill registry'
  );

export const changePin = (
  newPin: string,
  confirmNewPin: string,
  token: string
): Promise<{ message: string }> =>
  requestJson<{ message: string }>(
    '/auth/change-password',
    {
      method: 'PUT',
      headers: authJsonHeaders(token),
      body: JSON.stringify({ newPin, confirmNewPin }),
    },
    'Failed to change PIN'
  );
