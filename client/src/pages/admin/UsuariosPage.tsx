import React, { useMemo, useState } from "react";
import { useAuth } from "@/contexts/auth/AuthContext";
import { PermissionKey, PERMISSION_MODULES, ALL_GRANULAR_PERMISSIONS, ROLE_LABELS, UserRole, DEFAULT_ROLE_PERMISSIONS, GranularPermissionKey } from "@/types";
import { ShieldCheck, UserPlus, Pencil, UserX, UserCheck, KeyRound, Search, Check, X, LockKeyhole } from "lucide-react";
import { toast } from "sonner";

const ACTIONS = [
  ["view", "Visualizar"], ["create", "Cadastrar"], ["edit", "Editar"],
  ["delete", "Excluir"], ["approve", "Aprovar"], ["export", "Exportar"]
] as const;

const actionLabel = (module: string, action: Action) => {
  if (module === "payments" && action === "create") return "Preparar";
  if (module === "payments" && action === "approve") return "Confirmar pagamento";
  if (module === "payments" && action === "delete") return "Cancelar";
  return ACTIONS.find(([key]) => key === action)?.[1] || action;
};
type Action = typeof ACTIONS[number][0];

const emptyForm = { username: "", name: "", role: "porteiro" as UserRole, unit: "Unidade Principal", password: "", permissions: [...DEFAULT_ROLE_PERMISSIONS.porteiro] as PermissionKey[] };

