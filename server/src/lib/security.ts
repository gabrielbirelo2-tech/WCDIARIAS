import { randomBytes, pbkdf2Sync, createHash, timingSafeEqual } from "node:crypto";

/**
 * Segurança do back-end — compatível com o formato do cliente:
 * pbkdf2$<iterações>$<salt hex>$<hash hex> (SHA-256, 256 bits derivados).
 * Aceita também legados: sha256 hex de 64 chars e texto puro (migrados no 1º login).
 */
const ITERATIONS = 150000;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");
  return `pbkdf2$${ITERATIONS}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function looksHashed(stored: string): boolean {
  return /^pbkdf2\$\d+\$/.test(stored) || /^[0-9a-f]{64}$/.test(stored);
}

export function verifyPassword(stored: string, provided: string): boolean {
  try {
    if (stored.startsWith("pbkdf2$")) {
      const [, iterStr, saltHex, hashHex] = stored.split("$");
      const derived = pbkdf2Sync(provided, Buffer.from(saltHex, "hex"), Number(iterStr), 32, "sha256");
      const expected = Buffer.from(hashHex, "hex");
      return derived.length === expected.length && timingSafeEqual(derived, expected);
    }
    if (/^[0-9a-f]{64}$/.test(stored)) {
      // Legado: sha256 simples
      const digest = createHash("sha256").update(provided).digest("hex");
      return digest === stored;
    }
    // Texto puro (legado)
    return stored === provided;
  } catch {
    return false;
  }
}

export function needsRehash(stored: string): boolean {
  return !stored.startsWith(`pbkdf2$${ITERATIONS}$`);
}

// ---------- Sessão assinada (HMAC-SHA256, sem dependências) ----------

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(s: string): Buffer {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}
function hmac(payload: string, secret: string): string {
  return createHash("sha256").update(payload + "." + secret).digest("base64url");
}

export interface SessionPayload {
  username: string;
  role: string;
  iat: number;
  exp: number;
}

export function createSessionToken(username: string, role: string, ttlMs: number, secret: string): string {
  const now = Date.now();
  const payload: SessionPayload = { username, role, iat: now, exp: now + ttlMs };
  const body = b64url(Buffer.from(JSON.stringify(payload), "utf8"));
  return `W1.${body}.${hmac(body, secret)}`;
}

export function readSessionToken(token: string, secret: string): SessionPayload | null {
  try {
    const [v, body, sig] = token.split(".");
    if (v !== "W1" || !body || !sig) return null;
    const expected = hmac(body, secret);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(b64urlDecode(body).toString("utf8")) as SessionPayload;
    if (typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
