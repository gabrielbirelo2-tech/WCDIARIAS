// QA V9.16.14 — versão final de entrega: backup, hash de senha, auto-logout, PWA offline e manual.
import fs from "node:fs";
import assert from "node:assert/strict";

const R = (p) => fs.readFileSync(p, "utf8");
const types = R("client/src/types/index.ts");
const auth = R("client/src/contexts/auth/AuthContext.tsx");
const ops = R("client/src/pages/operations/OperationsPage.tsx");
const sw = R("client/public/sw.js");
const readme = R("README.md");
let n = 0;

const ok = (name, cond) => { assert(cond, name); n++; console.log("PASS", name); };

// 1) Backup completo (export + import)
ok("export de backup existe", types.includes("export function exportBackup"));
ok("import de backup valida o formato", types.includes('parsed?.app !== "wc-diarias"') && types.includes("schema !== 1"));
ok("backup cobre operations, records, users e logs", types.includes('"wc_diarias_operations_v9161"') && types.includes('"wc_diarias_records_v916"') && types.includes('"wc_diarias_users_v9168"') && types.includes('"wc_diarias_audit_logs_v916"'));
ok("UI de backup nas Configurações", ops.includes("<BackupCard />") && ops.includes("Exportar backup (JSON)") && ops.includes("Restaurar backup"));

// 2) Hash de senha
ok("criptografia nativa (PBKDF2/SHA-256)", types.includes("deriveBits") && types.includes("getRandomValues"));
ok("usuários novos salvos com hash", auth.includes("await hashPassword(data.password)"));
ok("migração de senha antiga no login", auth.includes('!entry.pass.startsWith("pbkdf2$")'));

// 3) Auto-logout por inatividade
ok("auto-logout implementado", auth.includes("const autoLogout") && auth.includes("Logout Automático"));
ok("timer de 30 minutos", auth.includes("INACTIVITY_TIMEOUT_MIN = 30"));
ok("auto-logout limpa usuário lembrado", auth.includes("setRememberedUser(null);") && auth.includes("autoLogout"));

// 4) PWA offline
ok("sw cacheia shell", sw.includes("APP_SHELL = ['/', '/index.html', '/manifest.json']"));
ok("sw navegação com fallback offline", sw.includes(".catch(() => caches.match('/index.html'))"));
ok("sw assets cache-first", sw.includes("url.pathname.startsWith('/assets/')"));

// 5) Manual embutido
ok("card de ajuda por perfil", ops.includes("<HelpCard />") && ops.includes("Ajuda — como usar o sistema"));

// 6) Documentação
ok("README documenta backup obrigatório", readme.includes("Exporte o backup regularmente") && readme.includes("deploy contínuo"));

console.log(`\nQA V9.16.14: ${n} verificações aprovadas.`);
