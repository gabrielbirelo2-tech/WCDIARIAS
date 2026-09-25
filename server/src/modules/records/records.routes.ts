import { Router } from "express";
import { pool } from "../../db/pool.js";
import { requireAuth, requireRole, type AuthedRequest } from "../../http/middleware.js";

export const recordsModule = Router();
recordsModule.use(requireAuth);

const STATUS = ["pendente", "confirmada", "em_correcao", "cancelada"] as const;
type Status = (typeof STATUS)[number];

function rowToRecord(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    workerId: (row.worker_id as string) || undefined,
    collaboratorName: row.collaborator_name as string,
    collaboratorDoc: row.collaborator_doc as string,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
    shift: row.shift as string,
    sector: row.sector as string,
    dailyBaseSecondary: Number(row.daily_base_secondary),
    dailyExtraSecondary: Number(row.daily_extra_secondary),
    totalValue: Number(row.total_value),
    notes: (row.notes as string) || undefined,
    status: row.status as Status,
    createdAt: row.created_at as string,
    confirmedAt: (row.confirmed_at as string) || undefined,
    confirmedBy: (row.confirmed_by as string) || undefined,
    correctionReason: (row.correction_reason as string) || undefined,
    area: (row.area as string) || undefined,
    presence: (row.presence as string) || undefined,
    entryAt: (row.entry_at as string) || undefined,
    exitAt: (row.exit_at as string) || undefined,
    overtimeMinutes: row.overtime_minutes === null ? undefined : Number(row.overtime_minutes),
    overtimeValue: row.overtime_value === null ? undefined : Number(row.overtime_value),
    paymentStatus: (row.payment_status as string) || undefined,
    paidAt: (row.paid_at as string) || undefined,
    paymentMethod: (row.payment_method as string) || undefined,
  };
}

// GET /api/records?from=&to=&status=&workerId=
recordsModule.get("/", async (req, res) => {
  const { from, to, status, workerId } = req.query as Record<string, string | undefined>;
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (clause: string, value: unknown) => {
    params.push(value);
    where.push(clause.replace("?", `$${params.length}`));
  };

  if (from) add("date >= ?", from);
  if (to) add("date <= ?", to);
  if (status) add("status = ?", status);
  if (workerId) add("worker_id = ?", workerId);

  const sql = `SELECT * FROM records ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY date DESC, created_at DESC LIMIT 2000`;
  const r = await pool.query(sql, params);
  res.json({ records: r.rows.map(rowToRecord) });
});

recordsModule.get("/:id", async (req, res) => {
  const r = await pool.query("SELECT * FROM records WHERE id = $1", [req.params.id]);
  if (!r.rows[0]) {
    res.status(404).json({ error: "Diária não encontrada." });
    return;
  }
  res.json({ record: rowToRecord(r.rows[0]) });
});

