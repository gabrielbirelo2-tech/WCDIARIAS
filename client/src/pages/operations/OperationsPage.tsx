import React, { useMemo, useState, useRef } from "react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/auth/AuthContext";
import { useDiarias } from "@/contexts/operations/DiariasContext";
import {
  useOperations,
  Worker,
  Plan,
  Payment,
} from "@/contexts/operations/OperationsContext";
import { addAuditLog, DailyRecord, Shift, exportBackup, importBackup } from "@/types";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { Card, Kpi } from "@/components/layout/Panel";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Download,
  FileText,
  Filter,
  LayoutDashboard,
  Monitor,
  Pencil,
  Plus,
  Save,
  Search,
  Settings2,
  Upload,
  Users,
  Wallet,
  X,
  Send,
  DoorOpen,
  AlertTriangle,
  RefreshCw,
  UserPlus,
  Copy,
} from "lucide-react";

const money = (n: number) =>
  `R$ ${Number(n || 0)
    .toFixed(2)
    .replace(".", ",")}`;
const localDate = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const today = () => localDate();
const br = (d: string) =>
  d ? new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR") : "";
const digits = (s: string) => s.replace(/\D/g, "");
const mins = (a?: string, b?: string) =>
  a && b
    ? Math.max(
        0,
        Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)
      )
    : 0;
const fmtCpf = (s: string) =>
  digits(s)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");

type WorkerFormState = {
  name: string;
  cpf: string;
  phone: string;
  area: string;
  sector: string;
  job: string;
  daily: string;
  overtimeHourly: string;
  pix: string;
  active: boolean;
  notes: string;
};

const areas = ["Barracão / Cestas Básicas", "Hortifruti"];
const jobs = [
  "Ajudante",
  "Embalagem",
  "Carga e Descarga",
  "Limpeza",
  "Operador",
  "Conferente",
];

export const OperationsPage: React.FC<{ module: string }> = ({ module }) => {
  switch (module) {
    case "central":
      return <Central />;
    case "gate":
      return <Gate />;
    case "today":
      return <Today />;
    case "planned":
      return <Planned />;
    case "calendar":
      return <Calendar />;
    case "workers":
      return <Workers />;
    case "overtime":
      return <Overtime />;
    case "closing":
      return <Closing />;
    case "payments":
      return <Payments />;
    case "reports":
      return <Reports />;
    case "tv":
      return <TV />;
    case "settings":
      return <Settings />;
    default:
      return null;
  }
};

function Head({
  title,
  sub,
  action,
}: {
  title: string;
  sub: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{sub}</p>
      </div>
      {action}
    </div>
  );
}

