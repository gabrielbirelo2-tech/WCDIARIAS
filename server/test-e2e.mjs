// Teste end-to-end da API WC Diárias — cobre o fluxo real da equipe.
// SEGURANÇA: a senha do admin NÃO fica no código; vem do .env (TEST_ADMIN_PASS)
// ou da variável de ambiente da sessão. Sem ela, o teste aborta no login.
const RUN = Date.now().toString(36); // torna o teste re-executável
const BASE = "http://localhost:8082";
const ADMIN_PASS = process.env.TEST_ADMIN_PASS || process.env.SEED_ADMIN_PASS || "";
if (!ADMIN_PASS) {
  console.error("Defina TEST_ADMIN_PASS (ou SEED_ADMIN_PASS) com a senha real do admin para rodar este teste.");
  process.exit(1);
}
let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  PASS ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}
async function api(method, path, body, token) {
  const r = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await r.json(); } catch { /* vazio */ }
  return { status: r.status, json };
}

// 1. Health
console.log("\n== 1. Health check ==");
const h = await api("GET", "/health");
check("health responde", h.status === 200 && h.json?.ok === true);

// 2. Login admin
console.log("\n== 2. Login do administrador ==");
const bad = await api("POST", "/api/auth/login", { username: "admin", pass: "errada" });
check("senha errada é rejeitada (401)", bad.status === 401);
const admin = await api("POST", "/api/auth/login", { username: "admin", pass: ADMIN_PASS });
check("login admin OK", admin.status === 200 && !!admin.json?.token, JSON.stringify(admin.json));
const adminToken = admin.json?.token;

// 3. Cadastrar porteiro (o cenário do usuário!)
console.log("\n== 3. Cadastro de porteiro pelo admin ==");
const novoPorteiro = await api("POST", "/api/users", {
  username: `porteiro_${RUN}`, name: "João Porteiro", role: "porteiro", unit: "Unidade Principal", password: `porta-${RUN}`,
}, adminToken);
check("porteiro criado (201)", novoPorteiro.status === 201, JSON.stringify(novoPorteiro.json));

// 4. Login do porteiro (como se fosse no celular dele)
console.log("\n== 4. Login do porteiro em outro dispositivo ==");
const porteiro = await api("POST", "/api/auth/login", { username: `porteiro_${RUN}`, pass: `porta-${RUN}` });
check("login porteiro OK — usuário ENCONTRADO", porteiro.status === 200 && porteiro.json?.user?.role === "porteiro", JSON.stringify(porteiro.json));
const portToken = porteiro.json?.token;
const me = await api("GET", "/api/auth/me", null, portToken);
check("sessão do porteiro válida (/me)", me.status === 200 && me.json?.username === `porteiro_${RUN}`);

// 5. Porteiro cadastra trabalhador
console.log("\n== 5. Porteiro cadastra trabalhador ==");
const worker = await api("POST", "/api/workers", {
  name: "Maria Trabalhadora", cpf: "123.456.789-00", phone: "(11) 98888-7777",
  area: "Produção", sector: "Fábrica", job: "Operadora", daily: 120, overtimeHourly: 15,
  pix: "11988887777", pixType: "Telefone",
}, portToken);
check("trabalhador criado com código sequencial", worker.status === 201 && /^WC\d+$/.test(worker.json?.worker?.code || ""), JSON.stringify(worker.json?.worker?.code || worker.json));
const workerId = worker.json?.worker?.id;

// 6. Porteiro registra diária
console.log("\n== 6. Registro de diária pela portaria ==");
const today = new Date().toISOString().slice(0, 10);
const rec = await api("POST", "/api/records", {
  workerId, collaboratorName: "Maria Trabalhadora", date: today, shift: "diurno",
  sector: "Fábrica", dailyBaseSecondary: 120, dailyExtraSecondary: 30,
}, portToken);
check("diária registrada (pendente)", rec.status === 201 && rec.json?.record?.status === "pendente", JSON.stringify(rec.json));
const recId = rec.json?.record?.id;

// 7. Admin confirma
console.log("\n== 7. Confirmação da diária pelo admin ==");
const conf = await api("POST", `/api/records/${recId}/confirm`, {}, adminToken);
check("diária confirmada", conf.status === 200 && conf.json?.record?.status === "confirmada", JSON.stringify(conf.json));

// 8. Pagamento
console.log("\n== 8. Pagamento das diárias ==");
const pay = await api("POST", "/api/payments", {
  workerId, recordIds: [recId], method: "Pix",
}, adminToken);
check("pagamento criado (pending)", pay.status === 201 && pay.json?.payment?.amount === 150, JSON.stringify(pay.json));
const payId = pay.json?.payment?.id;
const appr = await api("POST", `/api/payments/${payId}/approve`, {}, adminToken);
check("pagamento aprovado", appr.status === 200 && appr.json?.payment?.status === "paid", JSON.stringify(appr.json));
const recAfter = await api("GET", `/api/records/${recId}`, null, adminToken);
check("diária marcada como paga", recAfter.json?.record?.paymentStatus === "paid", JSON.stringify(recAfter.json?.record?.paymentStatus));

// 9. Auditoria
console.log("\n== 9. Trilha de auditoria ==");
const audit = await api("GET", "/api/audit?limit=10", null, adminToken);
check("auditoria registra ações", audit.status === 200 && (audit.json?.logs?.length || 0) >= 3, `logs=${audit.json?.logs?.length}`);

// 10. Permissões
console.log("\n== 10. Controle de permissões ==");
const portUsers = await api("GET", "/api/users", null, portToken);
check("porteiro NÃO lista usuários (403)", portUsers.status === 403);
const portAudit = await api("GET", "/api/audit", null, portToken);
check("porteiro NÃO vê auditoria (403)", portAudit.status === 403);
const noAuth = await api("GET", "/api/records");
check("sem token é barrado (401)", noAuth.status === 401);

// 11. Rate limit
console.log("\n== 11. Rate limit do login ==");
let last = 0;
for (let i = 0; i < 6; i++) last = (await api("POST", "/api/auth/login", { username: `rate_${RUN}`, pass: "x" })).status;
check("6ª tentativa seguida é bloqueada (429)", last === 429, `status=${last}`);

console.log(`\n=== RESULTADO: ${pass} PASS / ${fail} FAIL ===`);
process.exit(fail > 0 ? 1 : 0);
