import { apiFetch, serverHealth } from "./api";
import type { Worker, Plan, Payment, Holiday, CompanySettings } from "@/contexts/operations/OperationsContext";
import type { DailyRecord, ActivityLog } from "@/types";

/**
 * Sincronização total com o servidor central.
 * - pull(): traz tudo (workers, plans, payments, holidays, records, settings)
 * - push(): envia em lote apenas o que mudou (fila offline persistida)
 * O modo local continua funcionando quando o servidor está fora do ar.
 */

export interface ServerState {
  pulledAt: string;
  workers: Worker[];
  plans: Plan[];
  payments: Payment[];
  holidays: Holiday[];
  records: DailyRecord[];
  settings: CompanySettings | null;
}

const PENDING_KEY = "wc_diarias_sync_pending_v1";

interface PendingBatch {
  workers?: unknown[];
  records?: unknown[];
  plans?: unknown[];
  payments?: unknown[];
  holidays?: unknown[];
  settings?: unknown;
  deleteRecords?: string[];
  deleteHolidays?: string[];
}

function readPending(): PendingBatch {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || "{}") as PendingBatch;
  } catch {
    return {};
  }
}

function writePending(p: PendingBatch): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {
    /* storage bloqueado */
  }
}

function mergePending(current: PendingBatch, patch: PendingBatch): PendingBatch {
  const out: PendingBatch = { ...current };
  for (const key of ["workers", "records", "plans", "payments", "holidays"] as const) {
    const add = patch[key] as unknown[] | undefined;
    if (!add || add.length === 0) continue;
    const base = (out[key] as unknown[] | undefined) ?? [];
    const byId = new Map<string, unknown>();
    for (const item of base) {
      const id = (item as { id?: string }).id;
      if (id) byId.set(id, item);
    }
    for (const item of add) {
      const id = (item as { id?: string }).id;
      if (id) byId.set(id, item); // mais recente vence (last-write-wins por id)
      else byId.set(`${Math.random()}`, item);
    }
    out[key] = [...byId.values()];
  }
  if (patch.settings !== undefined) out.settings = patch.settings;
  return out;
}

/** Agenda envio futuro (imediato se online). Retorna true se enviou agora. */
export async function pushSync(patch: PendingBatch): Promise<boolean> {
  if (!(await serverHealth())) {
    writePending(mergePending(readPending(), patch));
    return false;
  }
  try {
    await doPush(patch);
    // Havia pendências? Manda junto.
    const pending = readPending();
    if (Object.keys(pending).length > 0) {
      await doPush(pending);
      writePending({});
    }
    return true;
  } catch {
    writePending(mergePending(readPending(), patch));
    return false;
  }
}

async function doPush(patch: PendingBatch): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (patch.workers?.length) jobs.push(apiFetch("PUT", "/api/sync/workers", patch.workers));
  if (patch.records?.length) jobs.push(apiFetch("PUT", "/api/sync/records", patch.records));
  if (patch.plans?.length) jobs.push(apiFetch("PUT", "/api/sync/plans", patch.plans));
  if (patch.payments?.length) jobs.push(apiFetch("PUT", "/api/sync/payments", patch.payments));
  if (patch.holidays?.length) jobs.push(apiFetch("PUT", "/api/sync/holidays", patch.holidays));
  if (patch.settings !== undefined) jobs.push(apiFetch("PUT", "/api/sync/settings", patch.settings));
  for (const id of patch.deleteRecords ?? []) {
    jobs.push(apiFetch("DELETE", `/api/records/${encodeURIComponent(id)}`));
  }
  for (const id of patch.deleteHolidays ?? []) {
    jobs.push(apiFetch("DELETE", `/api/sync/holidays/${encodeURIComponent(id)}`));
  }
  await Promise.all(jobs);
}

/** Envia um log de auditoria ao servidor (fire-and-forget; silencioso se offline). */
export async function pushAuditLog(entry: Omit<ActivityLog, "id" | "timestamp">): Promise<void> {
  if (!(await serverHealth())) return;
  try {
    await apiFetch("POST", "/api/audit", {
      userName: entry.userName, action: entry.action, details: entry.details, type: entry.type,
    });
  } catch { /* auditoria não deve quebrar o fluxo do app */ }
}

/** Puxa os últimos logs do servidor (histórico coletivo de todos os aparelhos). */
export async function pullAuditLogs(limit = 300): Promise<ActivityLog[] | null> {
  if (!(await serverHealth())) return null;
  try {
    const res = await apiFetch<{ logs: { id: number; timestamp: string; userName: string; action: string; details: string; type: string }[] }>(
      "GET", `/api/audit?limit=${Math.min(Math.max(limit, 1), 500)}`,
    );
    return res.logs.map((l) => ({
      id: `SRV-${l.id}`,
      timestamp: l.timestamp,
      userName: l.userName,
      action: l.action,
      details: l.details,
      type: (l.type as ActivityLog["type"]) || "info",
    }));
  } catch {
    return null;
  }
}

export async function pullSync(): Promise<ServerState | null> {
  if (!(await serverHealth())) return null;
  try {
    return await apiFetch<ServerState>("GET", "/api/sync/all");
  } catch {
    return null;
  }
}

/** IDs com alteração local ainda não entregue ao servidor (esses vencem no merge). */
export function getPendingIds(key: "workers" | "records" | "plans" | "payments" | "holidays"): Set<string> {
  const list = readPending()[key] as { id?: string }[] | undefined;
  return new Set((list ?? []).map((x) => x.id).filter((x): x is string => !!x));
}

/** Mescla listas local+servidor por id: alteração pendente local vence; resto, servidor vence. */
export function mergeById<T extends { id: string }>(
  local: T[],
  server: T[],
  key: "workers" | "records" | "plans" | "payments" | "holidays",
): T[] {
  const pending = getPendingIds(key);
  const byId = new Map<string, T>();
  for (const item of server) byId.set(item.id, item); // base: servidor
  for (const item of local) {
    if (pending.has(item.id) || !byId.has(item.id)) byId.set(item.id, item); // local novo ou pendente vence
  }
  return [...byId.values()];
}

/** Exclusão de feriado: enfileira se offline. */
export async function pushHolidayDeletion(id: string): Promise<boolean> {
  return pushSync({ deleteHolidays: [id] });
}

/** Exclusão de diária: no servidor é cancelamento (soft delete). Enfileira se offline. */
export async function pushRecordDeletion(id: string): Promise<boolean> {
  if (!(await serverHealth())) {
    const pending = readPending();
    pending.deleteRecords = [...((pending.deleteRecords as string[] | undefined) ?? []), id];
    writePending(pending);
    return false;
  }
  try {
    await apiFetch("DELETE", `/api/records/${encodeURIComponent(id)}`);
    return true;
  } catch {
    return false;
  }
}
