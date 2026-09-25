import { Router } from "express";
import { pool } from "../../db/pool.js";
import { requireAuth, requireRole, type AuthedRequest } from "../../http/middleware.js";

export const paymentsModule = Router();
paymentsModule.use(requireAuth);

const METHODS = ["Pix", "Dinheiro", "Outro"] as const;
type Method = (typeof METHODS)[number];

function rowToPayment(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    workerId: row.worker_id as string,
    recordIds: Array.isArray(row.record_ids) ? (row.record_ids as string[]) : [],
    amount: Number(row.amount),
    method: row.method as Method,
    status: row.status as string,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : undefined,
    createdAt: row.created_at as string,
    paidAt: (row.paid_at as string) || undefined,
    approvedAt: (row.approved_at as string) || undefined,
    approvedBy: (row.approved_by as string) || undefined,
    proof: (row.proof as string) || undefined,
    note: (row.note as string) || undefined,
  };
}

paymentsModule.get("/", async (req, res) => {
  const { status, workerId } = req.query as Record<string, string | undefined>;
  const params: unknown[] = [];
  const where: string[] = [];
  if (status) { params.push(status); where.push(`status = $${params.length}`); }
  if (workerId) { params.push(workerId); where.push(`worker_id = $${params.length}`); }
  const r = await pool.query(
    `SELECT * FROM payments ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY created_at DESC LIMIT 2000`,
    params,
  );
  res.json({ payments: r.rows.map(rowToPayment) });
});

paymentsModule.get("/:id", async (req, res) => {
  const r = await pool.query("SELECT * FROM payments WHERE id = $1", [req.params.id]);
  if (!r.rows[0]) {
    res.status(404).json({ error: "Pagamento não encontrado." });
    return;
  }
  res.json({ payment: rowToPayment(r.rows[0]) });
});

// POST — cria pagamento agrupando diárias confirmadas do trabalhador
paymentsModule.post("/", requireRole("financeiro", "gerente"), async (req, res) => {
  const b = req.body as { workerId?: string; recordIds?: string[]; amount?: number; method?: string; dueDate?: string; note?: string };
  const workerId = String(b.workerId || "");
  const recordIds = Array.isArray(b.recordIds) ? b.recordIds.map(String) : [];
  const method = (b.method || "Pix") as Method;
  if (!workerId || recordIds.length === 0) {
    res.status(400).json({ error: "Informe trabalhador e ao menos uma diária." });
    return;
  }
  if (!METHODS.includes(method)) {
    res.status(400).json({ error: "Método inválido." });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Valida diárias e trava (FOR UPDATE) para evitar pagamento duplicado
    const rec = await client.query(
      `SELECT id, total_value FROM records
       WHERE id = ANY($1::text[]) AND worker_id = $2 AND status = 'confirmada' AND payment_status = 'pending'
       FOR UPDATE`,
      [recordIds, workerId],
    );
    if (rec.rows.length !== recordIds.length) {
      await client.query("ROLLBACK");
      res.status(409).json({ error: "Há diárias inválidas, não confirmadas ou já pagas na seleção." });
      return;
    }
    const amount = Number(b.amount ?? rec.rows.reduce((s, r) => s + Number(r.total_value), 0));
    const id = `pay_${crypto.randomUUID()}`;
    await client.query(
      `INSERT INTO payments (id, worker_id, record_ids, amount, method, status, due_date, note)
       VALUES ($1,$2,$3::jsonb,$4,$5,'pending',$6,$7)`,
      [id, workerId, JSON.stringify(recordIds), amount, method, b.dueDate || null, b.note || null],
    );
    await client.query("COMMIT");
    const created = await client.query("SELECT * FROM payments WHERE id = $1", [id]);
    res.status(201).json({ payment: rowToPayment(created.rows[0]) });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[payments/create]", (e as Error).message);
    res.status(500).json({ error: "Erro ao criar pagamento." });
  } finally {
    client.release();
  }
});

// POST /:id/approve — aprova e marca diárias como pagas (transação)
paymentsModule.post("/:id/approve", requireRole("financeiro", "gerente"), async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const pay = await client.query(`SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [req.params.id]);
    const p = pay.rows[0];
    if (!p) { await client.query("ROLLBACK"); res.status(404).json({ error: "Pagamento não encontrado." }); return; }
    if (p.status !== "pending") { await client.query("ROLLBACK"); res.status(409).json({ error: "Somente pagamentos pendentes podem ser aprovados." }); return; }

    await client.query(
      `UPDATE payments SET status='paid', paid_at=now(), approved_at=now(), approved_by=$2 WHERE id=$1`,
      [req.params.id, auth.username],
    );
    const recordIds = Array.isArray(p.record_ids) ? (p.record_ids as string[]) : [];
    if (recordIds.length > 0) {
      await client.query(
        `UPDATE records SET payment_status='paid', paid_at=now(), payment_method=$2 WHERE id = ANY($1::text[])`,
        [recordIds, String((req.body as { method?: string }).method || p.method)],
      );
    }
    await client.query("COMMIT");
    await pool.query(
      "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
      [auth.username, "Pagamento aprovado", `Pagamento ${req.params.id} aprovado (${recordIds.length} diárias)`, "success"],
    );
    const updated = await client.query("SELECT * FROM payments WHERE id = $1", [req.params.id]);
    res.json({ payment: rowToPayment(updated.rows[0]) });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[payments/approve]", (e as Error).message);
    res.status(500).json({ error: "Erro ao aprovar pagamento." });
  } finally {
    client.release();
  }
});

// POST /:id/cancel
paymentsModule.post("/:id/cancel", requireRole("financeiro", "gerente"), async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  const client = await pool.query ? await pool.connect() : null;
  if (!client) { res.status(500).json({ error: "Erro interno." }); return; }
  try {
    await client.query("BEGIN");
    const pay = await client.query(`SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [req.params.id]);
    const p = pay.rows[0];
    if (!p) { await client.query("ROLLBACK"); res.status(404).json({ error: "Pagamento não encontrado." }); return; }
    if (p.status === "paid") {
      await client.query("ROLLBACK");
      res.status(409).json({ error: "Pagamento já concluído não pode ser cancelado." });
      return;
    }
    await client.query(`UPDATE payments SET status='cancelled' WHERE id=$1`, [req.params.id]);
    await client.query("COMMIT");
    await pool.query(
      "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
      [auth.username, "Pagamento cancelado", `Pagamento ${req.params.id} cancelado`, "danger"],
    );
    res.json({ ok: true });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[payments/cancel]", (e as Error).message);
    res.status(500).json({ error: "Erro ao cancelar pagamento." });
  } finally {
    client.release();
  }
});
