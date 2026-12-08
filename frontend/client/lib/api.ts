import type { RestockRequest, Supply, Txn, User } from "./store";

export interface AppState {
  user: User;
  users: User[];
  supplies: Supply[];
  txns: Txn[];
  requests: RestockRequest[];
}

const TOKEN_KEY = "supplytrack.token";
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Token ${token}`;

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new Error("Cannot reach the backend. Start the Django server on 127.0.0.1:8000.");
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((payload as { error?: string }).error ?? `Request failed (${response.status}).`);
  }
  return payload as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; state: AppState }>("/login/", { method: "POST", body: { username, password } }),
  logout: () => request<{ ok: boolean }>("/logout/", { method: "POST" }),
  state: () => request<AppState>("/state/"),

  addSupply: (body: { name: string; category: string; description: string; qty: number; min: number }) =>
    request<AppState>("/supplies/", { method: "POST", body }),
  updateSupply: (id: string, body: { name: string; category: string; description: string; min: number }) =>
    request<AppState>(`/supplies/${id}/`, { method: "PATCH", body }),
  deleteSupply: (id: string) => request<AppState>(`/supplies/${id}/`, { method: "DELETE" }),
  consume: (id: string, qty: number, remarks: string) =>
    request<AppState>(`/supplies/${id}/consume/`, { method: "POST", body: { qty, remarks } }),

  createRequest: (itemId: string, qty: number, reason: string) =>
    request<AppState>("/requests/", { method: "POST", body: { itemId, qty, reason } }),
  supervisorApprove: (id: string, remarks: string) =>
    request<AppState>(`/requests/${id}/approve-supervisor/`, { method: "POST", body: { remarks } }),
  supervisorDecline: (id: string, reason: string) =>
    request<AppState>(`/requests/${id}/decline-supervisor/`, { method: "POST", body: { reason } }),
  forwardRequest: (id: string) => request<AppState>(`/requests/${id}/forward/`, { method: "POST", body: {} }),
  suppliesApprove: (id: string, remarks: string) =>
    request<AppState>(`/requests/${id}/approve-supplies/`, { method: "POST", body: { remarks } }),
  suppliesDecline: (id: string, reason: string) =>
    request<AppState>(`/requests/${id}/decline-supplies/`, { method: "POST", body: { reason } }),
  receiveRestock: (id: string, qty: number, remarks: string) =>
    request<AppState>(`/requests/${id}/receive/`, { method: "POST", body: { qty, remarks } }),

  createAccount: (body: {
    name: string;
    username: string;
    email: string;
    role: "sa" | "supervisor";
    department: string;
    password: string;
  }) => request<AppState>("/accounts/", { method: "POST", body }),
  updateAccount: (id: string, body: { name: string; email: string; password?: string }) =>
    request<AppState>(`/accounts/${id}/`, { method: "PATCH", body }),
  setAccountActive: (id: string, active: boolean) =>
    request<AppState>(`/accounts/${id}/active/`, { method: "POST", body: { active } }),
};
