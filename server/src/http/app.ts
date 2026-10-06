import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { config } from "../config.js";
import { authModule } from "../modules/auth/auth.routes.js";
import { usersModule } from "../modules/users/users.routes.js";
import { workersModule } from "../modules/workers/workers.routes.js";
import { recordsModule } from "../modules/records/records.routes.js";
import { operationsModule } from "../modules/operations/operations.routes.js";
import { paymentsModule } from "../modules/payments/payments.routes.js";
import { auditModule } from "../modules/audit/audit.routes.js";
import { syncModule } from "../modules/sync/sync.routes.js";
import { webauthnModule } from "../modules/webauthn/webauthn.routes.js";
import { closePool } from "../db/pool.js";

export function createApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));

  // CORS restrito por lista de origens (CORS_ORIGINS="https://a,https://b")
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin || "";
    const allowAll = config.cors.origins.includes("*");
    if (allowAll || (origin && config.cors.origins.includes(origin))) {
      res.setHeader("Access-Control-Allow-Origin", allowAll ? "*" : origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  const health = (_req: express.Request, res: express.Response) => {
    res.json({ ok: true, service: "wc-diarias-server", version: "1.0.0" });
  };
  app.get("/health", health);
  app.get("/api/health", health);

  app.use("/api/auth", authModule);
  app.use("/api/users", usersModule);
  app.use("/api/workers", workersModule);
  app.use("/api/records", recordsModule);
  app.use("/api/operations", operationsModule);
  app.use("/api/payments", paymentsModule);
  app.use("/api/audit", auditModule);
  app.use("/api/sync", syncModule);
  app.use("/api/webauthn", webauthnModule);

  // 404 JSON
  app.use((_req, res) => res.status(404).json({ error: "Rota não encontrada." }));

  // Tratamento de erros
  app.use((err: Error & { status?: number; type?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err.type === "entity.parse.failed" || err.type === "entity.too.large") {
      res.status(400).json({ error: "Payload inválido ou muito grande." });
      return;
    }
    console.error("[erro]", err.message);
    res.status(500).json({ error: "Erro interno." });
  });

  // Encerramento gracioso
  const shutdown = async () => {
    await closePool();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  return app;
}
