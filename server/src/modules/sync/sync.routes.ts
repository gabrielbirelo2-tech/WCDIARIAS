import { Router } from "express";
import { pool } from "../../db/pool.js";
import { requireAuth, type AuthedRequest } from "../../http/middleware.js";

/**
 * Módulo de sincronização em lote: o cliente puxa tudo de uma vez (GET /all)
 * e empurra alterações em lote (PUT /workers, /records, /plans, /payments,
 * /holidays, /settings). Upsert por id preserva a identidade entre aparelhos.
 */
export const syncModule = Router();
syncModule.use(requireAuth);

const str = (v: unknown): string => (v === undefined || v === null ? "" : String(v).trim());
const str2 = (v: unknown): string | null => (v === undefined ? null : str(v));
const num = (v: unknown, d = 0): number => (Number.isFinite(Number(v)) ? Number(v) : d);

type AnyRow = Record<string, unknown>;

// ---------- PULL: tudo que o app precisa, numa chamada ----------

syncModule.get("/all", async (_req, res) => {
  const [workers, plans, payments, holidays, records, settingsRows] = await Promise.all([
    pool.query("SELECT * FROM workers"),
    pool.query("SELECT * FROM plans"),
    pool.query("SELECT * FROM payments"),
    pool.query("SELECT * FROM holidays"),
    pool.query("SELECT * FROM records ORDER BY date DESC LIMIT 5000"),
    pool.query("SELECT data FROM settings WHERE id = 1"),
  ]);
  res.json({
    pulledAt: new Date().toISOString(),
    workers: workers.rows.map(rowWorker),
    plans: plans.rows.map(rowPlan),
    payments: payments.rows.map(rowPayment),
    holidays: holidays.rows.map(rowHoliday),
    records: records.rows.map(rowRecord),
    settings: (settingsRows.rows[0]?.data as AnyRow) ?? null,
  });
});

// ---------- PUSH: upserts em lote ----------

syncModule.put("/workers", async (req, res) => {
  const items = Array.isArray(req.body) ? (req.body as AnyRow[]) : [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const w of items) {
      await client.query(
        `INSERT INTO workers (id, code, name, cpf, phone, area, sector, job, daily, overtime_hourly,
                              pix, pix_type, bank, pix_holder, active, notes, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,COALESCE($17, now()))
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name, cpf = EXCLUDED.cpf, phone = EXCLUDED.phone,
           area = EXCLUDED.area, sector = EXCLUDED.sector, job = EXCLUDED.job,
           daily = EXCLUDED.daily, overtime_hourly = EXCLUDED.overtime_hourly,
           pix = EXCLUDED.pix, pix_type = EXCLUDED.pix_type, bank = EXCLUDED.bank,
           pix_holder = EXCLUDED.pix_holder, active = EXCLUDED.active, notes = EXCLUDED.notes`,
        [
          str(w.id), str(w.code) || "WC9999", str(w.name), str(w.cpf), str(w.phone),
          str(w.area), str(w.sector), str(w.job), num(w.daily), num(w.overtimeHourly),
          str2(w.pix), str2(w.pixType), str2(w.bank), str2(w.pixHolder),
          w.active !== false, str2(w.notes), w.createdAt ? new Date(String(w.createdAt)) : null,
        ],
      );
    }
    await client.query("COMMIT");
    res.json({ ok: true, count: items.length });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[sync/workers]", (e as Error).message);
    res.status(500).json({ error: "Erro ao sincronizar trabalhadores." });
  } finally {
    client.release();
  }
});

