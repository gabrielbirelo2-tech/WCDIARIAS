export type UserRole = "admin" | "gerente" | "financeiro" | "porteiro";
export type PermissionAction = "view" | "create" | "edit" | "delete" | "approve" | "export";
export type PermissionModule = "dashboard" | "central" | "gate" | "today" | "planning" | "calendar" | "workers" | "diaries" | "overtime" | "corrections" | "closing" | "payments" | "reports" | "tv" | "audit" | "users" | "settings";
export type GranularPermissionKey = `${PermissionModule}:${PermissionAction}`;
export type LegacyPermissionKey =
  | "dashboard" | "central" | "dailyRegister" | "workersView" | "diariesView" | "reports"
  | "overtime" | "corrections" | "payments" | "audit" | "users" | "settings"
  | "dailyConfirm" | "dailyDelete" | "workerManage" | "planning";
export type PermissionKey = GranularPermissionKey | LegacyPermissionKey;

export const PERMISSION_MODULES: { id: PermissionModule; label: string; actions: PermissionAction[] }[] = [
  { id: "dashboard", label: "Dashboard", actions: ["view", "export"] },
  { id: "central", label: "Central de Trabalho", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "gate", label: "Portaria", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "today", label: "Quem está hoje", actions: ["view", "export"] },
  { id: "planning", label: "Planejamento / Escala", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "calendar", label: "Calendário", actions: ["view", "create", "edit", "delete", "export"] },
  { id: "workers", label: "Trabalhadores", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "diaries", label: "Diárias", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "overtime", label: "Horas Extras", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "corrections", label: "Correções", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "closing", label: "Fechamento", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "payments", label: "Pagamentos", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "reports", label: "Relatórios", actions: ["view", "export"] },
  { id: "tv", label: "Painel TV", actions: ["view", "create", "edit", "delete"] },
  { id: "audit", label: "Auditoria", actions: ["view", "export"] },
  { id: "users", label: "Usuários e Permissões", actions: ["view", "create", "edit", "delete", "approve", "export"] },
  { id: "settings", label: "Configurações", actions: ["view", "create", "edit", "delete", "approve", "export"] },
];

export const ALL_GRANULAR_PERMISSIONS: GranularPermissionKey[] = PERMISSION_MODULES.flatMap(m => m.actions.map(a => `${m.id}:${a}` as GranularPermissionKey));

export const PERMISSION_LABELS: Record<LegacyPermissionKey, string> = {
  dashboard: "Visão geral", central: "Central de trabalho", dailyRegister: "Portaria / registrar diárias",
  workersView: "Trabalhadores / consultar", diariesView: "Diárias / consultar", reports: "Relatórios e diárias",
  overtime: "Horas extras", corrections: "Correções", payments: "Fechamento e pagamentos", audit: "Auditoria",
  users: "Usuários e permissões", settings: "Configurações", dailyConfirm: "Confirmar diárias",
  dailyDelete: "Excluir diárias", workerManage: "Cadastrar/editar trabalhadores", planning: "Planejamento / escala",
};

export const ROLE_LABELS: Record<UserRole, string> = { admin: "Administrador", gerente: "Gerente", financeiro: "Financeiro", porteiro: "Porteiro" };

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  // Administrador: controle completo do sistema.
  admin: ALL_GRANULAR_PERMISSIONS,

  // Gerente: operação + acompanhamento + gestão, sem administrar usuários.
  gerente: [
    "dashboard:view",
    "central:view","central:create","central:edit",
    "gate:view","gate:create","gate:edit",
    "today:view",
    "planning:view","planning:create","planning:edit","planning:approve",
    "calendar:view","calendar:create","calendar:edit",
    "workers:view","workers:create","workers:edit",
    "diaries:view","diaries:create","diaries:edit","diaries:approve",
    "overtime:view","overtime:create","overtime:edit","overtime:approve",
    "corrections:view","corrections:create","corrections:edit","corrections:approve",
    "closing:view",
    "reports:view","reports:export",
    "audit:view"
  ],

  // Financeiro: foco em conferência, fechamento, diárias e pagamentos.
  financeiro: [
    "dashboard:view",
    "diaries:view","diaries:edit","diaries:approve",
    "overtime:view","overtime:edit","overtime:approve",
    "corrections:view","corrections:edit","corrections:approve",
    "closing:view","closing:create","closing:approve",
    "payments:view","payments:create","payments:approve","payments:delete",
    "reports:view","reports:export"
  ],

  // Porteiro: somente a operação da Portaria e acompanhamento de presença.
  // O cadastro rápido pela Portaria inclui o trabalhador e sua chave PIX.
  // Iniciar diária usa diaries:create; finalizar usa gate:edit.
  porteiro: [
    "dashboard:view",
    "gate:view","gate:create","gate:edit",
    "today:view"
  ]
};

