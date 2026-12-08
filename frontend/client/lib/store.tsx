import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { AppState, api, clearToken, getToken, setToken } from "./api";

export type Role = "sa" | "supervisor" | "supplies";

export const DEPARTMENTS = ["BSIT", "BSA", "BSED", "BSBA", "BSHM", "BSPA", "BSSW", "BTVTEd"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const ROLE_LABELS: Record<Role, string> = {
  sa: "Student Assistant",
  supervisor: "Supervisor",
  supplies: "Supplies Office",
};

export const CATEGORIES = ["Paper", "Writing", "Filing", "Printing", "Desk Items", "Cleaning"];

export interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  email: string;
  department: Department | null;
  active: boolean;
  createdAt: string;
}

export interface Supply {
  id: string;
  name: string;
  category: string;
  description: string;
  qty: number;
  min: number;
  department: Department;
}

export interface Txn {
  id: string;
  date: string;
  itemId: string;
  itemName: string;
  type: "RESTOCK" | "CONSUME";
  qty: number;
  remarks: string;
  user: string;
  department: Department;
  requestCode?: string;
}

export type RequestStatus =
  | "pending_supervisor"
  | "approved_supervisor"
  | "pending_supplies"
  | "awaiting_restock"
  | "completed"
  | "declined_supervisor"
  | "declined_supplies";

export const OPEN_STATUSES: RequestStatus[] = [
  "pending_supervisor",
  "approved_supervisor",
  "pending_supplies",
  "awaiting_restock",
];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  pending_supervisor: "Pending supervisor",
  approved_supervisor: "Awaiting forward",
  pending_supplies: "At supplies office",
  awaiting_restock: "Ready to restock",
  completed: "Completed",
  declined_supervisor: "Declined by supervisor",
  declined_supplies: "Declined by supplies",
};

export interface RequestEvent {
  at: string;
  actor: string;
  action: string;
  note?: string;
}

export interface RestockRequest {
  id: string;
  code: string;
  itemId: string;
  itemName: string;
  category: string;
  qty: number;
  reason: string;
  department: Department;
  requestedById: string;
  requestedBy: string;
  createdAt: string;
  status: RequestStatus;
  supervisorName?: string;
  supervisorRemarks?: string;
  supervisorAt?: string;
  forwardedAt?: string;
  suppliesName?: string;
  suppliesRemarks?: string;
  suppliesAt?: string;
  receivedQty?: number;
  receivedAt?: string;
  events: RequestEvent[];
}

interface Data {
  users: User[];
  supplies: Supply[];
  txns: Txn[];
  requests: RestockRequest[];
}

const EMPTY: Data = { users: [], supplies: [], txns: [], requests: [] };

export const isLow = (s: Supply) => s.qty <= s.min;
export const isOpen = (r: RestockRequest) => OPEN_STATUSES.includes(r.status);
export const canRestock = (u: User | null) => u?.role === "sa";

export const requestBucket = (s: RequestStatus): "open" | "completed" | "declined" =>
  s === "completed" ? "completed" : s.startsWith("declined") ? "declined" : "open";

const today = () => new Date().toISOString().slice(0, 10);

export function formatDate(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(iso: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export type LoginResult = { ok: true; role: Role } | { ok: false; error: string };

interface CreateAccountInput {
  name: string;
  username: string;
  email: string;
  role: "sa" | "supervisor";
  department: Department;
  password: string;
}

interface Store extends Data {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  addSupply: (input: { name: string; category: string; description: string; qty: number; min: number }) => Promise<string | null>;
  updateSupply: (
    id: string,
    input: { name: string; category: string; description: string; min: number },
  ) => Promise<string | null>;
  deleteSupply: (id: string) => Promise<string | null>;
  consume: (itemId: string, qty: number, remarks: string) => Promise<string | null>;
  createRequest: (itemId: string, qty: number, reason: string) => Promise<string | null>;
  supervisorApprove: (id: string, remarks: string) => Promise<string | null>;
  supervisorDecline: (id: string, reason: string) => Promise<string | null>;
  forwardRequest: (id: string) => Promise<string | null>;
  suppliesApprove: (id: string, remarks: string) => Promise<string | null>;
  suppliesDecline: (id: string, reason: string) => Promise<string | null>;
  receiveRestock: (id: string, qty: number, remarks: string) => Promise<string | null>;
  createAccount: (input: CreateAccountInput) => Promise<string | null>;
  updateAccount: (id: string, patch: { name: string; email: string; password?: string }) => Promise<string | null>;
  setAccountActive: (id: string, active: boolean) => Promise<string | null>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
export { today };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const apply = (next: AppState) => {
    setUser(next.user);
    setData({ users: next.users, supplies: next.supplies, txns: next.txns, requests: next.requests });
  };

  // Restore the session from the stored API token on first load.
  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    let alive = true;
    api
      .state()
      .then((next) => {
        if (alive) apply(next);
      })
      .catch(() => {
        clearToken();
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const attempt = async (run: () => Promise<AppState>) => {
    try {
      apply(await run());
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Something went wrong.";
    }
  };

  const store: Store = {
    user,
    ready,
    ...data,

    login: async (username, password) => {
      try {
        const result = await api.login(username.trim(), password);
        setToken(result.token);
        apply(result.state);
        return { ok: true, role: result.state.user.role };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : "Unable to sign in." };
      }
    },

    logout: async () => {
      try {
        await api.logout();
      } catch {
        // The token may already be invalid; clear the session either way.
      }
      clearToken();
      setUser(null);
      setData(EMPTY);
    },

    addSupply: (input) => attempt(() => api.addSupply(input)),
    updateSupply: (id, input) => attempt(() => api.updateSupply(id, input)),
    deleteSupply: (id) => attempt(() => api.deleteSupply(id)),
    consume: (itemId, qty, remarks) => attempt(() => api.consume(itemId, qty, remarks)),
    createRequest: (itemId, qty, reason) => attempt(() => api.createRequest(itemId, qty, reason)),
    supervisorApprove: (id, remarks) => attempt(() => api.supervisorApprove(id, remarks)),
    supervisorDecline: (id, reason) => attempt(() => api.supervisorDecline(id, reason)),
    forwardRequest: (id) => attempt(() => api.forwardRequest(id)),
    suppliesApprove: (id, remarks) => attempt(() => api.suppliesApprove(id, remarks)),
    suppliesDecline: (id, reason) => attempt(() => api.suppliesDecline(id, reason)),
    receiveRestock: (id, qty, remarks) => attempt(() => api.receiveRestock(id, qty, remarks)),
    createAccount: (input) => attempt(() => api.createAccount(input)),
    updateAccount: (id, patch) => attempt(() => api.updateAccount(id, patch)),
    setAccountActive: (id, active) => attempt(() => api.setAccountActive(id, active)),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