syncModule.put("/records", async (req, res) => {
  const items = Array.isArray(req.body) ? (req.body as AnyRow[]) : [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const r of items) {
      await client.query(
        `INSERT INTO records (id, worker_id, collaborator_name, collaborator_doc, date, shift, sector,
                              daily_base_secondary, daily_extra_secondary, total_value, notes, status,
                              created_at, confirmed_at, confirmed_by, correction_reason, area, presence,
                              entry_at, exit_at, overtime_minutes, overtime_value, payment_status,
                              paid_at, payment_method)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25)
         ON CONFLICT (id) DO UPDATE SET
           daily_base_secondary = EXCLUDED.daily_base_secondary,
           daily_extra_secondary = EXCLUDED.daily_extra_secondary,
           total_value = EXCLUDED.total_value,
           notes = EXCLUDED.notes,
           status = EXCLUDED.status,
           confirmed_at = EXCLUDED.confirmed_at,
           confirmed_by = EXCLUDED.confirmed_by,
           correction_reason = EXCLUDED.correction_reason,
           presence = EXCLUDED.presence,
           exit_at = EXCLUDED.exit_at,
           overtime_minutes = EXCLUDED.overtime_minutes,
           overtime_value = EXCLUDED.overtime_value,
           payment_status = EXCLUDED.payment_status,
           paid_at = EXCLUDED.paid_at,
           payment_method = EXCLUDED.payment_method`,
        [
          str(r.id), str2(r.workerId), str(r.collaboratorName), str(r.collaboratorDoc),
          str(r.date).slice(0, 10), str(r.shift) || "diurno", str(r.sector),
          num(r.dailyBaseSecondary), num(r.dailyExtraSecondary), num(r.totalValue),
          str2(r.notes), str(r.status) || "pendente", str(r.createdAt) || new Date().toISOString(),
          str2(r.confirmedAt), str2(r.confirmedBy), str2(r.correctionReason), str2(r.area),
          r.presence === "inside" || r.presence === "out" ? r.presence : null,
          str2(r.entryAt), str2(r.exitAt),
          r.overtimeMinutes === undefined || r.overtimeMinutes === null ? null : Math.round(num(r.overtimeMinutes)),
          r.overtimeValue === undefined || r.overtimeValue === null ? null : num(r.overtimeValue),
          r.paymentStatus === "paid" ? "paid" : "pending",
          str2(r.paidAt), str2(r.paymentMethod),
        ],
      );
    }
    await client.query("COMMIT");
    res.json({ ok: true, count: items.length });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[sync/records]", (e as Error).message);
    res.status(500).json({ error: "Erro ao sincronizar diárias." });
  } finally {
    client.release();
  }
});

syncModule.put("/plans", async (req, res) => {
  const items = Array.isArray(req.body) ? (req.body as AnyRow[]) : [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const p of items) {
      await client.query(
        `INSERT INTO plans (id, date, worker_id, shift, status, notes)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status, shift = EXCLUDED.shift, notes = EXCLUDED.notes`,
        [str(p.id), str(p.date).slice(0, 10), str(p.workerId), str(p.shift) || "diurno",
         str(p.status) || "planned", str2(p.notes)],
      );
    }
    await client.query("COMMIT");
    res.json({ ok: true, count: items.length });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[sync/plans]", (e as Error).message);
    res.status(500).json({ error: "Erro ao sincronizar escalas." });
  } finally {
    client.release();
  }
});

syncModule.put("/payments", async (req, res) => {
  const items = Array.isArray(req.body) ? (req.body as AnyRow[]) : [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const p of items) {
      await client.query(
        `INSERT INTO payments (id, worker_id, record_ids, amount, method, status,
                               due_date, created_at, paid_at, approved_at, approved_by, proof, note)
         VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (id) DO UPDATE SET
           amount = EXCLUDED.amount, method = EXCLUDED.method, status = EXCLUDED.status,
           paid_at = EXCLUDED.paid_at, approved_at = EXCLUDED.approved_at,
           approved_by = EXCLUDED.approved_by, proof = EXCLUDED.proof, note = EXCLUDED.note`,
        [
          str(p.id), str(p.workerId), JSON.stringify(Array.isArray(p.recordIds) ? p.recordIds : []),
          num(p.amount), str(p.method) || "Pix", str(p.status) || "pending",
          str2(p.dueDate), str(p.createdAt) || new Date().toISOString(),
          str2(p.paidAt), str2(p.approvedAt), str2(p.approvedBy), str2(p.proof), str2(p.note),
        ],
      );
    }
    await client.query("COMMIT");
    res.json({ ok: true, count: items.length });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[sync/payments]", (e as Error).message);
    res.status(500).json({ error: "Erro ao sincronizar pagamentos." });
  } finally {
    client.release();
  }
});

syncModule.put("/holidays", async (req, res) => {
  const items = Array.isArray(req.body) ? (req.body as AnyRow[]) : [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const h of items) {
      await client.query(
        `INSERT INTO holidays (id, date, name, multiplier) VALUES ($1,$2,$3,$4)
         ON CONFLICT (id) DO UPDATE SET date = EXCLUDED.date, name = EXCLUDED.name, multiplier = EXCLUDED.multiplier`,
        [str(h.id), str(h.date).slice(0, 10), str(h.name), num(h.multiplier, 1)],
      );
    }
    await client.query("COMMIT");
    res.json({ ok: true, count: items.length });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[sync/holidays]", (e as Error).message);
    res.status(500).json({ error: "Erro ao sincronizar feriados." });
  } finally {
    client.release();
  }
});