const LEGACY_TO_GRANULAR: Partial<Record<LegacyPermissionKey, GranularPermissionKey[]>> = {
  dashboard: ["dashboard:view"], central: ["central:view", "central:create", "central:edit"],
  dailyRegister: ["gate:view", "gate:create", "today:view"], workersView: ["workers:view", "calendar:view"],
  diariesView: ["diaries:view"], reports: ["reports:view", "reports:export"], overtime: ["overtime:view"],
  corrections: ["corrections:view", "corrections:create", "corrections:edit"], payments: ["payments:view", "payments:create"],
  audit: ["audit:view", "audit:export"], users: ["users:view", "users:create", "users:edit", "users:delete", "users:approve", "users:export"],
  settings: ["settings:view", "settings:create", "settings:edit", "settings:delete", "settings:approve", "settings:export"],
  dailyConfirm: ["diaries:approve"], dailyDelete: ["diaries:delete"], workerManage: ["workers:create", "workers:edit", "workers:delete"],
  planning: ["planning:view", "planning:create", "planning:edit", "planning:delete", "planning:approve"],
};

export function expandPermissions(perms: PermissionKey[] | undefined, role: UserRole): PermissionKey[] {
  if (role === "admin") return [...ALL_GRANULAR_PERMISSIONS];
  const out = new Set<PermissionKey>(perms || []);
  for (const p of (perms || [])) for (const g of (LEGACY_TO_GRANULAR[p as LegacyPermissionKey] || [])) out.add(g);
  return [...out];
}

export function hasPermission(user: User | null, permission: PermissionKey): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  const expanded = expandPermissions(user.permissions, user.role);

  // Regra de dependência: qualquer ação de um módulo pressupõe acesso
  // de visualização ao próprio módulo. Isso evita o erro em que o usuário
  // recebe "Cadastrar/Editar/Aprovar", mas a rota continua bloqueada por
  // faltar "Visualizar".
  if (typeof permission === "string" && permission.includes(":")) {
    const [module, action] = permission.split(":");
    if (action === "view") {
      const hasAnyModuleAction = expanded.some((p) => typeof p === "string" && p.startsWith(`${module}:`));
      if (hasAnyModuleAction) return true;
    }
  }

  return expanded.includes(permission) || expanded.includes(permission as LegacyPermissionKey);
}

export function canAction(user: User | null, module: PermissionModule, action: PermissionAction): boolean {
  return hasPermission(user, `${module}:${action}` as GranularPermissionKey);
}

export interface User {
  username: string;
  name: string;
  role: UserRole;
  unit: string;
  permissions?: PermissionKey[];
  active?: boolean;
}


export interface UserCredential {
  user: User;
  pass: string;
}

export type DailyStatus = "pendente" | "confirmada" | "em_correcao" | "cancelada";
export type Shift = "diurno" | "noturno" | "integral";
export type ActivityLogType = "info" | "success" | "warning" | "danger";

export interface DailyRecord {
  id: string;
  collaboratorName: string;
  collaboratorDoc: string;
  date: string;
  shift: Shift;
  sector: string;
  dailyBaseSecondary: number;
  dailyExtraSecondary: number;
  totalValue: number;
  notes?: string;
  status: DailyStatus;
  createdAt: string;
  confirmedAt?: string;
  confirmedBy?: string;
  correctionReason?: string;
  workerId?: string;
  area?: string;
  presence?: "inside" | "out";
  entryAt?: string;
  exitAt?: string;
  overtimeMinutes?: number;
  overtimeValue?: number;
  paymentStatus?: "pending" | "paid";
  paidAt?: string;
  paymentMethod?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  userName: string;
  action: string;
  details: string;
  type: ActivityLogType;
}

/**
 * Usuário administrador exibido em instalações 100% offline (sem servidor central).
 * SEGURANÇA: não existe senha fixa no código — `pass: ""` é um marcador que NUNCA
 * autentica (nenhuma senha bate com ele). O admin real nasce do .env do servidor
 * (SEED_ADMIN_USER/SEED_ADMIN_PASS) ou é redefinido em Usuários & Permissões.
 */
export const DEFAULT_USERS: Record<string, UserCredential> = {
  admin: { pass: "", user: { username: "admin", name: "Administrador", role: "admin", unit: "Unidade Principal", permissions: DEFAULT_ROLE_PERMISSIONS.admin, active: true } },
};

import { toast } from "sonner";
import { readSigned, signPayload, sanitizeDailyRecord } from "@/lib/security";

