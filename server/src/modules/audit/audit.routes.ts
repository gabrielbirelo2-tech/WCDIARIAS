import { Router } from "express";
import { pool } from "../../db/pool.js";
import { requireAuth, requireRole } from "../../http/middleware.js";

export const auditModule = Router();
auditModule.use(requireAuth, requireRole("gerente"));

auditModule.get("/", async (req, res) => {
  const { limit, before } = req.query as Record<string, string | undefined>;
  const max = Math.min(Math.max(Number(limit || 100), 1), 500);
  const params: unknown[] = [max];
  let sql = "SELECT id, timestamp, user_name, action, details, type FROM audit_logs";
  if (before) {
    params.push(Number(before));
    sql += ` WHERE id < $${params.length}`;
  }
  sql += " ORDER BY id DESC LIMIT $1";
  const r = await pool.query(sql, params);
  res.json({
    logs: r.rows.map((row) => ({
      id: Number(row.id),
      timestamp: row.timestamp as string,
      userName: row.user_name as string,
      action: row.action as string,
      details: row.details as string,
      type: row.type as string,
    })),
    nextBefore: r.rows.length === max ? Number(r.rows[r.rows.length - 1].id) : null,
  });
});

/** Registra um log de auditoria (usado por todos os módulos). */
export async function logAudit(userName: string, action: string, details: string, type: string): Promise<void> {
  await pool.query(
    "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
    [userName, action, details, type],
  );
}
