import React, { useState, useEffect, useId } from "react";
import { getStoredLogs, ActivityLog } from "@/types";
import { pullAuditLogs } from "@/lib/sync";
import { useAuth } from "@/contexts/auth/AuthContext";
import { ShieldCheck, History, Search, Download, Filter } from "lucide-react";
import { toast } from "sonner";

export const AuditoriaPage: React.FC = () => {
  const { role } = useAuth();
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Histórico coletivo: logs do servidor central + logs locais deste aparelho, mesclados.
      const [stored, remote] = await Promise.all([getStoredLogs(), pullAuditLogs(300)]);
      if (cancelled) return;
      const byId = new Map<string, ActivityLog>();
      (remote ?? []).forEach((l) => byId.set(l.id, l));
      stored.forEach((l) => { if (!byId.has(l.id)) byId.set(l.id, l); });
      setLogs([...byId.values()].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)));
    })();
    return () => { cancelled = true; };
  }, []);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("todos");

  const baseId = useId();
  const searchLogInputId = `${baseId}-log-search`;
  const typeLogSelectId = `${baseId}-log-type`;

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.details.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "todos" || log.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const exportLogs = () => {
    const jsonStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(logs, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", jsonStr);
    downloadAnchor.setAttribute("download", `auditoria_wc_diarias_${new Date().toISOString().split("T")[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    toast.success("Histórico de auditoria exportado com sucesso.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Trilha de Auditoria & Segurança</h1>
          <p className="text-sm text-muted-foreground">
            Rastreamento de ações, autenticações, confirmações e alterações realizadas no sistema.
          </p>
        </div>
        <button
          onClick={exportLogs}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-sm font-semibold border border-border transition-all"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Relatório</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-card border border-border p-4 rounded-xl shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <label htmlFor={searchLogInputId} className="sr-only">Filtrar por ação, usuário ou detalhes</label>
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <input
            id={searchLogInputId}
            type="text"
            placeholder="Filtrar por ação, usuário ou detalhes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor={typeLogSelectId} className="sr-only">Tipo de Evento</label>
          <select
            id={typeLogSelectId}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          >
            <option value="todos">Todos os Eventos</option>
            <option value="info">Informativos</option>
            <option value="success">Sucessos / Confirmações</option>
            <option value="warning">Ajustes & Correções</option>
            <option value="danger">Exclusões & Críticos</option>
          </select>
        </div>
      </div>

      {/* Lista de Registros */}
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="divide-y divide-border/60">
          {filteredLogs.map((log) => (
            <div key={log.id} className="p-4 hover:bg-secondary/20 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      log.type === "success"
                        ? "bg-emerald-500"
                        : log.type === "warning"
                        ? "bg-amber-500"
                        : log.type === "danger"
                        ? "bg-rose-500"
                        : "bg-blue-500"
                    }`}
                  />
                  <span className="font-bold text-foreground">{log.action}</span>
                  <span className="text-xs text-muted-foreground font-mono">
                    por <strong>{log.userName}</strong>
                  </span>
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">{log.details}</p>
              </div>

              <div className="text-xs font-mono text-muted-foreground shrink-0 sm:text-right">
                {new Date(log.timestamp).toLocaleString("pt-BR")}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