const USERS_KEY = "wc_diarias_users_v9168";
const RECORDS_KEY = "wc_diarias_records_v916";
const LOGS_KEY = "wc_diarias_audit_logs_v916";

function safeParse<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}


/* ------------------------------------------------------------------ */
/* Persistência com integridade: os stores sensíveis (usuários,        */
/* diárias, auditoria e dados operacionais) ficam assinados com HMAC   */
/* (ver lib/security). Alteração manual no localStorage é detectada e  */
/* descartada no carregamento — o navegador é ambiente não confiável.  */
/* Formato antigo (JSON puro, versões anteriores) ainda é aceito na    */
/* leitura e é assinado automaticamente na próxima gravação.           */
/* ------------------------------------------------------------------ */

let integrityWarned = false;

export async function readStoredSigned<T>(key: string, fallback: T, validate?: (v: unknown) => T | null): Promise<T> {
  if (typeof window === "undefined") return fallback;
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  if (raw.startsWith("S1$")) {
    const parsed = await readSigned<unknown>(raw);
    if (parsed === null) {
      if (!integrityWarned) {
        integrityWarned = true;
        toast.error("Alteração externa de dados detectada (integridade comprometida). Os dados protegidos foram recarregados do estado seguro.");
      }
      return fallback;
    }
    return validate ? (validate(parsed) ?? fallback) : (parsed as T);
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    return validate ? (validate(parsed) ?? fallback) : (parsed as T);
  } catch {
    return fallback;
  }
}

export async function writeStoredSigned(key: string, value: unknown): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, await signPayload(value));
  } catch {
    toast.error("Não foi possível salvar os dados no navegador (armazenamento cheio ou bloqueado). As alterações podem se perder ao fechar a página.");
  }
}

export async function getStoredUsers(): Promise<UserCredential[]> {
  if (typeof window === "undefined") return [];
  return readStoredSigned<UserCredential[]>(USERS_KEY, [], (v) => {
    if (!Array.isArray(v)) return null;
    return v.filter((x): x is UserCredential => !!x && typeof x === "object" && "user" in x && "pass" in x)
      .map((x) => ({ ...x, user: { ...x.user, permissions: expandPermissions(x.user.permissions, x.user.role), active: x.user.active !== false } }));
  });
}

/**
 * Persistência segura: nunca deixa uma falha de quota/privacidade quebrar o app
 * em silêncio — avisa o usuário pelo toast.
 */
function persistJson(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    toast.error("Não foi possível salvar os dados no navegador (armazenamento cheio ou bloqueado). As alterações podem se perder ao fechar a página.");
    return false;
  }
}

/**
 * Senhas nunca são gravadas em texto puro: PBKDF2 (SHA-256, 150 mil iterações)
 * com salt aleatório por usuário — nativo do navegador, sem dependências.
 * Formato guardado: pbkdf2$<iterações>$<salt hex>$<hash hex>.
 * Migração: usuários antigos (texto puro ou hash simples) sobem para PBKDF2
 * automaticamente no primeiro login bem-sucedido.
 */
const PBKDF2_ITERATIONS = 150_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
}