syncModule.delete("/holidays/:id", async (req, res) => {
  await pool.query("DELETE FROM holidays WHERE id = $1", [req.params.id]);
  res.json({ ok: true });
});

syncModule.put("/settings", async (req, res) => {
  const data = (req.body ?? {}) as AnyRow;
  await pool.query(
    `INSERT INTO settings (id, data) VALUES (1, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET data = $1::jsonb`,
    [JSON.stringify(data)],
  );
  res.json({ ok: true });
});

// ---------- mapeamentos banco → cliente ----------

function rowWorker(r: AnyRow) {
  return {
    id: r.id as string, code: r.code as string, name: r.name as string, cpf: r.cpf as string,
    phone: r.phone as string, area: r.area as string, sector: r.sector as string, job: r.job as string,
    daily: Number(r.daily), overtimeHourly: Number(r.overtime_hourly),
    pix: (r.pix as string) || undefined, pixType: (r.pix_type as string) || undefined,
    bank: (r.bank as string) || undefined, pixHolder: (r.pix_holder as string) || undefined,
    active: r.active as boolean, notes: (r.notes as string) || undefined,
    createdAt: (r.created_at as Date).toISOString(),
  };
}
function rowPlan(r: AnyRow) {
  return {
    id: r.id as string,
    date: (r.date as Date).toISOString().slice(0, 10),
    workerId: r.worker_id as string, shift: r.shift as string, status: r.status as string,
    notes: (r.notes as string) || undefined,
  };
}
function rowPayment(r: AnyRow) {
  return {
    id: r.id as string, workerId: r.worker_id as string,
    recordIds: Array.isArray(r.record_ids) ? (r.record_ids as string[]) : [],
    amount: Number(r.amount), method: r.method as string, status: r.status as string,
    dueDate: r.due_date ? (r.due_date as Date).toISOString().slice(0, 10) : undefined,
    createdAt: r.created_at ? (r.created_at as Date).toISOString() : undefined,
    paidAt: r.paid_at ? (r.paid_at as Date).toISOString() : undefined,
    approvedAt: r.approved_at ? (r.approved_at as Date).toISOString() : undefined,
    approvedBy: (r.approved_by as string) || undefined,
    proof: (r.proof as string) || undefined, note: (r.note as string) || undefined,
  };
}
function rowHoliday(r: AnyRow) {
  return {
    id: r.id as string,
    date: (r.date as Date).toISOString().slice(0, 10),
    name: r.name as string, multiplier: Number(r.multiplier),
  };
}
function rowRecord(r: AnyRow) {
  return {
    id: r.id as string, workerId: (r.worker_id as string) || undefined,
    collaboratorName: r.collaborator_name as string, collaboratorDoc: r.collaborator_doc as string,
    date: (r.date as Date).toISOString().slice(0, 10), shift: r.shift as string,
    sector: r.sector as string,
    dailyBaseSecondary: Number(r.daily_base_secondary),
    dailyExtraSecondary: Number(r.daily_extra_secondary),
    totalValue: Number(r.total_value),
    notes: (r.notes as string) || undefined, status: r.status as string,
    createdAt: (r.created_at as Date).toISOString(),
    confirmedAt: r.confirmed_at ? (r.confirmed_at as Date).toISOString() : undefined,
    confirmedBy: (r.confirmed_by as string) || undefined,
    correctionReason: (r.correction_reason as string) || undefined,
    area: (r.area as string) || undefined,
    presence: (r.presence as string) || undefined,
    entryAt: r.entry_at ? (r.entry_at as Date).toISOString() : undefined,
    exitAt: r.exit_at ? (r.exit_at as Date).toISOString() : undefined,
    overtimeMinutes: r.overtime_minutes === null ? undefined : Number(r.overtime_minutes),
    overtimeValue: r.overtime_value === null ? undefined : Number(r.overtime_value),
    paymentStatus: (r.payment_status as string) || undefined,
    paidAt: r.paid_at ? (r.paid_at as Date).toISOString() : undefined,
    paymentMethod: (r.payment_method as string) || undefined,
  };
}
