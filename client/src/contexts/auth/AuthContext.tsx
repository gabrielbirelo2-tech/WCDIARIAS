import React, { createContext, useContext, useEffect, useMemo, useState, ReactNode, useRef, useCallback } from "react";
import {
  User, UserRole, PermissionKey, UserCredential, DEFAULT_USERS,
  DEFAULT_ROLE_PERMISSIONS, ALL_GRANULAR_PERMISSIONS, getEffectivePermissions, getStoredUsers, saveStoredUsers, addAuditLog, hasPermission, expandPermissions, hashPassword, verifyPassword
} from "@/types";
import {
  signPayload, readSigned, timingSafeEqualHex,
  loginRateCheck, loginRateFailure, loginRateSuccess,
  sanitizeUser,
} from "@/lib/security";
import { toast } from "sonner";
import { apiFetch, setApiToken, serverHealth, ApiError } from "@/lib/api";
import { loginComBiometria, verificarBiometriaLocal } from "@/lib/webauthn";

/** Minutos de inatividade antes do logout automático (sessões ficam abertas em PCs compartilhados). */
export const INACTIVITY_TIMEOUT_MIN = 30;
const INACTIVITY_MS = INACTIVITY_TIMEOUT_MIN * 60 * 1000;

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  rememberedUser: User | null;
  login: (username: string, pass: string) => Promise<{ success: boolean; message: string }>;
  /** Entrada por digital/Face ID (WebAuthn) — vinculada ao login do usuário. */
  loginBiometric: (username: string) => Promise<{ success: boolean; message: string }>;
  logout: () => void;
  /** Limpa o usuário lembrado (botão "Trocar de usuário"). */
  forgetRememberedUser: () => void;
  /** Logout por inatividade — limpa também o usuário lembrado (PC compartilhado). */
  autoLogout: () => void;
  /** O próprio usuário logado troca a senha (exige a atual). */
  changeOwnPassword: (current: string, next: string) => Promise<{ success: boolean; message: string }>;
  can: (permission: PermissionKey) => boolean;
  users: UserCredential[];
  addUser: (data: { username: string; name: string; role: UserRole; unit: string; password: string; permissions?: PermissionKey[] }) => Promise<{ success: boolean; message: string }>;
  updateUser: (username: string, data: { name?: string; role?: UserRole; unit?: string; password?: string; permissions?: PermissionKey[] }) => Promise<{ success: boolean; message: string }>;
  toggleUser: (username: string) => { success: boolean; message: string };
  canManageUsers: boolean;
  canConfirmDaily: boolean;
  canEditCorrections: boolean;
  canDeleteDaily: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
export const REMEMBERED_KEY = "wc_diarias_remembered_user_v1";
const SESSION_KEY = "wc_diarias_auth_session_v917";
const SESSION_TTL_MS = INACTIVITY_MS;

/* ------------------------------------------------------------------ */
/* Sessão assinada (HMAC) com validade de 30 min: alterar o objeto no  */
/* localStorage (cargo, permissões, nome) invalida a assinatura e a    */
/* sessão é descartada. O conteúdo do navegador não é confiável.       */
/* ------------------------------------------------------------------ */
interface SessionRecord { v: 1; user: User; iat: number }

async function writeSignedSession(user: User): Promise<void> {
  try {
    localStorage.setItem(SESSION_KEY, await signPayload({ v: 1, user, iat: Date.now() }));
  } catch { /* storage bloqueado: sessão permanece só em memória */ }
}

