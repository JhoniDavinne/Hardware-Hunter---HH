import type {
  Advertisement,
  CategoryOption,
  DashboardStats,
  LocationOption,
  SavedSearch,
  SearchRequest,
  SearchRunResponse,
  UrlPreview,
} from "@shared/types";

const ACCESS_KEY = "hh-access";
const API_MODE_KEY = "hh-api-mode";
const LOCAL_API_BASE_URL = "http://localhost:3000";

export type ApiMode = "cloud" | "local";

export function getApiMode(): ApiMode {
  return localStorage.getItem(API_MODE_KEY) === "local" ? "local" : "cloud";
}

function apiBaseUrl(): string {
  if (getApiMode() === "local") return LOCAL_API_BASE_URL;
  return (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
}

export async function switchApiMode(mode: ApiMode): Promise<void> {
  if (mode === "local") {
    const response = await fetch(`${LOCAL_API_BASE_URL}/api/health`, { cache: "no-store" });
    if (!response.ok) throw new Error("Docker local não respondeu. Inicie a plataforma no Docker e tente novamente.");
  }
  localStorage.setItem(API_MODE_KEY, mode);
  window.location.reload();
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(sessionStorage.getItem(ACCESS_KEY) ? { "x-hh-access": sessionStorage.getItem(ACCESS_KEY)! } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (response.status === 401) window.dispatchEvent(new Event("hh-access-denied"));
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? `Erro ${response.status}`);
  return body as T;
}

export const api = {
  verifyAccess: async (code: string): Promise<void> => {
    const response = await fetch(`${apiBaseUrl()}/api/access`, { headers: { "x-hh-access": code } });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) throw new Error(body.error ?? "Senha incorreta.");
  },
  categories: () => request<CategoryOption[]>("/api/categories"),
  locations: () => request<LocationOption[]>("/api/locations"),
  dashboard: () => request<DashboardStats>("/api/dashboard"),
  tags: () => request<Array<{ tag: string; keywords: string[] }>>("/api/tags"),
  createTag: (tag: string) =>
    request<{ tag: string; keywords: string[] }>("/api/tags", { method: "POST", body: JSON.stringify({ tag }) }),
  deleteTag: (tag: string) => request<void>(`/api/tags/${encodeURIComponent(tag)}`, { method: "DELETE" }),
  preview: (body: SearchRequest) => request<UrlPreview>("/api/url-preview", { method: "POST", body: JSON.stringify(body) }),
  search: (body: SearchRequest) => request<{ id: number; preview: UrlPreview }>("/api/search", { method: "POST", body: JSON.stringify(body) }),
  run: (id: number) => request<SearchRunResponse>(`/api/search/${id}`),
  latestRun: () => request<{ id: number } | undefined>("/api/search/latest"),
  cancel: (id: number) => request<{ ok: boolean }>(`/api/search/${id}/cancel`, { method: "POST" }),
  advertisements: (favorite = false) => request<Advertisement[]>(`/api/advertisements?favorite=${favorite}&limit=200`),
  clearHistory: () => request<{ removed: number; kept: number }>("/api/history", { method: "DELETE" }),
  favorite: (id: number) => request<Advertisement>(`/api/advertisements/${id}/favorite`, { method: "POST", body: "{}" }),
  unfavorite: (id: number) => request<void>(`/api/advertisements/${id}/favorite`, { method: "DELETE" }),
  saved: () => request<SavedSearch[]>("/api/saved-searches"),
  createSaved: (name: string, search: SearchRequest) =>
    request<SavedSearch>("/api/saved-searches", { method: "POST", body: JSON.stringify({ name, request: search }) }),
  updateSaved: (id: number, name: string, search: SearchRequest) =>
    request<SavedSearch>(`/api/saved-searches/${id}`, { method: "PUT", body: JSON.stringify({ name, request: search }) }),
  deleteSaved: (id: number) => request<void>(`/api/saved-searches/${id}`, { method: "DELETE" }),
  runSaved: (id: number) => request<{ id: number; preview: UrlPreview }>(`/api/saved-searches/${id}/run`, { method: "POST" }),
  exit: () => request<{ ok: boolean }>("/api/exit", { method: "POST" }),
};
