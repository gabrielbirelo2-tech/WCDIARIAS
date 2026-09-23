/**
 * Biblioteca central de segurança do WC Diárias V9.
 *
 * Objetivo: dificultar adulteração de sessão, permissões e dados operacionais
 * pelo DevTools/localStorage — o navegador é um ambiente NÃO CONFIÁVEL.
 *
 * O que cada mecanismo resolve:
 * - hmac: assinatura HMAC-SHA256 das cargas sensíveis (sessão, usuários, dados
 *   operacionais). O adversário ainda pode ler o conteúdo, mas qualquer
 *   alteração (cargo, permissões, valores) invalida a assinatura e é descartada.
 *   A chave é gerada por dispositivo e guardada com ofuscação XOR — é uma
 *   barreira real contra adulteração casual, não contra um adversário com
 *   acesso total ao dispositivo.
 * - rate limit: trava o login após 5 falhas por usuário (janela de 15 min).
 * - sanitize: remove campos inesperados/tipos trocados dos dados salvos.
 *
 * Formatos (versionados para evolução sem quebrar backups antigos):
 *   S1$<hmac-hex>$<payload-base64>  — carga assinada
 */
import type { Worker, Plan, Payment, Holiday, CompanySettings } from "@/contexts/operations/OperationsContext";
import type { DailyRecord, User } from "@/types";

const SIG_PREFIX = "S1$";
const EC_KEY = "wc_diarias_ec_v917"; // chave de integridade local

/** Codifica string UTF-8 em base64 (btoa quebra em acentos). */
function toB64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
function fromB64(s: string): string {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Ofuscação XOR da chave de integridade no storage (evita chave em texto puro). */
function obfuscate(s: string): string {
  const bytes = new TextEncoder().encode(s);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ 0x5a;
  return Array.from(out).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function deobfuscate(hex: string): string {
  const bytes = new Uint8Array((hex.match(/../g) || []).map((h) => parseInt(h, 16)));
  return new TextDecoder().decode(bytes.map((b) => b ^ 0x5a));
}

/**
 * Chave de integridade deste dispositivo (criada na 1ª execução).
 * O valor gravado carrega o prefixo de versão "wc1:" seguido do hex ofuscado
 * — sem o prefixo não há como distinguir ofuscado de bruto, então qualquer
 * valor legado é descartado e uma chave nova é gerada.
 */
async function getIntegrityKey(): Promise<CryptoKey> {
  let stored = "";
  try { stored = localStorage.getItem(EC_KEY) || ""; } catch { /* storage bloqueado */ }
  let hex = "";
  if (stored.startsWith("wc1:")) hex = deobfuscate(stored.slice(4));
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    hex = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((b) => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem(EC_KEY, "wc1:" + obfuscate(hex)); } catch { /* segue sem persistir */ }
  }
  const raw = new TextEncoder().encode(hex);
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function hmac(payload: string): Promise<string> {
  const key = await getIntegrityKey();
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Assina qualquer objeto serializável: retorna S1$<hmac>$<payload>. */
export async function signPayload(data: unknown): Promise<string> {
  const payload = toB64(JSON.stringify(data));
  return SIG_PREFIX + (await hmac(payload)) + "$" + payload;
}

/**
 * Lê e valida uma carga assinada. Retorna null em qualquer inconsistência
 * (formato, base64, JSON ou HMAC inválido) — o chamador descarta o valor.
 */
export async function readSigned<T>(stored: string | null | undefined): Promise<T | null> {
  if (typeof stored !== "string" || !stored.startsWith(SIG_PREFIX)) return null;
  const parts = stored.split("$");
  if (parts.length !== 3) return null;
  const [, sig, payload] = parts;
  if (!sig || !payload) return null;
  let expected: string;
  try { expected = await hmac(payload); } catch { return null; }
  if (!timingSafeEqualHex(expected, sig)) return null;
  try { return JSON.parse(fromB64(payload)) as T; } catch { return null; }
}

/** Comparação em tempo constante para strings hex (evita timing attack na assinatura). */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string" || !a.length || !b.length) return false;
  const len = Math.max(a.length, b.length);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/* ------------------------------------------------------------------ */
/* Rate limit de login                                                 */
/* ------------------------------------------------------------------ */

const RL_KEY = "wc_diarias_login_rl_v917";
const RL_MAX_FAILURES = 5;
const RL_WINDOW_MS = 15 * 60 * 1000; // 15 minutos

interface RateEntry { fails: number; first: number; lockedUntil?: number }

function readRateMap(): Record<string, RateEntry> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(RL_KEY) || "{}");
    return raw && typeof raw === "object" ? raw as Record<string, RateEntry> : {};
  } catch { return {}; }
}
function writeRateMap(map: Record<string, RateEntry>): void {
  try { sessionStorage.setItem(RL_KEY, JSON.stringify(map)); } catch { /* sem storage */ }
}

