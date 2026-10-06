import React, { useState } from "react";
import { useAuth } from "@/contexts/auth/AuthContext";
import { useTheme } from "@/contexts/theme/ThemeContext";
import { Logo } from "@/components/branding/Logo";
import { Lock, User as UserIcon, ShieldAlert, ArrowRight, Sun, Moon, Sparkles, UserRound, ChevronLeft, Fingerprint } from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_USERS } from "@/types";
import { biometriaSuportada } from "@/lib/webauthn";

/** Primeira letra do nome (ou do e-mail) para o avatar do usuário lembrado. */
function avatarLetter(name: string): string {
  const clean = name.trim();
  if (!clean) return "?";
  const first = clean.split(/\s+/)[0]?.[0];
  return (first || clean[0]).toUpperCase();
}

export const LoginPage: React.FC = () => {
  const { login, loginBiometric, rememberedUser, forgetRememberedUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"remembered" | "form">(rememberedUser ? "remembered" : "form");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberedPassword, setRememberedPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  React.useEffect(() => { void biometriaSuportada().then(setBioSupported); }, []);

  const doLogin = async (user: string, pass: string, onFail: () => void) => {
    setErrorMessage(null);
    setLoading(true);
    const result = await login(user.trim(), pass);
    setLoading(false);
    if (result.success) {
      toast.success(result.message);
    } else {
      setErrorMessage(result.message);
      toast.error(result.message);
      onFail();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doLogin(username, password, () => {});
  };

  const handleBiometric = async () => {
    const user = username.trim();
    if (!user) {
      setErrorMessage("Digite seu usuário (e-mail) primeiro — a biometria entra na SUA conta.");
      return;
    }
    setErrorMessage(null);
    setBioLoading(true);
    const result = await loginBiometric(user);
    setBioLoading(false);
    if (result.success) toast.success(result.message);
    else {
      setErrorMessage(result.message);
      toast.error(result.message);
    }
  };

  // Biometria no passo do usuário lembrado: a conta já é conhecida,
  // basta provar quem é com digital/Face ID — sem digitar senha.
  const handleBiometricRemembered = async () => {
    if (!rememberedUser) return;
    setErrorMessage(null);
    setBioLoading(true);
    const result = await loginBiometric(rememberedUser.username);
    setBioLoading(false);
    if (result.success) toast.success(result.message);
    else {
      setErrorMessage(result.message);
      toast.error(result.message);
    }
  };

  const handleRememberedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rememberedUser) return;
    // Mesmo usuário lembrado: a senha continua obrigatória — nada de entrar sem credencial.
    doLogin(rememberedUser.username, rememberedPassword, () => setRememberedPassword(""));
  };

  const switchUser = () => {
    setErrorMessage(null);
    setRememberedPassword("");
    setUsername("");
    setPassword("");
    setMode("form");
  };

  // O atalho administrativo NÃO preenche a senha e nunca autentica sozinho.
  // Isso evita que um visitante entre na conta apenas clicando em um botão.
  const fillAdminUsername = () => {
    setMode("form");
    setUsername(DEFAULT_USERS.admin.user.username);
    setPassword("");
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-[#eef5f0] dark:bg-[#0c1d15] flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none opacity-60 dark:opacity-30" style={{ background: "radial-gradient(circle at 12% 12%, rgba(22,155,67,.14), transparent 22%), radial-gradient(circle at 92% 82%, rgba(209,45,53,.10), transparent 24%)" }} />
      <button onClick={toggleTheme} className="absolute top-5 right-5 z-10 p-3 rounded-xl bg-white/75 dark:bg-[#102a1d]/80 border border-white/80 dark:border-[#264b35] text-foreground shadow-sm" aria-label="Alternar tema">
        {theme === "dark" ? <Moon className="w-4 h-4 text-[#8be5a1]" /> : <Sun className="w-4 h-4 text-[#d08a2c]" />}
      </button>

      <div className="relative z-10 w-full max-w-[980px] grid lg:grid-cols-[.95fr_1.05fr] bg-white/75 dark:bg-[#102a1d]/85 border border-white/80 dark:border-[#264b35] shadow-[0_28px_90px_rgba(20,58,43,.16)] rounded-[28px] overflow-hidden backdrop-blur-xl">
        <div className="hidden lg:flex bg-[#08241a] p-10 text-white flex-col justify-between relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(circle at 15% 15%, rgba(255,255,255,.10), transparent 20%), radial-gradient(circle at 86% 80%, rgba(22,155,67,.35), transparent 28%), radial-gradient(circle at 72% 12%, rgba(209,45,53,.18), transparent 20%)" }} />
          <div className="relative">
            <div className="inline-flex items-center gap-2 text-[#a7e8b5] text-xs uppercase tracking-[.18em] font-bold"><Sparkles className="w-4 h-4" /> Operação segura</div>
            <h1 className="text-4xl font-extrabold tracking-tight leading-tight mt-8">Diárias sob<br /><span className="text-[#8be5a1]">controle.</span></h1>
            <p className="text-white/65 text-sm leading-relaxed mt-5 max-w-[300px]">Uma experiência criada para lançar, validar e acompanhar cada diária com clareza e rastreabilidade.</p>
          </div>
          <div className="relative space-y-3 text-sm text-white/80">
            <div className="flex items-center gap-3"><span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[#8be5a1]">✓</span><span>Permissões por perfil</span></div>
            <div className="flex items-center gap-3"><span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[#8be5a1]">✓</span><span>Auditoria e histórico</span></div>
            <div className="flex items-center gap-3"><span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[#8be5a1]">✓</span><span>Cálculo de valores preciso</span></div>
          </div>
        </div>

        <div className="p-6 sm:p-10 bg-white/75 dark:bg-[#102a1d]/70">
          <div className="flex justify-center lg:justify-start mb-8"><Logo size="md" /></div>

          {mode === "remembered" && rememberedUser ? (
            <div className="space-y-2 mb-7">
              <p className="text-xs font-bold text-[#169b43] uppercase tracking-[.16em]">Bem-vindo</p>
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground">Entre com seu acesso para continuar.</h2>
            </div>
          ) : (
            <div className="space-y-2 mb-7">
              <p className="text-xs font-bold text-[#169b43] uppercase tracking-[.16em]">Acesso corporativo</p>
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground">Entrar no sistema</h2>
              <p className="text-sm text-muted-foreground">Use suas credenciais para acessar o painel operacional.</p>
            </div>
          )}

          {errorMessage && <div className="p-3.5 mb-5 rounded-xl bg-destructive/10 border border-destructive/30 flex items-start gap-3 text-destructive text-sm font-semibold"><ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" /><span>{errorMessage}</span></div>}

          {mode === "remembered" && rememberedUser ? (
            <div className="space-y-5">
              <form onSubmit={handleRememberedSubmit} className="flex flex-col items-center text-center gap-3 pt-2">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center shadow-inner" aria-hidden="true">
                  <span className="text-2xl font-extrabold text-primary">{avatarLetter(rememberedUser.name)}</span>
                </div>
                <div>
                  <p className="text-lg font-bold text-foreground">Olá, {rememberedUser.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Acesse sua conta digitando sua senha.</p>
                </div>
                <div className="w-full space-y-1.5 text-left">
                  <label htmlFor="remembered-password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Senha de acesso</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-3.5 text-muted-foreground" />
                    <input id="remembered-password" type="password" autoComplete="current-password" required value={rememberedPassword} onChange={(e) => setRememberedPassword(e.target.value)} placeholder="••••••••" className="w-full pl-9 pr-3 py-3 rounded-xl border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none" />
                  </div>
                </div>
                <button type="submit" disabled={loading} className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#169b43] via-[#2f9e44] to-[#d12d35] text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#169b43]/20 disabled:opacity-50">
                  {loading ? <span>Autenticando...</span> : <><span>Entrar</span><ArrowRight className="w-4 h-4" /></>}
                </button>
              </form>
              {bioSupported && (
                <>
                  <button type="button" onClick={handleBiometricRemembered} disabled={bioLoading || loading} className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-sm font-bold text-foreground border border-border transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                    <Fingerprint className="w-[18px] h-[18px] text-[#169b43]" />
                    <span>{bioLoading ? "Aguardando biometria..." : "Entrar com digital / Face ID"}</span>
                  </button>
                  <p className="text-[11px] text-muted-foreground text-center leading-relaxed">Use a biometria vinculada a esta conta neste aparelho.</p>
                </>
              )}
              <button type="button" onClick={() => { forgetRememberedUser(); switchUser(); }} className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-sm font-bold text-foreground border border-border transition-colors flex items-center justify-center gap-2">
                <ChevronLeft className="w-4 h-4" /><span>Trocar de usuário</span>
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Usuário / Identificação</label><div className="relative"><UserIcon className="w-4 h-4 absolute left-3 top-3.5 text-muted-foreground" /><input type="text" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin ou seu Gmail cadastrado" className="w-full pl-9 pr-3 py-3 rounded-xl border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none" /></div></div>
                <div className="space-y-1.5"><label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Senha de acesso</label><div className="relative"><Lock className="w-4 h-4 absolute left-3 top-3.5 text-muted-foreground" /><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full pl-9 pr-3 py-3 rounded-xl border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none" /></div></div>
                <button type="submit" disabled={loading} className="w-full py-3 px-4 rounded-xl bg-[#169b43] hover:bg-[#137d36] text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#169b43]/20 disabled:opacity-50">{loading ? <span>Autenticando...</span> : <><span>Entrar no Sistema</span><ArrowRight className="w-4 h-4" /></>}</button>
                {bioSupported && (
                  <button type="button" onClick={handleBiometric} disabled={bioLoading || loading} className="w-full py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-sm font-bold text-foreground border border-border transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                    <Fingerprint className="w-[18px] h-[18px] text-[#169b43]" />
                    <span>{bioLoading ? "Aguardando biometria..." : "Entrar com digital / Face ID"}</span>
                  </button>
                )}
                {bioSupported && <p className="text-[11px] text-muted-foreground text-center leading-relaxed">A biometria entra na conta do usuário digitado acima — ela precisa ter sido vinculada a esse login em <b>Minha biometria</b>.</p>}
              </form>

              {rememberedUser && (
                <button type="button" onClick={() => { setErrorMessage(null); setMode("remembered"); }} className="mt-3 w-full py-3 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-sm font-bold text-foreground border border-border transition-colors flex items-center justify-center gap-2">
                  <UserRound className="w-4 h-4" /><span>Continuar como {rememberedUser.name.split(" ")[0]}</span>
                </button>
              )}
            </>
          )}

          <div className="pt-6 mt-6 border-t border-border space-y-3">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Acesso administrativo</p>
            <button type="button" onClick={fillAdminUsername} className="w-full py-2.5 px-3 rounded-xl bg-secondary hover:bg-secondary/80 text-xs font-bold text-foreground border border-border transition-colors">Preencher usuário Administrador</button>
            <p className="text-[11px] text-muted-foreground leading-relaxed">O botão apenas preenche o usuário <b>admin</b>. A senha nunca é preenchida automaticamente e é obrigatória para entrar.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
