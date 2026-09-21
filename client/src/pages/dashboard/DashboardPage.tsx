import React from "react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/auth/AuthContext";
import { useDiarias } from "@/contexts/operations/DiariasContext";
import { useOperations } from "@/contexts/operations/OperationsContext";
import {
  ArrowRight, CalendarCheck, CheckCircle2, Clock3, DoorOpen, Users, Wallet,
  AlertTriangle, ClipboardList, BarChart3, ShieldCheck, PlusCircle, Search,
  UserPlus, CircleDollarSign, CalendarDays, UserCheck, LogIn, LogOut, Settings2
} from "lucide-react";

const money = (v:number) => `R$ ${Number(v||0).toFixed(2).replace(".",",")}`;
const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };

function Card({children,className=""}:{children:React.ReactNode;className?:string}){
  return <div className={`bg-card border border-border rounded-2xl shadow-sm ${className}`}>{children}</div>;
}
function Kpi({icon:Icon,label,value,sub}:{icon:any;label:string;value:React.ReactNode;sub?:string}){
  return <Card className="p-4 sm:p-5"><div className="flex items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</span><span className="p-2.5 rounded-xl bg-primary/10 text-primary"><Icon className="w-5 h-5"/></span></div><div className="text-2xl sm:text-3xl font-black text-foreground mt-3">{value}</div>{sub&&<div className="text-xs text-muted-foreground mt-1">{sub}</div>}</Card>;
}
function Quick({href,icon:Icon,title,sub}:{href:string;icon:any;title:string;sub:string}){
  return <Link href={href} className="group block bg-card border border-border rounded-2xl p-4 hover:border-primary/40 hover:shadow-md transition-all"><div className="flex items-center gap-3"><div className="p-3 rounded-xl bg-primary/10 text-primary"><Icon className="w-5 h-5"/></div><div className="min-w-0 flex-1"><div className="font-bold text-foreground">{title}</div><div className="text-xs text-muted-foreground mt-0.5">{sub}</div></div><ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors"/></div></Link>;
}
function Header({title,subtitle,badge}:{title:string;subtitle:string;badge:string}){
  const {user,logout}=useAuth();
  return <Card className="p-5 sm:p-6 overflow-hidden relative"><div className="absolute right-0 top-0 w-40 h-40 bg-primary/10 blur-3xl rounded-full pointer-events-none"/><div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"><div><div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[.16em] text-primary"><span className="w-2 h-2 rounded-full bg-primary"/>{badge}</div><h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-2">{title}, {user?.name?.split(" ")[0]}! 👋</h1><p className="text-sm text-muted-foreground mt-1 max-w-2xl">{subtitle}</p></div><button onClick={logout} className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-secondary text-sm font-bold"><LogOut className="w-4 h-4"/> Sair</button></div></Card>;
}

function AdminDashboard(){
  const {metrics,records}=useDiarias(); const {workers,plans,payments}=useOperations();
  const pendingPayments=payments.filter(p=>p.status==='pending').reduce((a,p)=>a+p.amount,0);
  const active=workers.filter(w=>w.active).length;
  return <div className="space-y-6">
    <Header title="Olá" badge="Painel Administrativo" subtitle="Controle geral da operação W&C Alimentos: pessoas, diárias, pagamentos, acessos e auditoria."/>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <Kpi icon={Users} label="Trabalhadores ativos" value={active}/><Kpi icon={CalendarCheck} label="Diárias" value={metrics.total} sub={`${metrics.confirmed} confirmadas`}/><Kpi icon={AlertTriangle} label="Pendências" value={metrics.pending + metrics.corrections} sub="validações e correções"/><Kpi icon={Wallet} label="A pagar" value={money(pendingPayments)} sub={`${payments.filter(p=>p.status==='pending').length} pagamento(s)`}/>
    </div>
    <div><h2 className="font-black text-lg mb-3">Ações administrativas</h2><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"><Quick href="/workers" icon={UserPlus} title="Trabalhadores" sub="Cadastrar e administrar"/><Quick href="/usuarios" icon={ShieldCheck} title="Usuários & Permissões" sub="Controlar acessos"/><Quick href="/auditoria" icon={BarChart3} title="Auditoria" sub="Ver histórico de ações"/><Quick href="/settings" icon={Settings2} title="Configurações" sub="Regras do sistema"/></div></div>
    <Card className="p-5"><div className="flex items-center justify-between mb-4"><div><h2 className="font-black">Visão operacional</h2><p className="text-xs text-muted-foreground">Últimos movimentos registrados</p></div><Link href="/reports" className="text-xs font-bold text-primary">Abrir relatórios →</Link></div>{records.slice(0,6).map(r=><div key={r.id} className="flex items-center gap-3 py-3 border-b last:border-0"><div className="p-2 rounded-lg bg-secondary"><CalendarCheck className="w-4 h-4"/></div><div className="flex-1 min-w-0"><b className="text-sm">{r.collaboratorName}</b><div className="text-xs text-muted-foreground">{r.date} • {r.shift} • {r.sector}</div></div><span className="text-xs font-bold">{money(r.totalValue)}</span></div>)}{!records.length&&<div className="py-8 text-center text-muted-foreground text-sm">Nenhuma diária registrada ainda.</div>}</Card>
  </div>;
}