export interface RateVerdict { allowed: boolean; retryInSeconds: number }

/** Consulta se o usuário pode tentar logar (sem consumir tentativa). */
export function loginRateCheck(username: string): RateVerdict {
  const entry = readRateMap()[username.toLowerCase()];
  if (entry?.lockedUntil && entry.lockedUntil > Date.now()) {
    return { allowed: false, retryInSeconds: Math.max(1, Math.ceil((entry.lockedUntil - Date.now()) / 1000)) };
  }
  return { allowed: true, retryInSeconds: 0 };
}

export function loginRateFailure(username: string): void {
  const key = username.toLowerCase();
  const map = readRateMap();
  const now = Date.now();
  const entry = map[key];
  const fails = entry && now - entry.first <= RL_WINDOW_MS ? entry.fails + 1 : 1;
  map[key] = fails >= RL_MAX_FAILURES
    ? { fails, first: now, lockedUntil: now + RL_WINDOW_MS }
    : { fails, first: now };
  writeRateMap(map);
}

export function loginRateSuccess(username: string): void {
  const map = readRateMap();
  delete map[username.toLowerCase()];
  writeRateMap(map);
}

/* ------------------------------------------------------------------ */
/* Sessão / usuários                                                   */
/* ------------------------------------------------------------------ */

const VALID_ROLES = ["admin", "gerente", "financeiro", "porteiro"];

/** Reconstrói um User aceitando apenas campos válidos — nunca confia no objeto bruto. */
export function sanitizeUser(raw: unknown): User | null {
  if (!raw || typeof raw !== "object") return null;
  const u = raw as Record<string, unknown>;
  const username = cleanStr(u.username, 120).trim().toLowerCase();
  const name = cleanStr(u.name, 120).trim();
  const role = String(u.role ?? "");
  if (!username || !name || !VALID_ROLES.includes(role)) return null;
  const permissions = (Array.isArray(u.permissions)
    ? u.permissions.map((x) => cleanStr(x, 60)).filter(Boolean).slice(0, 80)
    : undefined) as User["permissions"];
  return {
    username, name, role: role as User["role"],
    unit: cleanStr(u.unit, 80) || "Unidade Principal",
    permissions, active: u.active !== false,
  };
}
/* ------------------------------------------------------------------ */
/* Sanitização dos dados operacionais                                  */
/* ------------------------------------------------------------------ */

const VALID_DAILY_STATUS = ["pendente", "confirmada", "em_correcao", "cancelada"];
const VALID_SHIFTS = ["diurno", "noturno", "integral"];
const VALID_PAYMENT_METHOD = ["Pix", "Dinheiro", "Outro"];
const VALID_PAYMENT_STATUS = ["pending", "paid", "cancelled"];
const VALID_PRESENCE = ["inside", "out"];
const VALID_PLAN_STATUS = ["planned", "present", "absent"];

