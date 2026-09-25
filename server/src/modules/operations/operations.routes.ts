import { Router } from "express";
import { pool } from "../../db/pool.js";
import { requireAuth, requireRole, type AuthedRequest } from "../../http/middleware.js";

export const operationsModule = Router();
operationsModule.use(requireAuth);

function rowToPlan(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
    workerId: row.worker_id as string,
    shift: row.shift as string,
    status: row.status as string,
    notes: (row.notes as string) || undefined,
  };
}
function rowToHoliday(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
    name: row.name as string,
    multiplier: Number(row.multiplier),
  };
}

// ---------- Planos (escalas) ----------
operationsModule.get("/plans", async (req, res) => {
  const { from, to } = req.query as Record<string, string | undefined>;
  const params: unknown[] = [];
  const where: string[] = [];
  if (from) { params.push(from); where.push(`date >= $${params.length}`); }
  if (to) { params.push(to); where.push(`date <= $${params.length}`); }
  const r = await pool.query(
    `SELECT * FROM plans ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY date`,
    params,
  );
  res.json({ plans: r.rows.map(rowToPlan) });
});

operationsModule.post("/plans", requireRole("gerente"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const date = String(b.date || "").slice(0, 10);
  const workerId = String(b.workerId || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !workerId) {
    res.status(400).json({ error: "Informe data e trabalhador." });
    return;
  }
  const id = `p_${crypto.randomUUID()}`;
  const r = await pool.query(
    `INSERT INTO plans (id, date, worker_id, shift, status, notes) VALUES ($1,$2,$3,$4,COALESCE($5,'planned'),$6) RETURNING *`,
    [id, date, workerId, String(b.shift || "diurno"), str(b.status) || null, str(b.notes) || null],
  );
  res.status(201).json({ plan: rowToPlan(r.rows[0]) });
});

operationsModule.patch("/plans/:id", requireRole("gerente"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const r = await pool.query(
    `UPDATE plans SET
       status = COALESCE($2, status),
       shift = COALESCE($3, shift),
       notes = COALESCE($4, notes)
     WHERE id = $1 RETURNING *`,
    [req.params.id, str2(b.status), str2(b.shift), str2(b.notes)],
  );
  if (r.rowCount === 0) {
    res.status(404).json({ error: "Planejamento não encontrado." });
    return;
  }
  res.json({ plan: rowToPlan(r.rows[0]) });
});

operationsModule.delete("/plans/:id", requireRole("gerente"), async (req, res) => {
  const r = await pool.query("DELETE FROM plans WHERE id = $1", [req.params.id]);
  if (r.rowCount === 0) {
    res.status(404).json({ error: "Planejamento não encontrado." });
    return;
  }
  res.json({ ok: true });
});

// ---------- Feriados ----------
operationsModule.get("/holidays", async (_req, res) => {
  const r = await pool.query("SELECT * FROM holidays ORDER BY date");
  res.json({ holidays: r.rows.map(rowToHoliday) });
});

operationsModule.post("/holidays", requireRole("gerente"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const date = String(b.date || "").slice(0, 10);
  const name = String(b.name || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !name) {
    res.status(400).json({ error: "Informe data e nome do feriado." });
    return;
  }
  const id = `h_${crypto.randomUUID()}`;
  const r = await pool.query(
    "INSERT INTO holidays (id, date, name, multiplier) VALUES ($1,$2,$3,$4) RETURNING *",
    [id, date, name, Number(b.multiplier || 1)],
  );
  res.status(201).json({ holiday: rowToHoliday(r.rows[0]) });
});

operationsModule.delete("/holidays/:id", requireRole("gerente"), async (req, res) => {
  const r = await pool.query("DELETE FROM holidays WHERE id = $1", [req.params.id]);
  if (r.rowCount === 0) {
    res.status(404).json({ error: "Feriado não encontrado." });
    return;
  }
  res.json({ ok: true });
});

// ---------- Configurações da empresa (linha única) ----------
operationsModule.get("/settings", async (_req, res) => {
  const r = await pool.query("SELECT data FROM settings WHERE id = 1");
  res.json({ settings: r.rows[0]?.data ?? null });
});

operationsModule.put("/settings", requireRole("gerente"), async (req, res) => {
  const data = req.body ?? {};
  const auth = (req as AuthedRequest).auth!;
  const r = await pool.query(
    `INSERT INTO settings (id, data) VALUES (1, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET data = $1::jsonb
     RETURNING data`,
    [JSON.stringify(data)],
  );
  await pool.query(
    "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
    [auth.username, "Atualização de configurações", "Configurações da empresa alteradas", "warning"],
  );
  res.json({ settings: r.rows[0].data });
});

// ---------- helpers ----------
function str(v: unknown): string {
  return v === undefined || v === null ? "" : String(v).trim();
}
function str2(v: unknown): string | null {
  return v === undefined ? null : str(v);
}
