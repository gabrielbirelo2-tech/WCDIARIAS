// Teste da sincronização total: push em lote → pull → verifica → exclusão
// SEGURANÇA: senha do admin vem do ambiente (TEST_ADMIN_PASS/SEED_ADMIN_PASS).
const BASE = "http://localhost:8082";
const ADMIN_PASS = process.env.TEST_ADMIN_PASS || process.env.SEED_ADMIN_PASS || "";
if (!ADMIN_PASS) {
  console.error("Defina TEST_ADMIN_PASS (ou SEED_ADMIN_PASS) com a senha real do admin para rodar este teste.");
  process.exit(1);
}
let pass = 0, fail = 0;
const check = (n, c, e = "") => { if (c) { pass++; console.log(`  PASS ${n}`); } else { fail++; console.log(`  FAIL ${n} ${e}`); } };
async function api(method, path, body, token) {
  const r = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}

const login = await api("POST", "/api/auth/login", { username: "admin", pass: ADMIN_PASS });
check("login admin", login.status === 200);
const T = login.json.token;
const RUN = Date.now().toString(36);

// PUSH: 1 trabalhador + 1 diária (com IDs gerados no cliente, como o app faz)
const worker = { id: `W-${RUN}`, code: `WC9${RUN.slice(-3)}`, name: `Sync Teste ${RUN}`, cpf: "11122233344", phone: "11999998888", area: "Teste", sector: "Sync", job: "Operador", daily: 100, overtimeHourly: 15, pix: "11999998888", pixType: "Telefone", active: true, createdAt: new Date().toISOString() };
const record = { id: `REC-2026-${RUN}`, workerId: worker.id, collaboratorName: worker.name, collaboratorDoc: "11122233344", date: new Date().toISOString().slice(0, 10), shift: "diurno", sector: "Sync", dailyBaseSecondary: 100, dailyExtraSecondary: 25, totalValue: 125, status: "pendente", createdAt: new Date().toISOString() };

const pw = await api("PUT", "/api/sync/workers", [worker], T);
check("push trabalhador (upsert)", pw.status === 200 && pw.json?.count === 1, JSON.stringify(pw.json));
const pr = await api("PUT", "/api/sync/records", [record], T);
check("push diária (upsert)", pr.status === 200 && pr.json?.count === 1, JSON.stringify(pr.json));

// UPSERT de novo (mesmo id, valor alterado) — não pode duplicar
record.dailyExtraSecondary = 50; record.totalValue = 150;
const pr2 = await api("PUT", "/api/sync/records", [record], T);
check("push repetido atualiza (não duplica)", pr2.status === 200);

// PULL: tudo presente e atualizado
const all = await api("GET", "/api/sync/all", null, T);
const w = all.json?.workers?.find((x) => x.id === worker.id);
const r = all.json?.records?.find((x) => x.id === record.id);
check("pull traz trabalhador sincronizado", !!w && w.name === worker.name, JSON.stringify(w?.name));
check("pull traz diária atualizada (150)", !!r && r.totalValue === 150 && r.dailyExtraSecondary === 50, JSON.stringify(r?.totalValue));
check("pull traz settings", typeof all.json?.settings === "object" || all.json?.settings === null);

// PATCH direto (ciclo do app: correção reenviada pra pendente)
const patch = await api("PATCH", `/api/records/${record.id}`, { status: "confirmada", totalValue: 150, dailyBaseSecondary: 100, dailyExtraSecondary: 50 }, T);
check("patch atualiza status/valores", patch.status === 200 && patch.json?.record?.status === "confirmada", JSON.stringify(patch.json?.record?.status));

// DELETE (soft delete → cancelada)
const del = await api("DELETE", `/api/records/${record.id}`, null, T);
check("delete (soft) OK", del.status === 200);
const all2 = await api("GET", "/api/sync/all", null, T);
const r2 = all2.json?.records?.find((x) => x.id === record.id);
check("após delete, registro fica cancelado no servidor", !!r2 && r2.status === "cancelada", JSON.stringify(r2?.status));

// Settings
const st = await api("PUT", "/api/sync/settings", { name: "W&C Alimentos", defaultDaily: 110 }, T);
check("push settings", st.status === 200);

console.log(`\n=== SYNC: ${pass} PASS / ${fail} FAIL ===`);
process.exit(fail > 0 ? 1 : 0);
