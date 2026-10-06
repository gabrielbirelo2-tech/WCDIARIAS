import { Router, type Request, type Response } from "express";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
} from "@simplewebauthn/server";
import { pool } from "../../db/pool.js";
import { config } from "../../config.js";
import { createSessionToken } from "../../lib/security.js";
import { requireAuth, loginRateLimit, registerLoginFailure, clearLoginFailures, type AuthedRequest } from "../../http/middleware.js";

export const webauthnModule = Router();

const rpID = () => config.webauthn.rpId;
const rpName = () => config.webauthn.rpName;
const origins = () => config.webauthn.origins;

/** Guarda temporariamente os challenges (em memória, expiram em 2 min). */
const challenges = new Map<string, { value: string; kind: "register" | "login"; at: number }>();
function setChallenge(key: string, kind: "register" | "login", value: string): void {
  // limpeza de expirados
  const now = Date.now();
  for (const [k, v] of challenges) if (now - v.at > 120_000) challenges.delete(k);
  challenges.set(key, { value, kind, at: now });
}
function takeChallenge(key: string): { value: string; kind: "register" | "login" } | null {
  const c = challenges.get(key);
  if (!c) return null;
  challenges.delete(key);
  if (Date.now() - c.at > 120_000) return null;
  return { value: c.value, kind: c.kind };
}

function base64urlToBuffer(value: string): Buffer {
  const pad = value.length % 4 === 0 ? "" : "=".repeat(4 - (value.length % 4));
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

/* ------------------------------------------------------------------ */
/* REGISTRO: usuário LOGADO adiciona a biometria DELE ao DELE perfil   */
/* ------------------------------------------------------------------ */

webauthnModule.get("/register/options", requireAuth, async (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth!;
  const username = auth.username;
  try {
    const existing = await pool.query("SELECT id FROM webauthn_credentials WHERE username = $1", [username]);
    const options = await generateRegistrationOptions({
      rpName: rpName(),
      rpID: rpID(),
      userID: new TextEncoder().encode(username),
      userName: username,
      attestationType: "none",
      excludeCredentials: existing.rows.map((r) => ({ id: String(r.id) })),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "required",
      },
    });
    setChallenge(`reg:${username}`, "register", options.challenge);
    res.json(options);
  } catch (e) {
    console.error("[webauthn/register-options]", (e as Error).message);
    res.status(500).json({ error: "Erro ao gerar opções de biometria." });
  }
});

webauthnModule.post("/register/verify", requireAuth, async (req: Request, res: Response) => {
  const auth = (req as AuthedRequest).auth!;
  const username = auth.username;
  const body = req.body as { credential?: unknown; device?: string };
  const challenge = takeChallenge(`reg:${username}`);
  if (!challenge) {
    res.status(400).json({ error: "Registro expirado — tente novamente." });
    return;
  }
  try {
    const verification = await verifyRegistrationResponse({
      response: body.credential as never,
      expectedChallenge: challenge.value,
      expectedOrigin: origins(),
      expectedRPID: rpID(),
      requireUserVerification: true,
    });
    if (!verification.verified || !verification.registrationInfo) {
      res.status(400).json({ error: "Biometria não validada pelo aparelho." });
      return;
    }
    const { credential } = verification.registrationInfo;
    const device = String(body.device || "Aparelho").slice(0, 60);
    await pool.query(
      `INSERT INTO webauthn_credentials (id, username, public_key, counter, transports, device)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET public_key = $3, counter = $4, transports = $5, device = $6`,
      [credential.id, username, Buffer.from(credential.publicKey).toString("base64"), credential.counter, (credential.transports || []).join(","), device],
    );
    await pool.query(
      "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
      [username, "Biometria Vinculada", `${username} vinculou biometria (digital/Face ID) ao próprio login (${device}).`, "warning"],
    );
    res.json({ ok: true });
  } catch (e) {
    console.error("[webauthn/register-verify]", (e as Error).message);
    res.status(400).json({ error: "Falha ao validar o registro biométrico." });
  }
});

/* ------------------------------------------------------------------ */
/* LOGIN: entrada com biometria — gera o desafio                       */
/* ------------------------------------------------------------------ */

