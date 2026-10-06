import { pool, closePool } from "./pool.js";

/**
 * Migração inicial — espelha o modelo de dados do cliente WC Diárias:
 * users, workers, records (diárias), plans, payments, holidays, settings, audit_logs.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  username      TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','gerente','financeiro','porteiro')),
  unit          TEXT NOT NULL DEFAULT 'Unidade Principal',
  permissions   JSONB NOT NULL DEFAULT '[]'::jsonb,
  pass_hash     TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workers (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  cpf           TEXT NOT NULL DEFAULT '',
  phone         TEXT NOT NULL DEFAULT '',
  area          TEXT NOT NULL DEFAULT '',
  sector        TEXT NOT NULL DEFAULT '',
  job           TEXT NOT NULL DEFAULT '',
  daily         NUMERIC(10,2) NOT NULL DEFAULT 0,
  overtime_hourly NUMERIC(10,2) NOT NULL DEFAULT 0,
  pix           TEXT,
  pix_type      TEXT,
  bank          TEXT,
  pix_holder    TEXT,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_workers_sector ON workers(sector);
CREATE INDEX IF NOT EXISTS idx_workers_area ON workers(area);
CREATE INDEX IF NOT EXISTS idx_workers_active ON workers(active);

CREATE TABLE IF NOT EXISTS records (
  id             TEXT PRIMARY KEY,
  worker_id      TEXT REFERENCES workers(id),
  collaborator_name TEXT NOT NULL,
  collaborator_doc  TEXT NOT NULL DEFAULT '',
  date           DATE NOT NULL,
  shift          TEXT NOT NULL CHECK (shift IN ('diurno','noturno','integral')),
  sector         TEXT NOT NULL DEFAULT '',
  daily_base_secondary  NUMERIC(10,2) NOT NULL DEFAULT 0,
  daily_extra_secondary NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_value    NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes          TEXT,
  status         TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','confirmada','em_correcao','cancelada')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at   TIMESTAMPTZ,
  confirmed_by   TEXT,
  correction_reason TEXT,
  area           TEXT,
  presence       TEXT CHECK (presence IN ('inside','out')),
  entry_at       TIMESTAMPTZ,
  exit_at        TIMESTAMPTZ,
  overtime_minutes  INTEGER,
  overtime_value NUMERIC(10,2),
  payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending','paid')),
  paid_at        TIMESTAMPTZ,
  payment_method TEXT
);
CREATE INDEX IF NOT EXISTS idx_records_date ON records(date);
CREATE INDEX IF NOT EXISTS idx_records_status ON records(status);
CREATE INDEX IF NOT EXISTS idx_records_worker ON records(worker_id);
CREATE INDEX IF NOT EXISTS idx_records_pay_status ON records(payment_status);

CREATE TABLE IF NOT EXISTS plans (
  id         TEXT PRIMARY KEY,
  date       DATE NOT NULL,
  worker_id  TEXT REFERENCES workers(id),
  shift      TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','present','absent')),
  notes      TEXT
);
CREATE INDEX IF NOT EXISTS idx_plans_date ON plans(date);

CREATE TABLE IF NOT EXISTS payments (
  id          TEXT PRIMARY KEY,
  worker_id   TEXT NOT NULL REFERENCES workers(id),
  record_ids  JSONB NOT NULL DEFAULT '[]'::jsonb,
  amount      NUMERIC(10,2) NOT NULL,
  method      TEXT NOT NULL CHECK (method IN ('Pix','Dinheiro','Outro')),
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','cancelled')),
  due_date    DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at     TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  approved_by TEXT,
  proof       TEXT,
  note        TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_worker ON payments(worker_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

CREATE TABLE IF not EXISTS holidays (
  id        TEXT PRIMARY KEY,
  date      DATE NOT NULL,
  name      TEXT NOT NULL,
  multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS settings (
  id   INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  timestamp  TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_name  TEXT NOT NULL DEFAULT '',
  action     TEXT NOT NULL,
  details    TEXT NOT NULL DEFAULT '',
  type       TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info','success','warning','danger'))
);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp DESC);

-- Credenciais biométricas (WebAuthn/passkeys): digital e Face ID por usuário.
CREATE TABLE IF NOT EXISTS webauthn_credentials (
  id          TEXT PRIMARY KEY,        -- credential ID em base64url
  username    TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
  public_key  TEXT NOT NULL,           -- chave pública em base64
  counter     BIGINT NOT NULL DEFAULT 0,
  transports  TEXT,                    -- ex.: internal,hybrid
  device      TEXT,                    -- apelido do aparelho
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_webauthn_username ON webauthn_credentials(username);
`;

async function seedAdmin() {
  const { hashPassword } = await import("../lib/security.js");
  const username = (process.env.SEED_ADMIN_USER || "admin").toLowerCase();
  // Sem senha padrão no código: se SEED_ADMIN_PASS não vier do .env, o admin
  // inicial NÃO é criado (nunca existe conta com senha conhecida/publicada).
  const password = process.env.SEED_ADMIN_PASS || "";
  if (!password) {
    console.warn("[migrate] SEED_ADMIN_PASS ausente no .env — admin inicial NÃO criado.");
    return;
  }
  const existing = await pool.query("SELECT 1 FROM users WHERE username = $1", [username]);
  if (existing.rowCount === 0) {
    await pool.query(
      `INSERT INTO users (username, name, role, unit, permissions, pass_hash, active)
       VALUES ($1,$2,'admin',$3,'[]'::jsonb,$4,TRUE)
       ON CONFLICT (username) DO NOTHING`,
      [username, "Administrador", "Unidade Principal", hashPassword(password)],
    );
    console.log(`[migrate] Usuário admin semeado: ${username}`);
  }
}

export async function migrate(): Promise<void> {
  await pool.query(SCHEMA);
  await seedAdmin();
}

// Execução direta: node dist/db/migrate.js ou tsx src/db/migrate.ts
if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("migrate.ts")) {
  migrate()
    .then(() => console.log("[migrate] Schema aplicado com sucesso."))
    .then(closePool)
    .catch((e) => {
      console.error("[migrate] Falhou:", e.message);
      return closePool().then(() => process.exit(1));
    });
}
