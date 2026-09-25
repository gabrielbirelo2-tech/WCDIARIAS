import pg from "pg";

const { Pool } = pg;

/**
 * Pool de conexões com o PostgreSQL.
 * Em desenvolvimento usa .env local; em produção (Docker) usa variáveis
 * injetadas pelo docker-compose. SSL só quando exigido pelo provedor.
 */
export const pool = new Pool({
  host: process.env.PGHOST || "localhost",
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || "wcdiarias",
  user: process.env.PGUSER || "wcdiarias",
  password: process.env.PGPASSWORD || "wcdiarias",
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 8000,
});

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return pool.query<T>(sql, params as unknown[]);
}

export async function closePool(): Promise<void> {
  await pool.end();
}