webauthnModule.post("/login/options", loginRateLimit, async (req: Request, res: Response) => {
  const username = String((req.body as { username?: string }).username || "").trim().toLowerCase();
  if (!username) {
    res.status(400).json({ error: "Informe o usuário (e-mail) para usar a biometria." });
    return;
  }
  try {
    const creds = await pool.query(
      "SELECT id, transports FROM webauthn_credentials WHERE username = $1",
      [username],
    );
    if (creds.rowCount === 0) {
      // Mesmo formato de erro para usuário sem biometria (não vaza existência).
      res.status(404).json({ error: "Nenhuma biometria vinculada a este usuário neste servidor." });
      return;
    }
    const options = await generateAuthenticationOptions({
      rpID: rpID(),
      userVerification: "required",
      allowCredentials: creds.rows.map((r) => ({
        id: String(r.id),
        transports: String(r.transports || "").split(",").filter(Boolean) as never,
      })),
    });
    setChallenge(`login:${username}`, "login", options.challenge);
    res.json(options);
  } catch (e) {
    console.error("[webauthn/login-options]", (e as Error).message);
    res.status(500).json({ error: "Erro ao iniciar login biométrico." });
  }
});

webauthnModule.post("/login/verify", async (req: Request, res: Response) => {
  const body = req.body as { username?: string; credential?: AuthenticationResponseJSON };
  const username = String(body.username || "").trim().toLowerCase();
  if (!username || !body.credential) {
    res.status(400).json({ error: "Dados incompletos do login biométrico." });
    return;
  }
  const challenge = takeChallenge(`login:${username}`);
  if (!challenge) {
    res.status(400).json({ error: "Desafio expirado — tente novamente." });
    return;
  }
  try {
    const r = await pool.query("SELECT id, public_key, counter FROM webauthn_credentials WHERE username = $1", [username]);
    const cred = r.rows.find((row) => row.id === body.credential!.id);
    if (!cred) {
      registerLoginFailure(req);
      res.status(401).json({ error: "Biometria não reconhecida para este usuário." });
      return;
    }
    const verification = await verifyAuthenticationResponse({
      response: body.credential,
      expectedChallenge: challenge.value,
      expectedOrigin: origins(),
      expectedRPID: rpID(),
      requireUserVerification: true,
      credential: {
        id: cred.id,
        publicKey: Buffer.from(String(cred.public_key), "base64"),
        counter: Number(cred.counter),
        transports: [] as never,
      },
    });
    if (!verification.verified) {
      registerLoginFailure(req);
      res.status(401).json({ error: "Biometria não validada." });
      return;
    }
    await pool.query("UPDATE webauthn_credentials SET counter = $1 WHERE id = $2", [verification.authenticationInfo.newCounter, cred.id]);

    const user = await pool.query("SELECT username, name, role, unit, permissions, active FROM users WHERE username = $1", [username]);
    const row = user.rows[0];
    if (!row || row.active === false) {
      res.status(401).json({ error: "Usuário inválido ou desativado." });
      return;
    }
    clearLoginFailures(req);
    const token = createSessionToken(row.username, row.role, config.auth.ttlMs, config.auth.secret);
    await pool.query(
      "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
      [row.username, "Login Efetuado", `${row.name} entrou com biometria (digital/Face ID).`, "success"],
    );
    res.json({
      token,
      user: { username: row.username, name: row.name, role: row.role, unit: row.unit, permissions: row.permissions ?? [], active: row.active },
      expiresAt: Date.now() + config.auth.ttlMs,
    });
  } catch (e) {
    console.error("[webauthn/login-verify]", (e as Error).message);
    res.status(500).json({ error: "Erro interno no login biométrico." });
  }
});

/* ------------------------------------------------------------------ */
/* Gestão: listar e remover biometrias do próprio usuário              */
/* ------------------------------------------------------------------ */

webauthnModule.get("/credentials", requireAuth, async (req: Request, res: Response) => {
  const username = (req as AuthedRequest).auth!.username;
  const rows = await pool.query(
    "SELECT id, device, transports, created_at FROM webauthn_credentials WHERE username = $1 ORDER BY created_at DESC",
    [username],
  );
  res.json({
    credentials: rows.rows.map((r) => ({
      id: String(r.id), device: r.device || "Aparelho", transports: r.transports || "", createdAt: r.created_at,
    })),
  });
});

webauthnModule.delete("/credentials/:id", requireAuth, async (req: Request, res: Response) => {
  const username = (req as AuthedRequest).auth!.username;
  const id = String(req.params.id || "");
  const del = await pool.query("DELETE FROM webauthn_credentials WHERE id = $1 AND username = $2", [id, username]);
  if (del.rowCount === 0) {
    res.status(404).json({ error: "Biometria não encontrada." });
    return;
  }
  await pool.query(
    "INSERT INTO audit_logs (user_name, action, details, type) VALUES ($1,$2,$3,$4)",
    [username, "Biometria Removida", `${username} removeu uma biometria do próprio login.`, "warning"],
  );
  res.json({ ok: true });
});
