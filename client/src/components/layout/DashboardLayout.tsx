import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/auth/AuthContext";
import { ROLE_LABELS } from "@/types";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { useTheme } from "@/contexts/theme/ThemeContext";
import { Logo } from "@/components/branding/Logo";
import { LayoutDashboard, CalendarCheck, Wrench, ShieldCheck, History, LogOut, Sun, Moon, Menu, X, Bell, ChevronDown, CircleHelp, DoorOpen, Eye, ClipboardList, CalendarDays, Users, Clock3, LockKeyhole, Wallet, FileBarChart, Monitor, Settings2, Sparkles, Fingerprint, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, serverHealth } from "@/lib/api";
import { cadastrarBiometria, biometriaSuportada, biometriaLocalDoUsuario, removerBiometriaLocal, deviceName } from "@/lib/webauthn";

interface LayoutProps { children: React.ReactNode; }

const MOBILE_MENU_Z = 9999;

export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [location] = useLocation();
  const { user, role, logout, can } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sidebarNavRef = useRef<HTMLElement | null>(null);
  const [sidebarScroll, setSidebarScroll] = useState({ top: 0, height: 0, thumb: 0 });

  const navigation = [
    { name: "Visão Geral", href: "/", icon: LayoutDashboard, allowed: can("dashboard:view") },
    { name: "Central de Trabalho", href: "/central", icon: Sparkles, allowed: can("central:view") },
    { name: "Portaria", href: "/gate", icon: DoorOpen, allowed: can("gate:view") },
    { name: "Quem está hoje", href: "/today", icon: Eye, allowed: can("today:view") },
    { name: "Planejamento / Escala", href: "/planned", icon: ClipboardList, allowed: can("planning:view") },
    { name: "Calendário", href: "/calendar", icon: CalendarDays, allowed: can("calendar:view") },
    { name: "Trabalhadores", href: "/workers", icon: Users, allowed: can("workers:view") },
    { name: "Diárias", href: "/diarias", icon: CalendarCheck, allowed: can("diaries:view") },
    { name: "Horas Extras", href: "/overtime", icon: Clock3, allowed: can("overtime:view") },
    { name: "Correções", href: "/correcoes", icon: Wrench, allowed: can("corrections:view") },
    { name: "Fechamento", href: "/closing", icon: LockKeyhole, allowed: can("closing:view") },
    { name: "Pagamentos", href: "/payments", icon: Wallet, allowed: can("payments:view") },
    { name: "Relatórios", href: "/reports", icon: FileBarChart, allowed: can("reports:view") },
    { name: "Painel TV", href: "/tv", icon: Monitor, allowed: can("tv:view") },
    { name: "Auditoria", href: "/auditoria", icon: History, allowed: can("audit:view") },
    { name: "Usuários & Permissões", href: "/usuarios", icon: ShieldCheck, allowed: can("users:view") },
    { name: "Configurações", href: "/settings", icon: Settings2, allowed: can("settings:view") }
  ];


  useEffect(() => {
    const el = sidebarNavRef.current;
    if (!el) return;
    const update = () => {
      const visible = el.clientHeight;
      const total = el.scrollHeight;
      const max = Math.max(0, total - visible);
      const thumb = total > visible ? Math.max(46, visible * (visible / total)) : 0;
      const travel = Math.max(0, visible - thumb);
      const top = max ? (el.scrollTop / max) * travel : 0;
      setSidebarScroll({ top, height: visible, thumb });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => { el.removeEventListener("scroll", update); window.removeEventListener("resize", update); ro?.disconnect(); };
  }, [navigation.length]);

  const startSidebarDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = sidebarNavRef.current;
    if (!el || sidebarScroll.thumb <= 0) return;
    e.preventDefault();
    const startY = e.clientY;
    const startScroll = el.scrollTop;
    const travel = Math.max(1, sidebarScroll.height - sidebarScroll.thumb);
    const max = Math.max(1, el.scrollHeight - el.clientHeight);
    const move = (ev: PointerEvent) => {
      el.scrollTop = startScroll + ((ev.clientY - startY) / travel) * max;
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };



  const handleLogout = () => { logout(); toast.info("Sessão encerrada com segurança."); };

  // No celular, o menu aberto trava o rolar do fundo (e restaura ao fechar).
  useEffect(() => {
    if (mobileMenuOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [mobileMenuOpen]);

  // Troca da própria senha: disponível para qualquer usuário logado, sem precisar de admin.
  const { changeOwnPassword } = useAuth();
  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNext, setPwdNext] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [pwdBusy, setPwdBusy] = useState(false);

  const openPwdDialog = () => { setPwdCurrent(""); setPwdNext(""); setPwdConfirm(""); setPwdOpen(true); };
  const submitPassword = async () => {
    if (pwdNext !== pwdConfirm) { toast.error("A confirmação não confere com a nova senha."); return; }
    setPwdBusy(true);
    const result = await changeOwnPassword(pwdCurrent, pwdNext);
    setPwdBusy(false);
    if (result.success) { toast.success(result.message); setPwdOpen(false); }
    else toast.error(result.message);
  };

  // Minha biometria (digital/Face ID) — vinculada ao login do próprio usuário.
  // Funciona com o servidor central OU no modo local (site sem servidor).
  interface BioCred { id: string; device: string; transports: string; createdAt: string }
  const [bioOpen, setBioOpen] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioLocal, setBioLocal] = useState(false);
  const [bioCreds, setBioCreds] = useState<BioCred[]>([]);

  const refreshBioCreds = async () => {
    try {
      if (await serverHealth()) {
        const r = await apiFetch<{ credentials: BioCred[] }>("GET", "/api/webauthn/credentials");
        setBioLocal(false);
        setBioCreds(r.credentials || []);
        return;
      }
    } catch { /* segue no modo local */ }
    const local = user?.username ? biometriaLocalDoUsuario(user.username) : null;
    setBioLocal(true);
    setBioCreds(local ? [{ id: "local", device: `${local.device} · este aparelho`, transports: "plataforma", createdAt: local.createdAt }] : []);
  };

  const openBioDialog = async () => {
    setBioSupported(await biometriaSuportada());
    await refreshBioCreds();
    setBioOpen(true);
  };

  const registerBio = async () => {
    setBioBusy(true);
    const result = await cadastrarBiometria(user?.username);
    setBioBusy(false);
    if (result.ok) { toast.success(result.message); await refreshBioCreds(); }
    else toast.error(result.message);
  };

  const removeBio = async (id: string) => {
    try {
      if (bioLocal) {
        if (user?.username) removerBiometriaLocal(user.username);
        toast.success("Biometria removida deste login neste aparelho.");
        await refreshBioCreds();
        return;
      }
      await apiFetch("DELETE", `/api/webauthn/credentials/${encodeURIComponent(id)}`);
      toast.success("Biometria removida deste login.");
      await refreshBioCreds();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao remover.");
    }
  };

  return (
    <div className="dashboard-shell min-h-screen flex flex-col md:flex-row text-foreground">
      <aside className="sidebar-panel hidden md:flex flex-col w-[256px] shrink-0 text-sidebar-foreground select-none h-screen sticky top-0">
        <div className="p-5">
          <div className="sidebar-brand px-4 py-3"><Logo size="sm" /></div>
        </div>

        <div className="sidebar-user mx-4 mb-5 p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-[14px] bg-white flex items-center justify-center shadow-sm overflow-hidden ring-1 ring-black/5"><img src="/assets/branding/wc-icon.png" alt="W&C Alimentos" className="w-full h-full object-cover" draggable={false} /></div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold truncate text-white">{user?.name}</p>
            <p className="text-[11px] text-[#a7e8b5] uppercase tracking-wider mt-1">● {user?.role ? ROLE_LABELS[user.role] : ""}</p>
          </div>
          <ChevronDown className="w-4 h-4 text-white/50" />
        </div>

        <div className="px-5 text-[10px] font-bold uppercase tracking-[.16em] text-white/35 mb-2">Navegação principal</div>
        <div className="sidebar-nav-wrap min-h-0 flex-1 relative overflow-hidden">
        <nav ref={sidebarNavRef} className="sidebar-nav-scroll min-h-0 h-full px-3 pb-2 space-y-1">
          {navigation.map((item) => {
            if (!item.allowed) return null;
            const active = location === item.href;
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className={`nav-link flex items-center gap-3 px-3 py-3 text-sm font-semibold transition-all ${active ? "active" : ""}`}><Icon className="w-[18px] h-[18px]" /><span>{item.name}</span></Link>;
          })}
        </nav>
        {sidebarScroll.thumb > 0 && <div className="sidebar-custom-scrollbar" aria-hidden="true"><div className="sidebar-custom-scrollbar-thumb" onPointerDown={startSidebarDrag} style={{ height: `${sidebarScroll.thumb}px`, transform: `translateY(${sidebarScroll.top}px)` }} /></div>}
        </div>

        <div className="px-4 pb-5 space-y-1">
          <div className="border-t border-white/10 pt-4 mb-2" />
          <button onClick={openPwdDialog} className="nav-link w-full flex items-center gap-3 px-3 py-3 text-sm font-semibold"><LockKeyhole className="w-[18px] h-[18px]" /><span>Trocar minha senha</span></button>
          <button onClick={() => void openBioDialog()} className="nav-link w-full flex items-center gap-3 px-3 py-3 text-sm font-semibold"><Fingerprint className="w-[18px] h-[18px]" /><span>Minha biometria</span></button>
          <button onClick={() => toast.info("Central de ajuda disponível para os administradores da operação.")} className="nav-link w-full flex items-center gap-3 px-3 py-3 text-sm font-semibold"><CircleHelp className="w-[18px] h-[18px]" /><span>Central de Ajuda</span></button>
          <button onClick={toggleTheme} className="nav-link w-full flex items-center gap-3 px-3 py-3 text-sm font-semibold"><span className="w-[18px] flex justify-center">{theme === "dark" ? <Moon className="w-4 h-4 text-[#a7e8b5]" /> : <Sun className="w-4 h-4 text-[#ffe29a]" />}</span><span>Tema {theme === "dark" ? "Escuro" : "Claro"}</span></button>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-3 text-sm font-semibold rounded-xl text-[#ffb1b1] hover:bg-white/10 transition-colors"><LogOut className="w-[18px] h-[18px]" /><span>Sair do sistema</span></button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="topbar-panel h-[78px] px-4 sm:px-7 flex items-center justify-between sticky top-0 z-40">
          <div className="md:hidden"><button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 rounded-xl bg-secondary text-foreground min-h-[44px] min-w-[44px] flex items-center justify-center" aria-expanded={mobileMenuOpen} aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}>{mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}</button></div>
          <div className="hidden md:flex items-center gap-3"><div className="w-2 h-2 rounded-full bg-[#169b43] shadow-[0_0_0_4px_rgba(22,155,67,.12)]" /><span className="text-sm font-bold">WC Diárias <span className="text-[#169b43] dark:text-[#8be5a1]">V9.18</span></span><span className="text-sm text-muted-foreground">/ Painel de controle</span></div>
          <div className="md:hidden"><Logo size="sm" /></div>
          <div className="flex items-center gap-3"><div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-secondary border border-border text-xs font-semibold text-muted-foreground">{user?.unit}</div><button onClick={() => toast.info("Você não possui novas notificações.")} className="w-10 h-10 rounded-[13px] bg-card border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"><Bell className="w-[18px] h-[18px]" /></button><div className="hidden sm:flex items-center gap-2 text-sm font-bold"><div className="w-8 h-8 rounded-full bg-[#dff6e5] text-[#137336] flex items-center justify-center">{user?.name.charAt(0)}</div><span>{user?.name.split(" ")[0]}</span></div></div>
        </header>

        {mobileMenuOpen && (
        <div style={{ zIndex: MOBILE_MENU_Z }} className="md:hidden fixed inset-x-0 bottom-0 top-[78px] bg-[#08241a] text-white flex flex-col animate-in slide-in-from-top-2 fade-in pb-safe">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-1" style={{ WebkitOverflowScrolling: "touch" }}>
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[.16em] text-white/35">Navegação principal</div>
            {navigation.map((item) => {
              if (!item.allowed) return null;
              const active = location === item.href;
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold min-h-[48px] transition-colors ${active ? "bg-[#169b43]" : "hover:bg-white/10 active:bg-white/10"}`}>
                  <Icon className="w-[18px] h-[18px]" /><span>{item.name}</span>
                </Link>
              );
            })}
          </div>
          <div className="shrink-0 border-t border-white/10 bg-[#061a12] px-4 pt-2 space-y-1" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
            <button onClick={() => { setMobileMenuOpen(false); openPwdDialog(); }} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold min-h-[48px] hover:bg-white/10 active:bg-white/10 transition-colors"><LockKeyhole className="w-[18px] h-[18px]" /><span>Trocar minha senha</span></button>
            <button onClick={() => { setMobileMenuOpen(false); void openBioDialog(); }} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold min-h-[48px] hover:bg-white/10 active:bg-white/10 transition-colors"><Fingerprint className="w-[18px] h-[18px]" /><span>Minha biometria</span></button>
            <button onClick={() => { setMobileMenuOpen(false); toast.info("Central de ajuda disponível para os administradores da operação."); }} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold min-h-[48px] hover:bg-white/10 active:bg-white/10 transition-colors"><CircleHelp className="w-[18px] h-[18px]" /><span>Central de Ajuda</span></button>
            <button onClick={toggleTheme} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold min-h-[48px] hover:bg-white/10 active:bg-white/10 transition-colors"><span className="w-[18px] flex justify-center">{theme === "dark" ? <Moon className="w-4 h-4 text-[#a7e8b5]" /> : <Sun className="w-4 h-4 text-[#ffe29a]" />}</span><span>Tema {theme === "dark" ? "Escuro" : "Claro"}</span></button>
            <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#d12d35] text-white text-sm font-bold active:brightness-90" style={{ minHeight: 52 }}><LogOut className="w-5 h-5" /><span>Sair do sistema</span></button>
          </div>
        </div>
      )}

        <main className="content-canvas flex-1 p-4 sm:p-6 lg:p-8"><div className="page-content max-w-[1400px] w-full mx-auto">{children}</div></main>
      </div>

      <ConfirmDialog
        open={bioOpen}
        onOpenChange={setBioOpen}
        title="Minha biometria (digital / Face ID)"
        description="Vincule a biometria deste aparelho ao seu login — funciona em iPhone, Android e computadores com leitor."
        confirmLabel={bioSupported ? "Vincular neste aparelho" : "Aparelho sem biometria"}
        cancelLabel="Fechar"
        variant="default"
        onConfirm={registerBio}
      >
        <div className="space-y-3 pt-2">
          {!bioSupported && (
            <p className="text-sm text-muted-foreground">Este aparelho/navegador não oferece biometria (precisa de HTTPS e leitor de digital/Face ID). Em celulares use o Chrome (Android) ou o Safari (iPhone).</p>
          )}
          <div className="space-y-2">
            {bioCreds.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma biometria vinculada ainda. Toque em <b>"Vincular neste aparelho"</b> e siga o pedido de digital/Face ID.</p>
            ) : (
              bioCreds.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-background">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate"><Fingerprint className="w-4 h-4 inline mr-1 text-[#169b43]" />{c.device}</p>
                    <p className="text-[11px] text-muted-foreground">Vinculada em {new Date(c.createdAt).toLocaleDateString("pt-BR")}</p>
                  </div>
                  <button type="button" onClick={() => void removeBio(c.id)} className="shrink-0 p-2 rounded-lg text-destructive hover:bg-destructive/10" aria-label={`Remover biometria de ${c.device}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">Após vincular, o botão <b>"Entrar com digital / Face ID"</b> aparece na tela de login deste aparelho. Sua senha continua válida — a biometria é um atalho seguro do SEU login. Aparelho atual: <b>{deviceName()}</b>.</p>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={pwdOpen}
        onOpenChange={setPwdOpen}
        title="Trocar minha senha"
        description="Informe a senha atual e a nova (mínimo 6 caracteres)."
        confirmLabel="Salvar nova senha"
        cancelLabel="Cancelar"
        variant="default"
        onConfirm={submitPassword}
      >
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-bold">
            Senha atual
            <input type="password" autoComplete="current-password" value={pwdCurrent} onChange={(e) => setPwdCurrent(e.target.value)} className="mt-1 w-full p-2.5 border rounded-xl bg-background" />
          </label>
          <label className="block text-xs font-bold">
            Nova senha
            <input type="password" autoComplete="new-password" value={pwdNext} onChange={(e) => setPwdNext(e.target.value)} className="mt-1 w-full p-2.5 border rounded-xl bg-background" />
          </label>
          <label className="block text-xs font-bold">
            Confirmar nova senha
            <input type="password" autoComplete="new-password" value={pwdConfirm} onChange={(e) => setPwdConfirm(e.target.value)} className="mt-1 w-full p-2.5 border rounded-xl bg-background" />
          </label>
        </div>
      </ConfirmDialog>
    </div>
  );
};
