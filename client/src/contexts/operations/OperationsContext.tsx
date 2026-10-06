import React, { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { addAuditLog, canAction, readStoredSigned, writeStoredSigned } from "@/types";
import { sanitizeSettings, sanitizeWorker, sanitizePlan, sanitizePayment, sanitizeHoliday } from "@/lib/security";
import { pullSync, pushSync } from "@/lib/sync";
import { useAuth } from "../auth/AuthContext";
import { toast } from "sonner";

export interface Worker {
  id: string; code: string; name: string; cpf: string; phone: string; area: string; sector: string; job: string;
  daily: number; overtimeHourly: number; pix?: string; pixType?: string; bank?: string; pixHolder?: string;
  active: boolean; notes?: string; createdAt: string;
}
export interface Plan { id: string; date: string; workerId: string; shift: string; status: "planned"|"present"|"absent"; notes?: string; }
export interface Payment {
  id: string; workerId: string; recordIds: string[]; amount: number;
  method: "Pix"|"Dinheiro"|"Outro";
  status: "pending"|"paid"|"cancelled";
  dueDate?: string; createdAt?: string; paidAt?: string; approvedAt?: string; approvedBy?: string;
  proof?: string; note?: string;
}
export interface Holiday { id: string; date: string; name: string; multiplier: number; }
export interface CompanySettings { name: string; unit: string; defaultDaily: number; shiftStart: string; shiftEnd: string; overtimeStart: string; overtimeHourly: number; overdueDays: number; weekendMultiplier: number; holidayMultiplier: number; overtimeTolerance: number; overtimeRounding: number; overtimeRoundMode: "exact"|"nearest"|"up"|"down"; overtimeAlertMinutes: number; longShiftHours: number; soundEnabled: boolean; whatsappSignature: string; }

interface OperationsContextType {
  workers: Worker[]; plans: Plan[]; payments: Payment[]; holidays: Holiday[]; settings: CompanySettings; favoriteViews: string[];
  addWorker: (data: Omit<Worker,"id"|"code"|"createdAt">) => {success:boolean; message:string; worker?:Worker};
  registerWorkerFromGate: (data: Omit<Worker,"id"|"code"|"createdAt">) => {success:boolean; message:string; worker?:Worker};
  updateWorker: (id:string, data: Partial<Omit<Worker,"id"|"code"|"createdAt">>) => {success:boolean; message:string};
  toggleWorker: (id:string) => void;
  addPlan: (data: Omit<Plan,"id">) => void;
  updatePlan: (id:string, patch:Partial<Plan>) => void;
  addPayment: (data: Omit<Payment,"id">) => {success:boolean; message:string; payment?:Payment};
  markPaymentPaid: (id:string) => {success:boolean; message:string};
  cancelPayment: (id:string, reason?:string) => {success:boolean; message:string};
  addHoliday: (data: Omit<Holiday,"id">) => void;
  removeHoliday: (id:string) => void;
  updateSettings: (patch:Partial<CompanySettings>) => void;
  toggleFavorite: (view:string) => void;
}

const KEY = "wc_diarias_operations_v9161";
const defaults: {workers:Worker[];plans:Plan[];payments:Payment[];holidays:Holiday[];settings:CompanySettings;favoriteViews:string[]} = {
  workers: [], plans: [], payments: [], holidays: [], favoriteViews: ["gate","closing","payments"],
  settings: {name:"W&C Alimentos",unit:"Unidade Principal",defaultDaily:100,shiftStart:"07:00",shiftEnd:"20:00",overtimeStart:"20:00",overtimeHourly:15,overdueDays:7,weekendMultiplier:1.5,holidayMultiplier:2,overtimeTolerance:0,overtimeRounding:1,overtimeRoundMode:"exact",overtimeAlertMinutes:180,longShiftHours:16,soundEnabled:true,whatsappSignature:"W&C Alimentos"}
};
function load(): Promise<typeof defaults> {
  if (typeof window === "undefined") return Promise.resolve(defaults);
  return readStoredSigned<typeof defaults>(KEY, defaults, (v) => {
    if (!v || typeof v !== "object") return null;
    const s = v as Record<string, unknown>;
    const arr = (x: unknown) => (Array.isArray(x) ? x : []);
    return {
      workers: arr(s.workers).map(sanitizeWorker).filter((w): w is Worker => w !== null),
      plans: arr(s.plans).map(sanitizePlan).filter((p): p is Plan => p !== null),
      payments: arr(s.payments).map(sanitizePayment).filter((p): p is Payment => p !== null),
      holidays: arr(s.holidays).map(sanitizeHoliday).filter((h): h is Holiday => h !== null),
      settings: sanitizeSettings(s.settings, defaults.settings),
      favoriteViews: arr(s.favoriteViews).map((x) => String(x).slice(0, 30)).slice(0, 20),
    };
  });
}
const clean=(s:string)=>s.replace(/\D/g,"");
export const OperationsProvider:React.FC<{children:ReactNode}> = ({children}) => {
  const {user, can}=useAuth(); const [state,setState]=useState(defaults);
  const loadedRef = React.useRef(false);
  useEffect(()=>{ let cancelled=false; load().then(v=>{ if(!cancelled){ loadedRef.current=true; setState({...v}); } }); return ()=>{cancelled=true}; },[]);

  // ---------- Sincronização com o servidor central ----------
  // Pull: traz tudo do servidor e mescla por id (registros só-locais são preservados).
  const pull = React.useCallback(async () => {
    if (!user) return; // Sem sessão: não puxa (evita 401s no console).
    const remote = await pullSync();
    if (!remote) return;
    setState((s) => {
      const merge = <T extends { id: string }>(local: T[], serverArr: T[]): T[] => {
        const byId = new Map<string, T>();
        serverArr.forEach((x) => byId.set(x.id, x));
        local.forEach((x) => { if (!byId.has(x.id)) byId.set(x.id, x); });
        return [...byId.values()];
      };
      return {
        ...s,
        workers: merge(s.workers, remote.workers),
        plans: merge(s.plans, remote.plans),
        payments: merge(s.payments, remote.payments),
        holidays: merge(s.holidays, remote.holidays),
        settings: remote.settings ?? s.settings,
      };
    });
  }, [user]);
  React.useEffect(() => { void pull(); }, [pull]);
  React.useEffect(() => {
    const id = window.setInterval(() => { void pull(); }, 30000);
    const onOnline = () => { void pull(); };
    window.addEventListener("online", onOnline);
    return () => { window.clearInterval(id); window.removeEventListener("online", onOnline); };
  }, [pull]);

  useEffect(()=>{ if(!loadedRef.current) return; try{ writeStoredSigned(KEY,state) }catch{toast.error("Não foi possível salvar os dados no navegador (armazenamento cheio ou bloqueado). As alterações podem se perder ao fechar a página.")}
    // Push com debounce: 1,5s após cada mudança, envia o estado ao servidor.
    const t = window.setTimeout(() => { void pushSync({ workers: state.workers, plans: state.plans, payments: state.payments, holidays: state.holidays, settings: state.settings }); }, 1500);
    return () => { window.clearTimeout(t); };
  },[state]);
  const addWorker=(data:Omit<Worker,"id"|"code"|"createdAt">)=>{
    if(!user || !canAction(user, "workers", "create")) return {success:false,message:"Você não possui permissão para cadastrar trabalhadores."};
    const cpf=clean(data.cpf); if(!data.name.trim()) return {success:false,message:"Informe o nome do trabalhador."};
    if(!String(data.pix||"").trim()) return {success:false,message:"Informe a chave PIX do trabalhador."};
    if(cpf.length!==11) return {success:false,message:"CPF precisa ter 11 números."};
    if(state.workers.some(w=>clean(w.cpf)===cpf)) return {success:false,message:"Este CPF já está cadastrado."};
    const n=Math.max(0,...state.workers.map(w=>Number(w.code.replace(/\D/g,""))||0))+1;
    const worker:Worker={...data,id:`W-${Date.now()}`,code:`WC${String(n).padStart(4,"0")}`,cpf,createdAt:new Date().toISOString()};
    setState(s=>({...s,workers:[worker,...s.workers]})); if(user) addAuditLog(user,"Cadastro de Trabalhador",`${worker.name} (${worker.code}) cadastrado.`,"success");
    return {success:true,message:`${worker.name} cadastrado com sucesso.`,worker};
  };
  const registerWorkerFromGate=(data:Omit<Worker,"id"|"code"|"createdAt">)=>{
    if(!user || !canAction(user, "gate", "create")) return {success:false,message:"Você não possui permissão para cadastrar pessoas pela Portaria."};
    const cpf=clean(data.cpf);
    if(!data.name.trim()) return {success:false,message:"Informe o nome do trabalhador."};
    if(!String(data.pix||"").trim()) return {success:false,message:"Informe a chave PIX do trabalhador."};
    if(cpf.length!==11) return {success:false,message:"CPF precisa ter 11 números."};
    if(state.workers.some(w=>clean(w.cpf)===cpf)) return {success:false,message:"Este CPF já está cadastrado."};
    const n=Math.max(0,...state.workers.map(w=>Number(w.code.replace(/\D/g,""))||0))+1;
    const worker:Worker={...data,id:`W-${Date.now()}`,code:`WC${String(n).padStart(4,"0")}`,cpf,createdAt:new Date().toISOString()};
    setState(s=>({...s,workers:[worker,...s.workers]}));
    addAuditLog(user,"Cadastro de Trabalhador pela Portaria",`${worker.name} (${worker.code}) cadastrado no fluxo de entrada.` ,"success");
    return {success:true,message:`${worker.name} cadastrado com sucesso. Agora você pode iniciar a diária.`,worker};
  };
  const updateWorker=(id:string,data:Partial<Omit<Worker,"id"|"code"|"createdAt">>)=>{
    if(!user || !canAction(user, "workers", "edit")) return {success:false,message:"Você não possui permissão para editar trabalhadores."};
    const target=state.workers.find(w=>w.id===id);
    if(!target) return {success:false,message:"Trabalhador não encontrado."};
    const nextCpf=data.cpf ? clean(data.cpf) : target.cpf;
    if(nextCpf.length!==11) return {success:false,message:"CPF precisa ter 11 números."};
    if(data.pix !== undefined && !String(data.pix).trim()) return {success:false,message:"Informe a chave PIX do trabalhador."};
    if(state.workers.some(w=>w.id!==id && clean(w.cpf)===nextCpf)) return {success:false,message:"Este CPF já está cadastrado para outro trabalhador."};
    let found=false; setState(s=>({...s,workers:s.workers.map(w=>{if(w.id!==id)return w;found=true;return {...w,...data,cpf:nextCpf}})}));
    if(found&&user) addAuditLog(user,"Edição de Trabalhador",`Cadastro ${id} atualizado.` ,"info"); return found?{success:true,message:"Trabalhador atualizado."}:{success:false,message:"Trabalhador não encontrado."};
  };
  const toggleWorker=(id:string)=>{ if(!user || !canAction(user, "workers", "edit")) return; setState(s=>({...s,workers:s.workers.map(w=>w.id===id?{...w,active:!w.active}:w)})); }
  const addPlan=(data:Omit<Plan,"id">)=>{ if(!user || !canAction(user, "planning", "create")) return; setState(s=>({...s,plans:[{...data,id:`P-${Date.now()}-${Math.random().toString(36).slice(2,6)}`},...s.plans.filter(p=>!(p.date===data.date&&p.workerId===data.workerId))]})); }
  const updatePlan=(id:string,patch:Partial<Plan>)=>{ if(!user || !canAction(user, "planning", "edit")) return; setState(s=>({...s,plans:s.plans.map(p=>p.id===id?{...p,...patch}:p)})); }
  const addPayment=(data:Omit<Payment,"id">)=>{
    if(!user || (!canAction(user, "payments", "create") && !canAction(user, "payments", "approve"))) return {success:false,message:"Você não possui permissão para preparar pagamentos."};
    if(!data.workerId || !data.recordIds.length || Number(data.amount)<=0) return {success:false,message:"Pagamento inválido: informe trabalhador, diárias e valor."};
    const duplicate=state.payments.some(p=>p.status!=="cancelled" && p.recordIds.some(id=>data.recordIds.includes(id)));
    if(duplicate) return {success:false,message:"Uma ou mais diárias já estão vinculadas a um pagamento."};
    const payment:Payment={...data,id:`PAY-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,createdAt:new Date().toISOString()};
    setState(s=>({...s,payments:[payment,...s.payments]}));
    addAuditLog(user,"Pagamento preparado",`Pagamento ${payment.id} preparado no valor de R$ ${payment.amount.toFixed(2)} para o trabalhador ${payment.workerId}.`,"info");
    return {success:true,message:"Pagamento preparado com sucesso.",payment};
  }
  const markPaymentPaid=(id:string)=>{
    if(!user || !canAction(user, "payments", "approve")) return {success:false,message:"Você não possui permissão para confirmar pagamentos."};
    const target=state.payments.find(p=>p.id===id);
    if(!target) return {success:false,message:"Pagamento não encontrado."};
    if(target.status!=="pending") return {success:false,message:"Este pagamento não está pendente."};
    const paidAt=new Date().toISOString();
    setState(s=>({...s,payments:s.payments.map(p=>p.id===id?{...p,status:"paid",paidAt,approvedAt:paidAt,approvedBy:user.name}:p)}));
    addAuditLog(user,"Pagamento confirmado",`Pagamento ${id} confirmado como pago.`,"success");
    return {success:true,message:"Pagamento confirmado como pago."};
  }
  const cancelPayment=(id:string,reason="Cancelado pelo usuário")=>{
    if(!user || !canAction(user, "payments", "delete")) return {success:false,message:"Você não possui permissão para cancelar pagamentos."};
    const target=state.payments.find(p=>p.id===id);
    if(!target) return {success:false,message:"Pagamento não encontrado."};
    if(target.status!=="pending") return {success:false,message:"Somente pagamentos pendentes podem ser cancelados."};
    setState(s=>({...s,payments:s.payments.map(p=>p.id===id?{...p,status:"cancelled",note:[p.note,reason].filter(Boolean).join(" • ")}:p)}));
    addAuditLog(user,"Pagamento cancelado",`Pagamento ${id} cancelado. Motivo: ${reason}.`,"warning");
    return {success:true,message:"Pagamento cancelado."};
  }
  const addHoliday=(data:Omit<Holiday,"id">)=>{ if(!user || !canAction(user, "settings", "create")) return; setState(s=>({...s,holidays:[...s.holidays.filter(h=>h.date!==data.date),{...data,id:`H-${Date.now()}`}]})); }
  const removeHoliday=(id:string)=>{ if(!user || !canAction(user, "settings", "delete")) return; setState(s=>({...s,holidays:s.holidays.filter(h=>h.id!==id)})); }
  const updateSettings=(patch:Partial<CompanySettings>)=>{ if(!user || !canAction(user, "settings", "edit")) return; setState(s=>({...s,settings:{...s.settings,...patch}})); }
  const toggleFavorite=(view:string)=>setState(s=>({...s,favoriteViews:s.favoriteViews.includes(view)?s.favoriteViews.filter(x=>x!==view):[...s.favoriteViews,view]}));
  const value=useMemo(()=>({...state,addWorker,registerWorkerFromGate,updateWorker,toggleWorker,addPlan,updatePlan,addPayment,markPaymentPaid,cancelPayment,addHoliday,removeHoliday,updateSettings,toggleFavorite}),[state,user]);
  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
};
const OperationsContext=createContext<OperationsContextType|undefined>(undefined);
export const useOperations=()=>{const c=useContext(OperationsContext);if(!c)throw new Error("useOperations deve ser usado dentro de OperationsProvider");return c};
