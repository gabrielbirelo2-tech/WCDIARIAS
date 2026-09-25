import { Router } from "express";
import { pool } from "../../db/pool.js";
import { hashPassword } from "../../lib/security.js";
import { requireAuth, requireRole, type AuthedRequest } from "../../http/middleware.js";
import { rowToUser } from "../auth/auth.routes.js";

export const usersModule = Router();
usersModule.use(requireAuth);

const ROLES = ["admin", "gerente", "financeiro", "porteiro"] as const;

usersModule.get("/", requireRole("gerente"), async (_req, res) => {
  const result = await pool.query("SELECT username, name, role, unit, permissions, active FROM users ORDER BY username");
  res.json({ users: result.rows.map(rowToUser) });
});

usersModule.post("/", requireRole(), async (req, res) => {
  const b = req.body as {
    username?: string; name?: string; role?: string; unit?: string; password?: string; permissions?: string[];
  };
  const username = String(b.username || "").trim().toLowerCase();
  const name = String(b.name || "").trim();
  const role = String(b.role || "").toLowerCase();
  const password = String(b.password || "");
  const unit = String(b.unit || "Unidade Principal").trim();

  if (!username || !name || !password) {
    res.status(400).json({ error: "Informe usuário, nome e senha." });
    return;
  }
  if (!ROLES.includes(role as (typeof ROLES)[number])) {
    res.status(400).json({ error: "Papel inválido." });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres." });
    return;
  }

  try {
    const dup = await pool.query("SELECT 1 FROM users WHERE username = $1", [username]);
    if (dup.rowCount! > 0) {
      res.status(409).json({ error: "Já existe um usuário com este login." });
      return;
    }
    await pool.query(
      `INSERT INTO users (username, name, role, unit, permissions, pass_hash, active)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,TRUE)`,
      [username, name, role, unit, JSON.stringify(b.permissions ?? []), hashPassword(password)],
    );
    res.status(201).json({ ok: true, username });
  } catch (e) {
    console.error("[users/create]", (e as Error).message);
    res.status(500).json({ error: "Erro ao criar usuário." });
  }
});

usersModule.patch("/:username", requireRole("gerente"), async (req, res) => {
  const username = String(req.params.username || "").toLowerCase();
  const b = req.body as {
    name?: string; role?: string; unit?: string; password?: string; permissions?: string[]; active?: boolean;
  };

  try {
    const cur = await pool.query("SELECT 1 FROM users WHERE username = $1", [username]);
    if (cur.rowCount === 0) {
      res.status(404).json({ error: "Usuário não encontrado." });
      return;
    }
    if (b.role !== undefined && !ROLES.includes(b.role as (typeof ROLES)[number])) {
      res.status(400).json({ error: "Papel inválido." });
      return;
    }
    if (b.password !== undefined && (typeof b.password !== "string" || b.password.length < 6)) {
      res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres." });
      return;
    }

    await pool.query(
      `UPDATE users SET
         name = COALESCE($2, name),
         role = COALESCE($3, role),
         unit = COALESCE($4, unit),
         permissions = COALESCE($5::jsonb, permissions),
         pass_hash = CASE WHEN $6::text IS NOT NULL THEN $7 ELSE pass_hash END,
         active = COALESCE($8, active)
       WHERE username = $1`,
      [
        username,
        b.name ?? null,
        b.role ?? null,
        b.unit ?? null,
        b.permissions !== undefined ? JSON.stringify(b.permissions) : null,
        b.password !== undefined ? "set" : null,
        b.password !== undefined ? hashPassword(b.password) : null,
        b.active ?? null,
      ],
    );
    res.json({ ok: true });
  } catch (e) {
    console.error("[users/update]", (e as Error).message);
    res.status(500).json({ error: "Erro ao atualizar usuário." });
  }
});

usersModule.delete("/:username", requireRole("gerente"), async (req, res) => {
  const username = String(req.params.username || "").toLowerCase();
  const auth = (req as AuthedRequest).auth!;
  if (username === auth.username) {
    res.status(400).json({ error: "Você não pode desativar a si mesmo." });
    return;
  }
  try {
    const r = await pool.query("UPDATE users SET active = FALSE WHERE username = $1", [username]);
    if (r.rowCount === 0) {
      res.status(404).json({ error: "Usuário não encontrado." });
      return;
    }
    res.json({ ok: true, note: "Usuário desativado (soft delete)." });
  } catch (e) {
    console.error("[users/delete]", (e as Error).message);
    res.status(500).json({ error: "Erro ao desativar usuário." });
  }
});
