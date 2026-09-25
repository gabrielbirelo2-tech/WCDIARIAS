import { createApp } from "./http/app.js";
import { config } from "./config.js";
import { migrate } from "./db/migrate.js";
import { pool, closePool } from "./db/pool.js";

async function main(): Promise<void> {
  try {
    await pool.query("SELECT 1");
    console.log("[db] Conectado ao PostgreSQL.");
  } catch (e) {
    console.error("[db] Falha ao conectar no PostgreSQL:", (e as Error).message);
    process.exit(1);
  }
  try {
    await migrate();
    console.log("[db] Schema garantido.");
  } catch (e) {
    console.error("[db] Falha na migração:", (e as Error).message);
    process.exit(1);
  }

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`[server] WC Diárias API em http://localhost:${config.port} (health: /health)`);
  });

  const shutdown = async () => {
    await closePool();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void main();
