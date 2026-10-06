import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from "react";
import { DailyRecord, getStoredRecords, saveStoredRecords, addAuditLog, User, canAction } from "@/types";
import { useAuth } from "../auth/AuthContext";
import { useOperations } from "./OperationsContext";
import { pullSync, pushSync } from "@/lib/sync";

interface DiariasContextType {
  records: DailyRecord[];
  addRecord: (record: Omit<DailyRecord, "id" | "createdAt" | "status" | "totalValue">) => { success: boolean; message: string; record?: DailyRecord };
  confirmRecord: (id: string, updatedValues?: { dailyBaseSecondary?: number; dailyExtraSecondary?: number }) => { success: boolean; message: string; record?: DailyRecord };
  updateCorrection: (id: string, payload: { dailyBaseSecondary: number; dailyExtraSecondary: number; notes?: string; correctionReason: string }) => { success: boolean; message: string };
  deleteRecord: (id: string) => { success: boolean; message: string };
  getRecordById: (id: string) => DailyRecord | undefined;
  checkDuplicate: (collaboratorDoc: string, date: string, shift: string, excludeId?: string) => boolean;
  refreshRecords: () => void;
  registerExit: (id: string) => { success: boolean; message: string };
  startDaily: (data: Omit<DailyRecord, "id" | "createdAt" | "status" | "totalValue">) => { success: boolean; message: string; record?: DailyRecord };
  metrics: {
    total: number;
    confirmed: number;
    pending: number;
    corrections: number;
    totalAmountConfirmed: number;
    totalAmountPending: number;
  };
}

const DiariasContext = createContext<DiariasContextType | undefined>(undefined);