function PorteiroDashboard(){
  const {user}=useAuth(); const {records}=useDiarias(); const {workers}=useOperations();
  const t=today(); const todayRecords=records.filter(r=>r.date===t); const inside=todayRecords.filter(r=>r.presence==='inside' && !r.exitAt); const activeWorkers=workers.filter(w=>w.active);
  return <div className="space-y-6">
    <Header title="Olá" badge="Painel da Portaria" subtitle="Seu painel é focado em entrada, diária e acompanhamento de quem está hoje. Menos cliques, mais agilidade."/>
    <Card className="p-5 sm:p-6 border-primary/20"><div className="flex items-start gap-3"><div className="p-3 rounded-xl bg-primary/10 text-primary"><Search className="w-6 h-6"/></div><div className="flex-1"><h2 className="text-lg font-black">Registrar entrada</h2><p className="text-sm text-muted-foreground mb-4">Pesquise por nome, CPF, telefone, código ou função. O fluxo já prepara a diária.</p><Link href="/gate" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-black shadow-lg shadow-primary/20"><DoorOpen className="w-5 h-5"/> Abrir Portaria</Link></div></div></Card>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3"><Kpi icon={UserCheck} label="Entradas hoje" value={todayRecords.length}/><Kpi icon={Users} label="Dentro agora" value={inside.length}/><Kpi icon={Users} label="Cadastrados" value={activeWorkers.length}/><Kpi icon={Clock3} label="Diárias em andamento" value={inside.length}/></div>
    <div><h2 className="font-black text-lg mb-3">Acesso rápido</h2><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"><Quick href="/gate" icon={LogIn} title="Registrar entrada" sub="Pesquisar e iniciar diária"/><Quick href="/today" icon={UserCheck} title="Quem está hoje" sub="Ver quem está dentro"/><Quick href="/gate" icon={UserPlus} title="Novo trabalhador" sub="Cadastrar na Portaria"/><Quick href="/calendar" icon={CalendarDays} title="Calendário" sub="Consultar datas"/></div></div>
    <Card className="p-5"><h2 className="font-black mb-3">Últimas entradas</h2>{todayRecords.slice(0,8).map(r=><div key={r.id} className="flex items-center gap-3 py-3 border-b last:border-0"><div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black">{r.collaboratorName.charAt(0)}</div><div className="flex-1"><b className="text-sm">{r.collaboratorName}</b><div className="text-xs text-muted-foreground">{r.entryAt ? new Date(r.entryAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}) : '--:--'} • {r.sector}</div></div><span className={`text-xs font-bold px-2.5 py-1 rounded-full ${r.exitAt?'bg-secondary text-muted-foreground':'bg-emerald-500/10 text-emerald-600'}`}>{r.exitAt?'Saiu':'Em andamento'}</span></div>)}{!todayRecords.length&&<div className="py-8 text-center text-muted-foreground text-sm">Nenhuma entrada registrada hoje.</div>}</Card>
  </div>;
}

function FinanceiroDashboard(){
  const {metrics,records}=useDiarias(); const {payments}=useOperations();
  const confirmed=records.filter(r=>r.status==='confirmada'); const pending=records.filter(r=>r.status==='pendente'); const pendingPay=payments.filter(p=>p.status==='pending');
  return <div className="space-y-6">
    <Header title="Olá" badge="Painel Financeiro" subtitle="Tudo que envolve diárias, horas extras, fechamento, pagamentos e relatórios fica concentrado aqui."/>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"><Kpi icon={CalendarCheck} label="Diárias confirmadas" value={confirmed.length} sub={money(confirmed.reduce((a,r)=>a+r.totalValue,0))}/><Kpi icon={Clock3} label="Pendentes" value={pending.length} sub={money(metrics.totalAmountPending)}/><Kpi icon={Wallet} label="Pagamentos pendentes" value={pendingPay.length} sub={money(pendingPay.reduce((a,p)=>a+p.amount,0))}/><Kpi icon={CheckCircle2} label="Pagamentos pagos" value={payments.filter(p=>p.status==='paid').length}/></div>
    <div><h2 className="font-black text-lg mb-3">Rotina financeira</h2><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"><Quick href="/diarias" icon={CalendarCheck} title="Diárias" sub="Conferir lançamentos"/><Quick href="/overtime" icon={Clock3} title="Horas Extras" sub="Conferir adicionais"/><Quick href="/closing" icon={ClipboardList} title="Fechamento" sub="Preparar pagamentos"/><Quick href="/payments" icon={Wallet} title="Pagamentos" sub="Confirmar pagamentos"/><Quick href="/correcoes" icon={AlertTriangle} title="Correções" sub="Resolver inconsistências"/><Quick href="/reports" icon={BarChart3} title="Relatórios" sub="Analisar e exportar"/></div></div>
    <Card className="p-5"><h2 className="font-black mb-3">Próximas ações</h2><div className="grid sm:grid-cols-3 gap-3"><div className="rounded-xl bg-secondary/60 p-4"><b className="text-sm">Validação</b><p className="text-xs text-muted-foreground mt-1">{pending.length} diária(s) aguardando confirmação.</p></div><div className="rounded-xl bg-secondary/60 p-4"><b className="text-sm">Fechamento</b><p className="text-xs text-muted-foreground mt-1">Use o fechamento para agrupar valores por trabalhador.</p></div><div className="rounded-xl bg-secondary/60 p-4"><b className="text-sm">Pagamento</b><p className="text-xs text-muted-foreground mt-1">{pendingPay.length} pagamento(s) ainda pendente(s).</p></div></div></Card>
  </div>;
}

function GerenteDashboard(){
  const {records}=useDiarias(); const {workers,plans}=useOperations(); const t=today();
  const todayPlans=plans.filter(p=>p.date===t); const present=todayPlans.filter(p=>p.status==='present').length; const absent=todayPlans.filter(p=>p.status==='absent').length; const inside=records.filter(r=>r.date===t && r.presence==='inside' && !r.exitAt).length;
  return <div className="space-y-6">
    <Header title="Olá" badge="Painel Gerencial" subtitle="Acompanhe a operação, escala, presença, horas extras e indicadores sem entrar nas rotinas administrativas."/>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"><Kpi icon={Users} label="Trabalhadores ativos" value={workers.filter(w=>w.active).length}/><Kpi icon={ClipboardList} label="Escalados hoje" value={todayPlans.length}/><Kpi icon={UserCheck} label="Presentes" value={present}/><Kpi icon={AlertTriangle} label="Faltas" value={absent}/></div>
    <Card className="p-5"><div className="flex items-center justify-between mb-4"><div><h2 className="font-black">Operação de hoje</h2><p className="text-xs text-muted-foreground">Presença e escala em tempo real</p></div><Link href="/planned" className="text-xs font-bold text-primary">Abrir escala →</Link></div><div className="grid grid-cols-2 sm:grid-cols-4 gap-3"><div className="rounded-xl bg-secondary/60 p-4"><div className="text-xs text-muted-foreground">Escalados</div><b className="text-2xl">{todayPlans.length}</b></div><div className="rounded-xl bg-secondary/60 p-4"><div className="text-xs text-muted-foreground">Presentes</div><b className="text-2xl text-emerald-600">{present}</b></div><div className="rounded-xl bg-secondary/60 p-4"><div className="text-xs text-muted-foreground">Faltas</div><b className="text-2xl text-rose-600">{absent}</b></div><div className="rounded-xl bg-secondary/60 p-4"><div className="text-xs text-muted-foreground">Dentro agora</div><b className="text-2xl">{inside}</b></div></div></Card>
    <div><h2 className="font-black text-lg mb-3">Gestão rápida</h2><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"><Quick href="/planned" icon={ClipboardList} title="Planejamento / Escala" sub="Organizar equipe"/><Quick href="/today" icon={UserCheck} title="Quem está hoje" sub="Acompanhar presença"/><Quick href="/calendar" icon={CalendarDays} title="Calendário" sub="Ver programação"/><Quick href="/reports" icon={BarChart3} title="Relatórios" sub="Acompanhar indicadores"/></div></div>
  </div>;
}

export const DashboardPage: React.FC = () => {
  const {role}=useAuth();
  if(role==='admin') return <AdminDashboard/>;
  if(role==='porteiro') return <PorteiroDashboard/>;
  if(role==='financeiro') return <FinanceiroDashboard/>;
  return <GerenteDashboard/>;
};