/** String limitada, sem caracteres de controle (inclui separadores CSV e lixo de clipboard). */
function cleanStr(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}
function numOr(value: unknown, fallback: number, min = 0, max = 1_000_000): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
function isoOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? value : null;
}
function strOpt(value: unknown, max: number): string | undefined {
  const s = cleanStr(value, max);
  return s ? s : undefined;
}

/** Reconstrói um Worker aceitando apenas campos válidos e tipados. */
export function sanitizeWorker(raw: unknown): Worker | null {
  if (!raw || typeof raw !== "object") return null;
  const w = raw as Record<string, unknown>;
  const name = cleanStr(w.name, 120);
  const cpf = cleanStr(w.cpf, 20).replace(/\D/g, "").slice(0, 11);
  if (!name || !w.id || !w.code || cpf.length !== 11) return null;
  return {
    id: cleanStr(w.id, 40), code: cleanStr(w.code, 20), name, cpf,
    phone: cleanStr(w.phone, 20), area: cleanStr(w.area, 60), sector: cleanStr(w.sector, 60), job: cleanStr(w.job, 60),
    daily: numOr(w.daily, 0, 0, 100_000), overtimeHourly: numOr(w.overtimeHourly, 0, 0, 100_000),
    pix: strOpt(w.pix, 140), pixType: strOpt(w.pixType, 20), bank: strOpt(w.bank, 80), pixHolder: strOpt(w.pixHolder, 120),
    active: w.active !== false, notes: strOpt(w.notes, 500),
    createdAt: isoOrNull(w.createdAt) || new Date().toISOString(),
  };
}

export function sanitizePlan(raw: unknown): Plan | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (!p.id || !p.workerId || !p.date) return null;
  return {
    id: cleanStr(p.id, 40), workerId: cleanStr(p.workerId, 40),
    date: cleanStr(p.date, 10), shift: cleanStr(p.shift, 20) || "diurno",
    status: (VALID_PLAN_STATUS as string[]).includes(String(p.status)) ? (p.status as Plan["status"]) : "planned",
    notes: strOpt(p.notes, 500),
  };
}

export function sanitizePayment(raw: unknown): Payment | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (!p.id || !p.workerId || !Array.isArray(p.recordIds) || !p.recordIds.length) return null;
  return {
    id: cleanStr(p.id, 40), workerId: cleanStr(p.workerId, 40),
    recordIds: p.recordIds.map((x) => cleanStr(x, 40)).filter(Boolean).slice(0, 500),
    amount: numOr(p.amount, 0, 0, 1_000_000),
    method: (VALID_PAYMENT_METHOD as string[]).includes(String(p.method)) ? (p.method as Payment["method"]) : "Pix",
    status: (VALID_PAYMENT_STATUS as string[]).includes(String(p.status)) ? (p.status as Payment["status"]) : "pending",
    dueDate: strOpt(p.dueDate, 10), createdAt: isoOrNull(p.createdAt) || undefined,
    paidAt: isoOrNull(p.paidAt) || undefined, approvedAt: isoOrNull(p.approvedAt) || undefined,
    approvedBy: strOpt(p.approvedBy, 120), proof: strOpt(p.proof, 2000),
    note: strOpt(p.note, 500),
  };
}

export function sanitizeHoliday(raw: unknown): Holiday | null {
  if (!raw || typeof raw !== "object") return null;
  const h = raw as Record<string, unknown>;
  if (!h.id || !h.date) return null;
  return { id: cleanStr(h.id, 40), date: cleanStr(h.date, 10), name: cleanStr(h.name, 80), multiplier: numOr(h.multiplier, 1, 0, 10) };
}

