// Teste da integração WebAuthn (biometria): contrato das rotas, sessão e segurança.
// A criptografia real é validada pelo navegador do aparelho; aqui validamos o
// contrato de rede: usuário sem biometria não gera desafio, desafio é de uso
// único, rotas exigem sessão onde devem e a gestão só mexe no próprio usuário.
const BASE = "http://localhost:8082";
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

const ADMIN_PASS = process.env.TEST_ADMIN_PASS || "";
if (!ADMIN_PASS) {
  console.error("Defina TEST_ADMIN_PASS com a senha real do admin.");
  process.exit(1);
}

// Login admin
const login = await api("POST", "/api/auth/login", { username: "admin", pass: ADMIN_PASS });
check("login admin", login.status === 200 && !!login.json?.token, JSON.stringify(login.json));
const T = login.json.token;
const RUN = Date.now().toString(36);

// ---- 1. Usuário sem biometria cadastrada: login/options NÃO gera desafio
const semBio = await api("POST", "/api/webauthn/login/options", { username: `sembio_${RUN}@gmail.com` });
check("usuário sem biometria: 404 sem desafio", semBio.status === 404 && !semBio.json?.challenge, JSON.stringify(semBio.json));

// ---- 2. Registro exige usuário logado
const regNoAuth = await api("GET", "/api/webauthn/register/options");
check("registro sem sessão: 401", regNoAuth.status === 401);

// ---- 3. Fluxo de registro (logado): opções válidas + desafio de uso único
const regOpts = await api("GET", "/api/webauthn/register/options", undefined, T);
const opts = regOpts.json;
check(
  "opções de registro válidas",
  regOpts.status === 200 && typeof opts?.challenge === "string" && opts.challenge.length >= 16 && opts?.rp?.id === "localhost",
  JSON.stringify(opts).slice(0, 120),
);
check("excludeCredentials presente (evita biometria duplicada)", Array.isArray(opts?.excludeCredentials));

// Credencial falsa: desafio é consumido e a verificação recusa; 2ª tentativa já não tem desafio.
const fakeCred = { id: "x", rawId: "x", type: "public-key", response: {} };
const reg1 = await api("POST", "/api/webauthn/register/verify", { credential: fakeCred }, T);
const reg2 = await api("POST", "/api/webauthn/register/verify", { credential: fakeCred }, T);
check("verificação com credencial falsa recusada (400)", reg1.status === 400, JSON.stringify(reg1.json));
check("desafio de uso único (2ª tentativa: expirado)", reg2.status === 400 && /expirado/i.test(String(reg2.json?.error)), JSON.stringify(reg2.json));

// ---- 4. Login biométrico: desafio só para quem tem biometria; verify sem dados: 400
// O estado do banco varia (o admin pode já ter biometria vinculada neste aparelho).
// Contrato de segurança: SEM biometria → 404 sem desafio; COM biometria → desafio
// restrito às credenciais do usuário (allowCredentials).
const adminOpts = await api("POST", "/api/webauthn/login/options", { username: "admin" });
const adminSemBio = adminOpts.status === 404 && !adminOpts.json?.challenge;
const adminComBio = adminOpts.status === 200 && !!adminOpts.json?.challenge && Array.isArray(adminOpts.json?.allowCredentials) && adminOpts.json.allowCredentials.length > 0;
check("login/options: desafio só p/ quem tem biometria (404 ou allowCredentials)", adminSemBio || adminComBio, JSON.stringify(adminOpts.json).slice(0, 160));
const verifyVazio = await api("POST", "/api/webauthn/login/verify", {});
check("login/verify sem dados: 400", verifyVazio.status === 400);
const verifyFake = await api("POST", "/api/webauthn/login/verify", { username: "admin", credential: fakeCred });
// Contrato: credencial falsa NUNCA autentica — 400 (sem desafio prévio) ou 401
// (credencial não reconhecida quando o usuário já tem biometria real).
check("login/verify com credencial falsa: rejeitado (4xx, sem token)", verifyFake.status >= 400 && verifyFake.status < 500 && !verifyFake.json?.token, JSON.stringify(verifyFake.json));

// ---- 5. Gestão de credenciais: só do próprio usuário
const list = await api("GET", "/api/webauthn/credentials", undefined, T);
check("listar credenciais do próprio usuário", list.status === 200 && Array.isArray(list.json?.credentials));
const listNoAuth = await api("GET", "/api/webauthn/credentials");
check("listar sem sessão: 401", listNoAuth.status === 401);
const del = await api("DELETE", "/api/webauthn/credentials/inexistente123", undefined, T);
check("remover credencial inexistente: 404", del.status === 404);

console.log(`\n=== WEBAUTHN: ${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
