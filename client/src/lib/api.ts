/**
 * Cliente HTTP do back-end central (monólito Express + PostgreSQL).
 * Base: VITE_API_URL (dev: http://localhost:8082/api) ou mesma origem (/api, atrás do nginx).
 */

const TOKEN_KEY = "wc_diarias_api_token_v1";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function envApiUrl(): string {
  try {
    return (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL || "";
  } catch {
    return "";
  }
}

export function getApiBase(): string {
  return envApiUrl() || "/api";
}

function buildApiUrl(path: string): string {
  const base = getApiBase().replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  // As chamadas legadas já incluem /api; evita /api/api/... quando a base é /api.
  if (base.endsWith("/api") && (normalizedPath === "/api" || normalizedPath.startsWith("/api/"))) {
    return `${base}${normalizedPath.slice(4)}`;
  }

  return `${base}${normalizedPath}`;
}

export function getApiToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setApiToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage bloqueado */
  }
}

export async function apiFetch<T>(method: string, path: string, body?: unknown, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const token = getApiToken();
    const res = await fetch(buildApiUrl(path), {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (!res.ok) throw new ApiError(res.status, data?.error || `Erro ${res.status} no servidor central.`);
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Sonda rápida: o servidor central está acessível? (cache de 4s evita spam de rede) */
let lastProbe = { at: 0, up: false };
export async function serverHealth(): Promise<boolean> {
  if (Date.now() - lastProbe.at < 4000) return lastProbe.up;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(buildApiUrl("/health"), { signal: controller.signal });
    clearTimeout(timer);
    lastProbe = { at: Date.now(), up: res.ok };
  } catch {
    lastProbe = { at: Date.now(), up: false };
  }
  return lastProbe.up;
}