async function readSignedSession(): Promise<SessionRecord | null> {
  try { return await readSigned<SessionRecord>(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}

function clearSession(): void {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* sem storage */ }
}

/** Lê o último usuário que fez login (sem senha). null se não houver/inativo/inexistente. */
function readRememberedUser(users: UserCredential[]): User | null {
  try {
    const raw = localStorage.getItem(REMEMBERED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { username?: string };
    const username = typeof parsed?.username === "string" ? parsed.username : "";
    if (!username) return null;
    const entry = users.find((u) => u.user.username.toLowerCase() === username.toLowerCase());
    if (!entry || entry.user.active === false) return null;
    return entry.user;
  } catch {
    return null;
  }
}

function writeRememberedUser(user: User | null): void {
  try {
    if (user) localStorage.setItem(REMEMBERED_KEY, JSON.stringify({ username: user.username, name: user.name }));
    else localStorage.removeItem(REMEMBERED_KEY);
  } catch {}
}

const CLEAN_USERS_MARKER = "wc_diarias_users_clean_v9169";

/** Limpeza única dos usuários herdados de versões antigas (V9.16.9). */
function cleanupLegacyUsersOnce(): void {
  try {
    if (typeof window !== "undefined" && localStorage.getItem(CLEAN_USERS_MARKER) !== "1") {
      localStorage.removeItem("wc_diarias_users_v9168");
      localStorage.removeItem("wc_diarias_users_v9167");
      localStorage.removeItem("wc_diarias_users_v9166");
      localStorage.setItem(CLEAN_USERS_MARKER, "1");
    }
  } catch {}
}

/** Mescla os usuários gravados com os padrões e aplica migrações de cargo. */
function mergeUsers(custom: UserCredential[]): UserCredential[] {
  const map = new Map<string, UserCredential>();
  Object.values(DEFAULT_USERS).forEach((entry) => map.set(entry.user.username.toLowerCase(), entry));
  custom.forEach((entry) => {
    // Migração transparente das versões anteriores: Supervisor -> Gerente e Operador -> Porteiro.
    const legacyRole = entry.user.role as string;
    const migratedRole = legacyRole === "supervisor" ? "gerente" : legacyRole === "operador" ? "porteiro" : legacyRole;
    if (migratedRole === "admin" || migratedRole === "gerente" || migratedRole === "financeiro" || migratedRole === "porteiro") {
      const wasLegacy = legacyRole === "supervisor" || legacyRole === "operador";
      map.set(entry.user.username.toLowerCase(), {
        ...entry,
        user: { ...entry.user, role: migratedRole, permissions: rolePermissions(migratedRole, wasLegacy ? undefined : entry.user.permissions), active: entry.user.active !== false },
      });
    }
  });
  return [...map.values()].map((entry) => ({
    ...entry,
    user: {
      ...entry.user,
      permissions: rolePermissions(entry.user.role, entry.user.permissions),
      active: entry.user.active !== false,
    },
  }));
}

function rolePermissions(role: UserRole, custom?: PermissionKey[]): PermissionKey[] {
  if (role === "admin") return [...ALL_GRANULAR_PERMISSIONS];
  // Sem uma configuração explícita, usa o perfil padrão do cargo.
  // Quando o administrador salvou uma configuração personalizada, respeita exatamente essa configuração.
  return expandPermissions(custom === undefined ? DEFAULT_ROLE_PERMISSIONS[role] : custom, role);
}

function editingEmailAllowed(value: string): boolean {
  return /^[a-z0-9._%+-]+@gmail\.com$/.test(value);
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // O cadastro de usuários e a sessão são carregados de forma assíncrona e
  // validada (HMAC + TTL). Até lá, ninguém está logado — nada do conteúdo
  // bruto do localStorage é confiado.
  const [users, setUsers] = useState<UserCredential[]>([]);
  const [rememberedUser, setRememberedUser] = useState<User | null>(null);
  const [user, setUser] = useState<User | null>(null);
  // Boot: a persistência (sessão, lembrado, usuários) só é liberada depois da
  // carga validada — senão o efeito de gravação apaga o que ainda não foi lido.
  const [booted, setBooted] = useState(false);

  // Carrega usuários assinados e restaura sessão/lembrado com validação.
  useEffect(() => {
    let cancelled = false;
    cleanupLegacyUsersOnce();
    (async () => {
      const merged = mergeUsers(await getStoredUsers());
      if (cancelled) return;
      setUsers(merged);
      setRememberedUser(readRememberedUser(merged));
      const session = await readSignedSession();
      if (!cancelled && session && session.v === 1) {
        if (Date.now() - session.iat > SESSION_TTL_MS) clearSession();
        else {
          const restored = sanitizeUser(session.user);
          if (!restored) clearSession();
          else {
            const current = merged.find((u) => u.user.username.toLowerCase() === restored.username.toLowerCase());
            if (!current || current.user.active === false) clearSession();
            else setUser(current.user);
          }
        }
      }
      if (!cancelled) setBooted(true);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { if (booted) saveStoredUsers(users); }, [users, booted]);
  // Mantém o usuário lembrado sincronizado com o cadastro (ex.: nome alterado, usuário desativado/excluído).
  useEffect(() => {
    setRememberedUser((current) => {
      if (!current) return null;
      const entry = users.find((u) => u.user.username.toLowerCase() === current.username.toLowerCase());
      return entry && entry.user.active !== false ? entry.user : null;
    });
  }, [users]);
  useEffect(() => {
    if (!booted) return;
    if (user) writeSignedSession(user);
    else clearSession();
  }, [user, booted]);
  useEffect(() => { if (booted) writeRememberedUser(rememberedUser); }, [rememberedUser, booted]);

  const can = (permission: PermissionKey) => hasPermission(user, permission);

  const login = async (username: string, pass: string): Promise<{ success: boolean; message: string }> => {
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = pass.trim();
    if (!cleanUser || !cleanPass) return { success: false, message: "Preencha o usuário e a senha para continuar." };
    // Rate limit: 5 falhas por usuário travam novas tentativas por 15 minutos.
    const rate = loginRateCheck(cleanUser);
    if (!rate.allowed) {
      const min = Math.ceil(rate.retryInSeconds / 60);
      return { success: false, message: `Muitas tentativas de acesso. Aguarde ${min} minuto(s) e tente novamente.` };
    }
    // 1) Servidor central primeiro: um único cadastro vale em todos os dispositivos.
    if (await serverHealth()) {
      try {
        const res = await apiFetch<{ token: string; user: User }>("POST", "/api/auth/login", { username: cleanUser, pass: cleanPass });
        setApiToken(res.token);
        const serverEntry: UserCredential = {
          user: {
            ...res.user,
            permissions: rolePermissions(res.user.role, res.user.permissions && res.user.permissions.length ? res.user.permissions : undefined),
            active: res.user.active !== false,
          },
          pass: "server-managed",
        };
        setUsers((prev) => [...prev.filter((u) => u.user.username.toLowerCase() !== cleanUser), serverEntry]);
        const activeUser = { ...serverEntry.user, active: true };
        setUser(activeUser);
        setRememberedUser(serverEntry.user);
        addAuditLog(activeUser, "Login Efetuado", `Usuário ${activeUser.name} iniciou sessão (servidor central) com perfil ${activeUser.role.toUpperCase()}.`, "success");
        return { success: true, message: `Bem-vindo(a), ${activeUser.name}!` };
      } catch (e) {
        // 401 do servidor: credenciais recusadas — cai no cadastro local (usuários
        // criados antes do servidor central continuam válidos neste dispositivo).
        if (e instanceof ApiError && e.status === 429) {
          return { success: false, message: e.message };
        }
      }
    }
    // 2) Cadastro local (offline) — comportamento clássico.
    const entry = users.find((u) => u.user.username.toLowerCase() === cleanUser);
    if (!entry) return { success: false, message: "Usuário não encontrado no sistema WC Diárias." };
    if (entry.user.active === false) return { success: false, message: "Este usuário está desativado. Procure um administrador." };
    // Compatibilidade de formatos: PBKDF2 (atual), SHA-256 legado e texto puro legado.
    const valid = await verifyPassword(entry.pass, cleanPass);
    if (!valid) {
      loginRateFailure(cleanUser);
      return { success: false, message: "Senha incorreta. Verifique suas credenciais e tente novamente." };
    }
    loginRateSuccess(cleanUser);
    // Migração transparente: qualquer formato antigo sobe para PBKDF2 com salt no primeiro login OK.
    if (!entry.pass.startsWith("pbkdf2$")) {
      const hashed = await hashPassword(cleanPass);
      setUsers((prev) => prev.map((u) => u.user.username.toLowerCase() === cleanUser ? { ...u, pass: hashed } : u));
    }
    const activeUser = { ...entry.user, permissions: rolePermissions(entry.user.role, entry.user.permissions), active: true };
    setUser(activeUser);
    setRememberedUser(entry.user);
    addAuditLog(activeUser, "Login Efetuado", `Usuário ${activeUser.name} iniciou sessão com perfil ${activeUser.role.toUpperCase()}.`, "success");
    return { success: true, message: `Bem-vindo(a), ${activeUser.name}!` };
  };

  const logout = () => {
    if (user) addAuditLog(user, "Logout Efetuado", `Sessão encerrada com segurança por ${user.name}.`, "info");
    setApiToken(null);
    setUser(null);
  };

  /**
   * Login por biometria (digital/Face ID): o aparelho prova QUEM está entrando
   * e o servidor central entrega a sessão do usuário vinculado — igual ao login
   * por senha, inclusive na auditoria.
   */
  const loginBiometric = async (username: string): Promise<{ success: boolean; message: string }> => {
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) return { success: false, message: "Informe o usuário (e-mail) para usar a biometria." };
    // Sem servidor central (ex.: site no Netlify): modo local — o aparelho
    // prova quem está entrando e a sessão usa o cadastro salvo NESTE aparelho.
    if (!(await serverHealth())) {
      try {
        await verificarBiometriaLocal(cleanUser);
      } catch (e) {
        return { success: false, message: e instanceof Error ? e.message : "Falha na biometria local." };
      }
      const entry = users.find((u) => u.user.username.toLowerCase() === cleanUser);
      if (!entry || entry.user.active === false) return { success: false, message: "Este usuário não está cadastrado neste aparelho. Entre com a senha para entrar." };
      const activeUser = { ...entry.user, permissions: rolePermissions(entry.user.role, entry.user.permissions), active: true };
      setUser(activeUser);
      setRememberedUser(entry.user);
      addAuditLog(activeUser, "Login Efetuado", `${activeUser.name} iniciou sessão com biometria deste aparelho, perfil ${activeUser.role.toUpperCase()}.`, "success");
      return { success: true, message: `Bem-vindo(a), ${activeUser.name}!` };
    }
    try {
      const res = await loginComBiometria(cleanUser);
      const authenticated = res as { token: string; user: User };
      setApiToken(authenticated.token);
      const serverEntry: UserCredential = {
        user: {
          ...authenticated.user,
          permissions: rolePermissions(authenticated.user.role, authenticated.user.permissions && authenticated.user.permissions.length ? authenticated.user.permissions : undefined),
          active: authenticated.user.active !== false,
        },
        pass: "server-managed",
      };
      setUsers((prev) => [...prev.filter((u) => u.user.username.toLowerCase() !== cleanUser), serverEntry]);
      const activeUser = { ...serverEntry.user, active: true };
      setUser(activeUser);
      setRememberedUser(serverEntry.user);
      addAuditLog(activeUser, "Login Efetuado", `${activeUser.name} iniciou sessão com biometria (servidor central), perfil ${activeUser.role.toUpperCase()}.`, "success");
      return { success: true, message: `Bem-vindo(a), ${activeUser.name}!` };
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) return { success: false, message: e.message };
      if (e instanceof ApiError && e.status === 404) return { success: false, message: "Nenhuma biometria vinculada a este usuário. Entre com a senha e cadastre em 'Minha biometria'." };
      const msg = e instanceof Error ? e.message : "Falha no login biométrico.";
      return { success: false, message: msg };
    }
  };

  const forgetRememberedUser = () => setRememberedUser(null);

  /**
   * Logout por inatividade: em PC compartilhado, sessão esquecida é risco.
   * Limpa também o usuário lembrado para não reaparecer na tela de login.
   */
  const autoLogout = useCallback(() => {
    setUser((current) => {
      if (current) {
        addAuditLog(current, "Logout Automático", `Sessão encerrada por inatividade (${INACTIVITY_TIMEOUT_MIN} min).`, "warning");
        toast.info(`Sessão encerrada por inatividade (${INACTIVITY_TIMEOUT_MIN} minutos).`);
      }
      return null;
    });
    setRememberedUser(null);
    setApiToken(null);
    clearSession();
  }, []);

  // Monitor de inatividade: qualquer interação reinicia o timer; só conta logado.
  const timerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!user) return;
    const reset = () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(autoLogout, INACTIVITY_MS);
    };
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "wheel", "touchstart", "focus"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [user, autoLogout]);

  const addUser = async (data: { username: string; name: string; role: UserRole; unit: string; password: string; permissions?: PermissionKey[] }): Promise<{ success: boolean; message: string }> => {
    if (!can("users:create") && !can("users")) return { success: false, message: "Você não possui permissão para gerenciar usuários." };
    const username = data.username.trim().toLowerCase();
    if (!editingEmailAllowed(username)) return { success: false, message: "Informe um Gmail válido, por exemplo: nome@gmail.com." };
    if (!data.name.trim()) return { success: false, message: "Informe o nome do usuário." };
    if (data.password.length < 6) return { success: false, message: "A senha deve ter pelo menos 6 caracteres." };
    if (users.some((u) => u.user.username.toLowerCase() === username)) return { success: false, message: "Este nome de usuário já está cadastrado." };
    const newUser: User = { username, name: data.name.trim(), role: data.role, unit: data.unit.trim() || "Unidade Principal", permissions: rolePermissions(data.role, data.permissions), active: true };
    const hashed = await hashPassword(data.password);
    // Servidor central primeiro: o usuário nasce valendo em todos os dispositivos.
    let serverOk = false;
    if (await serverHealth()) {
      try {
        await apiFetch("POST", "/api/users", {
          username, name: newUser.name, role: newUser.role, unit: newUser.unit,
          password: data.password, permissions: newUser.permissions,
        });
        serverOk = true;
      } catch { /* segue local */ }
    }
    if (!serverOk) {
      setUsers((prev) => [...prev, { user: newUser, pass: hashed }]);
    } else {
      setUsers((prev) => [...prev, { user: newUser, pass: "server-managed" }]);
    }
    if (user) addAuditLog(user, "Usuário Criado", `Usuário ${newUser.username} criado com perfil ${newUser.role}${serverOk ? " (servidor central)" : " (local)"}.`, "success");
    return { success: true, message: `Usuário ${newUser.name} criado com sucesso.` };
  };

  const updateUser = async (username: string, data: { name?: string; role?: UserRole; unit?: string; password?: string; permissions?: PermissionKey[] }): Promise<{ success: boolean; message: string }> => {
    if (!can("users:edit") && !can("users")) return { success: false, message: "Você não possui permissão para gerenciar usuários." };
    const key = username.toLowerCase();
    const target = users.find((u) => u.user.username.toLowerCase() === key);
    if (!target) return { success: false, message: "Usuário não encontrado." };
    const nextRole = data.role || target.user.role;
    if (target.user.role === "admin" && nextRole !== "admin" && users.filter((u) => u.user.role === "admin" && u.user.active !== false).length <= 1) return { success: false, message: "Mantenha pelo menos um administrador ativo." };
    if (data.password !== undefined && data.password.length < 6) return { success: false, message: "A nova senha deve ter pelo menos 6 caracteres." };
    const hashed = data.password !== undefined ? await hashPassword(data.password) : undefined;
    // Sincroniza a edição no servidor central (best-effort; offline continua local).
    if (await serverHealth()) {
      try {
        await apiFetch("PATCH", `/api/users/${encodeURIComponent(username)}`, {
          ...(data.name !== undefined ? { name: data.name.trim() } : {}),
          ...(data.role !== undefined ? { role: nextRole } : {}),
          ...(data.unit !== undefined ? { unit: data.unit.trim() } : {}),
          ...(data.password !== undefined ? { password: data.password } : {}),
          ...(data.permissions !== undefined ? { permissions: rolePermissions(nextRole, data.permissions) } : {}),
        });
      } catch { /* segue local */ }
    }
    setUsers((prev) => prev.map((entry) => entry.user.username.toLowerCase() !== key ? entry : {
      ...entry,
      pass: hashed !== undefined ? hashed : entry.pass,
      user: { ...entry.user, name: data.name?.trim() || entry.user.name, role: nextRole, unit: data.unit?.trim() || entry.user.unit, permissions: rolePermissions(nextRole, data.permissions !== undefined ? data.permissions : entry.user.permissions) }
    }));
    if (user) addAuditLog(user, "Usuário Atualizado", `Configurações do usuário ${target.user.username} foram alteradas.`, "info");
    if (user?.username.toLowerCase() === key) {
      setUser((current) => current ? { ...current, name: data.name?.trim() || current.name, role: nextRole, unit: data.unit?.trim() || current.unit, permissions: rolePermissions(nextRole, data.permissions !== undefined ? data.permissions : current.permissions) } : current);
    }
    return { success: true, message: "Usuário atualizado com sucesso." };
  };

  /** O usuário logado troca a própria senha: exige a atual e não requer permissão de admin. */
  const changeOwnPassword = async (current: string, next: string): Promise<{ success: boolean; message: string }> => {
    if (!user) return { success: false, message: "Você precisa estar logado para trocar a senha." };
    const key = user.username.toLowerCase();
    const entry = users.find((u) => u.user.username.toLowerCase() === key);
    if (!entry) return { success: false, message: "Usuário não encontrado." };
    // Servidor central primeiro: a senha nova vale em todos os aparelhos na hora.
    if (await serverHealth()) {
      try {
        await apiFetch("POST", "/api/auth/change-own-password", { current: current.trim(), next: next.trim() });
        addAuditLog(user, "Senha Alterada", `${user.name} alterou a própria senha (servidor central).`, "warning");
        return { success: true, message: "Senha alterada com sucesso." };
      } catch (e) {
        if (e instanceof ApiError && (e.status === 400 || e.status === 401)) return { success: false, message: e.message };
        // outros erros: cai no fluxo local abaixo
      }
    }
    if (!(await verifyPassword(entry.pass, current.trim()))) return { success: false, message: "A senha atual está incorreta." };
    if (next.trim().length < 6) return { success: false, message: "A nova senha deve ter pelo menos 6 caracteres." };
    if (next.trim() === current.trim()) return { success: false, message: "A nova senha deve ser diferente da atual." };
    const hashed = await hashPassword(next.trim());
    setUsers((prev) => prev.map((u) => u.user.username.toLowerCase() === key ? { ...u, pass: hashed } : u));
    addAuditLog(user, "Senha Alterada", `${user.name} alterou a própria senha.`, "warning");
    return { success: true, message: "Senha alterada com sucesso." };
  };

  const toggleUser = (username: string) => {
    if (!can("users:delete") && !can("users")) return { success: false, message: "Você não possui permissão para gerenciar usuários." };
    const key = username.toLowerCase();
    const target = users.find((u) => u.user.username.toLowerCase() === key);
    if (!target) return { success: false, message: "Usuário não encontrado." };
    if (user?.username.toLowerCase() === key) return { success: false, message: "Você não pode desativar o próprio usuário." };
    if (target.user.role === "admin" && target.user.active !== false && users.filter((u) => u.user.role === "admin" && u.user.active !== false).length <= 1) return { success: false, message: "Não é possível desativar o único administrador ativo." };
    const active = target.user.active === false;
    // Sincroniza ativar/desativar no servidor central (best-effort).
    void (async () => {
      if (await serverHealth()) {
        try { await apiFetch("PATCH", `/api/users/${encodeURIComponent(username)}`, { active }); } catch { /* segue local */ }
      }
    })();
    setUsers((prev) => prev.map((entry) => entry.user.username.toLowerCase() === key ? { ...entry, user: { ...entry.user, active } } : entry));
    if (user) addAuditLog(user, active ? "Usuário Ativado" : "Usuário Desativado", `Usuário ${target.user.username} foi ${active ? "ativado" : "desativado"}.`, active ? "success" : "warning");
    return { success: true, message: `Usuário ${active ? "ativado" : "desativado"} com sucesso.` };
  };

  const role = user?.role || null;
  const isAuthenticated = !!user;
  const value = useMemo(() => ({
    user, role, isAuthenticated, rememberedUser, login, loginBiometric, logout, forgetRememberedUser, autoLogout, changeOwnPassword, can, users, addUser, updateUser, toggleUser,
    canManageUsers: can("users:view") || can("users:create") || can("users:edit") || can("users:delete") || can("users:approve") || can("users:export"), canConfirmDaily: can("diaries:approve"), canEditCorrections: can("corrections:edit"), canDeleteDaily: can("diaries:delete")
  }), [user, role, isAuthenticated, rememberedUser, users, autoLogout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser utilizado dentro de um AuthProvider");
  return context;
};