// POST /api/records — registra diária (Portaria)
recordsModule.post("/", requireRole("porteiro", "gerente"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const collaboratorName = String(b.collaboratorName || "").trim();
  const date = String(b.date || "").slice(0, 10);
  const shift = String(b.shift || "");
  if (!collaboratorName || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !["diurno", "noturno", "integral"].includes(shift)) {
    res.status(400).json({ error: "Informe colaborador, data (AAAA-MM-DD) e turno válidos." });
    return;
  }

  const base = Number(b.dailyBaseSecondary || 0);
  const extra = Number(b.dailyExtraSecondary || 0);
  const clientTotal = Number(b.totalValue || base + extra);
  // Sincronização: o cliente gera o ID — respeita para manter identidade entre aparelhos.
  const id = /^[-a-zA-Z0-9_]{3,64}$/.test(String(b.id || "")) ? String(b.id) : `r_${crypto.randomUUID()}`;

  try {
    const r = await pool.query(
      `INSERT INTO records
        (id, worker_id, collaborator_name, collaborator_doc, date, shift, sector,
         daily_base_secondary, daily_extra_secondary, total_value, notes, status, area, presence, entry_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        id,
        str(b.workerId) || null,
        collaboratorName,
        str(b.collaboratorDoc),
        date, shift, str(b.sector),
        base, extra, clientTotal,
        str(b.notes) || null,
        "pendente",
        str(b.area) || null,
        b.presence === "inside" || b.presence === "out" ? b.presence : null,
        str(b.entryAt) || null,
      ],
    );
    const auth = (req as AuthedRequest).auth!;
    await logAudit(auth.username, "Registro de diária", `Diária ${id} para ${collaboratorName} em ${date} (${shift})`, "info");
    res.status(201).json({ record: rowToRecord(r.rows[0]) });
  } catch (e) {
    console.error("[records/create]", (e as Error).message);
    res.status(500).json({ error: "Erro ao registrar diária." });
  }
});

// PATCH /:id — atualiza campos operacionais
recordsModule.patch("/:id", requireRole("porteiro", "gerente", "financeiro"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  try {
    const r = await pool.query(
      `UPDATE records SET
         daily_base_secondary = COALESCE($2, daily_base_secondary),
         daily_extra_secondary = COALESCE($3, daily_extra_secondary),
         total_value = COALESCE($4, total_value),
         notes = COALESCE($5, notes),
         correction_reason = COALESCE($6, correction_reason),
         status = COALESCE($7, status),
         presence = COALESCE($8, presence),
         exit_at = CASE WHEN $9::text IS NOT NULL THEN $9::timestamptz ELSE exit_at END,
         overtime_minutes = COALESCE($10, overtime_minutes),
         overtime_value = COALESCE($11, overtime_value)
       WHERE id = $1
       RETURNING *`,
      [
        req.params.id,
        b.dailyBaseSecondary !== undefined ? Number(b.dailyBaseSecondary) : null,
        b.dailyExtraSecondary !== undefined ? Number(b.dailyExtraSecondary) : null,
        b.totalValue !== undefined ? Number(b.totalValue) : null,
        str2(b.notes),
        str2(b.correctionReason),
        STATUS.includes(b.status as Status) ? b.status : null,
        str2(b.presence), str2(b.exitAt),
        b.overtimeMinutes !== undefined ? Math.round(Number(b.overtimeMinutes)) : null,
        b.overtimeValue !== undefined ? Number(b.overtimeValue) : null,
      ],
    );
    if (r.rowCount === 0) {
      status404(res, "Diária não encontrada.");
      return;
    }
    res.json({ record: rowToRecord(r.rows[0]) });
  } catch (e) {
    console.error("[records/update]", (e as Error).message);
    res.status(500).json({ error: "Erro ao atualizar diária." });
  }
});

// POST /:id/confirm — aprova a diária
recordsModule.post("/:id/confirm", requireRole("gerente", "financeiro"), async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  try {
    const r = await pool.query(
      `UPDATE records SET status = 'confirmada', confirmed_at = now(), confirmed_by = $2
       WHERE id = $1 AND status IN ('pendente','em_correcao')
       RETURNING *`,
      [req.params.id, auth.username],
    );
    if (r.rowCount === 0) {
      status404(res, "Diária não encontrada ou status não permite confirmação.");
      return;
    }
    await logAudit(auth.username, "Confirmação de diária", `Diária ${req.params.id} confirmada`, "success");
    res.json({ record: rowToRecord(r.rows[0]) });
  } catch (e) {
    console.error("[records/confirm]", (e as Error).message);
    res.status(500).json({ error: "Erro ao confirmar diária." });
  }
});

// POST /:id/correct — manda para correção com justificativa
recordsModule.post("/:id/correct", requireRole("gerente", "financeiro"), async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  const reason = String((req.body as { reason?: string }).reason || "").trim();
  if (!reason) {
    res.status(400).json({ error: "Justificativa obrigatória para correção." });
    return;
  }
  try {
    const r = await pool.query(
      `UPDATE records SET status = 'em_correcao', correction_reason = $2
       WHERE id = $1 AND status IN ('pendente','confirmada')
       RETURNING *`,
      [req.params.id, reason],
    );
    if (r.rowCount === 0) {
      status404(res, "Diária não encontrada ou status não permite correção.");
      return;
    }
    await logAudit(auth.username, "Correção de diária", `Diária ${req.params.id}: ${reason}`, "warning");
    res.json({ record: rowToRecord(r.rows[0]) });
  } catch (e) {
    console.error("[records/correct]", (e as Error).message);
    res.status(500).json({ error: "Erro ao solicitar correção." });
  }
});

// POST /:id/cancel
recordsModule.post("/:id/cancel", requireRole("gerente"), async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  try {
    const r = await pool.query(
      `UPDATE records SET status = 'cancelada' WHERE id = $1 AND status <> 'cancelada' RETURNING *`,
      [req.params.id],
    );
    if (r.rowCount === 0) {
      status404(res, "Diária não encontrada ou já cancelada.");
      return;
    }
    await logAudit(auth.username, "Cancelamento de diária", `Diária ${req.params.id} cancelada`, "danger");
    res.json({ record: rowToRecord(r.rows[0]) });
  } catch (e) {
    console.error("[records/cancel]", (e as Error).message);
    res.status(500).json({ error: "Erro ao cancelar diária." });
  }
});

// DELETE /:id — soft delete (remove do fluxo, preserva o histórico no banco)
recordsModule.delete("/:id", requireRole("gerente"), async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  try {
    const r = await pool.query(
      `UPDATE records SET status = 'cancelada' WHERE id = $1 AND status <> 'cancelada' RETURNING id`,
      [req.params.id],
    );
    if (r.rowCount === 0) {
      res.status(404).json({ error: "Diária não encontrada ou já cancelada." });
      return;
    }
    await logAudit(auth.username, "Exclusão de Diária", `Diária ${req.params.id} cancelada/excluída.`, "danger");
    res.json({ ok: true });
  } catch (e) {
    console.error("[records/delete]", (e as Error).message);
    res.status(500).json({ error: "Erro ao excluir diária." });
  }
});

// ---------- helpers ----------
function str(v: unknown): string {
  return v === undefined || v === null ? "" : String(v).trim();
}
function str2(v: unknown): string | null {
  return v === undefined ? null : str(v);
}
function status404(res: import("express").Response, msg: string): void {
  res.status(404).json({ error: msg });
}
export async function logAudit(userName: string, action: string, details: string, type: string): Promise<void> {
  await pool.query(
    "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
    [userName, action, details, type],
  );
}
