import { Router } from "express";
import { pool } from "../../db/pool.js";
import { config } from "../../config.js";
import { hashPassword, verifyPassword, needsRehash, createSessionToken } from "../../lib/security.js";
import {
  loginRateLimit, registerLoginFailure, clearLoginFailures, requireAuth, type AuthedRequest,
} from "../../http/middleware.js";

export const authModule = Router();

/** Converte linha do banco → objeto User do cliente. */
export function rowToUser(row: {
  username: string; name: string; role: string; unit: string; permissions: unknown; active: boolean;
}) {
  return {
    username: row.username,
    name: row.name,
    role: row.role,
    unit: row.unit,
    permissions: Array.isArray(row.permissions) ? (row.permissions as string[]) : [],
    active: row.active,
  };
}

authModule.post("/login", loginRateLimit, async (req, res) => {
  const username = String((req.body as { username?: string }).username || "").trim().toLowerCase();
  const pass = String((req.body as { pass?: string }).pass || "");
  if (!username || !pass) {
    res.status(400).json({ error: "Informe usuário e senha." });
    return;
  }

  try {
    const result = await pool.query(
      "SELECT username, name, role, unit, permissions, pass_hash, active FROM users WHERE username = $1",
      [username],
    );
    const row = result.rows[0];
    const ok = !!row && row.active && verifyPassword(row.pass_hash, pass);
    if (!row || !ok) {
      // Conta falha mesmo com usuário inexistente (evita sonda de usernames).
      registerLoginFailure(req);
      res.status(401).json({ error: "Usuário ou senha inválidos." });
      return;
    }

    clearLoginFailures(req);
    if (needsRehash(row.pass_hash)) {
      await pool.query("UPDATE users SET pass_hash = $1 WHERE username = $2", [hashPassword(pass), username]);
    }

    const token = createSessionToken(row.username, row.role, config.auth.ttlMs, config.auth.secret);
    res.json({
      token,
      user: rowToUser(row),
      expiresAt: Date.now() + config.auth.ttlMs,
    });
  } catch (e) {
    console.error("[auth/login]", (e as Error).message);
    res.status(500).json({ error: "Erro interno no login." });
  }
});

authModule.get("/me", requireAuth, (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  res.json({ username: auth.username, role: auth.role });
});

authModule.post("/logout", requireAuth, (_req, res) => {
  // Token é stateless; o cliente apenas descarta. Endpoint para simetria.
  res.json({ ok: true });
});

// POST /change-own-password — usuário logado troca a própria senha (exige a atual).
authModule.post("/change-own-password", requireAuth, async (req, res) => {
  const auth = (req as AuthedRequest).auth!;
  const b = (req.body ?? {}) as { current?: string; next?: string };
  const current = String(b.current ?? "");
  const next = String(b.next ?? "");
  if (!current || !next) {
    res.status(400).json({ error: "Informe a senha atual e a nova senha." });
    return;
  }
  if (next.length < 6) {
    res.status(400).json({ error: "A nova senha deve ter pelo menos 6 caracteres." });
    return;
  }
  if (next === current) {
    res.status(400).json({ error: "A nova senha deve ser diferente da atual." });
    return;
  }
  try {
    const r = await pool.query("SELECT pass_hash FROM users WHERE username = $1", [auth.username]);
    const row = r.rows[0];
    if (!row || !verifyPassword(row.pass_hash, current)) {
      res.status(401).json({ error: "A senha atual está incorreta." });
      return;
    }
    await pool.query("UPDATE users SET pass_hash = $1 WHERE username = $2", [hashPassword(next), auth.username]);
    await pool.query(
      "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
      [auth.username, "Senha Alterada", `${auth.username} alterou a própria senha.`, "warning"],
    );
    res.json({ ok: true });
  } catch (e) {
    console.error("[auth/change-own-password]", (e as Error).message);
    res.status(500).json({ error: "Erro ao trocar a senha." });
  }
});
