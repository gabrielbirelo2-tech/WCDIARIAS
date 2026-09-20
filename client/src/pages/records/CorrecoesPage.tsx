import React, { useState, useId } from "react";
import { useDiarias } from "@/contexts/operations/DiariasContext";
import { useAuth } from "@/contexts/auth/AuthContext";
import { DailyRecord } from "@/types";
import {
  Wrench,
  AlertTriangle,
  CheckCircle,
  X,
  Search,
  CheckCircle2,
  FileEdit,
  History,
  Info
} from "lucide-react";
import { toast } from "sonner";

export const CorrecoesPage: React.FC = () => {
  const { records, updateCorrection } = useDiarias();
  const { canEditCorrections, role } = useAuth();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<DailyRecord | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Campos do formulário de correção
  const [corrBase, setCorrBase] = useState("");
  const [corrExtra, setCorrExtra] = useState("");
  const [corrNotes, setCorrNotes] = useState("");
  const [corrReason, setCorrReason] = useState("");

  const baseId = useId();
  const searchCorrInputId = `${baseId}-corr-search`;
  const baseCorrInputId = `${baseId}-corr-base`;
  const extraCorrInputId = `${baseId}-corr-extra`;
  const reasonCorrInputId = `${baseId}-corr-reason`;
  const notesCorrInputId = `${baseId}-corr-notes`;

  // Diárias em correção ou que podem necessitar ajuste
  const correctionCandidates = records.filter((r) => {
    const matchesSearch =
      r.collaboratorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const handleOpenEdit = (rec: DailyRecord) => {
    setSelectedRecord(rec);
    setCorrBase(rec.dailyBaseSecondary.toFixed(2));
    setCorrExtra(rec.dailyExtraSecondary.toFixed(2));
    setCorrNotes(rec.notes || "");
    setCorrReason(rec.correctionReason || "");
    setIsEditModalOpen(true);
  };

  const handleSaveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;

    const base = parseFloat(corrBase.replace(",", "."));
    const extra = parseFloat(corrExtra.replace(",", "."));

    if (isNaN(base) || base < 0) {
      toast.error("Informe um valor base secundário válido.");
      return;
    }
    if (isNaN(extra) || extra < 0) {
      toast.error("Informe um valor extra secundário válido.");
      return;
    }

    const res = updateCorrection(selectedRecord.id, {
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra,
      notes: corrNotes,
      correctionReason: corrReason
    });

    if (res.success) {
      toast.success(res.message);
      setIsEditModalOpen(false);
      setSelectedRecord(null);
    } else {
      toast.error(res.message);
    }
  };

  const previewBase = parseFloat(corrBase.replace(",", ".")) || 0;
  const previewExtra = parseFloat(corrExtra.replace(",", ".")) || 0;
  const previewTotal = (previewBase + previewExtra).toFixed(2);

  return (
    <div className="space-y-6">
      {/* Título */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Módulo de Correções e Ajustes</h1>
          <p className="text-sm text-muted-foreground">
            Ajuste fino de diárias com apontamento de divergências sem desestruturar o histórico do sistema.
          </p>
        </div>
      </div>

      {/* Caixa de Informativo */}
      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-3">
        <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-bold">Regra de Correção V9.16 Preservada:</p>
          <p>
            Qualquer alteração em diárias exige justificativa formal e recalcula automaticamente o valor total (<code className="font-mono bg-amber-500/20 px-1 py-0.5 rounded">dailyBaseSecondary + dailyExtraSecondary</code>). O registro é reencaminhado para aprovação com histórico preservado.
          </p>
        </div>
      </div>

      {/* Busca */}
      <div className="bg-card border border-border p-4 rounded-xl shadow-sm">
        <label htmlFor={searchCorrInputId} className="sr-only">Buscar por colaborador ou código</label>
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <input
            id={searchCorrInputId}
            type="text"
            placeholder="Buscar por colaborador ou código de diária..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Grid de Cards de Registros para Correção */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {correctionCandidates.map((item) => (
          <div
            key={item.id}
            className={`bg-card border rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between transition-all ${
              item.status === "em_correcao" ? "border-amber-500/50 ring-1 ring-amber-500/30" : "border-border"
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-muted-foreground">{item.id}</span>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                    item.status === "em_correcao"
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                      : item.status === "confirmada"
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                      : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                  }`}
                >
                  {item.status.replace("_", " ")}
                </span>
              </div>

              <div>
                <h3 className="font-bold text-foreground text-base leading-snug">{item.collaboratorName}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Setor: {item.sector} • Data: {item.date}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-secondary/50 border border-border/80 text-xs space-y-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Base:</span>
                  <span className="text-foreground">R$ {item.dailyBaseSecondary.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Extra:</span>
                  <span className="text-foreground">R$ {item.dailyExtraSecondary.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold border-t border-border pt-1 text-sm text-foreground">
                  <span>Total Atual:</span>
                  <span>R$ {item.totalValue.toFixed(2).replace(".", ",")}</span>
                </div>
              </div>

              {item.correctionReason && (
                <div className="text-xs bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 p-2.5 rounded-lg">
                  <span className="font-bold block">Justificativa Anterior:</span>
                  {item.correctionReason}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-border">
              {canEditCorrections ? (
                <button
                  onClick={() => handleOpenEdit(item)}
                  className="w-full py-2 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-sm shadow-primary/20"
                >
                  <FileEdit className="w-3.5 h-3.5" />
                  <span>Aplicar Correção / Ajuste</span>
                </button>
              ) : (
                <span className="text-xs text-muted-foreground text-center block">
                  Perfil com visualização restrita
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* MODAL DE EDIÇÃO DE CORREÇÃO */}
      {isEditModalOpen && selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg bg-card border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-foreground">Corrigir Lançamento</h2>
                <p className="text-xs text-muted-foreground font-mono">{selectedRecord.id} • {selectedRecord.collaboratorName}</p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary transition-colors"
                aria-label="Fechar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCorrection} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor={baseCorrInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                    Nova Base Secundária (R$) *
                  </label>
                  <input
                    id={baseCorrInputId}
                    type="number"
                    step="0.01"
                    required
                    value={corrBase}
                    onChange={(e) => setCorrBase(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor={extraCorrInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                    Novo Adicional Extra (R$) *
                  </label>
                  <input
                    id={extraCorrInputId}
                    type="number"
                    step="0.01"
                    required
                    value={corrExtra}
                    onChange={(e) => setCorrExtra(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm font-mono focus:ring-2 focus:ring-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Pré-visualização do Total */}
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between">
                <span className="text-xs font-bold text-blue-700 dark:text-blue-300 uppercase">
                  Novo Total Recalculado:
                </span>
                <span className="text-lg font-extrabold text-blue-700 dark:text-blue-300 font-mono">
                  R$ {previewTotal.replace(".", ",")}
                </span>
              </div>

              <div className="space-y-1">
                <label htmlFor={reasonCorrInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                  Motivo da Correção * (Obrigatório)
                </label>
                <input
                  id={reasonCorrInputId}
                  type="text"
                  required
                  placeholder="ex: Ajuste no cálculo de horas extras ou erro de digitação"
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor={notesCorrInputId} className="text-xs font-semibold text-muted-foreground uppercase">
                  Observações Complementares
                </label>
                <textarea
                  id={notesCorrInputId}
                  rows={2}
                  value={corrNotes}
                  onChange={(e) => setCorrNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-all shadow-md shadow-primary/20"
                >
                  Salvar Correção
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