export const DiariasProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, canConfirmDaily, canEditCorrections, canDeleteDaily } = useAuth();
  const { settings } = useOperations();
  // Carga validada (HMAC + sanitização) — o conteúdo bruto do localStorage não é confiado.
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await getStoredRecords();
      if (cancelled) return;
      loadedRef.current = true;
      setRecords((prev) => {
        const ids = new Set(stored.map((r) => r.id));
        return [...prev.filter((r) => !ids.has(r.id)), ...stored];
      });
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loadedRef.current) return;
    saveStoredRecords(records);
    // Push com debounce: envia diárias ao servidor 1,5s após cada mudança.
    const t = window.setTimeout(() => { void pushSync({ records }); }, 1500);
    return () => { window.clearTimeout(t); };
  }, [records]);

  // Pull de diárias: traz o servidor e mescla por id (preserva registros só-locais).
  const pull = React.useCallback(async () => {
    if (!user) return; // Sem sessão: não puxa (evita 401s no console).
    const remote = await pullSync();
    if (!remote) return;
    setRecords((prev) => {
      const byId = new Map<string, DailyRecord>();
      remote.records.forEach((r) => byId.set(r.id, r));
      prev.forEach((r) => { if (!byId.has(r.id)) byId.set(r.id, r); });
      return [...byId.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    });
  }, [user]);
  React.useEffect(() => { void pull(); }, [pull]);
  React.useEffect(() => {
    const id = window.setInterval(() => { void pull(); }, 30000);
    const onOnline = () => { void pull(); };
    window.addEventListener("online", onOnline);
    return () => { window.clearInterval(id); window.removeEventListener("online", onOnline); };
  }, [pull]);

  const refreshRecords = () => {
    setRecords((prev) => [...prev]);
  };

  /**
   * REGRA DE DUPLICIDADE:
   * Bloqueia cadastro/confirmação se o mesmo colaborador (CPF/documento) já possui diária na mesma data e mesmo turno.
   */
  const checkDuplicate = (collaboratorDoc: string, date: string, shift: string, excludeId?: string): boolean => {
    const cleanDoc = collaboratorDoc.replace(/\D/g, "");
    return records.some((r) => {
      if (excludeId && r.id === excludeId) return false;
      if (r.status === "cancelada") return false;
      const rDoc = r.collaboratorDoc.replace(/\D/g, "");
      return rDoc === cleanDoc && r.date === date && r.shift === shift;
    });
  };

  /**
   * CÁLCULO E CADASTRO:
   * Calcula dailyBaseSecondary + dailyExtraSecondary com precisão decimal, evitando NaN, strings ou zero indevido.
   */
  const addRecord = (data: Omit<DailyRecord, "id" | "createdAt" | "status" | "totalValue">) => {
    if (!user || !canAction(user, "diaries", "create")) {
      return { success: false, message: "Você não possui permissão para cadastrar diárias." };
    }

    // Validação de Duplicidade
    if (checkDuplicate(data.collaboratorDoc, data.date, data.shift)) {
      return {
        success: false,
        message: `Bloqueado por Duplicidade: Já existe uma diária cadastrada para este colaborador nesta mesma data (${data.date}) e turno (${data.shift.toUpperCase()}).`
      };
    }

    const base = Number(data.dailyBaseSecondary) || 0;
    const extra = Number(data.dailyExtraSecondary) || 0;
    const calculatedTotal = parseFloat((base + extra).toFixed(2));

    if (calculatedTotal <= 0) {
      return { success: false, message: "O valor total da diária precisa ser superior a R$ 0,00." };
    }

    const newRecord: DailyRecord = {
      ...data,
      id: `REC-${new Date().getFullYear()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra,
      totalValue: calculatedTotal,
      status: "pendente",
      createdAt: new Date().toISOString()
    };

    const updated = [newRecord, ...records];
    setRecords((prev) => [newRecord, ...prev]);

    addAuditLog(
      user,
      "Cadastro de Diária",
      `Diária ${newRecord.id} registrada para ${newRecord.collaboratorName}. Total: R$ ${newRecord.totalValue.toFixed(2)}.`,
      "info"
    );

    return {
      success: true,
      message: `Diária ${newRecord.id} cadastrada com sucesso!`,
      record: newRecord
    };
  };

  /**
   * CONFIRMAÇÃO DE DIÁRIA:
   * Trata especificamente dailyBaseSecondary e dailyExtraSecondary.
   * Teste mandatório: base 100 + extra 20 = R$ 120,00.
   * Não permite NaN, undefined, zero indevido ou duplicidade.
   */
  const confirmRecord = (id: string, updatedValues?: { dailyBaseSecondary?: number; dailyExtraSecondary?: number }) => {
    if (!user || !canAction(user, "diaries", "approve")) {
      return {
        success: false,
        message: "Permissão insuficiente: Seu perfil não possui autorização para confirmar diárias."
      };
    }

    const targetIndex = records.findIndex((r) => r.id === id);
    if (targetIndex === -1) {
      return { success: false, message: "Diária não encontrada no sistema." };
    }

    const current = records[targetIndex];

    // Verificar se já está confirmada
    if (current.status === "confirmada" && !updatedValues) {
      return { success: false, message: "Esta diária já se encontra confirmada no sistema." };
    }

    // Tratamento dos campos com verificação numérica estrita
    let base = current.dailyBaseSecondary;
    let extra = current.dailyExtraSecondary;

    if (updatedValues) {
      if (typeof updatedValues.dailyBaseSecondary === "number" && !isNaN(updatedValues.dailyBaseSecondary)) {
        base = updatedValues.dailyBaseSecondary;
      }
      if (typeof updatedValues.dailyExtraSecondary === "number" && !isNaN(updatedValues.dailyExtraSecondary)) {
        extra = updatedValues.dailyExtraSecondary;
      }
    }

    // Garantir que não seja NaN ou indefinido
    base = isNaN(base) ? 0 : Number(base);
    extra = isNaN(extra) ? 0 : Number(extra);

    const calculatedTotal = parseFloat((base + extra).toFixed(2));

    if (calculatedTotal <= 0) {
      return {
        success: false,
        message: "Erro no valor da diária: O valor calculado deve ser superior a zero (não pode ser R$ 0,00)."
      };
    }

    const updatedRecord: DailyRecord = {
      ...current,
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra,
      totalValue: calculatedTotal,
      status: "confirmada",
      confirmedAt: new Date().toISOString(),
      confirmedBy: user.name
    };

    const newRecords = [...records];
    newRecords[targetIndex] = updatedRecord;
    setRecords((prev) => prev.map((r) => (r.id === id ? updatedRecord : r)));

    addAuditLog(
      user,
      "Confirmação de Diária",
      `Diária ${updatedRecord.id} confirmada com sucesso no valor exato de R$ ${calculatedTotal.toFixed(2)}.`,
      "success"
    );

    return {
      success: true,
      message: `Diária confirmada com sucesso! Valor final: R$ ${calculatedTotal.toFixed(2).replace(".", ",")}`,
      record: updatedRecord
    };
  };

  /**
   * MÓDULO CORREÇÕES:
   * Corrige diárias em desacordo sem quebrar histórico ou apagar dados.
   */
  const updateCorrection = (
    id: string,
    payload: { dailyBaseSecondary: number; dailyExtraSecondary: number; notes?: string; correctionReason: string }
  ) => {
    if (!user || !canAction(user, "corrections", "edit")) {
      return { success: false, message: "Permissão insuficiente para executar correções." };
    }

    const targetIndex = records.findIndex((r) => r.id === id);
    if (targetIndex === -1) {
      return { success: false, message: "Diária não localizada para correção." };
    }

    const current = records[targetIndex];
    const base = Number(payload.dailyBaseSecondary) || 0;
    const extra = Number(payload.dailyExtraSecondary) || 0;
    const calculatedTotal = parseFloat((base + extra).toFixed(2));

    if (calculatedTotal <= 0) {
      return { success: false, message: "O valor corrigido precisa ser maior que R$ 0,00." };
    }

    if (!payload.correctionReason || payload.correctionReason.trim().length < 5) {
      return { success: false, message: "Informe uma justificativa válida para a correção (mínimo 5 caracteres)." };
    }

    const updatedRecord: DailyRecord = {
      ...current,
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra,
      totalValue: calculatedTotal,
      notes: payload.notes || current.notes,
      correctionReason: payload.correctionReason,
      status: "pendente" // Volta para pendente para reconfirmação pelo supervisor
    };

    const newRecords = [...records];
    newRecords[targetIndex] = updatedRecord;
    setRecords((prev) => prev.map((r) => (r.id === id ? updatedRecord : r)));

    addAuditLog(
      user,
      "Correção de Diária",
      `Diária ${id} ajustada para R$ ${calculatedTotal.toFixed(2)}. Motivo: ${payload.correctionReason}.`,
      "warning"
    );

    return {
      success: true,
      message: `Correção aplicada com sucesso na diária ${id}. Registro encaminhado para revalidação.`
    };
  };

  const deleteRecord = (id: string) => {
    if (!user || !canAction(user, "diaries", "delete")) {
      return { success: false, message: "Apenas administradores podem cancelar ou remover registros." };
    }

    const target = records.find((r) => r.id === id);
    if (!target) {
      return { success: false, message: "Registro não encontrado." };
    }

    // Sincroniza a exclusão (cancelamento) no servidor; local remove imediatamente.
    void import("@/lib/sync").then((m) => m.pushRecordDeletion(id));

    const updated = records.filter((r) => r.id !== id);
    setRecords((prev) => prev.filter((r) => r.id !== id));

    addAuditLog(user, "Exclusão de Diária", `Registro ${id} de ${target.collaboratorName} removido pelo Administrador.`, "danger");

    return { success: true, message: `Diária ${id} excluída com sucesso.` };
  };


  const startDaily = (data: Omit<DailyRecord, "id" | "createdAt" | "status" | "totalValue">) => {
    if (!user || !canAction(user, "gate", "create")) {
      return { success: false, message: "Você não possui permissão para iniciar diárias pela Portaria." };
    }
    const activeToday = records.find(r => r.date === data.date && r.workerId === data.workerId && r.status !== "cancelada" && !r.exitAt);
    if (activeToday) return { success: false, message: `${data.collaboratorName} já está trabalhando desde ${activeToday.entryAt ? new Date(activeToday.entryAt).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"}) : "a entrada foi registrada"}.` };
    // Uma diária finalizada não bloqueia outra entrada no mesmo dia.
    // A única situação bloqueada aqui é existir uma diária ainda aberta.
    const base = Number(data.dailyBaseSecondary) || 0;
    const extra = Number(data.dailyExtraSecondary) || 0;
    const total = Number((base + extra).toFixed(2));
    if (total <= 0) return { success: false, message: "O valor da diária precisa ser superior a R$ 0,00." };
    const newRecord: DailyRecord = {
      ...data,
      id: `REC-${new Date().getFullYear()}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dailyBaseSecondary: base,
      dailyExtraSecondary: extra,
      totalValue: total,
      status: "pendente",
      createdAt: new Date().toISOString(),
      presence: "inside",
      entryAt: data.entryAt || new Date().toISOString()
    };
    setRecords(prev => [newRecord, ...prev]);
    addAuditLog(user, "Início de Diária", `Entrada de ${newRecord.collaboratorName} registrada às ${new Date(newRecord.entryAt!).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})}.`, "success");
    return { success: true, message: `Entrada registrada. ${newRecord.collaboratorName} está trabalhando.`, record: newRecord };
  };

  const registerExit = (id: string) => {
    if (!user || !canAction(user, "gate", "edit")) return { success: false, message: "Você não possui permissão para registrar saída." };
    const idx = records.findIndex(r => r.id === id);
    if (idx < 0) return { success: false, message: "Diária não encontrada." };
    const current = records[idx];
    if (current.exitAt) return { success: false, message: "A saída desta diária já foi registrada." };
    const exitAt = new Date().toISOString();
    const start = current.entryAt ? new Date(current.entryAt) : null;
    const end = new Date(exitAt);
    const overtimeStart = current.date ? new Date(`${current.date}T${settings.overtimeStart}:00`) : null;
    const overtimeMinutes = start && overtimeStart ? Math.max(0, Math.floor((end.getTime() - Math.max(start.getTime(), overtimeStart.getTime())) / 60000)) : 0;
    const overtimeHourly = Number(settings.overtimeHourly) > 0 ? Number(settings.overtimeHourly) : 15;
    const overtimeValue = Number(((overtimeMinutes / 60) * overtimeHourly).toFixed(2));
    const updated = { ...current, presence: "out" as const, exitAt, overtimeMinutes, overtimeValue, totalValue: Number((current.dailyBaseSecondary + current.dailyExtraSecondary + overtimeValue).toFixed(2)) };
    const next = [...records]; next[idx] = updated; setRecords(next);
    addAuditLog(user, "Saída Registrada", `Saída de ${current.collaboratorName} registrada. Hora extra: ${overtimeMinutes} min.`, "info");
    return { success: true, message: `Saída registrada. Total: R$ ${updated.totalValue.toFixed(2).replace('.', ',')}` };
  };

  const getRecordById = (id: string) => records.find((r) => r.id === id);

  // Métricas para Dashboard
  const metrics = {
    total: records.length,
    confirmed: records.filter((r) => r.status === "confirmada").length,
    pending: records.filter((r) => r.status === "pendente").length,
    corrections: records.filter((r) => r.status === "em_correcao").length,
    totalAmountConfirmed: records
      .filter((r) => r.status === "confirmada")
      .reduce((acc, curr) => acc + curr.totalValue, 0),
    totalAmountPending: records
      .filter((r) => r.status === "pendente")
      .reduce((acc, curr) => acc + curr.totalValue, 0)
  };

  return (
    <DiariasContext.Provider
      value={{
        records,
        addRecord,
        confirmRecord,
        updateCorrection,
        deleteRecord,
        getRecordById,
        checkDuplicate,
        refreshRecords,
        registerExit,
        startDaily,
        metrics
      }}
    >
      {children}
    </DiariasContext.Provider>
  );
};

export const useDiarias = (): DiariasContextType => {
  const context = useContext(DiariasContext);
  if (!context) {
    throw new Error("useDiarias deve ser utilizado dentro de um DiariasProvider");
  }
  return context;
};
