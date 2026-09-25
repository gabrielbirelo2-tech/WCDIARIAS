import type { Request, Response, NextFunction } from "express";
import { config } from "../config.js";
import { readSessionToken } from "../lib/security.js";

/** Estende Request com o usuário autenticado (quando houver). */
export interface AuthedRequest extends Request {
  auth?: { username: string; role: string };
}

// ---------- Rate limit simples em memória (login) ----------
const attempts = new Map<string, { count: number; resetAt: number }>();

export function loginRateLimit(req: Request, res: Response, next: NextFunction): void {
  const username = String((req.body as { username?: string })?.username || "").toLowerCase();
  const ip = req.ip || "?";
  const key = `${ip}:${username}`;
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.resetAt > now && entry.count >= config.auth.rateLimitMax) {
    const mins = Math.ceil((entry.resetAt - now) / 60000);
    res.status(429).json({ error: `Muitas tentativas. Tente novamente em ${mins} min.` });
    return;
  }
  if (!entry || entry.resetAt <= now) attempts.set(key, { count: 0, resetAt: now + config.auth.rateLimitWindowMs });
  (req as Request & { __rateKey?: string }).__rateKey = key;
  next();
}

export function registerLoginFailure(req: Request): void {
  const key = (req as Request & { __rateKey?: string }).__rateKey;
  if (!key) return;
  const entry = attempts.get(key)!;
  entry.count += 1;
}

export function clearLoginFailures(req: Request): void {
  const key = (req as Request & { __rateKey?: string }).__rateKey;
  if (key) attempts.delete(key);
}

// ---------- Guarda de autenticação ----------

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const payload = token ? readSessionToken(token, config.auth.secret) : null;
  if (!payload) {
    res.status(401).json({ error: "Sessão inválida ou expirada. Faça login novamente." });
    return;
  }
  req.auth = { username: payload.username, role: payload.role };
  next();
}

/** Restringe a papéis específicos; admin sempre passa. */
export function requireRole(...roles: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: "Não autenticado." });
      return;
    }
    if (req.auth.role !== "admin" && !roles.includes(req.auth.role)) {
      res.status(403).json({ error: "Sem permissão para esta ação." });
      return;
    }
    next();
  };
}