export const UsuariosPage: React.FC = () => {
  const { users, addUser, updateUser, toggleUser } = useAuth();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const filtered = useMemo(() => users.filter(({ user: u }) => [u.name, u.username, u.unit, ROLE_LABELS[u.role]].some(v => v.toLowerCase().includes(query.toLowerCase()))), [users, query]);
  const isChecked = (module: string, action: Action) => form.permissions.includes(`${module}:${action}` as GranularPermissionKey);
  const toggle = (module: string, action: Action) => {
    const key = `${module}:${action}` as GranularPermissionKey;
    setForm(f => {
      const has = f.permissions.includes(key);
      if (action === "view" && has) {
        // Sem visualização o módulo fica realmente bloqueado.
        const modulePrefix = `${module}:`;
        return { ...f, permissions: f.permissions.filter(x => !x.startsWith(modulePrefix)) };
      }
      const next = new Set(f.permissions);
      // Cadastrar/editar/excluir/aprovar/exportar sempre habilita
      // visualização do módulo para evitar "Acesso Restrito" depois do login.
      if (!has) next.add(`${module}:view` as GranularPermissionKey);
      has ? next.delete(key) : next.add(key);
      return { ...f, permissions: [...next] };
    });
  };
  const setAll = (value: boolean) => setForm(f => ({ ...f, permissions: value ? [...ALL_GRANULAR_PERMISSIONS] : [] }));
  const setModule = (module: string, value: boolean) => setForm(f => {
    const keys = ALL_GRANULAR_PERMISSIONS.filter(k => k.startsWith(`${module}:`));
    const next = new Set(f.permissions);
    keys.forEach(k => value ? next.add(k) : next.delete(k));
    return { ...f, permissions: [...next] };
  });
  const openCreate = () => { setEditing(null); setForm({ ...emptyForm, permissions: [...DEFAULT_ROLE_PERMISSIONS.porteiro] }); setShowPassword(false); setOpen(true); };
  const openEdit = (username: string) => {
    const target = users.find(x => x.user.username === username); if (!target) return;
    setEditing(username); setForm({ username: target.user.username, name: target.user.name, role: target.user.role, unit: target.user.unit, password: "", permissions: target.user.role === "admin" ? [...ALL_GRANULAR_PERMISSIONS] : [...(target.user.permissions || DEFAULT_ROLE_PERMISSIONS[target.user.role])] }); setShowPassword(false); setOpen(true);
  };
  const setRole = (role: UserRole) => setForm(f => ({ ...f, role, permissions: editing ? f.permissions : (role === "admin" ? [...ALL_GRANULAR_PERMISSIONS] : [...DEFAULT_ROLE_PERMISSIONS[role]]) }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = editing
      ? await updateUser(editing, { name: form.name, role: form.role, unit: form.unit, password: form.password || undefined, permissions: form.permissions })
      : await addUser(form);
    if (result.success) { toast.success(result.message); setOpen(false); } else toast.error(result.message);
  };

  return <div className="space-y-6">
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
      <div><div className="flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-primary"/><h1 className="text-2xl font-bold">Usuários & Permissões</h1></div><p className="text-sm text-muted-foreground mt-1">Controle acesso por módulo e por ação: visualizar, cadastrar, editar, excluir, aprovar e exportar.</p></div>
      <button onClick={openCreate} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm"><UserPlus className="w-4 h-4"/>Novo usuário</button>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4"><Stat label="Usuários" value={users.length}/><Stat label="Ativos" value={users.filter(x=>x.user.active!==false).length}/><Stat label="Administradores" value={users.filter(x=>x.user.role==='admin' && x.user.active!==false).length}/></div>
    <div className="bg-card border border-border rounded-2xl p-4"><div className="relative max-w-xl"><Search className="absolute left-3 top-3.5 w-4 text-muted-foreground"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome, usuário, unidade ou perfil..." className="w-full pl-9 pr-3 py-3 rounded-xl border border-input bg-background text-foreground"/></div></div>
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {filtered.map(({ user: u }) => <div key={u.username} className={`bg-card border rounded-2xl p-5 ${u.active===false?'opacity-65':'border-border'}`}>
        <div className="flex items-start gap-3"><div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-extrabold">{u.name.charAt(0).toUpperCase()}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{u.name}</h3><span className="text-[10px] font-bold uppercase px-2 py-1 rounded-full bg-secondary">{ROLE_LABELS[u.role]}</span>{u.active===false&&<span className="text-[10px] font-bold uppercase px-2 py-1 rounded-full bg-destructive/10 text-destructive">Desativado</span>}</div><p className="text-xs text-muted-foreground mt-1">@{u.username} • {u.unit}</p></div></div>
        <div className="mt-4"><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">Acesso</p><p className="text-sm">{u.role === "admin" ? <span className="font-bold text-primary">Acesso total a todos os módulos e ações</span> : `${(u.permissions || DEFAULT_ROLE_PERMISSIONS[u.role]).length} permissões configuradas`}</p></div>
        <div className="mt-5 pt-4 border-t border-border flex flex-wrap gap-2"><button onClick={()=>openEdit(u.username)} className="px-3 py-2 rounded-xl bg-secondary border border-border text-xs font-bold inline-flex items-center gap-2"><Pencil className="w-3.5"/>Editar permissões</button><button onClick={()=>{const r=toggleUser(u.username);r.success?toast.success(r.message):toast.error(r.message)}} className="px-3 py-2 rounded-xl bg-secondary border border-border text-xs font-bold inline-flex items-center gap-2">{u.active===false?<><UserCheck className="w-3.5"/>Ativar</>:<><UserX className="w-3.5"/>Desativar</>}</button></div>
      </div>)}
    </div>
    <div className="p-4 rounded-xl bg-secondary/50 border border-border text-xs text-muted-foreground"><div className="flex items-start gap-2"><LockKeyhole className="w-4 h-4 mt-0.5 shrink-0 text-primary"/><p><b className="text-foreground">Administrador:</b> possui acesso total automaticamente, mesmo que permissões antigas estejam salvas no navegador. O sistema também impede desativar o próprio administrador e deixar o sistema sem administrador ativo.</p></div></div>
    {open && <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center" onMouseDown={e=>e.currentTarget===e.target&&setOpen(false)}><form onSubmit={submit} className="w-full max-w-6xl max-h-[94vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl p-6">
      <div className="flex items-center justify-between mb-5"><div><h2 className="text-xl font-bold">{editing?'Editar usuário':'Novo usuário'}</h2><p className="text-xs text-muted-foreground mt-1">Escolha o cargo e o sistema carrega as permissões automaticamente. Você pode ajustar depois.</p></div><button type="button" onClick={()=>setOpen(false)} className="p-2 rounded-lg hover:bg-secondary"><X className="w-5"/></button></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4"><Field label="Nome"><input required value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} className="w-full p-3 rounded-xl border border-input bg-background text-foreground"/></Field><Field label="Gmail"><input required disabled={!!editing} type="email" value={form.username} onChange={e=>setForm(f=>({...f,username:e.target.value.toLowerCase()}))} placeholder="nome@gmail.com" className="w-full p-3 rounded-xl border border-input bg-background text-foreground disabled:opacity-50"/><span className="block text-[10px] font-normal text-muted-foreground">O usuário entra no sistema usando este Gmail.</span></Field><Field label="Perfil"><select value={form.role} onChange={e=>setRole(e.target.value as UserRole)} className="w-full p-3 rounded-xl border border-input bg-background text-foreground">{Object.entries(ROLE_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field><Field label="Unidade"><input value={form.unit} onChange={e=>setForm(f=>({...f,unit:e.target.value}))} className="w-full p-3 rounded-xl border border-input bg-background text-foreground"/></Field><Field label={editing?'Nova senha':'Senha'}><div className="relative"><KeyRound className="absolute left-3 top-3 w-4 text-muted-foreground"/><input required={!editing} minLength={6} type={showPassword?'text':'password'} value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} className="w-full p-3 rounded-xl border border-input bg-background text-foreground pl-9 pr-12" placeholder="Mínimo 6 caracteres"/><button type="button" onClick={()=>setShowPassword(x=>!x)} className="absolute right-2 top-2 p-1.5 text-xs">{showPassword?'Ocultar':'Mostrar'}</button></div></Field></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4">{(Object.keys(ROLE_LABELS) as UserRole[]).map(r=><button key={r} type="button" onClick={()=>setRole(r)} className={`text-left p-3 rounded-xl border transition-all ${form.role===r ? "border-primary bg-primary/10" : "border-border bg-secondary/40"}`}><div className="text-xs font-bold">{ROLE_LABELS[r]}</div><div className="text-[10px] text-muted-foreground mt-1">{r === "admin" ? "Acesso total" : `${DEFAULT_ROLE_PERMISSIONS[r].length} acessos padrão`}</div></button>)}</div>
      <div className="mt-6"><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><div><h3 className="font-bold">Acessos deste usuário</h3><p className="text-xs text-muted-foreground">As permissões são salvas por usuário. Em Pagamentos, “Preparar” cria o pagamento e “Confirmar pagamento” finaliza.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>setRole(form.role)} className="text-xs font-bold px-3 py-2 rounded-lg bg-primary text-primary-foreground">Aplicar padrão do cargo</button><button type="button" onClick={()=>setAll(true)} className="text-xs font-bold px-3 py-2 rounded-lg bg-secondary">Liberar tudo</button><button type="button" onClick={()=>setAll(false)} className="text-xs font-bold px-3 py-2 rounded-lg bg-secondary">Bloquear tudo</button></div></div>
      <div className="overflow-x-auto border border-border rounded-xl"><table className="w-full min-w-[760px] text-sm"><thead className="bg-secondary/60"><tr><th className="text-left p-3">Módulo</th>{ACTIONS.map(([k,label])=><th key={k} className="p-3 text-center">{label}</th>)}</tr></thead><tbody className="divide-y divide-border">{PERMISSION_MODULES.map(m=><tr key={m.id}><td className="p-3 font-semibold"><div>{m.label}</div><button type="button" onClick={()=>setModule(m.id, !m.actions.every(a=>isChecked(m.id,a)))} className="text-[10px] text-primary font-bold">{m.actions.every(a=>isChecked(m.id,a))?'Desmarcar módulo':'Marcar módulo'}</button></td>{ACTIONS.map(([action])=>{const available=m.actions.includes(action);return <td key={action} className="p-3 text-center">{available?<input type="checkbox" checked={isChecked(m.id,action)} onChange={()=>toggle(m.id,action)} className="w-4 h-4"/>:<span className="text-muted-foreground">—</span>}</td>})}</tr>)}</tbody></table></div></div>
      <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-border"><button type="button" onClick={()=>setOpen(false)} className="px-4 py-2.5 rounded-xl bg-secondary border border-border font-bold text-sm">Cancelar</button><button type="submit" className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm">{editing?'Salvar alterações':'Criar usuário'}</button></div>
    </form></div>}
  </div>;
};
function Stat({label,value}:{label:string;value:number}){return <div className="bg-card border border-border rounded-2xl p-5"><div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</div><div className="text-3xl font-extrabold mt-1">{value}</div></div>}
function Field({label,children}:{label:string;children:React.ReactNode}){return <label className="space-y-1.5 text-xs font-bold text-muted-foreground"><span>{label}</span>{children}</label>}