function Central() {
  const { records } = useDiarias();
  const { workers, plans, payments, favoriteViews } = useOperations();
  const t = today();
  const td = records.filter(r => r.date === t && r.status !== "cancelada");
  const inside = td.filter(r => r.presence !== "out");
  const pending = records.filter(r => r.status === "pendente");
  const missing = plans.filter(
    p =>
      p.date === t &&
      p.status === "planned" &&
      !td.some(r => r.workerId === p.workerId)
  );
  return (
    <div className="space-y-6">
      <Head
        title="Central de trabalho"
        sub="Tudo que precisa de atenção em um só lugar."
        action={
          <Link
            href="/gate"
            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold inline-flex gap-2 items-center"
          >
            <Plus className="w-4" />
            Registrar diária
          </Link>
        }
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Kpi
          label="Dentro agora"
          value={inside.length}
          sub={`${td.filter(r => (r.overtimeMinutes || 0) > 0).length} com hora extra`}
          icon={<DoorOpen className="w-5 text-primary" />}
        />
        <Kpi
          label="A pagar"
          value={money(pending.reduce((a, r) => a + r.totalValue, 0))}
          sub={`${pending.length} diária(s)`}
          icon={<Wallet className="w-5 text-amber-500" />}
        />
        <Kpi
          label="Previstos ausentes"
          value={missing.length}
          sub={`${plans.filter(p => p.date === t).length} previsto(s) hoje`}
          icon={<AlertTriangle className="w-5 text-rose-500" />}
        />
      </div>
      <Card className="p-5">
        <h2 className="font-bold">O que precisa ser feito</h2>
        <div className="mt-4 space-y-2">
          {pending.length > 0 && (
            <Link
              href="/diarias"
              className="flex items-center gap-3 p-3 rounded-xl bg-secondary/50 hover:bg-secondary"
            >
              <Clock3 className="w-5 text-amber-500" />
              <span className="flex-1">
                <b>{pending.length} diária(s) aguardando validação</b>
                <small className="block text-muted-foreground">
                  Total pendente{" "}
                  {money(pending.reduce((a, r) => a + r.totalValue, 0))}
                </small>
              </span>
              <ArrowRight className="w-4" />
            </Link>
          )}
          {missing.length > 0 && (
            <Link
              href="/planned"
              className="flex items-center gap-3 p-3 rounded-xl bg-secondary/50 hover:bg-secondary"
            >
              <AlertTriangle className="w-5 text-rose-500" />
              <span className="flex-1">
                <b>{missing.length} previsto(s) ainda não chegaram</b>
                <small className="block text-muted-foreground">
                  Confira a escala de hoje.
                </small>
              </span>
              <ArrowRight className="w-4" />
            </Link>
          )}
          {!pending.length && !missing.length && (
            <div className="p-5 text-center text-muted-foreground">
              Tudo em ordem no momento. ✓
            </div>
          )}
        </div>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="font-bold mb-4">Hoje por área</h2>
          {areas.map(a => {
            const l = td.filter(r => r.area === a);
            return (
              <div
                key={a}
                className="flex justify-between py-3 border-b border-border last:border-0"
              >
                <div>
                  <b>{a}</b>
                  <div className="text-xs text-muted-foreground">
                    {l.filter(r => r.presence !== "out").length} dentro •{" "}
                    {l.length} diária(s)
                  </div>
                </div>
                <b>{money(l.reduce((s, r) => s + r.totalValue, 0))}</b>
              </div>
            );
          })}
        </Card>
        <Card className="p-5">
          <h2 className="font-bold mb-4">Atalhos favoritos</h2>
          <div className="grid grid-cols-2 gap-2">
            {favoriteViews.map(v => (
              <Link
                key={v}
                href={`/${v}`}
                className="p-3 rounded-xl bg-secondary text-sm font-semibold capitalize"
              >
                {v}
              </Link>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            {workers.length} trabalhador(es) cadastrado(s) •{" "}
            {payments.filter(p => p.status === "pending").length} pagamento(s)
            pendente(s)
          </p>
        </Card>
      </div>
    </div>
  );
}

function Gate() {
  const { workers, registerWorkerFromGate } = useOperations();
  const { records, startDaily, registerExit } = useDiarias();
  const { can } = useAuth();
  const [q, setQ] = useState("");
  const [area, setArea] = useState("all");
  const [selected, setSelected] = useState<Worker | null>(null);
  const [value, setValue] = useState("100");
  const [extra, setExtra] = useState("0");
  const [shift, setShift] = useState<"diurno" | "noturno" | "integral">(
    "diurno"
  );
  const [newOpen, setNewOpen] = useState(false);
  const [newWorker, setNewWorker] = useState<WorkerFormState>({
    name: "",
    cpf: "",
    phone: "",
    area: areas[0],
    sector: "Produção",
    job: jobs[0],
    daily: "100",
    overtimeHourly: "15",
    pix: "",
    active: true,
    notes: "",
  });
  const t = today();
  const td = records.filter(r => r.date === t && r.status !== "cancelada");
  const cleanQ = q.trim().toLowerCase();
  const getState = (w: Worker) => {
    const workerRecords = td
      .filter(r => r.workerId === w.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    const rec = workerRecords[0];
    if (!rec) return { kind: "outside" as const, record: undefined };
    if (!rec.exitAt) return { kind: "working" as const, record: rec };
    return { kind: "finished" as const, record: rec };
  };
  const results = workers
    .filter(
      w =>
        w.active &&
        (area === "all" || w.area === area) &&
        (!cleanQ ||
          [w.name, w.cpf, w.phone, w.code, w.job].some(x =>
            x.toLowerCase().includes(cleanQ)
          ))
    )
    .slice(0, 10);
  const resetNew = () =>
    setNewWorker({
      name: "",
      cpf: "",
      phone: "",
      area: areas[0],
      sector: "Produção",
      job: jobs[0],
      daily: "100",
      overtimeHourly: "15",
      pix: "",
      active: true,
      notes: "",
    });
  const selectWorker = (w: Worker) => {
    const st = getState(w);
    setSelected(w);
    setValue(String(w.daily));
    setExtra("0");
    setNewOpen(false);
    if (st.kind === "working") toast.info(`${w.name} já está trabalhando.`);
    if (st.kind === "finished")
      toast.info(`${w.name} já finalizou a diária de hoje.`);
  };
  const start = () => {
    if (!selected) return;
    const r = startDaily({
      collaboratorName: selected.name,
      collaboratorDoc: selected.cpf,
      date: t,
      shift,
      sector: selected.sector,
      dailyBaseSecondary: Number(value) || 0,
      dailyExtraSecondary: Number(extra) || 0,
      notes: `Registrado pela Portaria • ${selected.area}`,
      workerId: selected.id,
      area: selected.area,
      presence: "inside",
      entryAt: new Date().toISOString(),
    });
    if (r.success) {
      toast.success(r.message);
      setSelected(null);
      setQ("");
    } else toast.error(r.message);
  };
  const startWorker = (w: Worker) => {
    const r = startDaily({
      collaboratorName: w.name,
      collaboratorDoc: w.cpf,
      date: t,
      shift: "diurno",
      sector: w.sector,
      dailyBaseSecondary: Number(w.daily) || 0,
      dailyExtraSecondary: 0,
      notes: `Registrado pela Portaria • ${w.area}`,
      workerId: w.id,
      area: w.area,
      presence: "inside",
      entryAt: new Date().toISOString(),
    });
    if (r.success) {
      toast.success(r.message);
      setQ("");
    } else toast.error(r.message);
  };
  const finish = (id: string) => {
    const r = registerExit(id);
    r.success ? toast.success(r.message) : toast.error(r.message);
    if (r.success) setSelected(null);
  };
  const saveNewAndContinue = () => {
    const r = registerWorkerFromGate({
      ...newWorker,
      cpf: digits(newWorker.cpf),
      daily: Number(newWorker.daily) || 0,
      overtimeHourly: Number(newWorker.overtimeHourly) || 0,
    });
    if (!r.success) {
      toast.error(r.message);
      return;
    }
    if (r.worker) {
      selectWorker(r.worker);
      setQ("");
    }
    resetNew();
    setNewOpen(false);
  };
  return (
    <div className="space-y-6">
      <Head
        title="Portaria"
        sub="Pesquise a pessoa e o sistema mostra automaticamente a próxima ação: iniciar ou finalizar diária."
        action={
          <span className="px-3 py-2 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-bold">
            ● Operação ativa
          </span>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">
        <Card className="p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold">Controle de entrada e saída</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Não crie uma nova diária manualmente. Selecione o trabalhador e
                use a ação indicada pelo estado dele.
              </p>
            </div>
            {can("gate:create") && (
              <button
                onClick={() => {
                  setNewOpen(v => !v);
                  setSelected(null);
                }}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-secondary text-sm font-bold"
              >
                <UserPlus className="w-4 h-4" />
                {newOpen ? "Voltar à busca" : "Novo trabalhador"}
              </button>
            )}
          </div>
          {!newOpen && (
            <>
              <div className="flex gap-2 flex-wrap mb-4">
                {["all", ...areas].map(a => (
                  <button
                    key={a}
                    onClick={() => setArea(a)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border ${area === a ? "bg-primary text-primary-foreground border-primary" : "bg-secondary border-border"}`}
                  >
                    {a === "all" ? "Todas" : a}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-3.5 w-4 text-muted-foreground" />
                <input
                  autoFocus
                  value={q}
                  onChange={e => {
                    setQ(e.target.value);
                    setSelected(null);
                  }}
                  className="w-full pl-9 pr-3 py-3 border rounded-xl bg-background"
                  placeholder="Nome, CPF, telefone, código ou função..."
                />
              </div>
              <div className="mt-3 space-y-2">
                {results.map(w => {
                  const st = getState(w);
                  return (
                    <div
                      key={w.id}
                      className={`w-full p-3 rounded-xl border ${selected?.id === w.id ? "border-primary bg-primary/5" : "border-border bg-secondary/30"}`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <button
                          onClick={() => selectWorker(w)}
                          className="text-left flex-1 min-w-0"
                        >
                          <b>{w.name}</b>
                          <span className="block text-xs text-muted-foreground">
                            {w.code} • {w.job} • {w.area}
                          </span>
                        </button>
                        {st.kind === "outside" && (
                          <button
                            onClick={() => startWorker(w)}
                            className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-extrabold whitespace-nowrap"
                          >
                            INICIAR DIÁRIA
                          </button>
                        )}
                        {st.kind === "working" && (
                          <button
                            onClick={() => finish(st.record!.id)}
                            className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold whitespace-nowrap"
                          >
                            FINALIZAR DIÁRIA
                          </button>
                        )}
                        {st.kind === "finished" && (
                          <button
                            onClick={() => startWorker(w)}
                            className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-extrabold whitespace-nowrap"
                          >
                            INICIAR NOVA DIÁRIA
                          </button>
                        )}
                      </div>
                      {st.record && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          Entrada{" "}
                          {st.record.entryAt
                            ? new Date(st.record.entryAt).toLocaleTimeString(
                                "pt-BR",
                                { hour: "2-digit", minute: "2-digit" }
                              )
                            : "-"}
                          {st.record.exitAt
                            ? ` • Saída ${new Date(st.record.exitAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                            : " • 🟢 Trabalhando agora"}
                        </div>
                      )}
                    </div>
                  );
                })}
                {cleanQ && results.length === 0 && (
                  <div className="rounded-xl border border-dashed border-border p-5 text-center">
                    <p className="font-bold">Pessoa não encontrada</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Se for nova, cadastre aqui sem sair da Portaria.
                    </p>
                    {can("gate:create") && (
                      <button
                        onClick={() => setNewOpen(true)}
                        className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
                      >
                        <UserPlus className="w-4 h-4" />
                        Cadastrar e continuar
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
          {newOpen && (
            <div className="space-y-4">
              <div className="rounded-xl bg-primary/5 border border-primary/20 p-4">
                <b>Cadastro rápido</b>
                <p className="text-xs text-muted-foreground mt-1">
                  Salve a pessoa uma vez. Depois ela ficará disponível para
                  iniciar e finalizar diárias pela busca.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-bold">
                  Nome completo *
                  <input
                    value={newWorker.name}
                    onChange={e =>
                      setNewWorker({ ...newWorker, name: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  />
                </label>
                <label className="text-xs font-bold">
                  CPF *
                  <input
                    value={newWorker.cpf}
                    onChange={e =>
                      setNewWorker({ ...newWorker, cpf: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                    inputMode="numeric"
                  />
                </label>
                <label className="text-xs font-bold">
                  Telefone
                  <input
                    value={newWorker.phone}
                    onChange={e =>
                      setNewWorker({ ...newWorker, phone: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  />
                </label>
                <label className="text-xs font-bold">
                  Chave PIX *
                  <input
                    required
                    value={newWorker.pix}
                    onChange={e =>
                      setNewWorker({ ...newWorker, pix: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                    placeholder="CPF, celular, e-mail ou chave aleatória"
                  />
                </label>
                <label className="text-xs font-bold">
                  Área
                  <select
                    value={newWorker.area}
                    onChange={e =>
                      setNewWorker({ ...newWorker, area: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  >
                    {areas.map(a => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold">
                  Setor
                  <input
                    value={newWorker.sector}
                    onChange={e =>
                      setNewWorker({ ...newWorker, sector: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  />
                </label>
                <label className="text-xs font-bold">
                  Função
                  <select
                    value={newWorker.job}
                    onChange={e =>
                      setNewWorker({ ...newWorker, job: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  >
                    {jobs.map(j => (
                      <option key={j}>{j}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold">
                  Diária padrão
                  <input
                    type="number" inputMode="decimal"
                    min="0"
                    value={newWorker.daily}
                    onChange={e =>
                      setNewWorker({ ...newWorker, daily: e.target.value })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  />
                </label>
                <label className="text-xs font-bold">
                  Hora extra
                  <input
                    type="number" inputMode="decimal"
                    min="0"
                    value={newWorker.overtimeHourly}
                    onChange={e =>
                      setNewWorker({
                        ...newWorker,
                        overtimeHourly: e.target.value,
                      })
                    }
                    className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                  />
                </label>
              </div>
              <button
                onClick={saveNewAndContinue}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold"
              >
                <UserPlus className="inline w-4 mr-1" />
                Salvar trabalhador
              </button>
            </div>
          )}
          {selected &&
            !newOpen &&
            (() => {
              const st = getState(selected);
              return (
                <div className="mt-5 border-t pt-5">
                  {st.kind === "outside" && (
                    <>
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-bold">{selected.name}</h3>
                          <p className="text-xs text-muted-foreground">
                            Pronto para iniciar a diária.
                          </p>
                        </div>
                        <button onClick={() => setSelected(null)}>
                          <X className="w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                        <label className="text-xs font-bold">
                          Turno
                          <select
                            value={shift}
                            onChange={e => setShift(e.target.value as Shift)}
                            className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                          >
                            <option value="diurno">Diurno</option>
                            <option value="noturno">Noturno</option>
                            <option value="integral">Integral</option>
                          </select>
                        </label>
                        <label className="text-xs font-bold">
                          Diária base
                          <input
                            type="number" inputMode="decimal"
                            min="0"
                            value={value}
                            onChange={e => setValue(e.target.value)}
                            className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                          />
                        </label>
                        <label className="text-xs font-bold">
                          Extra
                          <input
                            type="number" inputMode="decimal"
                            min="0"
                            value={extra}
                            onChange={e => setExtra(e.target.value)}
                            className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                          />
                        </label>
                      </div>
                      <button
                        onClick={start}
                        className="mt-4 w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold"
                      >
                        <Check className="inline w-4 mr-1" />
                        INICIAR DIÁRIA E REGISTRAR ENTRADA
                      </button>
                    </>
                  )}
                  {st.kind === "working" && (
                    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                      <div className="flex items-center gap-2 font-bold text-emerald-600">
                        🟢 Trabalhando agora
                      </div>
                      <p className="text-sm mt-2">
                        Entrada:{" "}
                        {st.record?.entryAt
                          ? new Date(st.record.entryAt).toLocaleTimeString(
                              "pt-BR",
                              { hour: "2-digit", minute: "2-digit" }
                            )
                          : "-"}
                      </p>
                      <button
                        onClick={() => finish(st.record!.id)}
                        className="mt-4 w-full py-3 rounded-xl bg-rose-600 text-white font-bold"
                      >
                        FINALIZAR DIÁRIA E REGISTRAR SAÍDA
                      </button>
                    </div>
                  )}
                  {st.kind === "finished" && (
                    <div className="rounded-2xl border border-border bg-secondary/40 p-4">
                      <div className="font-bold">✓ Diária finalizada hoje</div>
                      <p className="text-sm mt-2">
                        Entrada:{" "}
                        {st.record?.entryAt
                          ? new Date(st.record.entryAt).toLocaleTimeString(
                              "pt-BR",
                              { hour: "2-digit", minute: "2-digit" }
                            )
                          : "-"}{" "}
                        • Saída:{" "}
                        {st.record?.exitAt
                          ? new Date(st.record.exitAt).toLocaleTimeString(
                              "pt-BR",
                              { hour: "2-digit", minute: "2-digit" }
                            )
                          : "-"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Não é criada outra diária para este trabalhador no mesmo
                        dia.
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}
        </Card>
        <div className="space-y-4">
          <Card className="p-5 text-center">
            <div className="text-4xl font-extrabold">
              {new Date().toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              {new Date().toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "2-digit",
                month: "long",
              })}
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="font-bold">Resumo de hoje</h3>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <Kpi
                label="Trabalhando"
                value={td.filter(r => !r.exitAt).length}
              />
              <Kpi
                label="Finalizadas"
                value={td.filter(r => !!r.exitAt).length}
              />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
function Today() {
  const { records } = useDiarias();
  const { workers } = useOperations();
  const [q, setQ] = useState("");
  const td = records
    .filter(r => r.date === today() && r.status !== "cancelada")
    .filter(
      r => !q || r.collaboratorName.toLowerCase().includes(q.toLowerCase())
    );
  const working = td.filter(r => !r.exitAt);
  const finished = td.filter(r => !!r.exitAt);
  const time = (v?: string) =>
    v
      ? new Date(v).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "-";
  const Row = ({ r, active }: { r: DailyRecord; active: boolean }) => (
    <div className="rounded-xl border border-border p-4 bg-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <b>{r.collaboratorName}</b>
          <div className="text-xs text-muted-foreground mt-1">
            {r.area || r.sector} • {r.id}
          </div>
        </div>
        <span
          className={`px-2 py-1 rounded-full text-xs font-bold ${active ? "bg-emerald-500/10 text-emerald-600" : "bg-secondary text-muted-foreground"}`}
        >
          {active ? "🟢 Trabalhando" : "✓ Finalizada"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-3 text-sm">
        <div>
          <span className="text-xs text-muted-foreground block">Entrada</span>
          <b>{time(r.entryAt)}</b>
        </div>
        <div>
          <span className="text-xs text-muted-foreground block">Saída</span>
          <b>{time(r.exitAt)}</b>
        </div>
      </div>
    </div>
  );
  return (
    <div className="space-y-6">
      <Head
        title="Quem está hoje"
        sub={`${br(today())} • visão separada de quem está trabalhando e quem já finalizou.`}
        action={
          <Link
            href="/gate"
            className="px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-sm"
          >
            + Portaria
          </Link>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Trabalhando" value={working.length} />
        <Kpi label="Finalizadas" value={finished.length} />
        <Kpi label="Total hoje" value={td.length} />
        <Kpi
          label="Hora extra"
          value={td.filter(r => (r.overtimeMinutes || 0) > 0).length}
        />
      </div>
      <Card className="p-5">
        <div className="flex gap-2 mb-5">
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            className="flex-1 p-3 border rounded-xl bg-background"
            placeholder="Buscar por nome..."
          />
          <Link href="/calendar" className="p-3 rounded-xl bg-secondary border">
            <CalendarDays className="w-5" />
          </Link>
        </div>
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold">🟢 Trabalhando agora</h2>
            <span className="text-xs font-bold text-emerald-600">
              {working.length}
            </span>
          </div>
          <div className="space-y-2">
            {working.map(r => (
              <Row key={r.id} r={r} active />
            ))}
            {!working.length && (
              <div className="p-6 text-center rounded-xl bg-secondary/40 text-sm text-muted-foreground">
                Ninguém está trabalhando agora.
              </div>
            )}
          </div>
        </section>
        <section className="mt-7">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold">✓ Diárias finalizadas</h2>
            <span className="text-xs font-bold text-muted-foreground">
              {finished.length}
            </span>
          </div>
          <div className="space-y-2">
            {finished.map(r => (
              <Row key={r.id} r={r} active={false} />
            ))}
            {!finished.length && (
              <div className="p-6 text-center rounded-xl bg-secondary/40 text-sm text-muted-foreground">
                Nenhuma diária finalizada hoje.
              </div>
            )}
          </div>
        </section>
      </Card>
      <p className="text-xs text-muted-foreground">
        {workers.filter(w => w.active).length} trabalhador(es) ativos no
        cadastro.
      </p>
    </div>
  );
}

function Planned() {
  const { workers, plans, addPlan, updatePlan } = useOperations();
  const [date, setDate] = useState(today());
  const [worker, setWorker] = useState("");
  const [shift, setShift] = useState("diurno");
  const list = plans.filter(p => p.date === date);
  const add = () => {
    if (!worker) {
      toast.error("Selecione um trabalhador.");
      return;
    }
    addPlan({ date, workerId: worker, shift, status: "planned" });
    toast.success("Pessoa adicionada à escala.");
  };
  return (
    <div className="space-y-6">
      <Head
        title="Planejamento / Escala"
        sub="Monte a previsão do dia e compare previsto x presente."
        action={
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="p-2.5 border rounded-xl bg-background"
          />
        }
      />
      <Card className="p-5">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_160px_auto] gap-3">
          <select
            value={worker}
            onChange={e => setWorker(e.target.value)}
            className="p-3 border rounded-xl bg-background"
          >
            <option value="">Selecionar trabalhador...</option>
            {workers
              .filter(w => w.active)
              .map(w => (
                <option key={w.id} value={w.id}>
                  {w.name} • {w.area}
                </option>
              ))}
          </select>
          <select
            value={shift}
            onChange={e => setShift(e.target.value)}
            className="p-3 border rounded-xl bg-background"
          >
            <option value="diurno">diurno</option>
            <option value="noturno">noturno</option>
            <option value="integral">integral</option>
          </select>
          <button
            onClick={add}
            className="px-4 py-3 rounded-xl bg-primary text-primary-foreground font-bold"
          >
            <Plus className="inline w-4" /> Adicionar
          </button>
        </div>
      </Card>
      <Card className="p-5">
        <div className="flex justify-between mb-4">
          <h2 className="font-bold">Escala de {br(date)}</h2>
          <span className="text-sm text-muted-foreground">
            {list.length} previsto(s)
          </span>
        </div>
        <div className="space-y-2">
          {list.map(p => {
            const w = workers.find(x => x.id === p.workerId);
            return (
              <div
                key={p.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-secondary/40"
              >
                <Users className="w-5 text-primary" />
                <div className="flex-1">
                  <b>{w?.name || "Trabalhador removido"}</b>
                  <div className="text-xs text-muted-foreground">
                    {w?.area} • {p.shift}
                  </div>
                </div>
                <select
                  value={p.status}
                  onChange={e =>
                    updatePlan(p.id, {
                      status: e.target.value as Plan["status"],
                    })
                  }
                  className="p-2 border rounded-lg bg-background text-xs"
                >
                  <option value="planned">Previsto</option>
                  <option value="present">Presente</option>
                  <option value="absent">Falta</option>
                </select>
              </div>
            );
          })}
        </div>
        {!list.length && (
          <div className="text-center text-muted-foreground py-8">
            Nenhum trabalhador planejado para este dia.
          </div>
        )}
      </Card>
    </div>
  );
}

function Calendar() {
  const { records, metrics } = useDiarias();
  const { holidays, addHoliday, removeHoliday } = useOperations();
  const [month, setMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const y = month.getFullYear(),
    m = month.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const offset = new Date(y, m, 1).getDay();
  const cells = Array.from({ length: offset + days }, (_, i) =>
    i < offset ? null : i - offset + 1
  );
  const [hdate, setHdate] = useState("");
  const [hname, setHname] = useState("");
  return (
    <div className="space-y-6">
      <Head
        title="Calendário"
        sub="Operação, feriados, custos e dias trabalhados."
      />
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => setMonth(new Date(y, m - 1, 1))}
            className="p-2 rounded-xl bg-secondary"
          >
            <ArrowLeft className="w-4" />
          </button>
          <h2 className="font-bold capitalize">
            {month.toLocaleDateString("pt-BR", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <button
            onClick={() => setMonth(new Date(y, m + 1, 1))}
            className="p-2 rounded-xl bg-secondary"
          >
            <ArrowRight className="w-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-xs">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(d => (
            <div
              key={d}
              className="p-2 text-center font-bold text-muted-foreground"
            >
              {d}
            </div>
          ))}
          {cells.map((d, i) => {
            if (!d) return <div key={i} />;
            const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const l = records.filter(
              r => r.date === iso && r.status !== "cancelada"
            );
            const h = holidays.find(x => x.date === iso);
            return (
              <div
                key={i}
                className={`min-h-20 p-2 border rounded-xl ${iso === today() ? "ring-2 ring-primary" : ""}`}
              >
                <b>{d}</b>
                {h && (
                  <div className="text-[10px] text-rose-500 font-bold mt-1">
                    {h.name}
                  </div>
                )}
                <div className="text-[10px] text-muted-foreground mt-2">
                  {l.length} diária(s)
                </div>
                <div className="text-xs font-bold">
                  {money(l.reduce((a, r) => a + r.totalValue, 0))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="font-bold mb-4">Feriados e dias especiais</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="date"
            value={hdate}
            onChange={e => setHdate(e.target.value)}
            className="p-2.5 border rounded-xl bg-background"
          />
          <input
            value={hname}
            onChange={e => setHname(e.target.value)}
            placeholder="Nome do feriado"
            className="p-2.5 border rounded-xl bg-background"
          />
          <input
            type="number" inputMode="decimal"
            value={1}
            readOnly
            className="p-2.5 border rounded-xl bg-background"
          />
          <button
            onClick={() => {
              if (!hdate || !hname) return toast.error("Informe data e nome.");
              addHoliday({ date: hdate, name: hname, multiplier: 2 });
              setHdate("");
              setHname("");
              toast.success("Feriado cadastrado.");
            }}
            className="bg-primary text-primary-foreground rounded-xl font-bold"
          >
            + Feriado
          </button>
        </div>
        <div className="mt-4 space-y-2">
          {holidays.map(h => (
            <div
              key={h.id}
              className="flex items-center p-3 bg-secondary/40 rounded-xl"
            >
              <CalendarDays className="w-4 mr-2" />
              <b className="flex-1">
                {br(h.date)} • {h.name}
              </b>
              <button
                onClick={() => removeHoliday(h.id)}
                className="text-destructive"
              >
                <X className="w-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>
      <div className="text-xs text-muted-foreground">
        Total de diárias registradas: {metrics.total} • Confirmadas:{" "}
        {metrics.confirmed}
      </div>
    </div>
  );
}

function Workers() {
  const { workers, addWorker, updateWorker, toggleWorker } = useOperations();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Worker | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<WorkerFormState>({
    name: "",
    cpf: "",
    phone: "",
    area: areas[0],
    sector: "Produção",
    job: jobs[0],
    daily: "100",
    overtimeHourly: "15",
    pix: "",
    active: true,
    notes: "",
  });
  const filtered = workers.filter(w =>
    [w.name, w.cpf, w.phone, w.code, w.job, w.area].some(x =>
      x.toLowerCase().includes(q.toLowerCase())
    )
  );
  const open = (w?: Worker) => {
    setEditing(w || null);
    setFormOpen(true);
    setForm(
      w
        ? {
            name: w.name,
            cpf: w.cpf,
            phone: w.phone,
            area: w.area,
            sector: w.sector,
            job: w.job,
            daily: String(w.daily),
            overtimeHourly: String(w.overtimeHourly),
            pix: w.pix || "",
            active: w.active,
            notes: w.notes || "",
          }
        : {
            name: "",
            cpf: "",
            phone: "",
            area: areas[0],
            sector: "Produção",
            job: jobs[0],
            daily: "100",
            overtimeHourly: "15",
            pix: "",
            active: true,
            notes: "",
          }
    );
  };
  const save = () => {
    if (editing) {
      const r = updateWorker(editing.id, {
        ...form,
        cpf: digits(form.cpf),
        daily: Number(form.daily),
        overtimeHourly: Number(form.overtimeHourly),
      });
      r.success ? toast.success(r.message) : toast.error(r.message);
    } else {
      const r = addWorker({
        ...form,
        cpf: digits(form.cpf),
        daily: Number(form.daily),
        overtimeHourly: Number(form.overtimeHourly),
      });
      r.success ? toast.success(r.message) : toast.error(r.message);
    }
    setEditing(null);
    setFormOpen(false);
  };
  return (
    <div className="space-y-6">
      <Head
        title="Trabalhadores"
        sub="Cadastro, busca e histórico completo."
        action={
          <button
            onClick={() => open()}
            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm"
          >
            <Plus className="inline w-4" /> Novo trabalhador
          </button>
        }
      />
      <Card className="p-5">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-3.5 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            className="w-full pl-9 p-3 border rounded-xl bg-background"
            placeholder="Nome, CPF, telefone, área, função ou código..."
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="text-left p-3">Trabalhador</th>
                <th className="text-left p-3">Código</th>
                <th className="text-left p-3">Área</th>
                <th className="text-left p-3">Função</th>
                <th className="text-left p-3">Diária</th>
                <th className="text-left p-3">Status</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(w => (
                <tr key={w.id} className="border-b last:border-0">
                  <td className="p-3">
                    <b>{w.name}</b>
                    <div className="text-xs text-muted-foreground">
                      {fmtCpf(w.cpf)} • {w.phone || "Sem telefone"}
                    </div>
                  </td>
                  <td className="p-3">{w.code}</td>
                  <td className="p-3">{w.area}</td>
                  <td className="p-3">{w.job}</td>
                  <td className="p-3 font-bold">{money(w.daily)}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-bold ${w.active ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"}`}
                    >
                      {w.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td className="p-3 flex gap-1">
                    <button
                      onClick={() => open(w)}
                      className="p-2 rounded-lg bg-secondary"
                    >
                      <Pencil className="w-4" />
                    </button>
                    <button
                      onClick={() => toggleWorker(w.id)}
                      className="p-2 rounded-lg bg-secondary"
                    >
                      <RefreshCw className="w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="p-8 text-center text-muted-foreground">
              Nenhum trabalhador encontrado.
            </div>
          )}
        </div>
      </Card>
      {formOpen ? (
        <WorkerForm
          form={form}
          setForm={setForm}
          editing={editing}
          onSave={save}
          onCancel={() => {
            setEditing(null);
            setFormOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
function WorkerForm({
  form,
  setForm,
  editing,
  onSave,
  onCancel,
}: {
  form: WorkerFormState;
  setForm: React.Dispatch<React.SetStateAction<WorkerFormState>>;
  editing: Worker | null;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between mb-5">
          <h2 className="text-xl font-bold">
            {editing ? "Editar trabalhador" : "Novo trabalhador"}
          </h2>
          <button onClick={onCancel}>
            <X />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(
            [
              ["name", "Nome completo"],
              ["cpf", "CPF"],
              ["phone", "Telefone / WhatsApp"],
              ["daily", "Valor da diária"],
              ["overtimeHourly", "Hora extra"],
              ["pix", "Chave Pix"],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="text-xs font-bold">
              {l}
              <input
                required={k === "pix"}
                value={form[k]}
                onChange={e => setForm({ ...form, [k]: e.target.value })}
                className="mt-1 w-full p-2.5 border rounded-xl bg-background"
              />
            </label>
          ))}
          <label className="text-xs font-bold">
            Área
            <select
              value={form.area}
              onChange={e => setForm({ ...form, area: e.target.value })}
              className="mt-1 w-full p-2.5 border rounded-xl bg-background"
            >
              {areas.map(a => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold">
            Função
            <select
              value={form.job}
              onChange={e => setForm({ ...form, job: e.target.value })}
              className="mt-1 w-full p-2.5 border rounded-xl bg-background"
            >
              {jobs.map(j => (
                <option key={j}>{j}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold md:col-span-2">
            Setor
            <input
              value={form.sector}
              onChange={e => setForm({ ...form, sector: e.target.value })}
              className="mt-1 w-full p-2.5 border rounded-xl bg-background"
            />
          </label>
          <label className="text-xs font-bold md:col-span-2">
            Observações
            <textarea
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              className="mt-1 w-full p-2.5 border rounded-xl bg-background"
            />
          </label>
        </div>
        <div className="flex gap-2 justify-end mt-5">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-secondary"
          >
            Cancelar
          </button>
          <button
            onClick={onSave}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold"
          >
            <Save className="inline w-4" /> Salvar
          </button>
        </div>
      </Card>
    </div>
  );
}

function Overtime() {
  const { records } = useDiarias();
  const { workers, settings } = useOperations();
  const list = records.filter(r => r.overtimeMinutes || r.overtimeValue);
  const total = list.reduce((a, r) => a + (r.overtimeValue || 0), 0);
  return (
    <div className="space-y-6">
      <Head
        title="Horas Extras"
        sub={`Controle, aprovação e análise das horas extras. Regra padrão após ${settings.overtimeStart}.`}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Kpi label="Registros" value={list.length} />
        <Kpi
          label="Tempo total"
          value={`${Math.floor(list.reduce((a, r) => a + (r.overtimeMinutes || 0), 0) / 60)}h`}
        />
        <Kpi label="Valor extra" value={money(total)} />
      </div>
      <Card className="p-5">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="text-left p-3">Trabalhador</th>
              <th className="text-left p-3">Data</th>
              <th className="text-left p-3">Minutos</th>
              <th className="text-left p-3">Valor</th>
            </tr>
          </thead>
          <tbody>
            {list.map(r => (
              <tr key={r.id} className="border-b">
                <td className="p-3">{r.collaboratorName}</td>
                <td className="p-3">{br(r.date)}</td>
                <td className="p-3">{r.overtimeMinutes || 0} min</td>
                <td className="p-3 font-bold">{money(r.overtimeValue || 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && (
          <div className="py-8 text-center text-muted-foreground">
            Nenhuma hora extra registrada ainda.
          </div>
        )}
      </Card>
      <div className="text-xs text-muted-foreground">
        Valor padrão: {money(settings.overtimeHourly)}/h • Tolerância:{" "}
        {settings.overtimeTolerance} min • {workers.length} trabalhador(es).
      </div>
    </div>
  );
}

function Closing() {
  const { records } = useDiarias();
  const { payments, addPayment, workers } = useOperations();
  const linked = new Set(
    payments.filter(p => p.status !== "cancelled").flatMap(p => p.recordIds)
  );
  const pending = records.filter(
    r => r.status === "confirmada" && !linked.has(r.id)
  );
  const total = pending.reduce((a, r) => a + r.totalValue, 0);
  const close = () => {
    if (!pending.length)
      return toast.info("Não há diárias confirmadas pendentes de fechamento.");
    const groups = new Map<string, typeof pending>();
    pending.forEach(r =>
      groups.set(r.collaboratorDoc, [
        ...(groups.get(r.collaboratorDoc) || []),
        r,
      ])
    );
    groups.forEach((list, cpf) => {
      const w = workers.find(x => digits(x.cpf) === digits(cpf));
      if (w?.pix)
        addPayment({
          workerId: w.id,
          recordIds: list.map(r => r.id),
          amount: list.reduce((a, r) => a + r.totalValue, 0),
          method: "Pix",
          status: "pending",
        });
    });
    toast.success(
      `${groups.size} trabalhador(es) preparado(s) para pagamento.`
    );
  };
  return (
    <div className="space-y-6">
      <Head
        title="Fechamento"
        sub="Consolide as diárias confirmadas e prepare pagamentos."
        action={
          <button
            onClick={close}
            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold"
          >
            <Check className="inline w-4" /> Preparar pagamentos
          </button>
        }
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Kpi label="Pendentes de fechamento" value={pending.length} />
        <Kpi label="Valor" value={money(total)} />
        <Kpi label="Pagamentos já criados" value={payments.length} />
      </div>
      <Card className="p-5">
        <h2 className="font-bold mb-3">Registros prontos para fechamento</h2>
        {pending.map(r => (
          <div
            key={r.id}
            className="flex items-center p-3 border-b last:border-0"
          >
            <div className="flex-1">
              <b>{r.collaboratorName}</b>
              <div className="text-xs text-muted-foreground">
                {br(r.date)} • {r.id}
              </div>
            </div>
            <b>{money(r.totalValue)}</b>
          </div>
        ))}
        {!pending.length && (
          <div className="py-8 text-center text-muted-foreground">
            Nenhum registro aguardando fechamento.
          </div>
        )}
      </Card>
    </div>
  );
}

function Payments() {
  const {
    payments,
    workers,
    settings,
    addPayment,
    markPaymentPaid,
    cancelPayment,
  } = useOperations();
  const { records } = useDiarias();
  const { can } = useAuth();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<
    "all" | "pending" | "paid" | "cancelled"
  >("all");
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState(
    "Pagamento revisado antes da transferência"
  );
  const linked = new Set(
    payments.filter(p => p.status !== "cancelled").flatMap(p => p.recordIds)
  );
  const eligible = records.filter(
    r => r.status === "confirmada" && !linked.has(r.id)
  );
  const groups = useMemo(() => {
    const map = new Map<
      string,
      {
        workerId: string;
        name: string;
        amount: number;
        recordIds: string[];
        count: number;
        method: "Pix" | "Dinheiro";
      }
    >();
    eligible.forEach(r => {
      const w = workers.find(x => x.id === r.workerId);
      if (!w) return;
      const cur = map.get(w.id) || {
        workerId: w.id,
        name: w.name,
        amount: 0,
        recordIds: [],
        count: 0,
        method: w.pix ? "Pix" : "Dinheiro",
      };
      cur.amount += Number(r.totalValue) || 0;
      cur.recordIds.push(r.id);
      cur.count++;
      map.set(w.id, cur);
    });
    const term = q.trim().toLowerCase();
    return [...map.values()].filter(
      g => !term || g.name.toLowerCase().includes(term)
    );
  }, [eligible, workers, q]);
  const list = payments
    .filter(p => filter === "all" || p.status === filter)
    .filter(p => {
      const w = workers.find(x => x.id === p.workerId);
      const term = q.trim().toLowerCase();
      return !term || w?.name.toLowerCase().includes(term);
    });
  const pending = payments.filter(p => p.status === "pending");
  const pendingAmount = pending.reduce((a, p) => a + p.amount, 0);
  const paidAmount = payments
    .filter(p => p.status === "paid")
    .reduce((a, p) => a + p.amount, 0);
  const prepare = (g: {
    workerId: string;
    name: string;
    amount: number;
    recordIds: string[];
    count: number;
    method: "Pix" | "Dinheiro";
  }) => {
    const worker = workers.find(x => x.id === g.workerId);
    if (!worker) return toast.error(g.name + ": trabalhador não encontrado.");
    if (busyIds.has(g.workerId)) return;
    setBusyIds(s => new Set(s).add(g.workerId));
    const due = new Date();
    due.setDate(due.getDate() + Number(settings.overdueDays || 0));
    const note =
      "Preparado a partir de " + g.count + " diária(s) confirmada(s).";
    const r = addPayment({
      workerId: g.workerId,
      recordIds: g.recordIds,
      amount: Number(g.amount.toFixed(2)),
      method: g.method,
      status: "pending",
      dueDate: localDate(due),
      note,
    });
    r.success
      ? toast.success(g.name + ": pagamento preparado.")
      : toast.error(r.message);
    setBusyIds(s => {
      const n = new Set(s);
      n.delete(g.workerId);
      return n;
    });
  };
  const openWA = (p: Payment) => {
    const w = workers.find(x => x.id === p.workerId);
    if (!w?.phone) return toast.error("Trabalhador sem telefone.");
    const first = w.name.split(" ")[0];
    const due = p.dueDate ? br(p.dueDate) : "a definir";
    const text =
      "Olá, " +
      first +
      "! A W&C Alimentos informa que seu pagamento de " +
      money(p.amount) +
      " foi preparado. Vencimento: " +
      due +
      ".";
    window.open(
      "https://wa.me/" + digits(w.phone) + "?text=" + encodeURIComponent(text),
      "_blank"
    );
  };
  const confirm = (id: string) => {
    if (busyIds.has(id)) return;
    setConfirmTarget(null);
    setBusyIds(s => new Set(s).add(id));
    const r = markPaymentPaid(id);
    r.success ? toast.success(r.message) : toast.error(r.message);
    setBusyIds(s => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
  };
  const copyPix = async (worker?: Worker) => {
    const pix = String(worker?.pix || "").trim();
    if (!pix)
      return toast.error("Este trabalhador não possui chave PIX cadastrada.");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pix);
      } else {
        const ta = document.createElement("textarea");
        ta.value = pix;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast.success("Chave PIX copiada.");
    } catch {
      toast.error("Não foi possível copiar a chave PIX. Copie manualmente.");
    }
  };
  const cancel = (id: string) => {
    if (busyIds.has(id)) return;
    const reason = cancelReason.trim();
    if (!reason) return;
    setCancelTarget(null);
    setBusyIds(s => new Set(s).add(id));
    const r = cancelPayment(id, reason);
    r.success ? toast.success(r.message) : toast.error(r.message);
    setBusyIds(s => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
  };
  return (
    <div className="space-y-6">
      <Head
        title="Pagamentos"
        sub="Prepare, confira, confirme e acompanhe o histórico dos pagamentos."
        action={
          can("payments:create") || can("payments:approve") ? (
            <span className="px-3 py-2 rounded-full bg-primary/10 text-primary text-xs font-bold">
              ● Financeiro ativo
            </span>
          ) : undefined
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi
          label="Aguardando preparo"
          value={eligible.length}
          sub={money(eligible.reduce((a, r) => a + r.totalValue, 0))}
        />
        <Kpi
          label="Pendentes"
          value={pending.length}
          sub={money(pendingAmount)}
        />
        <Kpi
          label="Pagos"
          value={payments.filter(p => p.status === "paid").length}
          sub={money(paidAmount)}
        />
        <Kpi
          label="Vinculados"
          value={payments.reduce((a, p) => a + p.recordIds.length, 0)}
          sub="diárias em pagamentos"
        />
      </div>
      <Card className="p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="font-black">1. Diárias prontas para pagamento</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Somente diárias confirmadas e ainda não vinculadas a outro
              pagamento aparecem aqui.
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-3 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={e => setQ(e.target.value)}
              className="w-full pl-9 p-2.5 border rounded-xl bg-background"
              placeholder="Buscar trabalhador..."
            />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {groups.map(g => (
            <div
              key={g.workerId}
              className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl bg-secondary/40"
            >
              <div className="flex-1">
                <b>{g.name}</b>
                <div className="text-xs text-muted-foreground">
                  {g.count} diária(s) • {g.method} •{" "}
                  {workers.find(w => w.id === g.workerId)?.pix
                    ? "Pix cadastrado"
                    : "sem chave Pix"}
                </div>
              </div>
              <b className="text-lg">{money(g.amount)}</b>
              {(can("payments:create") || can("payments:approve")) && (
                <button
                  onClick={() => prepare(g)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground"
                >
                  <Wallet className="inline w-3.5 mr-1" />
                  {busyIds.has(g.workerId)
                    ? "Processando..."
                    : "Preparar pagamento"}
                </button>
              )}
            </div>
          ))}
          {!groups.length && (
            <div className="py-7 text-center text-sm text-muted-foreground">
              Nenhuma diária confirmada aguardando pagamento.
            </div>
          )}
        </div>
      </Card>
      <Card className="p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="font-black">2. Controle de pagamentos</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Um pagamento pode reunir várias diárias do mesmo trabalhador.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {(["all", "pending", "paid", "cancelled"] as const).map(x => (
              <button
                key={x}
                onClick={() => setFilter(x)}
                className={
                  filter === x
                    ? "px-3 py-2 rounded-xl text-xs font-bold bg-primary text-primary-foreground"
                    : "px-3 py-2 rounded-xl text-xs font-bold bg-secondary"
                }
              >
                {x === "all"
                  ? "Todos"
                  : x === "pending"
                    ? "Pendentes"
                    : x === "paid"
                      ? "Pagos"
                      : "Cancelados"}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {list.map(p => {
            const w = workers.find(x => x.id === p.workerId);
            const created = p.createdAt
              ? new Date(p.createdAt).toLocaleDateString("pt-BR")
              : "—";
            const due = p.dueDate ? br(p.dueDate) : "";
            return (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-border bg-card"
              >
                <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                  <div className="flex-1">
                    <b>{w?.name || "Trabalhador"}</b>
                    <div className="text-xs text-muted-foreground mt-1">
                      {p.method} • {p.recordIds.length} diária(s) • Criado{" "}
                      {created}
                      {due ? " • vencimento " + due : ""}
                    </div>
                    {p.method === "Pix" && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-muted-foreground">
                          🔑 PIX:
                        </span>
                        <code className="text-xs break-all rounded-lg bg-secondary px-2 py-1">
                          {w?.pix || "Não cadastrada"}
                        </code>
                        {w?.pix && (
                          <button
                            type="button"
                            onClick={() => copyPix(w)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary border text-xs font-bold"
                          >
                            <Copy className="w-3.5 h-3.5" /> Copiar PIX
                          </button>
                        )}
                      </div>
                    )}
                    {p.paidAt && (
                      <div className="text-xs text-emerald-600 font-semibold mt-1">
                        Pago em {new Date(p.paidAt).toLocaleString("pt-BR")}
                      </div>
                    )}
                    {p.note && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {p.note}
                      </div>
                    )}
                  </div>
                  <b className="text-lg">{money(p.amount)}</b>
                  <span
                    className={
                      p.status === "paid"
                        ? "px-2.5 py-1 rounded-full text-xs font-bold w-fit bg-emerald-500/10 text-emerald-600"
                        : p.status === "cancelled"
                          ? "px-2.5 py-1 rounded-full text-xs font-bold w-fit bg-rose-500/10 text-rose-600"
                          : "px-2.5 py-1 rounded-full text-xs font-bold w-fit bg-amber-500/10 text-amber-600"
                    }
                  >
                    {p.status === "paid"
                      ? "Pago"
                      : p.status === "cancelled"
                        ? "Cancelado"
                        : "Pendente"}
                  </span>
                  {p.status === "pending" && (
                    <div className="flex flex-wrap gap-2">
                      {can("payments:approve") && (
                        <button
                          disabled={busyIds.has(p.id)}
                          onClick={() => setConfirmTarget(p.id)}
                          className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                        >
                          <Check className="inline w-3.5 mr-1" />
                          Confirmar pago
                        </button>
                      )}
                      {can("payments:view") && (
                        <button
                          onClick={() => openWA(p)}
                          className="px-3 py-2 rounded-xl bg-secondary border text-xs font-bold"
                        >
                          <Send className="inline w-3 mr-1" />
                          WhatsApp
                        </button>
                      )}
                      {can("payments:delete") && (
                        <button
                          disabled={busyIds.has(p.id)}
                          onClick={() => setCancelTarget(p.id)}
                          className="px-3 py-2 rounded-xl bg-secondary border text-xs font-bold text-destructive"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {!list.length && (
            <div className="py-7 text-center text-sm text-muted-foreground">
              Nenhum pagamento nesta categoria.
            </div>
          )}
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="font-black">Resumo do processo</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
          <div className="rounded-xl bg-secondary/50 p-4">
            <b>Conferência</b>
            <p className="text-xs text-muted-foreground mt-1">
              Diárias confirmadas ficam agrupadas por trabalhador para
              conferência.
            </p>
          </div>
          <div className="rounded-xl bg-secondary/50 p-4">
            <b>Pagamento</b>
            <p className="text-xs text-muted-foreground mt-1">
              Confira a chave PIX e o valor antes de confirmar o pagamento.
            </p>
          </div>
          <div className="rounded-xl bg-secondary/50 p-4">
            <b>Histórico</b>
            <p className="text-xs text-muted-foreground mt-1">
              Pagamentos pagos ou cancelados permanecem registrados no
              histórico.
            </p>
          </div>
        </div>
      </Card>
      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={v => !v && setConfirmTarget(null)}
        title="Confirmar pagamento"
        description="Confirme que este pagamento já foi realizado (transferência/Pix/dinheiro entregue)."
        confirmLabel="Confirmar pagamento"
        onConfirm={() => confirmTarget && confirm(confirmTarget)}
      />
      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={v => {
          if (!v) setCancelTarget(null);
        }}
        title="Cancelar pagamento"
        description="Informe o motivo — ele fica registrado no histórico e na auditoria."
        confirmLabel="Cancelar pagamento"
        variant="danger"
        inputPlaceholder="Motivo do cancelamento"
        inputValue={cancelReason}
        onInputChange={setCancelReason}
        onConfirm={() => cancelTarget && cancel(cancelTarget)}
      />
    </div>
  );
}
function Reports() {
  const { records } = useDiarias();
  const { workers } = useOperations();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const ds = records.filter(
    r =>
      r.status !== "cancelada" &&
      (!from || r.date >= from) &&
      (!to || r.date <= to)
  );
  const total = ds.reduce((a, r) => a + r.totalValue, 0);
  const confirmed = ds
    .filter(r => r.status === "confirmada")
    .reduce((a, r) => a + r.totalValue, 0);
  const pending = ds
    .filter(r => r.status === "pendente")
    .reduce((a, r) => a + r.totalValue, 0);
  const exportCsv = () => {
    const csv = [
      "ID,Trabalhador,CPF,Data,Turno,Área,Valor,Status",
      ...ds.map(r =>
        [
          r.id,
          r.collaboratorName,
          r.collaboratorDoc,
          r.date,
          r.shift,
          r.area || r.sector,
          r.totalValue,
          r.status,
        ]
          .map(x => `"${String(x).replaceAll('"', '""')}"`)
          .join(",")
      ),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "wc-diarias-relatorio.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-6">
      <Head
        title="Relatórios"
        sub="Visão financeira e operacional por período."
        action={
          <button
            onClick={exportCsv}
            className="px-4 py-2.5 rounded-xl bg-secondary border font-bold text-sm"
          >
            <Download className="inline w-4" /> CSV
          </button>
        }
      />
      <Card className="p-5">
        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={from}
            onChange={e => setFrom(e.target.value)}
            className="p-2.5 border rounded-xl bg-background"
          />
          <input
            type="date"
            value={to}
            onChange={e => setTo(e.target.value)}
            className="p-2.5 border rounded-xl bg-background"
          />
          <button
            onClick={() => {
              setFrom("");
              setTo("");
            }}
            className="px-3 rounded-xl bg-secondary"
          >
            Limpar
          </button>
        </div>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Kpi
          label="Trabalhadores"
          value={new Set(ds.map(r => r.collaboratorDoc)).size}
        />
        <Kpi label="Diárias" value={ds.length} />
        <Kpi label="Confirmado" value={money(confirmed)} />
        <Kpi label="Pendente" value={money(pending)} />
      </div>
      <Card className="p-5">
        <h2 className="font-bold mb-4">Resumo por trabalhador</h2>
        {workers.map(w => {
          const l = ds.filter(r => r.collaboratorDoc === w.cpf);
          if (!l.length) return null;
          return (
            <div
              key={w.id}
              className="flex items-center p-3 border-b last:border-0"
            >
              <div className="flex-1">
                <b>{w.name}</b>
                <div className="text-xs text-muted-foreground">
                  {l.length} diária(s)
                </div>
              </div>
              <b>{money(l.reduce((a, r) => a + r.totalValue, 0))}</b>
            </div>
          );
        })}
      </Card>
      <div className="text-sm font-bold">Total do período: {money(total)}</div>
    </div>
  );
}

function TV() {
  const { records } = useDiarias();
  const t = today();
  const td = records.filter(r => r.date === t && r.status !== "cancelada");
  const inside = td.filter(r => r.presence !== "out");
  return (
    <div className="space-y-6">
      <Head
        title="Painel TV"
        sub="Visão operacional sem CPF, Pix ou valores individuais."
        action={
          <button
            onClick={() => document.documentElement.requestFullscreen?.()}
            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold"
          >
            <Monitor className="inline w-4" /> Tela cheia
          </button>
        }
      />
      <div className="rounded-3xl p-6 md:p-10 bg-[#08241a] text-white min-h-[500px]">
        <div className="flex justify-between items-start">
          <div>
            <div className="text-xs uppercase tracking-[.2em] opacity-60">
              W&C DIÁRIAS
            </div>
            <h2 className="text-3xl md:text-5xl font-extrabold mt-2">
              Operação de hoje
            </h2>
          </div>
          <div className="text-right">
            <div className="text-sm opacity-60">{br(t)}</div>
            <div className="text-3xl font-bold">
              {new Date().toLocaleTimeString("pt-BR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-10">
          <div className="bg-white/10 rounded-2xl p-5">
            <small>Trabalhando agora</small>
            <strong className="block text-4xl mt-2">{inside.length}</strong>
          </div>
          <div className="bg-white/10 rounded-2xl p-5">
            <small>Diárias hoje</small>
            <strong className="block text-4xl mt-2">{td.length}</strong>
          </div>
          <div className="bg-white/10 rounded-2xl p-5">
            <small>Já saíram</small>
            <strong className="block text-4xl mt-2">
              {td.filter(r => r.presence === "out").length}
            </strong>
          </div>
          <div className="bg-white/10 rounded-2xl p-5">
            <small>Hora extra</small>
            <strong className="block text-4xl mt-2">
              {td.filter(r => (r.overtimeMinutes || 0) > 0).length}
            </strong>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          {areas.map(a => {
            const n = inside.filter(r => r.area === a).length;
            return (
              <div key={a} className="bg-white/10 rounded-2xl p-6">
                <div className="opacity-70">{a}</div>
                <div className="text-5xl font-extrabold mt-2">{n}</div>
                <div className="text-sm opacity-60">pessoa(s) dentro</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Backup completo dos dados: exportar arquivo JSON e restaurar.
 * Os dados vivem no navegador — sem backup, uma limpeza apaga tudo.
 */
function BackupCard() {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    await exportBackup();
    if (user) addAuditLog(user, "Backup Exportado", "Backup completo dos dados exportado em JSON.", "info");
    toast.success("Backup exportado. Guarde o arquivo em local seguro (pendrive ou nuvem).");
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    const result = await importBackup(file);
    setBusy(false);
    if (result.success) {
      if (user) addAuditLog(user, "Backup Restaurado", `Backup importado do arquivo ${file.name}.`, "warning");
      toast.success(result.message);
      setTimeout(() => window.location.reload(), 1200);
    } else {
      toast.error(result.message);
    }
  };

  return (
    <Card className="p-5">
      <h2 className="font-bold">Backup dos dados</h2>
      <p className="text-sm text-muted-foreground mt-1">
        Os dados ficam salvos neste navegador. Exporte um backup regularmente —
        se o histórico do navegador for limpo, os dados se perdem.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 mt-4">
        <button
          onClick={() => { void handleExport(); }}
          className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" /> Exportar backup (JSON)
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex-1 py-3 rounded-xl bg-secondary border border-border font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Upload className="w-4 h-4" /> {busy ? "Restaurando..." : "Restaurar backup"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) handleImport(f);
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground mt-3">
        Restaurar substitui todos os dados atuais pelos do arquivo. Faça um export antes de testar.
      </p>
    </Card>
  );
}

/** Ajuda embutida: passo a passo por perfil, para não depender de treinamento verbal. */
function HelpCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card className="p-5">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between text-left">
        <div>
          <h2 className="font-bold">Ajuda — como usar o sistema</h2>
          <p className="text-sm text-muted-foreground mt-1">Passo a passo das funções principais, por perfil de acesso.</p>
        </div>
        {open ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
      </button>
      {open && (
        <div className="mt-5 space-y-5 text-sm">
          <div>
            <h3 className="font-bold text-primary text-xs uppercase tracking-wider mb-2">Portaria</h3>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Em <b>Portaria</b>, registre a entrada: pessoa nova cadastra na hora (nome, CPF, PIX) ou use "Pessoa cadastrada".</li>
              <li>Clique em <b>INICIAR DIÁRIA</b> — a saída fica pendente até a pessoa sair.</li>
              <li>Na saída, clique em <b>FINALIZAR DIÁRIA</b> — a hora extra é calculada automaticamente.</li>
            </ol>
          </div>
          <div>
            <h3 className="font-bold text-primary text-xs uppercase tracking-wider mb-2">Confirmação e pagamento</h3>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Em <b>Diárias</b>, confira os valores e confirme a diária (quem tem permissão de aprovar).</li>
              <li>Erros de ponto/cálculo vão para <b>Correções</b> — sempre ficam registrados na auditoria.</li>
              <li>Em <b>Fechamento</b>, prepare o pagamento por trabalhador e confirme em <b>Pagamentos</b>.</li>
            </ol>
          </div>
          <div>
            <h3 className="font-bold text-primary text-xs uppercase tracking-wider mb-2">Administrador</h3>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Crie usuários em <b>Usuários & Permissões</b> — cada perfil vê só o que pode.</li>
              <li>Ajuste valores e horários aqui nas <b>Configurações</b>.</li>
              <li><b>Exporte o backup regularmente</b> e guarde o arquivo fora do computador.</li>
              <li>Toda ação fica registrada na <b>Auditoria</b>.</li>
            </ol>
          </div>
        </div>
      )}
    </Card>
  );
}

function Settings() {
  const { settings, updateSettings, holidays } = useOperations();
  const { user } = useAuth();
  const [s, setS] = useState(settings);
  const save = () => {
    updateSettings({ ...s });
    if (user)
      addAuditLog(
        user,
        "Configurações atualizadas",
        "Regras da jornada e parâmetros da WC Diárias foram atualizados.",
        "info"
      );
    toast.success("Configurações salvas.");
  };
  return (
    <div className="space-y-6">
      <Head
        title="Configurações"
        sub="Empresa, jornada, hora extra e preferências do sistema."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="font-bold mb-4">Empresa e jornada</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                ["name", "Nome da empresa"],
                ["unit", "Unidade"],
                ["shiftStart", "Início da jornada"],
                ["shiftEnd", "Fim da jornada"],
                ["overtimeStart", "Início da hora extra"],
                ["defaultDaily", "Diária padrão"],
                ["overtimeHourly", "Valor da hora extra"],
                ["overdueDays", "Dias para pagamento atrasado"],
                ["weekendMultiplier", "Multiplicador fim de semana"],
                ["holidayMultiplier", "Multiplicador feriado"],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className="text-xs font-bold">
                {l}
                <input
                  type={
                    k.includes("Start") || k.includes("End")
                      ? "time"
                      : typeof s[k] === "number"
                        ? "number"
                        : "text"
                  }
                  value={s[k] as string | number}
                  onChange={e =>
                    setS({
                      ...s,
                      [k]:
                        typeof s[k] === "number"
                          ? Number(e.target.value)
                          : e.target.value,
                    })
                  }
                  className="mt-1 w-full p-2.5 border rounded-xl bg-background"
                />
              </label>
            ))}
          </div>
          <button
            onClick={save}
            className="mt-4 w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold"
          >
            <Save className="inline w-4" /> Salvar configurações
          </button>
        </Card>
        <Card className="p-5">
          <h2 className="font-bold mb-4">Regras avançadas</h2>
          <div className="space-y-3">
            <label className="text-xs font-bold">
              Tolerância (min)
              <input
                type="number" inputMode="decimal"
                value={s.overtimeTolerance}
                onChange={e =>
                  setS({ ...s, overtimeTolerance: Number(e.target.value) })
                }
                className="mt-1 w-full p-2.5 border rounded-xl bg-background"
              />
            </label>
            <label className="text-xs font-bold">
              Arredondamento
              <select
                value={s.overtimeRounding}
                onChange={e =>
                  setS({ ...s, overtimeRounding: Number(e.target.value) })
                }
                className="mt-1 w-full p-2.5 border rounded-xl bg-background"
              >
                <option value={1}>Minuto exato</option>
                <option value={5}>5 minutos</option>
                <option value={15}>15 minutos</option>
                <option value={30}>30 minutos</option>
              </select>
            </label>
            <label className="text-xs font-bold">
              Alerta de hora extra (min)
              <input
                type="number" inputMode="decimal"
                value={s.overtimeAlertMinutes}
                onChange={e =>
                  setS({ ...s, overtimeAlertMinutes: Number(e.target.value) })
                }
                className="mt-1 w-full p-2.5 border rounded-xl bg-background"
              />
            </label>
            <label className="text-xs font-bold">
              Jornada longa acima de (h)
              <input
                type="number" inputMode="decimal"
                value={s.longShiftHours}
                onChange={e =>
                  setS({ ...s, longShiftHours: Number(e.target.value) })
                }
                className="mt-1 w-full p-2.5 border rounded-xl bg-background"
              />
            </label>
          </div>
        </Card>
      </div>
      <Card className="p-5">
        <h2 className="font-bold">Resumo das configurações</h2>
        <p className="text-sm text-muted-foreground mt-2">
          {settings.name} • {settings.unit} • jornada {settings.shiftStart} →{" "}
          {settings.shiftEnd} • hora extra a partir de {settings.overtimeStart}{" "}
          • {holidays.length} feriado(s) cadastrado(s).
        </p>
      </Card>
      <BackupCard />
      <HelpCard />
    </div>
  );
}
