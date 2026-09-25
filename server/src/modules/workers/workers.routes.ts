import { Router } from "express";
import { pool } from "../../db/pool.js";
import { requireAuth, requireRole } from "../../http/middleware.js";

export const workersModule = Router();
workersModule.use(requireAuth);

/** Gera o próximo código sequencial WC0001, WC0002... */
async function nextWorkerCode(): Promise<string> {
  const r = await pool.query<{ max: string | null }>(
    `SELECT MAX(code) AS max FROM workers WHERE code ~ '^WC[0-9]+$'`,
  );
  const max = r.rows[0]?.max;
  const n = max ? parseInt(max.slice(2), 10) : 0;
  return `WC${String(n + 1).padStart(4, "0")}`;
}

workersModule.get("/", async (_req, res) => {
  const r = await pool.query("SELECT * FROM workers ORDER BY code");
  res.json({ workers: r.rows.map(rowToWorker) });
});

workersModule.get("/:id", async (req, res) => {
  const r = await pool.query("SELECT * FROM workers WHERE id = $1 OR code = $1", [req.params.id]);
  const row = r.rows[0];
  if (!row) {
    res.status(404).json({ error: "Trabalhador não encontrado." });
    return;
  }
  res.json({ worker: rowToWorker(row) });
});

workersModule.post("/", requireRole("gerente", "porteiro"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const name = String(b.name || "").trim();
  if (!name) {
    res.status(400).json({ error: "Informe o nome do trabalhador." });
    return;
  }
  try {
    // Quando o cliente sincroniza, ele traz id/código próprios — respeita para manter identidade entre aparelhos.
    const code = /^[A-Z0-9]{2,10}$/.test(String(b.code || "")) ? String(b.code) : await nextWorkerCode();
    const id = /^[-a-zA-Z0-9_]{3,64}$/.test(String(b.id || "")) ? String(b.id) : `w_${crypto.randomUUID()}`;
    await pool.query(
      `INSERT INTO workers (id, code, name, cpf, phone, area, sector, job, daily, overtime_hourly,
                            pix, pix_type, bank, pix_holder, active, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,COALESCE($15,TRUE),$16)`,
      [
        id, code, name,
        str(b.cpf), str(b.phone), str(b.area), str(b.sector), str(b.job),
        num(b.daily), num(b.overtimeHourly),
        str(b.pix) || null, str(b.pixType) || null, str(b.bank) || null, str(b.pixHolder) || null,
        b.active === undefined ? true : Boolean(b.active),
        str(b.notes) || null,
      ],
    );
    const created = await pool.query("SELECT * FROM workers WHERE id = $1", [id]);
    res.status(201).json({ worker: rowToWorker(created.rows[0]) });
  } catch (e) {
    console.error("[workers/create]", (e as Error).message);
    res.status(500).json({ error: "Erro ao cadastrar trabalhador." });
  }
});

workersModule.patch("/:id", requireRole("gerente", "porteiro"), async (req, res) => {
  const b = req.body as Record<string, unknown>;
  try {
    const r = await pool.query(
      `UPDATE workers SET
         name = COALESCE($2, name), cpf = COALESCE($3, cpf), phone = COALESCE($4, phone),
         area = COALESCE($5, area), sector = COALESCE($6, sector), job = COALESCE($7, job),
         daily = COALESCE($8, daily), overtime_hourly = COALESCE($9, overtime_hourly),
         pix = COALESCE($10, pix), pix_type = COALESCE($11, pix_type),
         bank = COALESCE($12, bank), pix_holder = COALESCE($13, pix_holder),
         active = COALESCE($14, active), notes = COALESCE($15, notes)
       WHERE id = $1 OR code = $1
       RETURNING *`,
      [
        req.params.id,
        str2(b.name), str2(b.cpf), str2(b.phone), str2(b.area), str2(b.sector), str2(b.job),
        b.daily !== undefined ? num(b.daily) : null,
        b.overtimeHourly !== undefined ? num(b.overtimeHourly) : null,
        str2(b.pix), str2(b.pixType), str2(b.bank), str2(b.pixHolder),
        b.active !== undefined ? Boolean(b.active) : null,
        str2(b.notes),
      ],
    );
    if (r.rowCount === 0) {
      res.status(404).json({ error: "Trabalhador não encontrado." });
      return;
    }
    res.json({ worker: rowToWorker(r.rows[0]) });
  } catch (e) {
    console.error("[workers/update]", (e as Error).message);
    res.status(500).json({ error: "Erro ao atualizar trabalhador." });
  }
});

// ---------- helpers ----------
function str(v: unknown): string {
  return v === undefined || v === null ? "" : String(v).trim();
}
function str2(v: unknown): string | null {
  return v === undefined ? null : str(v);
}
function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
function rowToWorker(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    code: row.code as string,
    name: row.name as string,
    cpf: row.cpf as string,
    phone: row.phone as string,
    area: row.area as string,
    sector: row.sector as string,
    job: row.job as string,
    daily: Number(row.daily),
    overtimeHourly: Number(row.overtime_hourly),
    pix: (row.pix as string) || undefined,
    pixType: (row.pix_type as string) || undefined,
    bank: (row.bank as string) || undefined,
    pixHolder: (row.pix_holder as string) || undefined,
    active: row.active as boolean,
    notes: (row.notes as string) || undefined,
    createdAt: row.created_at as string,
  };
}