export function sanitizeSettings(raw: unknown, fallback: CompanySettings): CompanySettings {
  if (!raw || typeof raw !== "object") return fallback;
  const s = raw as Record<string, unknown>;
  return {
    name: cleanStr(s.name, 80) || fallback.name, unit: cleanStr(s.unit, 80) || fallback.unit,
    defaultDaily: numOr(s.defaultDaily, fallback.defaultDaily, 0, 100_000),
    shiftStart: cleanStr(s.shiftStart, 5) || fallback.shiftStart, shiftEnd: cleanStr(s.shiftEnd, 5) || fallback.shiftEnd,
    overtimeStart: cleanStr(s.overtimeStart, 5) || fallback.overtimeStart,
    overtimeHourly: numOr(s.overtimeHourly, fallback.overtimeHourly, 0, 100_000),
    overdueDays: numOr(s.overdueDays, fallback.overdueDays, 0, 365),
    weekendMultiplier: numOr(s.weekendMultiplier, fallback.weekendMultiplier, 0, 10),
    holidayMultiplier: numOr(s.holidayMultiplier, fallback.holidayMultiplier, 0, 10),
    overtimeTolerance: numOr(s.overtimeTolerance, fallback.overtimeTolerance, 0, 240),
    overtimeRounding: numOr(s.overtimeRounding, fallback.overtimeRounding, 0, 240),
    overtimeRoundMode: ["exact", "nearest", "up", "down"].includes(String(s.overtimeRoundMode)) ? (s.overtimeRoundMode as CompanySettings["overtimeRoundMode"]) : fallback.overtimeRoundMode,
    overtimeAlertMinutes: numOr(s.overtimeAlertMinutes, fallback.overtimeAlertMinutes, 0, 1440),
    longShiftHours: numOr(s.longShiftHours, fallback.longShiftHours, 0, 48),
    soundEnabled: s.soundEnabled !== false,
    whatsappSignature: cleanStr(s.whatsappSignature, 120) || fallback.whatsappSignature,
  };
}

/** Reconstrói um DailyRecord aceitando apenas campos válidos e tipados. */
export function sanitizeDailyRecord(raw: unknown): DailyRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = cleanStr(r.collaboratorName, 120);
  if (!r.id || !name || !r.date) return null;
  const status = (VALID_DAILY_STATUS as string[]).includes(String(r.status)) ? (r.status as DailyRecord["status"]) : "pendente";
  const rec: DailyRecord = {
    id: cleanStr(r.id, 40), collaboratorName: name,
    collaboratorDoc: cleanStr(r.collaboratorDoc, 20),
    date: cleanStr(r.date, 10),
    shift: (VALID_SHIFTS as string[]).includes(String(r.shift)) ? (r.shift as DailyRecord["shift"]) : "diurno",
    sector: cleanStr(r.sector, 60),
    dailyBaseSecondary: numOr(r.dailyBaseSecondary, 0, 0, 100_000),
    dailyExtraSecondary: numOr(r.dailyExtraSecondary, 0, 0, 100_000),
    totalValue: numOr(r.totalValue, 0, 0, 100_000),
    notes: strOpt(r.notes, 500) || undefined,
    status, createdAt: isoOrNull(r.createdAt) || new Date().toISOString(),
    confirmedAt: isoOrNull(r.confirmedAt) || undefined,
    confirmedBy: strOpt(r.confirmedBy, 120) || undefined,
    correctionReason: strOpt(r.correctionReason, 500) || undefined,
    workerId: strOpt(r.workerId, 40) || undefined,
    area: strOpt(r.area, 60) || undefined,
    presence: r.presence === "inside" || r.presence === "out" ? r.presence : undefined,
    entryAt: isoOrNull(r.entryAt) || undefined,
    exitAt: isoOrNull(r.exitAt) || undefined,
    overtimeMinutes: r.overtimeMinutes === undefined ? undefined : numOr(r.overtimeMinutes, 0, 0, 1440),
    overtimeValue: r.overtimeValue === undefined ? undefined : numOr(r.overtimeValue, 0, 0, 100_000),
    paymentStatus: r.paymentStatus === "paid" ? "paid" : r.paymentStatus === "pending" ? "pending" : undefined,
    paidAt: isoOrNull(r.paidAt) || undefined,
    paymentMethod: strOpt(r.paymentMethod, 20) || undefined,
  };
  return rec;
}
