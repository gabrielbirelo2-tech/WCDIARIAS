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

export const DEFAULT_USERS: Record<string, UserCredential> = {
  admin: { pass: "admin123", user: { username: "admin", name: "Administrador", role: "admin", unit: "Unidade Principal", permissions: DEFAULT_ROLE_PERMISSIONS.admin, active: true } },
};

import { toast } from "sonner";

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


export function getStoredUsers(): UserCredential[] {
  if (typeof window === "undefined") return [];
  const stored = safeParse<unknown>(localStorage.getItem(USERS_KEY), []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((x): x is UserCredential => !!x && typeof x === "object" && "user" in x && "pass" in x)
    .map((x) => ({ ...x, user: { ...x.user, permissions: expandPermissions(x.user.permissions, x.user.role), active: x.user.active !== false } }));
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

export function saveStoredUsers(users: UserCredential[]): void {
  persistJson(USERS_KEY, users);
}

export function getEffectivePermissions(user: User): PermissionKey[] {
  return expandPermissions(user.permissions, user.role);
}

export function getStoredRecords(): DailyRecord[] {
  if (typeof window === "undefined") return [];
  const records = safeParse<unknown>(localStorage.getItem(RECORDS_KEY), []);
  return Array.isArray(records) ? (records as DailyRecord[]) : [];
}

export function saveStoredRecords(records: DailyRecord[]): void {
  persistJson(RECORDS_KEY, records);
}

export function getStoredLogs(): ActivityLog[] {
  if (typeof window === "undefined") return [];
  const logs = safeParse<unknown>(localStorage.getItem(LOGS_KEY), []);
  return Array.isArray(logs) ? (logs as ActivityLog[]) : [];
}

export function saveStoredLogs(logs: ActivityLog[]): void {
  persistJson(LOGS_KEY, logs);
}

export function addAuditLog(
  user: User,
  action: string,
  details: string,
  type: ActivityLogType = "info",
): ActivityLog {
  const log: ActivityLog = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    userName: user.name,
    action,
    details,
    type,
  };

  const logs = getStoredLogs();
  saveStoredLogs([log, ...logs].slice(0, 2000));
  return log;
}
