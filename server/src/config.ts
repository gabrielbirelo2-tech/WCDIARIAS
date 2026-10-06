import { randomBytes } from "node:crypto";

function requiredSecret(): string {
  const v = process.env.AUTH_SECRET;
  if (v && v.length >= 16) return v;
  if (v) {
    console.warn("[config] AUTH_SECRET curta; gere uma com: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");
    return v;
  }
  // Sem AUTH_SECRET, gera uma por processo (sessões não sobrevivem a restart).
  const gen = randomBytes(32).toString("hex");
  console.warn("[config] AUTH_SECRET ausente — gerando efêmera. Configure-a em produção.");
  return gen;
}

export const config = {
  port: Number(process.env.PORT || 8081),
  db: {
    host: process.env.PGHOST || "localhost",
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || "wcdiarias",
    user: process.env.PGUSER || "wcdiarias",
    password: process.env.PGPASSWORD || "wcdiarias",
  },
  auth: {
    secret: requiredSecret(),
    // Sessões de equipe operacional: 12h renováveis.
    ttlMs: Number(process.env.AUTH_TTL_MS || 12 * 60 * 60 * 1000),
    // PBKDF2 igual ao cliente (150k iterações, SHA-256).
    pbkdf2Iterations: 150000,
    // Login: 5 falhas por usuário em 15 minutos.
    rateLimitMax: 5,
    rateLimitWindowMs: 15 * 60 * 1000,
  },
  cors: {
    // Origens permitidas para o navegador; em dev, Vite roda em 5173.
    origins: (process.env.CORS_ORIGINS || "*").split(",").map((s) => s.trim()).filter(Boolean),
  },
  // WebAuthn (biometria): rpID = domínio que serve o site; origens = onde as
  // credenciais são válidas. Em dev: localhost:5173 (Vite com proxy /api).
  webauthn: {
    rpId: process.env.RP_ID || "localhost",
    rpName: "WC Diárias",
    origins: (process.env.WEBAUTHN_ORIGINS || "http://localhost:5173,http://localhost:8081,https://wcdiarias.joaobirelo.com")
      .split(",").map((s) => s.trim()).filter(Boolean),
  },
} as const;
