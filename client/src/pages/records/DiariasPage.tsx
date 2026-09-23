import React, { useState, useMemo, useId } from "react";
import { useDiarias } from "@/contexts/operations/DiariasContext";
import { useAuth } from "@/contexts/auth/AuthContext";
import { useOperations } from "@/contexts/operations/OperationsContext";
import { toLocalISODate } from "@/lib/utils";
import { DailyRecord, Shift } from "@/types";
import {
  Plus,
  CheckCircle,
  X,
  Search,
  CheckCircle2,
  Trash2
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";

export const DiariasPage: React.FC = () => {
  const { records, addRecord, confirmRecord, deleteRecord } = useDiarias();
  const { canConfirmDaily, canDeleteDaily, can, role } = useAuth();
  const { settings, workers } = useOperations();
  const defaultBase = toFixedInput(settings.defaultDaily);
  const defaultExtra = toFixedInput(20);

  // Estados de Filtro
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [sectorFilter, setSectorFilter] = useState<string>("todos");

  // Modais
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [selectedRecordToConfirm, setSelectedRecordToConfirm] = useState<DailyRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DailyRecord | null>(null);

  // Formulário de Nova Diária
  const [formData, setFormData] = useState({
    collaboratorName: "",
    collaboratorDoc: "",
    date: toLocalISODate(),
    shift: "diurno" as Shift,
    sector: "Produção",
    dailyBaseSecondary: defaultBase,
    dailyExtraSecondary: defaultExtra,
    notes: ""
  });

  // Valores customizados no Modal de Confirmação (para permitir ajuste fino ou aprovação)
  const [confirmBase, setConfirmBase] = useState<string>(defaultBase);
  const [confirmExtra, setConfirmExtra] = useState<string>(defaultExtra);

  // Geração de IDs únicos com useId para conformidade estrita (0 IDs duplicados)
  const baseId = useId();
  const searchInputId = `${baseId}-search`;
  const statusSelectId = `${baseId}-status`;
  const sectorSelectId = `${baseId}-sector`;
  const nameInputId = `${baseId}-collab-name`;
  const docInputId = `${baseId}-collab-doc`;
  const dateInputId = `${baseId}-date`;
  const shiftSelectId = `${baseId}-shift`;
  const sectorModalSelectId = `${baseId}-sector-modal`;
  const baseValueId = `${baseId}-base-val`;
  const extraValueId = `${baseId}-extra-val`;
  const notesId = `${baseId}-notes`;
  const confirmBaseInputId = `${baseId}-conf-base`;
  const confirmExtraInputId = `${baseId}-conf-extra`;

  // Setores disponíveis: união dos setores reais em uso (diárias + trabalhadores).
  // Antes era uma lista fixa antiga que não continha setores usados na Portaria
  // (ex.: "Produção"), tornando registros reais impossíveis de filtrar.
  const sectors = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => { if (r.sector && r.sector.trim()) set.add(r.sector.trim()); });
    workers.forEach((w) => { if (w.sector && w.sector.trim()) set.add(w.sector.trim()); });
    if (set.size === 0) set.add("Produção");
    return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [records, workers]);

  // Formata número para o input ("100.00") respeitando a configuração de diária padrão
  function toFixedInput(n: number) {
    return Number(n || 0).toFixed(2);
  }

  // Filtros aplicados
  const filteredRecords = records.filter((r) => {
    const matchesSearch =
      r.collaboratorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.collaboratorDoc.includes(searchTerm) ||
      r.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "todos" || r.status === statusFilter;
    const matchesSector = sectorFilter === "todos" || r.sector === sectorFilter;

    return matchesSearch && matchesStatus && matchesSector;
  });

  // Submissão de Nova Diária
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const base = parseFloat(formData.dailyBaseSecondary.replace(",", "."));
    const extra = parseFloat(formData.dailyExtraSecondary.replace(",", "."));

    if (isNaN(base) || base < 0) {
      toast.error("Informe um valor base secundário válido (ex: 100.00).");
      return;
    }
    if (isNaN(extra) || extra < 0) {
      toast.error("Informe um valor adicional secundário válido (ex: 20.00).");
      return;
    }

    const res = addRecord({
      collaboratorName: formData.collaboratorName.trim(),
      collaboratorDoc: formData.collaboratorDoc.trim(),
      date: formData.date,
      shift: formData.shift,
      sector: formData.sector,
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra,
      notes: formData.notes.trim()
    });

    if (res.success) {
      toast.success(res.message);
      setIsNewModalOpen(false);
      // Limpeza do formulário
      setFormData({
        collaboratorName: "",
        collaboratorDoc: "",
        date: toLocalISODate(),
        shift: "diurno",
        sector: "Produção",
        dailyBaseSecondary: defaultBase,
        dailyExtraSecondary: defaultExtra,
        notes: ""
      });
    } else {
      toast.error(res.message);
    }
  };

  // Abrir Modal de Confirmação com os dados do registro
  const handleOpenConfirmModal = (record: DailyRecord) => {
    setSelectedRecordToConfirm(record);
    setConfirmBase(record.dailyBaseSecondary.toFixed(2));
    setConfirmExtra(record.dailyExtraSecondary.toFixed(2));
    setIsConfirmModalOpen(true);
  };

  // Executar Confirmação com os valores tratados
  const handleExecuteConfirmation = () => {
    if (!selectedRecordToConfirm) return;

    const base = parseFloat(confirmBase.replace(",", "."));
    const extra = parseFloat(confirmExtra.replace(",", "."));

    if (isNaN(base) || isNaN(extra)) {
      toast.error("Valores de base e extra não podem ser NaN ou vazios.");
      return;
    }

    const res = confirmRecord(selectedRecordToConfirm.id, {
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra
    });

    if (res.success) {
      toast.success(res.message);
      setIsConfirmModalOpen(false);
      setSelectedRecordToConfirm(null);
    } else {
      toast.error(res.message);
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const res = deleteRecord(deleteTarget.id);
    if (res.success) {
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
    setDeleteTarget(null);
  };

  // Pré-visualização do cálculo no modal de criação
  const previewBase = parseFloat(formData.dailyBaseSecondary.replace(",", ".")) || 0;
  const previewExtra = parseFloat(formData.dailyExtraSecondary.replace(",", ".")) || 0;
  const previewTotal = (previewBase + previewExtra).toFixed(2);

  // Pré-visualização do cálculo no modal de confirmação
  const confPreviewBase = parseFloat(confirmBase.replace(",", ".")) || 0;
  const confPreviewExtra = parseFloat(confirmExtra.replace(",", ".")) || 0;
  const confPreviewTotal = (confPreviewBase + confPreviewExtra).toFixed(2);

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DO MÓDULO */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Diárias Operacionais</h1>
          <p className="text-sm text-muted-foreground">
            Lançamento, confirmação com valores secundários e bloqueio estrito de duplicidade.
          </p>
        </div>
        {can("diaries:create") && <button
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-all shadow-md shadow-primary/20"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Nova Diária</span>
        </button>}
      </div>

      {/* FILTROS E BUSCA */}
      <div className="bg-card border border-border p-4 rounded-xl shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Campo Busca */}
        <div className="relative">
          <label htmlFor={searchInputId} className="sr-only">Buscar colaborador ou ID</label>
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <input
            id={searchInputId}
            type="text"
            placeholder="Buscar colaborador, CPF ou ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          />
        </div>

        {/* Filtro de Status */}
        <div>
          <label htmlFor={statusSelectId} className="sr-only">Filtrar por Status</label>
          <select
            id={statusSelectId}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          >
            <option value="todos">Todos os Status</option>
            <option value="pendente">Pendentes</option>
            <option value="confirmada">Confirmadas</option>
            <option value="em_correcao">Em Correção</option>
          </select>
        </div>

        {/* Filtro de Setor */}
        <div>
          <label htmlFor={sectorSelectId} className="sr-only">Filtrar por Setor</label>
          <select
            id={sectorSelectId}
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="w-full py-2 px-3 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          >
            <option value="todos">Todos os Setores</option>
            {sectors.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {/* Botão Reset */}
        <button
          onClick={() => {
            setSearchTerm("");
            setStatusFilter("todos");
            setSectorFilter("todos");
          }}
          className="py-2 px-3 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground text-sm font-medium border border-border transition-colors text-center"
        >
          Limpar Filtros
        </button>
      </div>

      {/* TABELA RESPONSIVA */}
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary/60 text-muted-foreground text-xs uppercase font-semibold border-b border-border">
              <tr>
                <th className="py-3 px-4">ID & Registro</th>
                <th className="py-3 px-4">Colaborador / Documento</th>
                <th className="py-3 px-4">Data & Turno</th>
                <th className="py-3 px-4">Setor</th>
                <th className="py-3 px-4">Base + Extra Sec.</th>
                <th className="py-3 px-4">Valor Total</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground text-sm">
                    Nenhum registro encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => (
                  <tr key={item.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-foreground">
                      {item.id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">{item.collaboratorName}</div>
                      <div className="text-xs text-muted-foreground font-mono">{item.collaboratorDoc}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-foreground">{item.date}</div>
                      <div className="text-xs text-muted-foreground capitalize">{item.shift}</div>
                    </td>
                    <td className="py-3 px-4 text-foreground">
                      {item.sector}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-muted-foreground">
                      R$ {item.dailyBaseSecondary.toFixed(2)} + R$ {item.dailyExtraSecondary.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-bold text-foreground">
                      R$ {item.totalValue.toFixed(2).replace(".", ",")}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                          item.status === "confirmada"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            : item.status === "pendente"
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                            : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                        }`}
                      >
                        {item.status === "confirmada" ? "Confirmada" : item.status === "pendente" ? "Pendente" : "Em Correção"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {item.status !== "confirmada" && canConfirmDaily && (
                        <button
                          onClick={() => handleOpenConfirmModal(item)}
                          title="Confirmar Diária"
                          className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors inline-flex items-center gap-1 text-xs font-semibold"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Confirmar</span>
                        </button>
                      )}

                      {canDeleteDaily && (
                        <button
                          onClick={() => setDeleteTarget(item)}
                          title="Excluir Diária"
                          className="p-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors inline-flex items-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: CADASTRAR NOVA DIÁRIA */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl bg-card border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-foreground">Novo Lançamento de Diária</h2>
                <p className="text-xs text-muted-foreground">Preencha os dados operacionais com atenção à duplicidade.</p>
              </div>
              <button
                onClick={() => setIsNewModalOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary transition-colors"
                aria-label="Fechar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor={nameInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                    Nome do Colaborador *
                  </label>
                  <input
                    id={nameInputId}
                    type="text"
                    required
                    placeholder="ex: João Pereira Santos"
                    value={formData.collaboratorName}
                    onChange={(e) => setFormData({ ...formData, collaboratorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={docInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                    CPF / Documento *
                  </label>
                  <input
                    id={docInputId}
                    type="text"
                    required
                    placeholder="000.000.000-00"
                    value={formData.collaboratorDoc}
                    onChange={(e) => setFormData({ ...formData, collaboratorDoc: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label htmlFor={dateInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                    Data da Diária *
                  </label>
                  <input
                    id={dateInputId}
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={shiftSelectId} className="text-xs font-semibold text-muted-foreground uppercase">
                    Turno *
                  </label>
                  <select
                    id={shiftSelectId}
                    value={formData.shift}
                    onChange={(e) => setFormData({ ...formData, shift: e.target.value as Shift })}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  >
                    <option value="diurno">Diurno</option>
                    <option value="noturno">Noturno</option>
                    <option value="integral">Integral</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor={sectorModalSelectId} className="text-xs font-semibold text-muted-foreground uppercase">
                    Setor Operacional *
                  </label>
                  <select
                    id={sectorModalSelectId}
                    value={formData.sector}
                    onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                  >
                    {sectors.map((sec) => (
                      <option key={sec} value={sec}>{sec}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* CAMPOS REQUISITADOS: dailyBaseSecondary e dailyExtraSecondary */}
              <div className="p-4 rounded-xl bg-secondary/50 border border-border space-y-3">
                <p className="text-xs font-bold text-foreground uppercase tracking-wide">
                  Composição de Valores Secundários (Regra V9.16)
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label htmlFor={baseValueId} className="text-xs font-semibold text-muted-foreground">
                      Base Secundária (R$) *
                    </label>
                    <input
                      id={baseValueId}
                      type="number" inputMode="decimal"
                      step="0.01"
                      required
                      value={formData.dailyBaseSecondary}
                      onChange={(e) => setFormData({ ...formData, dailyBaseSecondary: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={extraValueId} className="text-xs font-semibold text-muted-foreground">
                      Adicional Secundário (R$)
                    </label>
                    <input
                      id={extraValueId}
                      type="number" inputMode="decimal"
                      step="0.01"
                      value={formData.dailyExtraSecondary}
                      onChange={(e) => setFormData({ ...formData, dailyExtraSecondary: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </div>

                {/* Cálculo em tempo real */}
                <div className="flex items-center justify-between pt-2 border-t border-border/80 text-sm">
                  <span className="text-muted-foreground">Total Calculado da Diária:</span>
                  <span className="text-base font-extrabold text-foreground font-mono">
                    R$ {previewTotal.replace(".", ",")}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor={notesId} className="text-xs font-semibold text-muted-foreground uppercase">
                  Observações / Justificativa
                </label>
                <textarea
                  id={notesId}
                  rows={2}
                  placeholder="Informações adicionais do plantão ou escala..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-all shadow-md shadow-primary/20"
                >
                  Confirmar Cadastro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CONFIRMAÇÃO DE DIÁRIA (TESTE DE R$ 120,00) */}
      {isConfirmModalOpen && selectedRecordToConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-card border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-foreground">Confirmar Diária Operacional</h2>
                <p className="text-xs text-muted-foreground font-mono">{selectedRecordToConfirm.id}</p>
              </div>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary transition-colors"
                aria-label="Fechar confirmação"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-secondary/50 border border-border space-y-1.5 text-xs">
                <p className="text-muted-foreground">Colaborador:</p>
                <p className="text-sm font-bold text-foreground">{selectedRecordToConfirm.collaboratorName}</p>
                <p className="text-muted-foreground">
                  Data: <span className="font-semibold text-foreground">{selectedRecordToConfirm.date}</span> ({selectedRecordToConfirm.shift}) • Setor: <span className="font-semibold text-foreground">{selectedRecordToConfirm.sector}</span>
                </p>
              </div>

              {/* Ajuste fino dos campos dailyBaseSecondary e dailyExtraSecondary */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase">
                  Conferência de Valores Secundários:
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor={confirmBaseInputId} className="text-xs text-muted-foreground">
                      Base (R$)
                    </label>
                    <input
                      id={confirmBaseInputId}
                      type="number" inputMode="decimal"
                      step="0.01"
                      value={confirmBase}
                      onChange={(e) => setConfirmBase(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={confirmExtraInputId} className="text-xs text-muted-foreground">
                      Extra (R$)
                    </label>
                    <input
                      id={confirmExtraInputId}
                      type="number" inputMode="decimal"
                      step="0.01"
                      value={confirmExtra}
                      onChange={(e) => setConfirmExtra(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </div>

                {/* Botão de Preenchimento Rápido para o Teste Obrigatório de R$ 120,00 */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmBase(defaultBase);
                      setConfirmExtra(defaultExtra);
                    }}
                    className="w-full py-1.5 px-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-500/20 transition-colors"
                  >
                    🎯 Aplicar Valores Padrão (base R$ {Number(defaultBase).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} + extra R$ {Number(defaultExtra).toLocaleString("pt-BR", { minimumFractionDigits: 2 })})
                  </button>
                </div>

                {/* Exibição clara do valor final calculado */}
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    Valor Final a Confirmar:
                  </span>
                  <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">
                    R$ {confPreviewTotal.replace(".", ",")}
                  </span>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsConfirmModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleExecuteConfirmation}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Diária</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* DIÁLOGO DE CONFIRMAÇÃO DE EXCLUSÃO */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir diária"
        description={
          deleteTarget
            ? `Tem certeza que deseja excluir o registro ${deleteTarget.id} de ${deleteTarget.collaboratorName}? Esta ação não pode ser desfeita.`
            : ""
        }
        confirmLabel="Excluir"
        variant="danger"
        onConfirm={handleDelete}
      />
    </div>
  );
};
