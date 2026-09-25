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