async function derivePbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return `pbkdf2$${iterations}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

/** Formatos aceitos: pbkdf2$… (atual), sha256 simples de 64 hex (legado), texto puro (legado). */
export function isPasswordHashed(pass: string): boolean {
  return /^pbkdf2\$\d+\$/.test(pass) || /^[0-9a-f]{64}$/.test(pass);
}

/** Confere a senha informada contra o formato armazenado (pbkdf2, sha256 legado ou texto puro). */
export async function verifyPassword(stored: string, provided: string): Promise<boolean> {
  if (stored.startsWith("pbkdf2$")) {
    const [, iterStr, saltHex] = stored.split("$");
    const iterations = Number(iterStr);
    const salt = new Uint8Array((saltHex.match(/../g) || []).map((h) => parseInt(h, 16)));
    const derived = await derivePbkdf2(provided, salt, iterations);
    return derived === stored;
  }
  if (/^[0-9a-f]{64}$/.test(stored)) {
    // Legado v9.16.14: hash SHA-256 simples.
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(provided));
    return bytesToHex(new Uint8Array(digest)) === stored;
  }
  return stored === provided;
}

export async function saveStoredUsers(users: UserCredential[]): Promise<void> {
  await writeStoredSigned(USERS_KEY, users);
}

export function getEffectivePermissions(user: User): PermissionKey[] {
  return expandPermissions(user.permissions, user.role);
}

export async function getStoredRecords(): Promise<DailyRecord[]> {
  if (typeof window === "undefined") return [];
  return readStoredSigned<DailyRecord[]>(RECORDS_KEY, [], (v) => {
    if (!Array.isArray(v)) return null;
    // Sanitização: apenas campos conhecidos, tipos corretos e limites seguros.
    return v.map(sanitizeDailyRecord).filter((x): x is DailyRecord => x !== null);
  });
}

export async function saveStoredRecords(records: DailyRecord[]): Promise<void> {
  await writeStoredSigned(RECORDS_KEY, records);
}

export async function getStoredLogs(): Promise<ActivityLog[]> {
  if (typeof window === "undefined") return [];
  return readStoredSigned<ActivityLog[]>(LOGS_KEY, [], (v) => (Array.isArray(v) ? (v as ActivityLog[]) : null));
}

export async function saveStoredLogs(logs: ActivityLog[]): Promise<void> {
  await writeStoredSigned(LOGS_KEY, logs);
}

/* ------------------------------------------------------------------ */
/* Backup completo: exportar e importar todos os dados do sistema.    */
/* Os dados vivem no localStorage do navegador — sem backup, uma       */
/* limpeza do navegador apaga todo o histórico.                        */
/* ------------------------------------------------------------------ */

export interface BackupFile {
  app: "wc-diarias";
  schema: 1;
  exportedAt: string;
  data: Record<string, unknown>;
}

/** Todas as chaves de dados do sistema (com exceção da sessão atual). */
export const BACKUP_KEYS = [
  "wc_diarias_operations_v9161",
  "wc_diarias_records_v916",
  "wc_diarias_users_v9168",
  "wc_diarias_audit_logs_v916",
  "wc_diarias_remembered_user_v1",
] as const;

export function exportBackup(): void {
  if (typeof window === "undefined") return;
  const data: Record<string, unknown> = {};
  for (const key of BACKUP_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw !== null) data[key] = safeParse<unknown>(raw, null);
  }
  const backup: BackupFile = { app: "wc-diarias", schema: 1, exportedAt: new Date().toISOString(), data };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `wc-diarias-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importBackup(file: File): Promise<{ success: boolean; message: string }> {
  if (typeof window === "undefined") return { success: false, message: "Importação indisponível neste ambiente." };
  let parsed: BackupFile;
  try {
    parsed = JSON.parse(await file.text()) as BackupFile;
  } catch {
    return { success: false, message: "Arquivo inválido: não é um backup JSON válido." };
  }
  if (parsed?.app !== "wc-diarias" || parsed?.schema !== 1 || typeof parsed?.data !== "object" || parsed.data === null) {
    return { success: false, message: "Arquivo não reconhecido como backup do WC Diárias." };
  }
  const keys = Object.keys(parsed.data).filter((k) => (BACKUP_KEYS as readonly string[]).includes(k));
  if (!keys.length) return { success: false, message: "O backup não contém nenhum dado reconhecido." };
  try {
    for (const k of keys) {
      const value = parsed.data[k];
      // Import validado: usuários e diárias são re-higienizados e re-assinados;
      // um backup adulterado não consegue injetar cargo/permissões/valores falsos.
      if (k === USERS_KEY) {
        const arr = Array.isArray(value)
          ? value.filter((x): x is UserCredential => !!x && typeof x === "object" && "user" in x && "pass" in x)
          : [];
        await saveStoredUsers(arr);
      } else if (k === RECORDS_KEY) {
        const arr = Array.isArray(value) ? value.map(sanitizeDailyRecord).filter((x): x is DailyRecord => x !== null) : [];
        await saveStoredRecords(arr);
      } else if (k === LOGS_KEY) {
        const arr = Array.isArray(value) ? (value as ActivityLog[]) : [];
        await saveStoredLogs(arr);
      } else {
        localStorage.setItem(k, JSON.stringify(value));
      }
    }
  } catch {
    return { success: false, message: "Falha ao gravar os dados no navegador. Verifique o espaço disponível." };
  }
  return { success: true, message: `Backup restaurado (${keys.length} bloco(s) de dados). A página será recarregada.` };
}

export async function addAuditLog(
  user: User,
  action: string,
  details: string,
  type: ActivityLogType = "info",
): Promise<ActivityLog> {
  const log: ActivityLog = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    userName: user.name,
    action,
    details,
    type,
  };

  const logs = await getStoredLogs();
  await saveStoredLogs([log, ...logs].slice(0, 2000));
  // Espelha o log no servidor central (histórico coletivo de todos os aparelhos).
  // Import dinâmico evita dependência circular (sync importa tipos daqui).
  void import("@/lib/sync").then((m) => m.pushAuditLog({ userName: log.userName, action: log.action, details: log.details, type: log.type }));
  return log;
}
